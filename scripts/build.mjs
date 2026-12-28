// Builds the static site from data/channel.json into dist/.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SITE, TOPIC_SLUGS, TOPIC_ORDER, MORE_TOPIC, TOPIC_DESCRIPTIONS, BOOKS, ABOUT, DOWNLOADS, BOOKLETS, ARTICLES, DRIVE_SOURCES } from '../src/config.mjs';
import { readDocx } from './docx.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const dataFile = path.join(root, 'data', 'channel.json');
if (!existsSync(dataFile)) { console.error('אין נתונים: הרץ קודם npm run fetch'); process.exit(1); }
const data = JSON.parse(readFileSync(dataFile, 'utf8'));

/* ---------- helpers ---------- */
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDur = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const fmtLong = (s) => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} שע׳ ${m} דק׳` : `${m} דק׳`; };
const fmtDate = (iso) => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtHours = (s) => Math.round(s / 3600).toLocaleString('he-IL');
const clip = (s, n) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s);
const firstPara = (s) => clip((s || '').split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim(), 180);

const ICON = {
  a11y: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.2" r="1.7" fill="currentColor" stroke="none"/><path d="M4.5 8.5c5 1.4 10 1.4 15 0M12 9.6v4.6M12 14.2 8.6 21M12 14.2l3.4 6.8"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10.3 5 7.8 4.5 4 4.5v13c3.8 0 6.3.5 8 2 1.7-1.5 4.2-2 8-2v-13c-3.8 0-6.3.5-8 2z"/><path d="M12 6.5v13"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  yt: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15.1V8.9l5.8 3.1-5.8 3.1z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  arrowL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  article: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  moon: '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  sun: '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  pause: '<svg class="i-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  back15: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/><text x="12.2" y="15.6" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="Assistant, sans-serif">15</text></svg>',
  fwd15: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/><text x="11.8" y="15.6" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="Assistant, sans-serif">15</text></svg>',
  headphones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
};

/* ---------- topics ---------- */
const slugFor = (title, id) => (TOPIC_SLUGS.find(([word]) => title.includes(word)) || [, id])[1];
const used = new Set();
let topics = data.playlists.map((p) => {
  let slug = slugFor(p.title, p.id);
  if (used.has(slug)) slug = p.id;
  used.add(slug);
  // Series run from the first lesson to the last. Some playlists are kept newest-first on
  // YouTube; when most neighbouring lessons go back in time, flip the order.
  const ids = p.videoIds.filter((id) => data.videos[id]);
  const dates = ids.map((id) => data.videos[id].publishedAt);
  let back = 0, fwd = 0;
  for (let i = 1; i < dates.length; i++) dates[i] < dates[i - 1] ? back++ : dates[i] > dates[i - 1] && fwd++;
  if (back > fwd) ids.reverse();
  const description = slug in TOPIC_DESCRIPTIONS ? TOPIC_DESCRIPTIONS[slug] : p.description;
  return { slug, title: p.title, description, ids, thumb: p.thumb };
});
topics.sort((a, b) => {
  const ia = TOPIC_ORDER.indexOf(a.slug), ib = TOPIC_ORDER.indexOf(b.slug);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
});

/* ---------- audio lessons from Google Drive (data/drive.json, see scripts/fetch-drive.mjs) ---------- */
const BASE_PATH = new URL(SITE.url).pathname; // e.g. /hatorah-hamesamachat/
const driveFile = path.join(root, 'data', 'drive.json');
const drive = existsSync(driveFile) ? JSON.parse(readFileSync(driveFile, 'utf8')) : { sources: [] };
// Hebrew number of a siman ("קצ" → 190), to keep recordings in the order of the Shulchan Aruch.
const HEB = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30, מ: 40, ם: 40, נ: 50, ן: 50, ס: 60, ע: 70, פ: 80, ף: 80, צ: 90, ץ: 90, ק: 100, ר: 200, ש: 300, ת: 400 };
const hebNum = (w = '') => [...w].reduce((n, c) => n + (HEB[c] || 0), 0);
const audioOrder = (title) => {
  const m = title.match(/סימן\s+([א-ת"׳״']+)(?:\s+([א-ת]+)(?:-[א-ת]+)?(?=[\s,]|$))?/);
  return m ? [hebNum(m[1]), m[2] ? hebNum(m[2]) : 1e6] : [1e9, 1e6];
};
for (const src of DRIVE_SOURCES) {
  const files = drive.sources.find((s) => s.folderId === src.folderId)?.files || [];
  if (!files.length) continue;
  const items = files.map((f) => {
    const title = f.name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/\s+/g, ' ').trim();
    const local = existsSync(path.join(root, 'media', 'audio', `${f.id}.m4a`)); // compressed copy served by the site
    return { id: `a-${f.id}`, audio: f.id, local, title, description: '', publishedAt: f.addedAt, duration: f.duration || 0,
      thumb: BASE_PATH + 'assets/' + src.image, ogImage: SITE.url + 'assets/' + src.image, embeddable: true };
  }).sort((a, b) => { const x = audioOrder(a.title), y = audioOrder(b.title); return x[0] - y[0] || x[1] - y[1] || a.title.localeCompare(b.title, 'he'); });
  for (const v of items) data.videos[v.id] = v;
  const ids = items.map((v) => v.id);
  if (typeof src.topic === 'string') {
    const t = topics.find((x) => x.slug === src.topic);
    if (t) t.ids.push(...ids);
  } else {
    const t = { slug: src.topic.slug, title: src.topic.title, description: src.topic.description || '', ids, thumb: items[0].thumb, audio: true };
    // Place a new topic right after the topic it continues (if named), otherwise at the end.
    const after = topics.findIndex((x) => x.slug === src.topic.after);
    after >= 0 ? topics.splice(after + 1, 0, t) : topics.push(t);
  }
}

const inAny = new Set(topics.flatMap((t) => t.ids));
const loose = Object.values(data.videos).filter((v) => !inAny.has(v.id)).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
if (loose.length) topics.push({ ...MORE_TOPIC, ids: loose.map((v) => v.id), thumb: loose[0].thumb });

const videos = Object.values(data.videos).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const topicsOf = (id) => topics.filter((t) => t.ids.includes(id));
const topicTitles = Object.fromEntries(topics.map((t) => [t.slug, t.title]));
const totalSeconds = videos.reduce((s, v) => s + v.duration, 0);
const thumbOf = (id) => data.videos[id]?.thumb || '';

/* ---------- layout ---------- */

/* Structured data for Google (schema.org JSON-LD): invisible on the page, read only by search engines. */
const CHANNEL_URL = SITE.youtube.split('?')[0];
const RABBI = { '@type': 'Person', name: SITE.rabbi, url: SITE.url + (SITE.showAbout ? 'about/' : ''), sameAs: [CHANNEL_URL] };
const isoDur = (s) => `PT${Math.floor(s / 3600) ? Math.floor(s / 3600) + 'H' : ''}${Math.floor((s % 3600) / 60)}M${s % 60}S`;
const crumbs = (...items) => ({ '@type': 'BreadcrumbList', itemListElement: [['ראשי', ''], ...items].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE.url + u })) });
const ldScript = (ld) => (ld ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [].concat(ld) }).replace(/</g, '\\u003c')}</script>\n` : '');

