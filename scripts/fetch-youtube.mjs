// Pulls every playlist and lesson from the YouTube channel into data/channel.json.
// Needs YOUTUBE_API_KEY in .env (locally) or in the environment (GitHub Actions).
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { CHANNEL_ID } from '../src/config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const KEY = (process.env.YOUTUBE_API_KEY || '').trim();
if (!KEY) {
  console.error('חסר מפתח: הוסף YOUTUBE_API_KEY לקובץ .env');
  process.exit(1);
}

async function api(endpoint, params) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  for (const [k, v] of Object.entries({ ...params, key: KEY })) url.searchParams.set(k, v);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    const body = await res.json().catch(() => ({}));
    if (res.ok) return body;
    // YouTube sometimes answers 500/503 for a moment: wait and try again.
    if (res.status >= 500 && attempt < 5) { await new Promise((r) => setTimeout(r, 1500 * attempt)); continue; }
    throw new Error(`${endpoint}: ${res.status} ${body?.error?.message || ''} (${params.playlistId || params.id || ''})`);
  }
}

async function all(endpoint, params) {
  const items = [];
  let pageToken;
  do {
    const page = await api(endpoint, { ...params, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    items.push(...page.items);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return items;
}

const bestThumb = (t = {}) => (t.maxres || t.standard || t.high || t.medium || t.default || {}).url || '';

function isoToSeconds(iso = '') {
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  const [, d = 0, h = 0, mi = 0, s = 0] = m.map((x) => Number(x || 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

const [channel] = (await api('channels', { part: 'snippet,contentDetails,statistics,brandingSettings', id: CHANNEL_ID })).items;
const uploadsId = channel.contentDetails.relatedPlaylists.uploads;

const rawPlaylists = await all('playlists', { part: 'snippet,contentDetails', channelId: CHANNEL_ID });
const playlists = [];
for (const p of rawPlaylists) {
  const items = await all('playlistItems', { part: 'contentDetails,status', playlistId: p.id });
  const videoIds = items
    .filter((i) => i.status?.privacyStatus !== 'private' && i.status?.privacyStatus !== 'privacyStatusUnspecified')
    .map((i) => i.contentDetails.videoId);
  playlists.push({
    id: p.id,
    title: p.snippet.title.trim(),
    description: p.snippet.description || '',
    thumb: bestThumb(p.snippet.thumbnails),
    videoIds,
  });
}

const uploadIds = (await all('playlistItems', { part: 'contentDetails', playlistId: uploadsId })).map((i) => i.contentDetails.videoId);
const allIds = [...new Set([...uploadIds, ...playlists.flatMap((p) => p.videoIds)])];

const videos = {};
for (let i = 0; i < allIds.length; i += 50) {
  const batch = await api('videos', { part: 'snippet,contentDetails,status', id: allIds.slice(i, i + 50).join(',') });
  for (const v of batch.items) {
    if (v.status.privacyStatus === 'private') continue;
    if (v.snippet.liveBroadcastContent === 'upcoming' || v.snippet.liveBroadcastContent === 'live') continue;
    videos[v.id] = {
      id: v.id,
      title: v.snippet.title.trim(),
      description: v.snippet.description || '',
      publishedAt: v.snippet.publishedAt,
      duration: isoToSeconds(v.contentDetails.duration),
      thumb: bestThumb(v.snippet.thumbnails),
      embeddable: v.status.embeddable !== false,
    };
  }
}

// Keep only videos that still exist; drop Shorts (short clips that are not part of any series).
const inPlaylist = new Set(playlists.flatMap((p) => p.videoIds));
for (const p of playlists) p.videoIds = p.videoIds.filter((id) => videos[id]);
for (const [id, v] of Object.entries(videos)) {
  if (!inPlaylist.has(id) && v.duration <= 180) delete videos[id];
}

const out = {
  fetchedAt: new Date().toISOString(),
  channel: {
    id: CHANNEL_ID,
    title: channel.snippet.title,
    description: channel.snippet.description,
    handle: channel.snippet.customUrl || '',
    thumb: bestThumb(channel.snippet.thumbnails),
    banner: channel.brandingSettings?.image?.bannerExternalUrl || '',
    subscribers: Number(channel.statistics.subscriberCount || 0),
  },
  playlists: playlists.filter((p) => p.videoIds.length),
  videos,
};

// Safety: if a big part of the lessons is suddenly missing, stop here. Nothing is published and the live site stays as it is.
// For a real clean-up: Actions → Run workflow → tick "allow_removals".
const dataFile = path.join(root, 'data', 'channel.json');
if (existsSync(dataFile) && process.env.ALLOW_REMOVALS !== 'true') {
  const before = Object.keys(JSON.parse(readFileSync(dataFile, 'utf8')).videos).length;
  const after = Object.keys(videos).length;
  if (after < before * 0.8) {
    console.error(`::error::יוטיוב החזיר רק ${after} שיעורים מתוך ${before}. האתר לא עודכן ונשאר כמו שהוא.`);
    process.exit(1);
  }
}

mkdirSync(path.join(root, 'data'), { recursive: true });
writeFileSync(dataFile, JSON.stringify(out, null, 1));
console.log(`נמשכו ${out.playlists.length} פלייליסטים ו-${Object.keys(videos).length} שיעורים.`);
