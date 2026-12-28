// Pulls the audio lessons from the public Google Drive folders in DRIVE_SOURCES into data/drive.json.
// Lists each folder with the Google Drive API (YOUTUBE_API_KEY, if its project has the Drive API on);
// otherwise reads the folder's public page. Also reads each new recording's length from the file.
// If Drive cannot be reached, the last data/drive.json is kept so the site still builds.
// When ffmpeg is installed (it is in the daily GitHub job), each new recording is downloaded and
// compressed for speech into media/audio/<id>.m4a, which the site serves with its own player.
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DRIVE_SOURCES } from '../src/config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataFile = path.join(root, 'data', 'drive.json');
const mediaDir = path.join(root, 'media', 'audio');
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

// Download the original from Drive and compress it: mono AAC 48 kb/s, ready to stream (about 21 MB an hour).
async function compress(id, name) {
  const out = path.join(mediaDir, `${id}.m4a`);
  if (existsSync(out)) return true;
  if (!hasFfmpeg) return false;
  const res = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
  const type = res.headers.get('content-type') || '';
  if (!res.ok || type.startsWith('text/html')) throw new Error(`download ${res.status} ${type}`);
  const src = path.join(tmpdir(), `drive-${id}`);
  writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  mkdirSync(mediaDir, { recursive: true });
  const tmpOut = out + '.part.m4a';
  try {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', tmpOut]);
    writeFileSync(out, readFileSync(tmpOut));
  } finally { rmSync(src, { force: true }); rmSync(tmpOut, { force: true }); }
  console.log(`כווץ: ${name} (${(statSync(out).size / 1048576).toFixed(1)} MB)`);
  return true;
}
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const KEY = (process.env.YOUTUBE_API_KEY || '').trim();

