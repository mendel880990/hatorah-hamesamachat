// Client-side behaviour: menu, lazy players, learning progress, search and resume.
(() => {
  const ROOT = document.body.dataset.root || './';
  const KEY = 'tm-progress-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- progress store (kept only in this browser) ---------- */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let store = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
  const entry = (id) => store[id] || null;
  const pct = (id) => { const e = entry(id); if (!e) return 0; if (e.done) return 100; return e.d ? Math.min(99, Math.round((e.t / e.d) * 100)) : 0; };
  const isDone = (id) => !!entry(id)?.done;

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDur = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const norm = (s) => String(s || '').replace(/[֑-ׇ]/g, '').replace(/["'״׳`]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  /* ---------- forgiving search ----------
     Each query word is matched against the words of every lesson at three levels:
     3 = exact (also inside a longer word, e.g. "תניא" in "בתניא"),
     2 = same letters without ו/י (full vs. defective spelling: "שעור" / "שיעור"),
     1 = close spelling: one wrong, missing, extra or swapped letter (two for long words).
     Only if no lesson matches every word at level 2+ are the close (level 1) matches shown,
     and only if none match every word at all are lessons matching some of the words shown. */
  const FINAL = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  const fold = (s) => norm(s).replace(/[ךםןףץ]/g, (c) => FINAL[c]);
  const tokenize = (s) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const skel = (t) => { const s = t.replace(/[וי]/g, ''); return s.length >= 2 ? s : t; };
  const PREFIX = /^[ובהלמשכ]{1,2}(?=..)/;
  function dist(a, b, max) { // edit distance with swaps, gives up above max
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c.push(v); if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p; p = c;
    }
    return p[b.length];
  }
  function wordLevel(w, t) {
    if (t.includes(w)) return 3;
    const sw = skel(w), st = skel(t);
    if (sw.length >= 2 && st.includes(sw)) return 2;
    if (w.length < 3) return 0;
    const max = w.length >= 6 ? 2 : 1;
    const forms = [t, t.replace(PREFIX, '')];
    if (w.length >= 4) forms.push(...forms.map((f) => f.slice(0, w.length)));
    // closer spelling scores a little higher; very short words are not compared loosely
    let best = max + 1;
    forms.forEach((f) => {
      if (f.length >= 3) best = Math.min(best, dist(w, f, max));
      const sf = skel(f);
      if (sf.length >= 3 && sw.length >= 3) best = Math.min(best, dist(sw, sf, max) + 0.5);
    });
    return best <= max ? 1 + (max - best) * 0.3 : 0;
  }
  // docs: [{ title, text }] → search(query) gives { ids (best first), level: 'exact'|'close'|'partial'|'', words (matched words, for highlighting) }
  function makeSearch(docs) {
    const vocab = new Map(); // word → [[doc index, in title?]]
    docs.forEach((d, i) => {
      const inTitle = new Set(tokenize(d.title));
      new Set([...inTitle, ...tokenize(d.text)]).forEach((t) => {
        if (!vocab.has(t)) vocab.set(t, []);
        vocab.get(t).push([i, inTitle.has(t)]);
      });
    });
    const cache = new Map();
    const hits = (w) => {
      if (!cache.has(w)) { const m = new Map(); for (const t of vocab.keys()) { const l = wordLevel(w, t); if (l) m.set(t, l); } cache.set(w, m); }
      return cache.get(w);
    };
    return (query) => {
      const words = [...new Set(tokenize(query))];
      if (!words.length) return { ids: null, level: '', words: new Set() };
      const per = words.map((w) => { // doc → best level for this word
        const best = new Map();
        hits(w).forEach((l, t) => vocab.get(t).forEach(([i, inT]) => {
          const s = l + (inT ? 0.5 : 0); // title words count a bit more
          const b = best.get(i);
          if (!b || l > b.l || (l === b.l && s > b.s)) best.set(i, { l, s });
        }));
        return best;
      });
      const pick = (minLevel, needAll) => {
        const score = new Map();
        docs.forEach((_, i) => {
          let sum = 0, n = 0;
          per.forEach((b) => { const x = b.get(i); if (x && x.l >= minLevel) { sum += x.s; n++; } });
          if (needAll ? n === words.length : n > 0) score.set(i, n * 10 + sum);
        });
        return [...score.keys()].sort((a, b) => score.get(b) - score.get(a) || a - b);
      };
      const wordsAt = (minLevel) => new Set(words.flatMap((w) => [...hits(w)].filter(([, l]) => l >= minLevel).map(([t]) => t)));
      let ids = pick(2, true);
      if (ids.length) return { ids, level: 'exact', words: wordsAt(2) };
      ids = pick(1, true);
      if (ids.length) return { ids, level: 'close', words: wordsAt(1) };
      ids = pick(1, false);
      return { ids, level: ids.length ? 'partial' : '', words: wordsAt(1) };
    };
  }
  // wrap the matched words of a title in <mark>
  const highlight = (s, words) => String(s).split(/(\s+)/).map((part) =>
    tokenize(part).some((t) => words.has(t)) ? `<mark>${esc(part)}</mark>` : esc(part)).join('');

  const ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
    headphones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/></svg>',
  };
  let indexPromise;
  const getIndex = () => (indexPromise ||= fetch(ROOT + 'assets/index.json').then((r) => r.json()));

  function cardHTML(v, topics, opts = {}) {
    const topic = topics[v.p?.[0]];
    return `<a class="lesson-card" href="${ROOT}lesson/${v.id}/" data-vid="${v.id}" data-d="${v.du}">
      <div class="thumb" style="background-image:url('${esc(v.th)}')">
        ${opts.num ? `<span class="num">${opts.num}</span>` : ''}
        <span class="seen">${ICON.check}${v.a ? 'הושלם' : 'נצפה'}</span>
        ${v.du ? `<span class="dur">${v.a ? ICON.headphones : ''}${fmtDur(v.du)}</span>` : ''}
      </div>
      <div class="bar"><i></i></div>
      <div class="body">
        ${topic ? `<span class="topic-tag">${esc(topic)}</span>` : ''}
        <h3>${opts.hl ? opts.hl(v.t) : esc(v.t)}</h3>
        <div class="foot"><span class="date">${v.a ? 'שיעור שמע' : esc(v.dt)}</span><span class="watch">${v.a ? 'להאזנה' : 'לצפייה'} ${ICON.play}</span></div>
      </div>
    </a>`;
  }

  function decorate(scope = document) {
    $$('.lesson-card[data-vid]', scope).forEach((c) => {
      const p = pct(c.dataset.vid);
      c.classList.toggle('is-done', p === 100);
      c.classList.toggle('has-progress', p > 0 && p < 100);
      const bar = $('.bar i', c); if (bar) bar.style.width = p + '%';
    });
    $$('[data-vids]', scope).forEach((el) => {
      const ids = el.dataset.vids.split(',').filter(Boolean);
      const done = ids.filter(isDone).length;
      const started = ids.some((id) => entry(id));
      const p = ids.length ? Math.round((done / ids.length) * 100) : 0;
      el.classList.toggle('has-progress', started);
      el.classList.toggle('show', started);
      const bar = $('i', el.querySelector('.progress, .track') || el); if (bar) bar.style.width = p + '%';
      const txt = $('.progress-text', el); if (txt) txt.textContent = `השלמת ${done} מתוך ${ids.length} שיעורים`;
    });
    $$('.series li[data-vid]', scope).forEach((li) => li.classList.toggle('is-done', isDone(li.dataset.vid)));
  }

  /* ---------- light / dark mode (remembered in this browser) ---------- */
  $('.theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tm-theme', next); } catch {}
    $('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#111b2b' : '#faf6ee');
  });

  /* ---------- mobile menu ---------- */
  const toggle = $('.nav-toggle'), nav = $('.main-nav');
  toggle?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });

  /* ---------- lazy YouTube players (load only on click) ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.lite-yt');
    if (!btn) return;
    btn.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${btn.dataset.vid}?autoplay=1&rel=0&hl=he" title="${esc(btn.dataset.title || '')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  });

  /* ---------- continue learning (home) ---------- */
  const cont = $('#continue');
  if (cont) {
    const recent = Object.entries(store).filter(([, e]) => !e.done && e.t > 20).sort((a, b) => b[1].ts - a[1].ts).slice(0, 4);
    if (recent.length) getIndex().then(({ videos, topics }) => {
      const list = recent.map(([id]) => videos.find((v) => v.id === id)).filter(Boolean);
      if (!list.length) return;
      $('.lesson-grid', cont).innerHTML = list.map((v) => cardHTML(v, topics)).join('');
      cont.classList.add('show');
      decorate(cont);
    });
  }

  /* ---------- filter inside a topic ---------- */
  const tf = $('#topic-filter');
  if (tf) {
    const cards = $$('#topic-lessons .lesson-card');
    const count = $('#topic-count'), empty = $('#topic-empty');
    const search = makeSearch(cards.map((c) => ({ title: $('h3', c)?.textContent || '', text: c.dataset.search || '' })));
    tf.addEventListener('input', () => {
      const { ids, level } = search(tf.value);
      const keep = ids && new Set(ids);
      cards.forEach((c, i) => { c.hidden = !!keep && !keep.has(i); });
      const n = keep ? keep.size : cards.length;
      count.textContent = !ids ? '' : level === 'exact' ? `${n} שיעורים נמצאו`
        : n ? `לא נמצאה התאמה מדויקת – ${n} שיעורים קרובים` : '';
      empty.classList.toggle('show', n === 0);
    });
  }

  /* ---------- site search ---------- */
  const q = $('#q');
  if (q) {
    const sel = $('#topic'), out = $('#results'), count = $('#result-count'), empty = $('#search-empty');
    const params = new URLSearchParams(location.search);
    q.value = params.get('q') || '';
    if (params.get('t')) sel.value = params.get('t');
    getIndex().then(({ videos, topics }) => {
      const search = makeSearch(videos.map((v) => ({ title: v.t, text: v.d + ' ' + v.p.map((p) => topics[p]).join(' ') })));
      const run = () => {
        const t = sel.value;
        const { ids, level, words } = search(q.value);
        const res = (ids ? ids.map((i) => videos[i]) : videos).filter((v) => !t || v.p.includes(t));
        const shown = res.slice(0, 60);
        const hl = ids ? (s) => highlight(s, words) : null;
        out.innerHTML = shown.map((v) => cardHTML(v, topics, { hl })).join('');
        const more = res.length > shown.length ? ` (מוצגים ${shown.length} ${ids ? 'הראשונים' : 'האחרונים'})` : '';
        count.textContent = !ids && !t ? `כל השיעורים: ${res.length}${more}`
          : !res.length ? ''
          : level === 'exact' || !ids ? `${res.length} שיעורים נמצאו${more}`
          : `לא נמצאה התאמה מדויקת – הנה ${res.length} שיעורים ${level === 'close' ? 'בכתיב קרוב' : 'שמתאימים לחלק מהמילים'}${more}`;
        empty.classList.toggle('show', res.length === 0);
        decorate(out);
        const u = new URL(location.href);
        q.value ? u.searchParams.set('q', q.value) : u.searchParams.delete('q');
        t ? u.searchParams.set('t', t) : u.searchParams.delete('t');
        history.replaceState(null, '', u);
      };
      let timer;
      q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 120); });
      sel.addEventListener('change', run);
      run();
    });
  }

  /* ---------- lesson page: player, resume, mark done, share ---------- */
  const playerEl = $('#player');
  if (playerEl) {
    const vid = playerEl.dataset.vid;
    const dur = Number(playerEl.dataset.d) || 0;
    const audio = !!playerEl.dataset.audio; // Google Drive recording: no YouTube player, only manual marking
    const doneBtn = $('.mark-done');
    const note = $('.resume-note');
    let player;

    const setDoneUI = () => {
      const d = isDone(vid);
      doneBtn?.setAttribute('aria-pressed', d);
      if (doneBtn) {
        $('b', doneBtn).textContent = audio
          ? (d ? 'שמעת את השיעור הזה' : 'סימון השיעור כנשמע')
          : (d ? 'צפית בשיעור הזה' : 'סימון השיעור כנצפה');
        $('small', doneBtn).textContent = d ? 'לחיצה נוספת תבטל את הסימון' : '';
      }
      decorate();
    };
    const record = (t, d, done) => {
      const e = store[vid] || {};
      store[vid] = { t: Math.round(t), d: Math.round(d || e.d || dur), done: done ?? e.done ?? false, ts: Date.now() };
      save();
    };

    doneBtn?.addEventListener('click', () => {
      const d = !isDone(vid);
      record(d ? (entry(vid)?.d || dur) : 0, null, d);
      setDoneUI();
    });

    const saved = entry(vid);
    const resumeAt = saved && !saved.done && saved.t > 30 ? saved.t : 0;

    if (!audio) {
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('player-frame', {
        videoId: vid,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { rel: 0, hl: 'he', playsinline: 1, modestbranding: 1 },
        events: {
          onReady: () => {
            if (resumeAt && note) {
              $('.resume-time', note).textContent = fmtDur(resumeAt);
              note.classList.add('show');
            }
          },
          onStateChange: (ev) => {
            if (ev.data === YT.PlayerState.PLAYING) note?.classList.remove('show');
            if (ev.data === YT.PlayerState.ENDED) { record(player.getDuration(), player.getDuration(), true); setDoneUI(); }
          },
        },
      });
      setInterval(() => {
        if (!player?.getPlayerState || player.getPlayerState() !== YT.PlayerState.PLAYING) return;
        const t = player.getCurrentTime(), d = player.getDuration();
        const finished = d && t / d > 0.9;
        record(t, d, finished || isDone(vid));
        if (finished) setDoneUI();
      }, 5000);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);

    $('.resume-go', note || document)?.addEventListener('click', () => { player?.seekTo(resumeAt, true); player?.playVideo(); note.classList.remove('show'); });
    $('.resume-x', note || document)?.addEventListener('click', () => note.classList.remove('show'));

    document.addEventListener('click', (e) => {
      const ts = e.target.closest('.ts');
      if (!ts || !player?.seekTo) return;
      player.seekTo(Number(ts.dataset.t), true); player.playVideo();
      playerEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    }

    setDoneUI();
  }

  decorate();
})();