// Small script that runs in the head of every page, before it is drawn.
const BOOT = `try{var t=localStorage.getItem('tm-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}
// Accessibility choices (see the accessibility button), applied before the page is drawn.
try{var a=JSON.parse(localStorage.getItem('tm-a11y')||'{}'),d=document.documentElement.dataset;if(a.contrast)d.contrast='1';if(a.links)d.links='1';if(a.still)d.still='1';if(a.text)d.text=a.text}catch(e){}
// Reveal-on-scroll: hide blocks until they scroll into view (skipped for reduced motion; undone if the script never starts).
try{if('IntersectionObserver' in window&&!document.documentElement.dataset.still&&!matchMedia('(prefers-reduced-motion: reduce)').matches){var h=document.documentElement;h.classList.add('rv-on');setTimeout(function(){if(!window.__rv)h.classList.remove('rv-on')},3000)}}catch(e){}`;
/* Content-Security-Policy: the only places the browser may load things from. A new outside service
   (another player, form, statistics…) must be added here, otherwise the browser blocks it. */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'wasm-unsafe-eval' 'sha256-${createHash('sha256').update(BOOT).digest('base64')}' https://www.youtube.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.ytimg.com",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self' blob:",
  'frame-src https://www.youtube-nocookie.com https://www.youtube.com https://drive.google.com',
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

