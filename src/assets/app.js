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
  $('.theme-switch')?.addEventListener('click', () => {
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
    const wBox = $('#writings'), wList = $('#writing-list');
    const getWritings = wBox ? fetch(ROOT + 'assets/writings.json').then((r) => r.json()).catch(() => []) : Promise.resolve([]);
    // a short piece of the article around the first word that matched, with the words marked
    const snippet = (text, words) => {
      if (!text) return '';
      const re = /[\p{L}\p{N}"'״׳]+/gu;
      let m;
      while ((m = re.exec(text))) {
        if (tokenize(m[0]).some((t) => words.has(t))) {
          let a = Math.max(0, m.index - 90), b = Math.min(text.length, m.index + 150);
          if (a > 0) a = text.indexOf(' ', a) + 1;
          if (b < text.length) b = text.lastIndexOf(' ', b);
          return (a > 0 ? '…' : '') + highlight(text.slice(a, b), words).replace(/^…?/, '') + (b < text.length ? '…' : '');
        }
      }
      return '';
    };
    Promise.all([getIndex(), getWritings]).then(([{ videos, topics }, writings]) => {
      const search = makeSearch(videos.map((v) => ({ title: v.t, text: v.d + ' ' + v.p.map((p) => topics[p]).join(' ') })));
      // Articles are long, so here every word must really appear (also inside a longer word), no loose spelling.
      const wDocs = writings.map((w) => ({ head: tokenize(w.t + ' ' + w.s), body: tokenize(w.x) }));
      const wSearch = (query) => {
        const qs = [...new Set(tokenize(query))];
        const words = new Set(), found = [];
        wDocs.forEach((d, i) => {
          let score = 0;
          for (const w of qs) {
            const h = d.head.filter((t) => t.includes(w)), b = d.body.filter((t) => t.includes(w));
            if (!h.length && !b.length) return;
            score += h.length * 100 + b.length;
            [...h, ...b].forEach((t) => words.add(t));
          }
          if (qs.length) found.push([i, score]);
        });
        return { ids: found.sort((a, b) => b[1] - a[1]).map(([i]) => i), words };
      };
      const run = () => {
        const t = sel.value;
        if (wBox) {
          const w = q.value && !t ? wSearch(q.value) : { ids: null };
          const found = w.ids ? w.ids.slice(0, 12).map((i) => writings[i]) : [];
          wBox.hidden = !found.length;
          wList.innerHTML = found.map((d) => `<a class="writing" href="${ROOT}${d.u}">
            <span class="w-kind">${d.k === 'a' ? 'מאמר' : 'קונטרס'}</span>
            <b>${highlight(d.t, w.words)}</b>
            ${d.s ? `<span class="w-sub">${esc(d.s)}</span>` : ''}
            ${d.x ? `<span class="w-snip">${snippet(d.x, w.words)}</span>` : ''}
          </a>`).join('');
        }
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
    const audio = !!playerEl.dataset.audio; // audio lesson: our own player below (or the Drive player while it is being prepared)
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

    /* our own audio player (recordings stored on the site) */
    const au = $('audio', playerEl);
    if (au) {
      const range = $('.ap-range', playerEl), cur = $('.ap-cur', playerEl), total = $('.ap-dur', playerEl);
      const playBtn = $('.ap-play', playerEl), speedBtn = $('.ap-speed', playerEl);
      const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.75];
      let speed = 1;
      try { speed = Number(localStorage.getItem('tm-speed')) || 1; } catch {}
      if (!SPEEDS.includes(speed)) speed = 1;
      const fmtSpeed = (s) => String(s).replace(/^0\./, '.') + '×';
      const setSpeed = (s) => { speed = s; au.playbackRate = s; speedBtn.textContent = fmtSpeed(s); speedBtn.setAttribute('aria-label', 'מהירות השמעה ' + fmtSpeed(s)); try { localStorage.setItem('tm-speed', s); } catch {} };
      setSpeed(speed);
      const dur = () => (isFinite(au.duration) && au.duration) || Number(playerEl.dataset.d) || 0;
      const paint = () => {
        const d = dur(); if (d && range.max != Math.floor(d)) range.max = Math.floor(d);
        if (!range.matches(':active')) range.value = Math.floor(au.currentTime);
        cur.textContent = fmtDur(au.currentTime);
        total.textContent = d ? fmtDur(d) : '--:--';
        range.style.setProperty('--p', (d ? (au.currentTime / d) * 100 : 0) + '%');
      };
      const toggle = () => (au.paused ? au.play() : au.pause());
      playBtn.addEventListener('click', toggle);
      $('.ap-back', playerEl).addEventListener('click', () => { au.currentTime = Math.max(0, au.currentTime - 15); paint(); });
      $('.ap-fwd', playerEl).addEventListener('click', () => { au.currentTime = Math.min(dur(), au.currentTime + 15); paint(); });
      speedBtn.addEventListener('click', () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]));
      range.addEventListener('input', () => { au.currentTime = Number(range.value); paint(); });
      au.addEventListener('loadedmetadata', () => { au.playbackRate = speed; paint(); });
      au.addEventListener('timeupdate', paint);
      au.addEventListener('play', () => { playerEl.classList.add('playing'); playBtn.setAttribute('aria-label', 'השהיה'); note?.classList.remove('show'); });
      au.addEventListener('pause', () => {
        playerEl.classList.remove('playing'); playBtn.setAttribute('aria-label', 'השמעה');
        if (au.currentTime > 5 && !au.ended) record(au.currentTime, dur(), isDone(vid));
      });
      au.addEventListener('ended', () => { record(dur(), dur(), true); setDoneUI(); });
      setInterval(() => {
        if (au.paused) return;
        const t = au.currentTime, d = dur();
        const finished = d && t / d > 0.9;
        record(t, d, finished || isDone(vid));
        if (finished) setDoneUI();
      }, 5000);
      if (resumeAt && note) { $('.resume-time', note).textContent = fmtDur(resumeAt); note.classList.add('show'); }
      $('.resume-go', note || document)?.addEventListener('click', () => { au.currentTime = resumeAt; au.play(); note.classList.remove('show'); });
      $('.resume-x', note || document)?.addEventListener('click', () => note.classList.remove('show'));
      // Lock screen / headphone controls
      if ('mediaSession' in navigator) {
        const ds = playerEl.dataset;
        navigator.mediaSession.metadata = new MediaMetadata({ title: ds.title, artist: 'הרב גל מיכאלי', album: ds.series || '', artwork: ds.art ? [{ src: ds.art, sizes: '1280x720', type: 'image/jpeg' }] : [] });
        const on = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
        on('play', () => au.play()); on('pause', () => au.pause());
        on('seekbackward', () => { au.currentTime = Math.max(0, au.currentTime - 15); });
        on('seekforward', () => { au.currentTime = Math.min(dur(), au.currentTime + 15); });
        on('seekto', (e) => { au.currentTime = e.seekTime; });
      }
      paint();
    }

    setDoneUI();
  }

  decorate();

  /* ---------- reveal on scroll + counting numbers ---------- */
  // Keep this list in step with the .rv-on rule in style.css.
  const RV = '.section-head, .section-more, .topic-card, .lesson-card, .subscribe, .hero-text > *, .hero-latest, .page-head .wrap > *, '
    + '.book-item, .dl-card, .about-hero-card, .about-prose > section, .about-closing, .about-cta, .about-books, '
    + '.lesson-title, .lesson-facts, .lesson-actions, .prev-next, .description, .series, .article-card, .article-body > *';
  const html = document.documentElement;
  if (html.classList.contains('rv-on')) {
    window.__rv = true;
    const countUp = (b, wait) => {
      const target = Number(b.dataset.target ||= b.textContent.replace(/D/g, ''));
      if (!target) return;
      const run = ++b.dataset.run || (b.dataset.run = 1); // a newer count replaces an older one
      b.dataset.run = run;
      b.textContent = '0';
      setTimeout(() => requestAnimationFrame((t0) => {
        const step = (now) => {
          if (Number(b.dataset.run) !== run) return;
          const k = Math.min(1, (now - t0) / 1400), eased = 1 - Math.pow(1 - k, 3);
          b.textContent = Math.round(target * eased).toLocaleString('he-IL');
          if (k < 1) requestAnimationFrame(step);
        };
        step(t0);
      }), wait);
    };
    // Shows a block as it scrolls into view...
    const showIO = new IntersectionObserver((entries) => {
      let i = 0;
      for (const e of entries) {
        const el = e.target;
        if (!e.isIntersecting || el.classList.contains('shown')) continue;
        const delay = Math.min(i++ * 80, 480); // blocks that appear together follow one another
        clearTimeout(el._rvTimer);
        el.classList.remove('rv-done');
        el.style.transitionDelay = delay + 'ms';
        el.classList.add('shown');
        $$('.hero-stats b', el).forEach((b) => countUp(b, delay + 200));
        // When done, hand the element back to its own hover transitions.
        el._rvTimer = setTimeout(() => { el.classList.add('rv-done'); el.style.transitionDelay = ''; }, delay + 900);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    // ...and hides it again once it is fully off screen, so it is revealed anew every time (up or down).
    const hideIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target;
        if (e.isIntersecting || !el.classList.contains('shown')) continue;
        clearTimeout(el._rvTimer);
        el.classList.remove('rv-done', 'shown');
        el.style.transitionDelay = '';
        $$('.hero-stats b', el).forEach((b) => { b.dataset.run = Number(b.dataset.run || 0) + 1; b.textContent = Number(b.dataset.target || 0).toLocaleString('he-IL'); });
      }
    }, { threshold: 0 });
    const io = { observe: (el) => { showIO.observe(el); hideIO.observe(el); } };
    const watch = (root) => {
      if (root.matches?.(RV)) io.observe(root);
      root.querySelectorAll?.(RV).forEach((el) => io.observe(el));
    };
    watch(document);
    // Cards added later (search results, "continue learning") reveal the same way.
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && watch(n))))
      .observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- article footnotes: open in a floating box instead of jumping to the end ---------- */
  const fnLinks = $$('.article-body sup.fn a');
  if (fnLinks.length) {
    const pop = document.createElement('div');
    pop.className = 'fn-pop';
    pop.setAttribute('role', 'dialog');
    pop.hidden = true;
    pop.innerHTML = '<button class="fn-x" type="button" aria-label="סגירת ההערה">✕</button><b class="fn-n"></b><div class="fn-text"></div>';
    document.body.append(pop);
    let openFor = null;
    const close = () => { pop.hidden = true; openFor?.setAttribute('aria-expanded', 'false'); openFor = null; };
    const place = (a) => {
      const r = a.getBoundingClientRect();
      if (innerWidth < 640) { pop.classList.add('sheet'); pop.style.left = pop.style.top = ''; return; }
      pop.classList.remove('sheet');
      const w = pop.offsetWidth, h = pop.offsetHeight;
      const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
      const below = r.bottom + 10 + h < innerHeight || r.top < h + 20;
      pop.style.left = left + scrollX + 'px';
      pop.style.top = (below ? r.bottom + 10 : r.top - h - 10) + scrollY + 'px';
      pop.classList.toggle('above', !below);
    };
    fnLinks.forEach((a) => {
      a.setAttribute('aria-expanded', 'false');
      a.addEventListener('click', (e) => {
        e.preventDefault();
        if (openFor === a) return close();
        const n = a.getAttribute('href').slice(4);
        const li = document.getElementById('fn-' + n)?.cloneNode(true);
        if (!li) return;
        li.querySelector('a[href^="#fnref"]')?.remove();
        $('.fn-n', pop).textContent = 'הערה ' + n;
        $('.fn-text', pop).textContent = li.textContent.trim();
        openFor?.setAttribute('aria-expanded', 'false');
        openFor = a; a.setAttribute('aria-expanded', 'true');
        pop.hidden = false;
        place(a);
      });
    });
    $('.fn-x', pop).addEventListener('click', close);
    document.addEventListener('click', (e) => { if (openFor && !pop.contains(e.target) && !e.target.closest('sup.fn')) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openFor) { const a = openFor; close(); a.focus(); } });
    addEventListener('resize', () => openFor && place(openFor));
  }

  /* ---------- in-site PDF reader (books & booklets), drawn with PDF.js ---------- */
  const readLinks = $$('a[data-read]');
  if (readLinks.length) {
    const BASE = ROOT + 'assets/vendor/pdfjs/';
    let lib = null, view = null, doc = null, task = null, zoom = 1, pageIO = null, seenIO = null, current = '', token = 0;
    const getLib = () => (lib ||= import(BASE + 'pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.mjs'; return m; }));
    const build = () => {
      view = document.createElement('div');
      view.className = 'pdfv';
      view.setAttribute('role', 'dialog');
      view.setAttribute('aria-modal', 'true');
      view.innerHTML = `<div class="pdfv-bar">
          <button class="pdfv-btn pdfv-close" type="button" aria-label="סגירה">✕</button>
          <h2 class="pdfv-title"></h2>
          <span class="pdfv-count" dir="ltr"></span>
          <div class="pdfv-tools">
            <button class="pdfv-btn pdfv-out" type="button" aria-label="הקטנה">−</button>
            <button class="pdfv-btn pdfv-in" type="button" aria-label="הגדלה">+</button>
            <a class="pdfv-btn pdfv-dl" aria-label="הורדת הקובץ" title="הורדה"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg></a>
          </div>
        </div>
        <div class="pdfv-scroll"><div class="pdfv-pages"></div><p class="pdfv-msg">טוען את הקובץ…</p></div>`;
      document.body.append(view);
      $('.pdfv-close', view).addEventListener('click', () => history.state?.pdfv === token ? history.back() : hide());
      $('.pdfv-in', view).addEventListener('click', () => setZoom(zoom * 1.25));
      $('.pdfv-out', view).addEventListener('click', () => setZoom(zoom / 1.25));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && view.classList.contains('open')) $('.pdfv-close', view).click(); });
      let lastW = 0;
      addEventListener('resize', () => { if (doc && view.classList.contains('open') && Math.abs(innerWidth - lastW) > 40) { lastW = innerWidth; layout(); } });
    };
    const pageWidth = () => Math.min($('.pdfv-scroll', view).clientWidth - 24, 900) * zoom;
    const draw = async (box) => {
      if (box.dataset.drawn === String(zoom)) return;
      box.dataset.drawn = String(zoom);
      const page = await doc.getPage(Number(box.dataset.n));
      const base = page.getViewport({ scale: 1 });
      const cssW = pageWidth();
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      let scale = (cssW / base.width) * dpr;
      const maxPx = 16e6; // keep each canvas within what phones can draw
      if (base.width * base.height * scale * scale > maxPx) scale = Math.sqrt(maxPx / (base.width * base.height));
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
      await page.render({ canvasContext: canvas.getContext('2d'), canvas, viewport: vp }).promise;
      if (box.dataset.drawn !== String(zoom)) return; // zoom changed while drawing
      box.replaceChildren(canvas);
    };
    const layout = async () => {
      const pages = $('.pdfv-pages', view);
      pageIO?.disconnect(); seenIO?.disconnect();
      pageIO = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && draw(e.target)), { root: $('.pdfv-scroll', view), rootMargin: '1200px 0px' });
      const vis = new Map();
      seenIO = new IntersectionObserver((es) => {
        es.forEach((e) => vis.set(e.target, e.intersectionRatio));
        let best = null, ratio = 0;
        vis.forEach((r, el) => { if (r > ratio) { ratio = r; best = el; } });
        if (best) $('.pdfv-count', view).textContent = `${best.dataset.n} / ${doc.numPages}`;
      }, { root: $('.pdfv-scroll', view), threshold: [0, .25, .5, .75, 1] });
      const first = await doc.getPage(1);
      const ratio = first.getViewport({ scale: 1 }).height / first.getViewport({ scale: 1 }).width;
      const w = pageWidth();
      const boxes = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const old = pages.children[n - 1];
        const box = old || document.createElement('div');
        if (!old) { box.className = 'pdfv-page'; box.dataset.n = n; box.setAttribute('aria-label', 'עמוד ' + n); boxes.push(box); }
        box.style.width = w + 'px';
        box.style.aspectRatio = `1 / ${ratio}`;
        delete box.dataset.drawn;
      }
      pages.append(...boxes);
      [...pages.children].forEach((b) => { pageIO.observe(b); seenIO.observe(b); });
    };
    const setZoom = (z) => {
      const sc = $('.pdfv-scroll', view);
      const at = sc.scrollTop / (sc.scrollHeight || 1);
      zoom = Math.min(3, Math.max(0.6, z));
      layout().then(() => { sc.scrollTop = at * sc.scrollHeight; });
    };
    const show = async (a) => {
      if (!view) build();
      const url = a.getAttribute('href');
      $('.pdfv-title', view).textContent = a.dataset.read;
      const dl = $('.pdfv-dl', view);
      dl.href = url; dl.setAttribute('download', a.dataset.file || '');
      view.classList.add('open');
      document.documentElement.classList.add('pdfv-open');
      $('.pdfv-close', view).focus();
      if (current === url && doc) return;
      current = url; zoom = 1;
      $('.pdfv-pages', view).replaceChildren();
      $('.pdfv-count', view).textContent = '';
      const msg = $('.pdfv-msg', view);
      msg.hidden = false; msg.textContent = 'טוען את הקובץ…';
      try {
        const pdfjs = await getLib();
        task?.destroy(); doc = null;
        task = pdfjs.getDocument({ url, cMapUrl: BASE + 'cmaps/', cMapPacked: true, standardFontDataUrl: BASE + 'standard_fonts/', wasmUrl: BASE + 'wasm/', iccUrl: BASE + 'iccs/' });
        const d = await task.promise;
        if (current !== url) return;
        doc = d;
        await layout();
        msg.hidden = true;
      } catch (err) {
        msg.innerHTML = `לא ניתן להציג את הקובץ כאן. <a href="${esc(url)}" target="_blank" rel="noopener">פתיחה בחלון חדש</a>`;
      }
    };
    const hide = () => {
      if (!view) return;
      view.classList.remove('open');
      document.documentElement.classList.remove('pdfv-open');
    };
    // The back button closes the reader instead of leaving the page.
    addEventListener('popstate', () => { if (view?.classList.contains('open') && history.state?.pdfv !== token) hide(); });
    readLinks.forEach((a) => a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; // let "open in new tab" work
      e.preventDefault();
      token = Date.now();
      history.pushState({ pdfv: token }, '');
      show(a);
    }));
  }
})();