const isAudio = (name, mime = '') => /^(audio|video)\//.test(mime) || /\.(m4a|mp3|wav|ogg|aac|mp4)$/i.test(name);
const unescapeHtml = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// 1) Official API (needs the Drive API turned on for the key's Google Cloud project).
async function listWithApi(folderId) {
  const files = [];
  let pageToken;
  do {
    const url = new URL('https://www.googleapis.com/drive/v3/files');
    const params = {
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken, files(id, name, mimeType, size, createdTime)',
      pageSize: 1000, key: KEY, ...(pageToken ? { pageToken } : {}),
    };
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetch(url);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Drive API ${res.status}: ${body?.error?.message || ''}`);
    files.push(...body.files.filter((f) => isAudio(f.name, f.mimeType)).map((f) => ({ id: f.id, name: f.name, createdTime: f.createdTime })));
    pageToken = body.nextPageToken;
  } while (pageToken);
  return files;
}

// 2) The folder's public page (works for any folder shared with "anyone with the link").
async function listWithPage(folderId) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${folderId}`);
  if (!res.ok) throw new Error(`Drive page ${res.status}`);
  const html = await res.text();
  if (!html.includes('flip-entry')) throw new Error('Drive page: folder not public or empty');
  const files = [];
  for (const m of html.matchAll(/<div class="flip-entry" id="entry-([\w-]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g)) {
    const name = unescapeHtml(m[2]).trim();
    if (isAudio(name)) files.push({ id: m[1], name });
  }
  return files;
}

// Length of an .m4a/.mp4 recording, read from its header with a few small range requests.
async function readRange(id, start, end) {
  const res = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`, { headers: { Range: `bytes=${start}-${end}` } });
  if (res.status !== 206) throw new Error(`range ${res.status}`);
  const total = Number((res.headers.get('content-range') || '').split('/')[1]) || 0;
  return { buf: Buffer.from(await res.arrayBuffer()), total };
}
async function m4aSeconds(id) {
  let offset = 0, total = Infinity;
  for (let i = 0; i < 50 && offset < total; i++) {
    const head = await readRange(id, offset, offset + 15);
    total = head.total || total;
    let size = head.buf.readUInt32BE(0);
    const type = head.buf.toString('latin1', 4, 8);
    if (size === 1) size = Number(head.buf.readBigUInt64BE(8));
    if (size === 0) size = total - offset;
    if (type === 'moov') {
      const { buf } = await readRange(id, offset, offset + Math.min(size, 4096) - 1);
      const at = buf.indexOf('mvhd', 0, 'latin1');
      if (at < 0) return 0;
      const v = buf[at + 4];
      const p = at + 8;
      const scale = v === 1 ? buf.readUInt32BE(p + 16) : buf.readUInt32BE(p + 8);
      const dur = v === 1 ? Number(buf.readBigUInt64BE(p + 20)) : buf.readUInt32BE(p + 12);
      return scale ? Math.round(dur / scale) : 0;
    }
    if (size < 8) return 0;
    offset += size;
  }
  return 0;
}

const old = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : { sources: [] };
const known = new Map(old.sources.flatMap((s) => s.files).map((f) => [f.id, f]));
const now = new Date().toISOString();
// Safety: if a folder suddenly comes back empty, or more than 2 recordings vanish from it at once, it is treated
// as a fault and its last list is kept. For a real clean-up: Actions → Run workflow → tick "allow_removals".
const ALLOW_REMOVALS = process.env.ALLOW_REMOVALS === 'true';
const MAX_REMOVED = 2;
const suspicious = (before, after) => {
  if (ALLOW_REMOVALS || !before.length) return false;
  const ids = new Set(after.map((f) => f.id));
  return !after.length || before.filter((f) => !ids.has(f.id)).length > MAX_REMOVED;
};

try {
  const sources = [];
  for (const src of DRIVE_SOURCES) {
    let files, how;
    try { if (!KEY) throw new Error('no key'); files = await listWithApi(src.folderId); how = 'API'; }
    catch { files = await listWithPage(src.folderId); how = 'page'; }
    const before = old.sources.find((s) => s.folderId === src.folderId)?.files || [];
    if (suspicious(before, files)) {
      console.warn(`::warning::Drive ${src.folderId}: ${before.length} הקלטות ירדו ל-${files.length}. הרשימה הקודמת נשמרה ולא נמחק דבר.`);
      sources.push({ folderId: src.folderId, files: before });
      continue;
    }
    const list = [];
    for (const f of files) {
      const prev = known.get(f.id) || {};
      let duration = prev.duration || 0;
      if (!duration) { try { duration = await m4aSeconds(f.id); } catch (e) { console.warn(`לא נקרא אורך ההקלטה ${f.name}: ${e.message}`); } }
      let local = false;
      try { local = await compress(f.id, f.name); } catch (e) { console.warn(`לא כווצה ההקלטה ${f.name}: ${e.message}`); }
      list.push({ id: f.id, name: f.name, duration, addedAt: prev.addedAt || f.createdTime || now, ...(local ? { local: true } : {}) });
    }
    console.log(`${src.folderId}: ${list.length} הקלטות (${how})`);
    sources.push({ folderId: src.folderId, files: list });
  }
  if (!hasFfmpeg) console.log('ffmpeg לא מותקן: הקלטות חדשות יושמעו בינתיים מהנגן של הדרייב.');
  // Recordings removed from Drive are removed from the site too.
  const keep = new Set(sources.flatMap((s) => s.files.map((f) => `${f.id}.m4a`)));
  if (existsSync(mediaDir)) for (const f of readdirSync(mediaDir)) if (!keep.has(f)) { rmSync(path.join(mediaDir, f)); console.log(`הוסר: ${f}`); }
  mkdirSync(path.dirname(dataFile), { recursive: true });
  writeFileSync(dataFile, JSON.stringify({ fetchedAt: now, sources }, null, 1));
  console.log(`נמשכו ${sources.reduce((n, s) => n + s.files.length, 0)} הקלטות מהדרייב.`);
} catch (err) {
  console.error('לא הצלחתי לקרוא את הדרייב:', err.message);
  if (existsSync(dataFile)) console.error('ממשיך עם הרשימה הקודמת.');
  else process.exitCode = 1;
}