function layout({ depth, title, description, image, canonical, active, body, absolute, ld }) {
  const r = absolute ? BASE_PATH : depth ? '../'.repeat(depth) : './';
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} – ${SITE.tagline}`;
  const desc = description || `${SITE.tagline}. ${SITE.heroText}`;
  const url = SITE.url + (canonical || '');
  const nav = [['', 'ראשי', 'home'], ['#topics', 'נושאים', 'topics'], ['search/', 'חיפוש', 'search'], ...(BOOKS.length ? [['books/', 'ספרים וקונטרסים', 'books']] : []), ...(ARTICLES.length ? [['articles/', 'מאמרים', 'articles']] : []), ...(SITE.showAbout ? [['about/', 'אודות', 'about']] : [])];
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(clip(desc, 160))}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="he_IL">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(title || SITE.name)}">
<meta property="og:description" content="${esc(clip(desc, 200))}">
<meta property="og:url" content="${esc(url)}">
${image ? `<meta property="og:image" content="${esc(image)}">` : `<meta property="og:image" content="${SITE.url}assets/og-image.jpg?v=1">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SITE.name)} – ${esc(SITE.heroTitle)} ${esc(SITE.heroTitleAccent)}">`}
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="max-image-preview:large">
<meta name="theme-color" content="#faf6ee">
${ldScript(ld)}<script>${BOOT}</script>
<link rel="icon" href="${r}assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${r}assets/favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${r}assets/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${r}assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500;700;900&family=Assistant:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${r}assets/style.css">
</head>
<body data-root="${r}">
<a class="skip-link" href="#main">דילוג לתוכן</a>
<header class="site-header">
  <span class="bh">ב"ה</span>
  <div class="wrap">
    <a class="brand" href="${r}">
      <span class="brand-mark">${ICON.book}</span>
      <span class="brand-text"><strong>${esc(SITE.name)}</strong><span>${esc(SITE.tagline)}</span></span>
      <span class="sr-only"> – דף הבית</span>
    </a>
    <nav class="main-nav" id="main-nav" aria-label="ניווט ראשי">
      ${nav.map(([href, label, key]) => `<a href="${r}${href}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
      <a class="btn-yt" href="${esc(SITE.youtube)}" target="_blank" rel="noopener">${ICON.yt}הרשמה לערוץ</a>
    </nav>
    <button class="theme-toggle a11y-open" type="button" aria-haspopup="dialog" aria-label="אפשרויות נגישות" title="נגישות">${ICON.a11y}</button>
    <button class="theme-toggle theme-switch" type="button" aria-label="מעבר בין מצב בהיר לכהה" title="מצב בהיר / כהה">${ICON.moon}${ICON.sun}</button>
  </div>
</header>
<nav class="tabbar" aria-label="ניווט בטלפון">
  <a href="${r}"${active === 'home' ? ' aria-current="page"' : ''}>${ICON.home}<span>ראשי</span></a>
  <a href="${r}#topics"${active === 'topics' ? ' aria-current="page"' : ''}>${ICON.grid}<span>נושאים</span></a>
  <a href="${r}search/"${active === 'search' ? ' aria-current="page"' : ''}>${ICON.search}<span>חיפוש</span></a>
  ${BOOKS.length ? `<a href="${r}books/"${active === 'books' ? ' aria-current="page"' : ''}>${ICON.book}<span>ספרים</span></a>` : ''}
  ${ARTICLES.length ? `<a href="${r}articles/"${active === 'articles' ? ' aria-current="page"' : ''}>${ICON.article}<span>מאמרים</span></a>` : ''}
  ${SITE.showAbout ? `<a href="${r}about/"${active === 'about' ? ' aria-current="page"' : ''}>${ICON.info}<span>אודות</span></a>` : ''}
  <a href="${esc(SITE.youtube)}" target="_blank" rel="noopener" class="tab-yt">${ICON.yt}<span>יוטיוב</span></a>
</nav>
<main id="main" tabindex="-1">
${body(r)}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="cols">
      <div>
        <a class="brand" href="${r}"><span class="brand-mark">${ICON.book}</span><span class="brand-text"><strong>${esc(SITE.name)}</strong><span>${esc(SITE.tagline)}</span></span></a>
      </div>
      <div>
        <h2>נושאים</h2>
        <ul class="topics">${topics.map((t) => `<li><a href="${r}topic/${t.slug}/">${esc(t.title)}</a></li>`).join('')}</ul>
      </div>
      ${ARTICLES.length ? `<div>
        <h2><a href="${r}articles/">מאמרים</a></h2>
        <ul>${ARTICLES.map((a) => `<li><a href="${r}articles/${a.slug}/">${esc(a.title || a.slug)}</a></li>`).join('')}</ul>
      </div>` : ''}
      ${BOOKLETS.length ? `<div>
        <h2><a href="${r}books/#booklets">קונטרסים</a></h2>
        <ul>${BOOKLETS.map((b) => `<li><a href="${r}books/#${b.slug}">${esc(b.title)}</a></li>`).join('')}</ul>
      </div>` : ''}
      <div>
        <h2>האתר</h2>
        <ul>
          <li><a href="${r}search/">חיפוש שיעורים</a></li>
          ${BOOKS.length ? `<li><a href="${r}books/">ספרים וקונטרסים</a></li>` : ''}
          ${ARTICLES.length ? `<li><a href="${r}articles/">מאמרים</a></li>` : ''}
          ${SITE.showAbout ? `<li><a href="${r}about/">אודות</a></li>` : ''}
          <li><a href="${esc(SITE.youtube)}" target="_blank" rel="noopener">ערוץ היוטיוב</a></li>
        </ul>
      </div>
    </div>
    <div class="legal">
      <p><strong>פרטיות:</strong> האתר אינו יוצר עוגיות משלו, ואין בו כלי מעקב, סטטיסטיקה או פרסום. ההעדפות שלכם וההתקדמות בשיעורים נשמרות רק בדפדפן שלכם. האתר משתמש בשירותי YouTube API: הסרטונים ותמונות השיעורים נטענים מיוטיוב, והגופנים מגוגל. בטעינה שלהם גוגל מקבלת פרטים טכניים כמו כתובת ה-IP, ובנגן היא עשויה גם לשמור מידע בדפדפן, לפי <a href="https://policies.google.com/privacy?hl=iw" target="_blank" rel="noopener">מדיניות הפרטיות של גוגל</a> ו<a href="https://www.youtube.com/t/terms?hl=iw" target="_blank" rel="noopener">תנאי השימוש של יוטיוב</a>.</p>
      <p><strong>נגישות:</strong> כפתור הנגישות נמצא בראש כל עמוד. <a href="${r}accessibility/">הצהרת נגישות</a></p>
    </div>
    <div class="copy">© ${new Date().getFullYear()} ${esc(SITE.name)} · ${esc(SITE.rabbi)}${SITE.credit ? `<small class="credit">${esc(SITE.credit)}${SITE.creditEmail ? `<span class="credit-sep"> · </span><span class="credit-contact">${SITE.creditEmailLabel ? esc(SITE.creditEmailLabel) + ' ' : ''}<a href="mailto:${esc(SITE.creditEmail)}?subject=${encodeURIComponent(SITE.creditEmailSubject || '')}&amp;body=${encodeURIComponent(SITE.creditEmailBody || '')}" dir="ltr">${esc(SITE.creditEmail)}</a></span>` : ''}</small>` : ''}</div>
  </div>
</footer>
<dialog class="a11y" aria-labelledby="a11y-title">
  <div class="a11y-head"><h2 id="a11y-title">נגישות</h2><button type="button" class="a11y-close" aria-label="סגירה">✕</button></div>
  <div class="a11y-text" role="group" aria-labelledby="a11y-text-label">
    <span id="a11y-text-label">גודל הטקסט</span>
    <div><button type="button" data-text="" aria-pressed="true">רגיל</button><button type="button" data-text="1" aria-pressed="false">גדול</button><button type="button" data-text="2" aria-pressed="false">גדול מאוד</button></div>
  </div>
  <button type="button" class="a11y-opt" data-opt="contrast" aria-pressed="false">ניגודיות גבוהה</button>
  <button type="button" class="a11y-opt" data-opt="links" aria-pressed="false">הדגשת קישורים</button>
  <button type="button" class="a11y-opt" data-opt="still" aria-pressed="false">עצירת אנימציות</button>
  <div class="a11y-foot"><button type="button" class="a11y-reset">איפוס</button><a href="${r}accessibility/">הצהרת נגישות</a></div>
</dialog>
<script src="${r}assets/app.js" defer></script>
</body>
</html>`;
}

function lessonCard(r, v, { num, topic } = {}) {
  const t = topic || topicsOf(v.id)[0];
  return `<a class="lesson-card" href="${r}lesson/${v.id}/" data-vid="${v.id}" data-search="${esc(v.title + ' ' + clip(v.description, 400))}">
    <div class="thumb" style="background-image:url('${esc(v.thumb)}')">
      ${num ? `<span class="num">${num}</span>` : ''}
      <span class="seen">${ICON.check}${v.audio ? 'הושלם' : 'נצפה'}</span>
      ${v.duration ? `<span class="dur">${v.audio ? ICON.headphones : ''}${fmtDur(v.duration)}</span>` : ''}
    </div>
    <div class="bar"><i></i></div>
    <div class="body">
      ${t && !num ? `<span class="topic-tag">${esc(t.title)}</span>` : ''}
      <h3>${esc(v.title)}</h3>
      <div class="foot"><span class="date">${v.audio ? 'שיעור שמע' : fmtDate(v.publishedAt)}</span><span class="watch">${v.audio ? 'להאזנה' : 'לצפייה'} ${ICON.play}</span></div>
    </div>
  </a>`;
}

function topicCard(r, t) {
  return `<a class="topic-card" href="${r}topic/${t.slug}/" data-vids="${t.ids.join(',')}">
    <div class="img" style="background-image:url('${esc(thumbOf(t.ids[0]) || t.thumb)}')"></div>
    <div class="overlay">
      <span class="count">${t.audio ? ICON.headphones : ''}${t.ids.length} ${t.audio ? 'שיעורי שמע' : 'שיעורים'}</span>
      <h3>${esc(t.title)}</h3>
      <span class="go">לסדרה ${ICON.arrowL}</span>
      <div class="progress"><i></i></div>
    </div>
  </a>`;
}

const out = (rel, html) => { const f = path.join(dist, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, html); };

/* ---------- build ---------- */
rmSync(dist, { recursive: true, force: true });
cpSync(path.join(root, 'src', 'assets'), path.join(dist, 'assets'), { recursive: true });
if (existsSync(path.join(root, 'media', 'audio'))) cpSync(path.join(root, 'media', 'audio'), path.join(dist, 'audio'), { recursive: true });

// Home
const latest = videos.find((v) => !v.audio); // the hero plays a YouTube video
// "New lessons": newest first, with at most 2 audio recordings so a batch of uploads does not crowd out the videos.
let audioShown = 0;
const newest = videos.filter((v) => !v.audio || audioShown++ < 2).slice(0, 8);
out('index.html', layout({
  depth: 0, active: 'home',
  ld: [{ '@type': 'WebSite', '@id': SITE.url + '#site', name: SITE.name, alternateName: SITE.tagline, url: SITE.url, inLanguage: 'he', description: SITE.heroText, publisher: RABBI, image: SITE.url + 'assets/og-image.jpg' },
    { '@type': 'WebPage', '@id': SITE.url + '#page', url: SITE.url, name: SITE.name, isPartOf: { '@id': SITE.url + '#site' }, inLanguage: 'he',
      primaryImageOfPage: { '@type': 'ImageObject', url: SITE.url + 'assets/og-image.jpg', width: 1200, height: 630 } }, RABBI],
  body: (r) => `
<section class="hero">
  <div class="wrap">
    <div class="hero-text">
      <span class="eyebrow">${esc(SITE.name)}</span>
      <h1>${esc(SITE.heroTitle)} <em><img class="hero-avatar" src="${r}assets/rabbi-round.jpg" alt="" width="360" height="360"><span>${esc(SITE.heroTitleAccent)}</span></em></h1>
      <p class="hero-lead">${esc(SITE.heroText)}</p>
      ${SITE.schedule ? `<p class="hero-schedule">${ICON.clock}<span>${esc(SITE.schedule)}</span></p>` : ''}
      <form class="hero-search" action="${r}search/" method="get" role="search">
        <label class="sr-only" for="home-q">חיפוש שיעור</label>
        ${ICON.search}
        <input id="home-q" name="q" type="search" placeholder="חפשו שיעור, פרק או נושא…" autocomplete="off">
        <button class="btn btn-gold" type="submit">חיפוש</button>
      </form>
      <div class="hero-actions">
        <a class="btn btn-navy" href="#topics">${ICON.play}שיעורים</a>
        ${SITE.showAbout ? `<a class="btn btn-ghost" href="${r}about/">אודות הרב</a>` : ''}
        ${BOOKLETS.length ? `<a class="btn btn-ghost" href="${r}books/#booklets">קונטרסים</a>` : ''}
        ${BOOKS.length ? `<a class="btn btn-ghost" href="${r}books/">ספרים</a>` : ''}
        ${ARTICLES.length ? `<a class="btn btn-ghost" href="${r}articles/">מאמרים</a>` : ''}
      </div>
      <div class="hero-stats">
        <div><b>${videos.length.toLocaleString('he-IL')}</b><span>שיעורים</span></div>
        <div><b>${topics.length}</b><span>נושאים</span></div>
        <div><b>${fmtHours(totalSeconds)}</b><span>שעות לימוד</span></div>
      </div>
    </div>
    <div class="hero-latest"><div class="frame">
      <button class="lite-yt" data-vid="${latest.id}" data-title="${esc(latest.title)}" style="background-image:url('${esc(latest.thumb)}')" aria-label="הפעלת השיעור: ${esc(latest.title)}"><span class="play">${ICON.play}</span></button>
      <div class="meta">
        <span class="label">השיעור האחרון · ${fmtDate(latest.publishedAt)}</span>
        <h2><a href="${r}lesson/${latest.id}/">${esc(latest.title)}</a></h2>
      </div>
    </div></div>
  </div>
</section>

<section class="section continue" id="continue">
  <div class="wrap">
    <div class="section-head"><h2>המשך ללמוד</h2><p>השיעורים שהתחלת ועוד לא סיימת</p></div>
    <div class="lesson-grid"></div>
  </div>
</section>

<section class="section section-alt" id="topics">
  <div class="wrap">
    <div class="section-head"><h2>נושאי הלימוד</h2><p>כל סדרה מסודרת לפי סדר השיעורים, מההתחלה ועד הסוף</p></div>
    <div class="topic-grid">${topics.map((t) => topicCard(r, t)).join('')}</div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head"><h2>שיעורים חדשים</h2><p>השיעורים האחרונים שעלו</p></div>
    <div class="lesson-grid">${newest.map((v) => lessonCard(r, v)).join('')}</div>
    <div class="section-more"><a class="btn btn-navy" href="${r}search/">לכל השיעורים ${ICON.arrowL}</a></div>
  </div>
</section>

<section class="wrap">
  <div class="subscribe">
    <div><h2>שיעור חדש? <em>תדעו ראשונים</em></h2><p>הירשמו לערוץ היוטיוב וקבלו התראה על כל שיעור שעולה.</p></div>
    <a class="btn btn-gold" href="${esc(SITE.youtube)}" target="_blank" rel="noopener">${ICON.yt}הרשמה לערוץ</a>
  </div>
</section>`,
}));

// Topic pages
for (const t of topics) {
  const list = t.ids.map((id) => data.videos[id]).filter(Boolean);
  const secs = list.reduce((s, v) => s + v.duration, 0);
  out(`topic/${t.slug}/index.html`, layout({
    depth: 2, title: t.title, description: t.description || `${list.length} שיעורים בנושא ${t.title} – ${SITE.tagline}`,
    canonical: `topic/${t.slug}/`, active: 'topics',
    ld: crumbs(['נושאים', '#topics'], [t.title, `topic/${t.slug}/`]),
    body: (r) => `
<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a><span aria-hidden="true">›</span><a href="${r}#topics">נושאים</a></nav>
    <h1>${esc(t.title)}</h1>
    ${t.description ? `<p class="sub">${esc(firstPara(t.description))}</p>` : ''}
    <div class="topic-meta">
      <span class="pill">${ICON.list}${list.length} שיעורים</span>
      <span class="pill">${ICON.clock}${fmtLong(secs)}</span>
      <div class="topic-progress" data-vids="${t.ids.join(',')}"><span class="progress-text"></span><div class="track"><i></i></div></div>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="toolbar">
      <label class="search-box"><span class="sr-only">חיפוש בנושא</span>${ICON.search}<input id="topic-filter" type="search" placeholder="חיפוש בתוך ${esc(t.title)}…" autocomplete="off"></label>
      <span class="result-count" id="topic-count" aria-live="polite"></span>
    </div>
    <div class="lesson-grid" id="topic-lessons">${list.map((v, i) => lessonCard(r, v, { num: t.slug === MORE_TOPIC.slug ? null : i + 1, topic: t })).join('')}</div>
    <p class="empty" id="topic-empty">לא נמצאו שיעורים מתאימים.</p>
  </div>
</section>`,
  }));
}

// Lesson pages
const linkify = (text) => esc(text)
  .replace(/(https?:\/\/[^\s<]+[^\s<.,:;"')\]])/g, '<a href="$1" target="_blank" rel="noopener nofollow">$1</a>')
  .replace(/(^|[\s(])((?:\d{1,2}:)?\d{1,2}:\d{2})(?=[\s).,\-–]|$)/gm, (m, pre, ts) => {
    const secs = ts.split(':').reduce((a, n) => a * 60 + Number(n), 0);
    return `${pre}<button class="ts" data-t="${secs}" type="button">${ts}</button>`;
  });

for (const v of videos) {
  const vt = topicsOf(v.id);
  const main = vt[0];
  const idx = main ? main.ids.indexOf(v.id) : -1;
  const prev = idx > 0 ? data.videos[main.ids[idx - 1]] : null;
  const next = main && idx >= 0 && idx < main.ids.length - 1 ? data.videos[main.ids[idx + 1]] : null;
  const shareText = `${v.title} – ${SITE.name}\n${SITE.url}lesson/${v.id}/`;
  const lessonDesc = firstPara(v.description) || (v.audio ? `שיעור שמע${main ? ` מתוך ${main.title}` : ''} – ${SITE.rabbi}` : `${v.title} – ${SITE.tagline}`);
  const lessonUrl = `${SITE.url}lesson/${v.id}/`;
  const media = v.audio
    ? { '@type': 'AudioObject', name: v.title, description: lessonDesc, url: lessonUrl, inLanguage: 'he', author: RABBI, uploadDate: v.publishedAt,
        ...(v.local ? { contentUrl: `${SITE.url}audio/${v.audio}.m4a`, encodingFormat: 'audio/mp4' } : {}), ...(v.duration ? { duration: isoDur(v.duration) } : {}) }
    : { '@type': 'VideoObject', name: v.title, description: clip((v.description || '').replace(/\s+/g, ' ').trim(), 1000) || lessonDesc, url: lessonUrl,
        thumbnailUrl: [v.thumb], uploadDate: v.publishedAt, ...(v.duration ? { duration: isoDur(v.duration) } : {}),
        embedUrl: `https://www.youtube.com/embed/${v.id}`, inLanguage: 'he', author: RABBI };
  out(`lesson/${v.id}/index.html`, layout({
    depth: 2, title: v.title,
    description: lessonDesc,
    image: v.ogImage || v.thumb, canonical: `lesson/${v.id}/`,
    ld: [media, crumbs(...(main ? [[main.title, `topic/${main.slug}/`]] : []), [v.title, `lesson/${v.id}/`])],
    body: (r) => `
<section class="section" style="padding-top:36px">
  <div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר" style="color:var(--muted);margin-bottom:18px"><a href="${r}">ראשי</a><span aria-hidden="true">›</span>${main ? `<a href="${r}topic/${main.slug}/">${esc(main.title)}</a>` : `<a href="${r}search/">שיעורים</a>`}</nav>
    <div class="lesson-layout">
      <article>
        ${v.audio && v.local
          ? `<div class="player player-audio ap" id="player" data-vid="${v.id}" data-d="${v.duration}" data-audio="1" data-title="${esc(v.title)}" data-art="${esc(v.ogImage)}" data-series="${esc(main?.title || '')}">
          <div class="pa-art" style="background-image:url('${esc(v.thumb)}')"><span class="pa-kicker">${ICON.headphones}שיעור שמע</span></div>
          <audio preload="metadata" src="${r}audio/${esc(v.audio)}.m4a"></audio>
          <div class="ap-panel">
            <div class="ap-seek">
              <span class="ap-cur" dir="ltr">0:00</span>
              <input class="ap-range" type="range" min="0" max="${v.duration || 0}" step="1" value="0" aria-label="מיקום בשיעור">
              <span class="ap-dur" dir="ltr">${v.duration ? fmtDur(v.duration) : '--:--'}</span>
            </div>
            <div class="ap-controls">
              <button class="ap-speed" type="button" dir="ltr" aria-label="מהירות השמעה" title="מהירות השמעה">1×</button>
              <button class="ap-skip ap-back" type="button" aria-label="15 שניות אחורה">${ICON.back15}</button>
              <button class="ap-play" type="button" aria-label="השמעה">${ICON.play}${ICON.pause}</button>
              <button class="ap-skip ap-fwd" type="button" aria-label="15 שניות קדימה">${ICON.fwd15}</button>
              <a class="ap-dl" href="${r}audio/${esc(v.audio)}.m4a" download="${esc(v.title)}.m4a" aria-label="הורדת ההקלטה" title="הורדת ההקלטה">${ICON.download}</a>
            </div>
          </div>
        </div>`
          : v.audio
          ? `<div class="player player-audio" id="player" data-vid="${v.id}" data-d="${v.duration}" data-audio="1">
          <div class="pa-art" style="background-image:url('${esc(v.thumb)}')"></div>
          <div class="pa-box">
            <span class="pa-kicker">${ICON.headphones}שיעור שמע${v.duration ? ` · ${fmtLong(v.duration)}` : ''}</span>
            <iframe src="https://drive.google.com/file/d/${esc(v.audio)}/preview" title="השמעת השיעור: ${esc(v.title)}" allow="autoplay" loading="lazy"></iframe>
            <a class="pa-open" href="https://drive.google.com/file/d/${esc(v.audio)}/view" target="_blank" rel="noopener">הנגן לא נטען? לפתיחה ב-Google Drive</a>
          </div>
        </div>`
          : `<div class="player" id="player" data-vid="${v.id}" data-d="${v.duration}"><div id="player-frame"></div></div>`}
        <div class="resume-note" role="status"><span>עצרת באמצע השיעור, בדקה <b class="resume-time"></b>.</span><span><button class="resume-go" type="button">להמשיך מאותה נקודה</button> · <button class="resume-x" type="button">מההתחלה</button></span></div>
        <h1 class="lesson-title">${esc(v.title)}</h1>
        <div class="lesson-facts">
          ${v.audio ? `<span>${ICON.headphones}שיעור שמע</span>` : `<span>${ICON.cal}${fmtDate(v.publishedAt)}</span>`}
          ${v.duration ? `<span>${ICON.clock}${fmtLong(v.duration)}</span>` : ''}
          ${main && idx >= 0 && main.slug !== MORE_TOPIC.slug ? `<span>${ICON.list}שיעור ${idx + 1} מתוך ${main.ids.length}</span>` : ''}
          ${vt.map((t) => `<a class="chip" href="${r}topic/${t.slug}/">${esc(t.title)}</a>`).join('')}
        </div>
        <div class="lesson-actions">
          <button class="mark-done" type="button" aria-pressed="false"><span class="md-box">${ICON.check}</span><span class="md-text"><b>${v.audio ? 'סימון השיעור כנשמע' : 'סימון השיעור כנצפה'}</b><small></small></span></button>
          <a class="btn btn-wa" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener">${ICON.wa}שיתוף בוואטסאפ</a>
        </div>
        ${main && main.slug !== MORE_TOPIC.slug && (prev || next) ? `<nav class="prev-next" aria-label="ניווט בסדרה">
          ${prev ? `<a class="prev" href="${r}lesson/${prev.id}/"><small>→ השיעור הקודם</small><b>${esc(prev.title)}</b></a>` : '<span class="placeholder"></span>'}
          ${next ? `<a class="next" href="${r}lesson/${next.id}/"><small>השיעור הבא ←</small><b>${esc(next.title)}</b></a>` : '<span class="placeholder"></span>'}
        </nav>` : ''}
        ${v.description.trim() ? `<div class="description"><h2>על השיעור</h2>${linkify(v.description.trim())}</div>` : ''}
      </article>
      ${main ? `<aside class="series" aria-label="שיעורים בסדרה">
        <header><small>${main.slug === MORE_TOPIC.slug ? 'עוד שיעורים' : 'הסדרה'}</small><h3><a href="${r}topic/${main.slug}/">${esc(main.title)}</a></h3></header>
        <ol>${main.ids.map((id, i) => { const x = data.videos[id]; if (!x) return ''; return `<li data-vid="${id}"><a href="${r}lesson/${id}/"${id === v.id ? ' aria-current="true"' : ''}><span class="n">${i + 1}</span><span class="t" style="background-image:url('${esc(x.thumb.replace(/(maxres|sd|hq)default/, 'mqdefault'))}')"></span><span class="tt">${esc(x.title)}</span></a></li>`; }).join('')}</ol>
      </aside>` : ''}
    </div>
  </div>
</section>`,
  }));
}

// Search
out('search/index.html', layout({
  depth: 1, title: 'חיפוש באתר', canonical: 'search/', active: 'search',
  body: (r) => `
<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a></nav>
    <h1>חיפוש באתר</h1>
    <p class="sub">חפשו בשיעורים, במאמרים ובקונטרסים. בשיעורים אפשר גם לסנן לפי נושא.</p>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="toolbar">
      <label class="search-box"><span class="sr-only">מילות חיפוש</span>${ICON.search}<input id="q" type="search" placeholder="למשל: אהבת ישראל, חנוכה, פרק לב…" autocomplete="off" autofocus></label>
      <label><span class="sr-only">נושא</span><select id="topic"><option value="">כל הנושאים</option>${topics.map((t) => `<option value="${t.slug}">${esc(t.title)}</option>`).join('')}</select></label>
    </div>
    <div class="writings" id="writings" hidden><h2>במאמרים ובקונטרסים</h2><div class="writing-list" id="writing-list"></div><h2 class="writings-lessons">בשיעורים</h2></div>
    <p class="result-count" id="result-count" aria-live="polite" style="margin:-12px 0 20px"></p>
    <div class="lesson-grid" id="results"></div>
    <p class="empty" id="search-empty">לא נמצאו שיעורים. נסו מילה אחרת או הסירו את סינון הנושא.</p>
  </div>
</section>`,
}));

// Books
const fileSize = (f) => { try { const mb = statSync(path.join(root, 'src', 'assets', f)).size / 1048576; return ` <small class="dl-size" dir="ltr">${mb < 1 ? Math.max(1, Math.round(mb * 1024)) + ' KB' : mb.toFixed(1) + ' MB'}</small>`; } catch { return ''; } };
// A free-download card. subLine: show the subtitle as its own line under the title (booklets have long subtitles).
const dlCard = (r, d) => `<article class="dl-card" id="${d.slug}">
        ${d.cover
          ? `<a class="dl-cover" href="${r}assets/${d.file}" target="_blank" rel="noopener" data-read="${esc(d.title)}" data-file="${esc(d.downloadName || '')}" aria-label="PDF – קריאת ${esc(d.title)}"><img src="${r}assets/${d.cover}" alt="שער ${esc(d.title)}" loading="lazy"><span>PDF</span></a>`
          : `<div class="dl-icon">${ICON.book}<span>PDF</span></div>`}
        <div class="dl-body">
          <h3>${esc(d.title)}${d.subtitle && !d.subLine ? ` <em>${esc(d.subtitle)}</em>` : ''}</h3>
          ${d.subtitle && d.subLine ? `<p class="dl-sub">${esc(d.subtitle)}</p>` : ''}
          ${d.pages ? `<small class="dl-pages">${d.pages} עמודים</small>` : ''}
          ${d.text ? `<p>${esc(d.text)}</p>` : ''}
          <div class="dl-actions">
            <a class="btn btn-navy" href="${r}assets/${d.file}" download="${esc(d.downloadName || '')}">${ICON.download}הורדה${fileSize(d.file)}</a>
            <a class="btn btn-ghost" href="${r}assets/${d.file}" target="_blank" rel="noopener" data-read="${esc(d.title)}" data-file="${esc(d.downloadName || '')}">קריאה באתר</a>
          </div>
        </div>
      </article>`;
const telHref =(p) => 'tel:' + p.replace(/\D/g, '');
const waHref = (p) => 'https://wa.me/972' + p.replace(/\D/g, '').replace(/^0/, '');
if (BOOKS.length) out('books/index.html', layout({
  depth: 1, title: 'ספרים וקונטרסים', canonical: 'books/', active: 'books',
  ld: [crumbs(['ספרים וקונטרסים', 'books/']), ...BOOKS.map((b) => ({ '@type': 'Book', name: b.title, author: RABBI, inLanguage: 'he', image: SITE.url + 'assets/' + b.image, url: `${SITE.url}books/#${b.slug}` })),
    ...BOOKLETS.map((b) => ({ '@type': 'Book', name: b.title, alternativeHeadline: b.subtitle, author: RABBI, inLanguage: 'he', bookFormat: 'https://schema.org/EBook', image: SITE.url + 'assets/' + b.cover, url: `${SITE.url}books/#${b.slug}`, isAccessibleForFree: true }))],
  description: `ספרים וקונטרסים מאת ${SITE.rabbi}: ${[...BOOKS, ...BOOKLETS].map((b) => b.title).join(', ')}.`,
  image: SITE.url + 'assets/' + BOOKS[0].image,
  body: (r) => `
<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a></nav>
    <h1>ספרים וקונטרסים</h1>
    <p class="sub">ספרים וקונטרסים שיצאו לאור מאת ${esc(SITE.rabbi)}.</p>
  </div>
</section>
<section class="section">
  <div class="wrap books-list">
    ${BOOKS.map((b) => `<article class="book-item" id="${b.slug}">
      <a class="book-poster" href="${r}assets/${b.image}" target="_blank" rel="noopener" title="פתיחת המודעה בגודל מלא">
        <img src="${r}assets/${b.image}" alt="${esc(b.imageAlt || b.title)}" loading="lazy">
      </a>
      <div class="book-info">
        <h2>${esc(b.title)}${b.subtitle ? ` <em>${esc(b.subtitle)}</em>` : ''}</h2>
        ${b.intro ? `<p class="book-intro">${esc(b.intro)}</p>` : ''}
        ${(b.paras || []).map((p) => `<p class="book-para">${esc(p)}</p>`).join('')}
        ${b.pointsTitle ? `<h3 class="book-sub">${esc(b.pointsTitle)}</h3>` : ''}
        ${b.points?.length ? `<ul class="book-points">${b.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
        <div class="book-meta">
          ${b.price ? `<div><small>מחיר</small><b>${esc(b.price)}</b></div>` : ''}
          ${b.where ? `<div><small>היכן להשיג</small><b>${esc(b.where)}</b></div>` : ''}
        </div>
        ${b.phone ? `<div class="book-actions">
          <a class="btn btn-navy" href="${telHref(b.phone)}">${ICON.phone}לפרטים: ${esc(b.phone)}</a>
          <a class="btn btn-wa" href="${waHref(b.phone)}?text=${encodeURIComponent(`שלום, אשמח לפרטים על הספר "${b.title}"`)}" target="_blank" rel="noopener">${ICON.wa}הודעה בוואטסאפ</a>
        </div>` : ''}
        ${b.sellers?.length ? `<div class="book-sellers">
          <h3 class="book-sub">נקודות מכירה</h3>
          <ul>${b.sellers.map(([city, ph]) => `<li><span>${esc(city)}</span><a href="${telHref(ph)}" dir="ltr">${esc(ph.replace(/^(\d{3})(\d+)/, '$1-$2'))}</a></li>`).join('')}</ul>
        </div>` : ''}
      </div>
    </article>`).join('')}
  </div>
</section>
${DOWNLOADS.length ? `<section class="section section-alt" id="downloads">
  <div class="wrap">
    <div class="section-head"><h2>להורדה חינם</h2><p>קובצי PDF לקריאה, להדפסה ולשיתוף</p></div>
    <div class="downloads">${DOWNLOADS.map((d) => dlCard(r, d)).join('')}</div>
  </div>
</section>` : ''}
${BOOKLETS.length ? `<section class="section${DOWNLOADS.length ? '' : ' section-alt'}" id="booklets">
  <div class="wrap">
    <div class="section-head"><h2>קונטרסים להורדה</h2><p>קונטרסי הלכה למעשה בלשון קלה וברורה, חינם להורדה ולהדפסה</p></div>
    <div class="downloads">${BOOKLETS.map((d) => dlCard(r, { ...d, subLine: true })).join('')}</div>
  </div>
</section>` : ''}`,
}));

// About (hidden while SITE.showAbout is false)
if (SITE.showAbout) out('about/index.html', layout({
  depth: 1, title: `אודות ${SITE.rabbi}`, canonical: 'about/', active: 'about',
  description: `${SITE.rabbi}: ${ABOUT.lead} ${(ABOUT.roles || []).join(', ')}.`,
  image: ABOUT.photo ? SITE.url + 'assets/' + ABOUT.photo : undefined,
  ld: [{ '@type': 'ProfilePage', url: SITE.url + 'about/', inLanguage: 'he', mainEntity: { ...RABBI, description: ABOUT.lead, ...(ABOUT.roles ? { jobTitle: ABOUT.roles } : {}), ...(ABOUT.contact ? { email: ABOUT.contact.email, telephone: '+972' + ABOUT.contact.phone.replace(/^0/, '') } : {}), ...(ABOUT.photo ? { image: SITE.url + 'assets/' + ABOUT.photo } : {}) } }, crumbs([`אודות ${SITE.rabbi}`, 'about/'])],
  body: (r) => `
<section class="about-hero">
  <div class="wrap">
    <div class="about-hero-card${ABOUT.photo ? ' has-photo' : ''}">
      ${(() => {
        const ph = (ABOUT.photos?.length ? ABOUT.photos : ABOUT.photo ? [ABOUT.photo] : []).map((p) => (typeof p === 'string' ? { file: p } : p));
        if (!ph.length) return '';
        const many = ph.length > 1;
        return `<div class="about-photo${many ? ' about-gallery' : ''}"${many ? ` role="region" aria-roledescription="גלריה" aria-label="תמונות ${esc(SITE.rabbi)}"` : ''}>
        <div class="ag-track"${many ? ' tabindex="0" role="group" aria-label="התמונות, מעבר בחיצי המקלדת"' : ''}>${ph.map((p, i) => `<img src="${r}assets/${esc(p.file)}" alt="${esc(p.alt || SITE.rabbi)}"${p.pos ? ` style="object-position:${esc(p.pos)}"` : ''}${i ? ' loading="lazy"' : ''}>`).join('')}</div>
        ${many ? `<button class="ag-btn ag-prev" type="button" aria-label="לתמונה הקודמת"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
        <button class="ag-btn ag-next" type="button" aria-label="לתמונה הבאה"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>
        <div class="ag-dots">${ph.map((_, i) => `<button type="button" aria-label="תמונה ${i + 1}"${i ? '' : ' aria-current="true"'}></button>`).join('')}</div>` : ''}
      </div>`;
      })()}
      <div class="about-hero-text">
        <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a></nav>
        <small class="about-kicker">אודות</small>
        <h1>${esc(SITE.rabbi)}</h1>
        <p class="about-lead">${esc(ABOUT.lead)}</p>
        ${ABOUT.roles?.length ? `<ul class="about-roles">${ABOUT.roles.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${ABOUT.contact ? `<div class="about-contact"><p>${esc(ABOUT.contact.label)}</p><div class="about-contact-btns"><a class="btn btn-gold" href="tel:+972${ABOUT.contact.phone.replace(/^0/, '')}" dir="ltr">${ICON.phone}${ABOUT.contact.phone.replace(/^(\d{3})/, '$1-')}</a><a class="btn btn-wa" href="https://wa.me/972${ABOUT.contact.phone.replace(/^0/, '')}" target="_blank" rel="noopener">${ICON.wa}וואטסאפ</a><a class="btn btn-light" href="mailto:${esc(ABOUT.contact.email)}">${ICON.mail}${esc(ABOUT.contact.email)}</a></div></div>` : ''}
      </div>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap about-layout">
    <article class="about-prose">
      ${ABOUT.sections.map((s) => `<section>${s.title ? `<h2>${esc(s.title)}</h2>` : ''}${s.paras.map((p) => `<p>${esc(p)}</p>`).join('')}</section>`).join('')}
      ${ABOUT.closing ? `<blockquote class="about-closing"><p>${esc(ABOUT.closing)}</p></blockquote>` : ''}
      <div class="about-cta">
        <a class="btn btn-navy" href="${r}#topics">${ICON.play}לשיעורי הרב</a>
        ${BOOKS.length ? `<a class="btn btn-ghost" href="${r}books/">${ICON.book}ספרי הרב</a>` : ''}
      </div>
    </article>
    ${ABOUT.books?.length ? `<aside class="about-books" aria-labelledby="about-books-h">
      <h2 id="about-books-h">ספריו שיצאו לאור</h2>
      <ul>${ABOUT.books.map((b) => {
        const onPage = b.slug && BOOKS.some((x) => x.slug === b.slug);
        const free = b.slug && DOWNLOADS.some((x) => x.slug === b.slug);
        return `<li><h3>${onPage || free ? `<a href="${r}books/#${b.slug}">${esc(b.title)}</a>` : esc(b.title)}</h3><p>${esc(b.text)}</p>${free ? `<a class="about-free" href="${r}books/#${b.slug}">${ICON.download}להורדה חינם</a>` : ''}</li>`;
      }).join('')}</ul>
    </aside>` : ''}
  </div>
</section>`,
}));

// Articles: Word files → title, subtitle lines and body blocks (heading / paragraph / source line / quote).
function parseArticle({ slug, file, title: setTitle, subtitle: setSub }) {
  const { paras: all, footnotes } = readDocx(path.join(root, 'content', 'articles', file));
  const paras = all.filter((p) => !/^ב["״]ה$/.test(p.text));
  // The body size is the font size most of the text is set in.
  const bySize = {};
  for (const p of paras) bySize[p.size] = (bySize[p.size] || 0) + p.text.length;
  const body = Number(Object.entries(bySize).sort((a, b) => b[1] - a[1])[0][0]);
  const title = paras[0].text;
  // Subtitle lines: the short centred lines straight after the title.
  let i = 1;
  const subtitle = [];
  while (i < paras.length && paras[i].center && paras[i].text.length < 140) subtitle.push(paras[i++].text);
  const isQuote = (p) => p && (p.ind || p.center || (p.size > body && p.text.length > 60));
  const blocks = [];
  for (; i < paras.length; i++) {
    const p = paras[i], t = p.text;
    if (isQuote(p)) {
      const last = blocks[blocks.length - 1];
      if (last?.type === 'q') last.paras.push(t); else blocks.push({ type: 'q', paras: [t] });
    } else if (t.length <= 45 && isQuote(paras[i + 1]) && !/[:]$/.test(t) && /\(|[א-ת]{1,4}\s?[.:]?$/.test(t) && !(p.bold || p.size > body)) {
      blocks.push({ type: 'src', text: t.replace(/[.:]$/, '') }); // a reference line above a quote, e.g. "בבא מציעא פה."
    } else if (t.length <= 70 && !/[:.,;]$/.test(t) && (p.bold || p.size > body || !/[.?!]$/.test(t)) && i < paras.length - 1) {
      blocks.push({ type: 'h', text: t });
    } else {
      blocks.push({ type: 'p', text: t });
    }
  }
  const words = paras.reduce((n, p) => n + p.text.split(/\s+/).length, 0);
  const firstP = blocks.find((b) => b.type === 'p')?.text.replace(/\[\[fn:\d+\]\]/g, '') || '';
  const pdf = existsSync(path.join(root, 'src', 'assets', 'articles', slug + '.pdf')) ? `articles/${slug}.pdf` : '';
  const text = [...paras.map((p) => p.text), ...footnotes].join(' ').replace(/\[\[fn:\d+\]\]/g, '').replace(/\s+/g, ' ');
  return { slug, pdf, text, title: setTitle || title, subtitle: setSub || subtitle, blocks, footnotes, minutes: Math.max(1, Math.round(words / 180)), excerpt: clip(firstP, 260) };
}
const articles = ARTICLES.map(parseArticle);
const fnText = (s) => esc(s).replace(/\[\[fn:(\d+)\]\]/g, '<sup class="fn"><a href="#fn-$1" id="fnref-$1" aria-label="הערה $1">$1</a></sup>');
// Subtitle lines: statements show as a lead line, questions as a list with diamond markers.
const subLines = (a, cls) => {
  const leads = a.subtitle.filter((q) => !/\?$/.test(q)), qs = a.subtitle.filter((q) => /\?$/.test(q));
  return leads.map((l) => `<p class="${cls}-lead">${esc(l)}</p>`).join('') + (qs.length ? `<ul class="${cls}-sub">${qs.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>` : '');
};
const articleCard = (r, a) => `<a class="article-card" href="${r}articles/${a.slug}/">
      <span class="ac-kicker">${ICON.article}מאמר · ${a.minutes} דקות קריאה</span>
      <h2>${esc(a.title)}</h2>
      ${subLines(a, 'ac')}
      <p>${esc(a.excerpt)}</p>
      <span class="ac-more">להמשך קריאה ${ICON.arrowL}</span>
    </a>`;

if (articles.length) {
  out('articles/index.html', layout({
    depth: 1, title: 'מאמרים', canonical: 'articles/', active: 'articles',
    description: `מאמרי עיון בחסידות ובעבודת ה' מאת ${SITE.rabbi}: ${articles.map((a) => a.title).join(', ')}.`,
    ld: crumbs(['מאמרים', 'articles/']),
    body: (r) => `
<section class="page-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a></nav>
    <h1>מאמרים</h1>
    <p class="sub">מאמרי עיון בחסידות ובעבודת ה' מאת ${esc(SITE.rabbi)}.</p>
  </div>
</section>
<section class="section">
  <div class="wrap"><div class="article-grid">${articles.map((a) => articleCard(r, a)).join('')}</div></div>
</section>`,
  }));

  articles.forEach((a, n) => {
    const others = [...articles.slice(n + 1), ...articles.slice(0, n)].slice(0, 3);
    const url = `${SITE.url}articles/${a.slug}/`;
    out(`articles/${a.slug}/index.html`, layout({
      depth: 2, title: a.title, canonical: `articles/${a.slug}/`, active: 'articles',
      description: a.subtitle.join(' ') || a.excerpt,
      ld: [{ '@type': 'Article', headline: a.title, description: a.subtitle.join(' ') || a.excerpt, inLanguage: 'he', url, mainEntityOfPage: url,
        author: RABBI, publisher: { '@type': 'Organization', name: SITE.name, url: SITE.url }, image: [`${SITE.url}assets/og-image.jpg`] },
        crumbs(['מאמרים', 'articles/'], [a.title, `articles/${a.slug}/`])],
      body: (r) => `
<section class="page-head article-head">
  <div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a><span aria-hidden="true">›</span><a href="${r}articles/">מאמרים</a></nav>
    <span class="ah-kicker">${ICON.article}מאמר · ${esc(SITE.rabbi)} · ${a.minutes} דקות קריאה</span>
    <h1>${esc(a.title)}</h1>
    ${subLines(a, 'ah')}
    ${a.pdf ? `<div class="ah-actions"><a class="btn btn-outline" href="${r}assets/${a.pdf}" download="${esc(a.title)} - ${esc(SITE.rabbi)}.pdf">${ICON.download}הורדת המאמר (PDF)</a></div>` : ''}
  </div>
</section>
<section class="section article-section">
  <div class="wrap">
    <article class="article-body">
      ${a.blocks.map((b) => b.type === 'h' ? `<h2>${fnText(b.text)}</h2>`
        : b.type === 'src' ? `<p class="src">${fnText(b.text)}</p>`
        : b.type === 'q' ? `<blockquote>${b.paras.map((t) => `<p>${fnText(t)}</p>`).join('')}</blockquote>`
        : `<p>${fnText(b.text)}</p>`).join('\n      ')}
      ${a.footnotes.length ? `<aside class="footnotes" aria-label="הערות"><h2>הערות</h2><ol>${a.footnotes.map((t, k) => `<li id="fn-${k + 1}">${esc(t)} <a href="#fnref-${k + 1}" aria-label="חזרה לטקסט">↩</a></li>`).join('')}</ol></aside>` : ''}
      <div class="article-actions">
        ${a.pdf ? `<a class="btn btn-navy" href="${r}assets/${a.pdf}" download="${esc(a.title)} - ${esc(SITE.rabbi)}.pdf">${ICON.download}הורדת המאמר (PDF)</a>` : ''}
        <a class="btn btn-wa" href="https://wa.me/?text=${encodeURIComponent(`${a.title} – ${SITE.rabbi}\n${url}`)}" target="_blank" rel="noopener">${ICON.wa}שיתוף בוואטסאפ</a>
        <a class="btn btn-ghost" href="${r}articles/">→ לכל המאמרים</a>
      </div>
    </article>
  </div>
</section>
${others.length ? `<section class="section section-alt">
  <div class="wrap">
    <div class="section-head"><h2>עוד מאמרים</h2></div>
    <div class="article-grid">${others.map((o) => articleCard(r, o)).join('')}</div>
  </div>
</section>` : ''}`,
    }));
  });
}

// Accessibility statement (linked from the accessibility button and the footer of every page).
// Update the date and the known limitations whenever accessibility changes.
out('accessibility/index.html', layout({
  depth: 1, title: 'הצהרת נגישות', canonical: 'accessibility/',
  description: `הצהרת הנגישות של אתר ${SITE.name}: מה הונגש, מה עדיין מוגבל ואיך פונים אלינו.`,
  body: (r) => `<section class="page-head"><div class="wrap">
    <nav class="crumbs" aria-label="מיקום באתר"><a href="${r}">ראשי</a></nav>
    <h1>הצהרת נגישות</h1>
  </div></section>
  <section class="section"><div class="wrap statement">
    <p>חשוב לנו שכל אדם יוכל ללמוד באתר, גם אנשים עם מוגבלות. ההצהרה עודכנה לאחרונה ב-27 בדצמבר 2026.</p>
    <h2>כפתור הנגישות</h2>
    <p>בראש כל עמוד, ליד כפתור המצב הכהה, יש כפתור נגישות. אפשר להגדיל בו את הטקסט, להפעיל ניגודיות גבוהה, להדגיש קישורים ולעצור אנימציות. הבחירה נשמרת בדפדפן שלכם.</p>
    <h2>מה הונגש באתר</h2>
    <ul>
      <li>אפשר לנווט באתר ולהפעיל אותו מהמקלדת, ולדלג ישר לתוכן העמוד.</li>
      <li>לעמודים יש מבנה של כותרות ואזורים, ולתמונות ולכפתורים יש תיאור בטקסט.</li>
      <li>את המאמרים אפשר לקרוא כטקסט רגיל בעמוד, ולא רק כקובץ PDF.</li>
      <li>האתר מתאים לטלפון, לטאבלט ולמחשב.</li>
    </ul>
    <h2>רמת הנגישות</h2>
    <p>האתר נבנה לפי הנחיות WCAG לרמה AA, שעליהן מבוסס התקן הישראלי ת"י 5568, ועומד בהן באופן חלקי. חלק מהצבעים בעיצוב הרגיל חלשים מהנדרש, ולכן יש באתר מצב "ניגודיות גבוהה".</p>
    <p>בדקנו את האתר בכלי בדיקה אוטומטי ובשימוש במקלדת, בדפדפן מסוג כרום. עדיין לא בדקנו אותו עם תוכנת הקראה.</p>
    <h2>מה עדיין מוגבל</h2>
    <ul>
      <li>הקבצים "המדריך המקוצר לאבל" ו"פסקי נדה" (תדפיס) אינם מונגשים לתוכנות הקראה.</li>
      <li>שאר קובצי ה-PDF לא נבדקו במלואם.</li>
      <li>לשיעורים המוקלטים לא הוספנו כתוביות או תמלול.</li>
      <li>נגן הסרטונים שייך ליוטיוב, והנגישות שלו תלויה בהם.</li>
    </ul>
    <h2>נתקלתם בבעיה?</h2>
    <p>כתבו לנו ל-<a href="mailto:${esc(SITE.creditEmail)}" dir="ltr">${esc(SITE.creditEmail)}</a>. כדאי לציין באיזה עמוד הייתם, מה ניסיתם לעשות ובאיזה מכשיר או תוכנת הקראה השתמשתם. אפשר גם לבקש תוכן מסוים בצורה נגישה.</p>
  </div></section>`,
}));

// 404
out('404.html', layout({
  depth: 0, absolute: true, title: 'הדף לא נמצא',
  body: (r) => `<section class="section"><div class="wrap" style="text-align:center"><h1 style="color:var(--navy);font-size:2.4rem">הדף לא נמצא</h1><p style="color:var(--muted)">ייתכן שהשיעור הוסר או שהקישור שגוי.</p><p><a class="btn btn-navy" href="${r}">לדף הבית</a></p></div></section>`,
}));

// Search index for articles and booklets (search page only; articles with their full text)
out('assets/writings.json', JSON.stringify([
  ...articles.map((a) => ({ k: 'a', u: `articles/${a.slug}/`, t: a.title, s: a.subtitle.join(' '), x: a.text })),
  ...BOOKLETS.map((b) => ({ k: 'k', u: `books/#${b.slug}`, t: b.title, s: b.subtitle || '', x: '' })),
]));

// Search index for the browser (search page + "continue learning")
out('assets/index.json', JSON.stringify({
  topics: topicTitles,
  videos: videos.map((v) => ({ id: v.id, t: v.title, d: clip(v.description.replace(/\s+/g, ' '), 300), p: topicsOf(v.id).map((t) => t.slug), du: v.duration, dt: v.audio ? '' : fmtDate(v.publishedAt), th: v.thumb.replace(/maxresdefault|sddefault/, 'hqdefault'), ...(v.audio ? { a: 1 } : {}) })),
}));

// Sitemap
// lastmod = the date of the newest lesson a page shows, so Google re-crawls pages that gained lessons first.
const day = (iso) => (iso || '').slice(0, 10);
const newestDay = (list) => list.reduce((m, v) => (day(v?.publishedAt) > m ? day(v.publishedAt) : m), '');
const siteDay = newestDay(videos);
const urls = [['', siteDay], ['search/', siteDay], ['accessibility/', ''], ...(BOOKS.length ? [['books/', '']] : []), ...(SITE.showAbout ? [['about/', '']] : []),
  ...(articles.length ? [['articles/', ''], ...articles.map((a) => [`articles/${a.slug}/`, ''])] : []),
  ...topics.map((t) => [`topic/${t.slug}/`, newestDay(t.ids.map((id) => data.videos[id]))]), ...videos.map((v) => [`lesson/${v.id}/`, day(v.publishedAt)])];
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${SITE.url}${u}</loc>${/^\d{4}-\d\d-\d\d$/.test(d) ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>`);
out('.nojekyll', '');
// Google Search Console ownership check (must stay)
out('google87d9bee9e1910b81.html', 'google-site-verification: google87d9bee9e1910b81.html');

console.log(`נבנו ${videos.length} דפי שיעור, ${topics.length} נושאים, דף בית, חיפוש${SITE.showAbout ? ' ואודות' : ''} → dist/`);