// About page: photo gallery (swipe, arrows, dots, arrow keys)
(() => {
  document.querySelectorAll('.about-gallery').forEach((g) => {
    const track = g.querySelector('.ag-track');
    const n = track.children.length;
    const dots = [...g.querySelectorAll('.ag-dots button')];
    const prev = g.querySelector('.ag-prev'), next = g.querySelector('.ag-next');
    const at = () => Math.round(Math.abs(track.scrollLeft) / track.clientWidth); // right-to-left: scrollLeft goes negative
    const go = (i) => track.scrollTo({ left: -Math.max(0, Math.min(n - 1, i)) * track.clientWidth });
    const sync = () => {
      const i = at();
      dots.forEach((d, k) => d.setAttribute('aria-current', k === i ? 'true' : 'false'));
      prev.disabled = i === 0; next.disabled = i === n - 1;
    };
    prev.addEventListener('click', () => go(at() - 1));
    next.addEventListener('click', () => go(at() + 1));
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(at() + 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(at() - 1); }
    });
    sync();
  });
})();

// Accessibility button: text size, high contrast, marked links, no animations (remembered in this browser)
(() => {
  const box = document.querySelector('.a11y'), opener = document.querySelector('.a11y-open');
  if (!box || !opener) return;
  const KEY = 'tm-a11y', root = document.documentElement;
  let state = {};
  try { state = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const apply = () => {
    for (const k of ['contrast', 'links', 'still', 'text']) state[k] ? root.dataset[k] = state[k] === true ? '1' : state[k] : delete root.dataset[k];
    if (state.still) root.classList.remove('rv-on');
    box.querySelectorAll('[data-opt]').forEach((b) => b.setAttribute('aria-pressed', !!state[b.dataset.opt]));
    box.querySelectorAll('[data-text]').forEach((b) => b.setAttribute('aria-pressed', (state.text || '') === b.dataset.text));
  };
  const save = () => { apply(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
  opener.addEventListener('click', () => box.showModal());
  box.querySelector('.a11y-close').addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); }); // a click outside the panel
  box.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => { state[b.dataset.opt] = !state[b.dataset.opt]; save(); }));
  box.querySelectorAll('[data-text]').forEach((b) => b.addEventListener('click', () => { state.text = b.dataset.text; save(); }));
  box.querySelector('.a11y-reset').addEventListener('click', () => { state = {}; save(); });
  apply();
})();
