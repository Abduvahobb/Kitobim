// "Badiiy adabiyot" bo'limi: 3D kitob javoni, ro'yxat va matnli kitob o'quvchisi.
import { store } from './store.js';
import { I } from './icons.js';
import { esc } from './reader.js';
import { loadBook, downloadedIds, removeBook, sourceUrl } from './fiction.js';
import { speakParts, stopSpeak, ttsAvailable } from './tts.js';
import { trackReading } from './reading-time.js';

let lib = null;            // fiction.json
let onPhone = new Set();   // telefonga yuklangan kitoblar
const state = { lang: null, genre: 'all', q: '', sel: null };
let shelf = null;          // 3D javon
let loading = null;        // { id, pct }
const GENRES = ['all', 'roman', 'hikoya', 'sher', 'drama', 'tarjima', 'axloq'];

export async function fictionLib() {
  if (lib) return lib;
  const r = await fetch(new URL('fiction.json', location.href).href, { cache: 'no-cache' });
  lib = await r.json();
  return lib;
}
export function fictionBook(id) { return lib && lib.books.find((b) => b.id === id); }
const progKey = (id) => 'f:' + id;

function disposeShelf() { if (shelf) { shelf.dispose(); shelf = null; } }

// ---------- Kitoblar ro'yxati va javon ----------
export async function scrFiction(ctx) {
  const { app, t, nav } = ctx;
  disposeShelf();
  await fictionLib();
  onPhone = new Set(await downloadedIds());
  if (!state.lang) state.lang = ctx.L() === 'ru' ? 'ru' : ctx.L() === 'en' ? 'en' : 'uz';
  const s = t();

  const inLang = lib.books.filter((b) => b.lang === state.lang);
  const genres = GENRES.filter((g) => g === 'all' || inLang.some((b) => b.genre === g));
  if (!genres.includes(state.genre)) state.genre = 'all';
  const shown = inLang.filter((b) => (state.genre === 'all' || b.genre === state.genre) &&
    (!state.q || (b.title + ' ' + b.author).toLowerCase().includes(state.q)));
  if (state.sel && !inLang.some((b) => b.id === state.sel)) state.sel = null;

  app.innerHTML = `<main class="screen fic">
    <header class="fic-head">
      <div class="col" style="gap:4px"><h1>${esc(s.fictionTitle)}</h1><p class="sub">${esc(s.fictionSub(lib.books.length))}</p></div>
      <div class="seg" role="group" aria-label="${esc(s.language)}">${['uz', 'ru', 'en'].map((l) =>
        `<button data-flang="${l}" aria-pressed="${l === state.lang}">${esc(s.fLang[l])}</button>`).join('')}</div>
    </header>
    <section class="room" aria-label="${esc(s.fictionHome)}">
      <div class="shelf3d" id="shelf3d"></div>
      <p class="room-hint" id="roomHint">${esc(s.shelfHint)}</p>
    </section>
    <div id="pick" aria-live="polite"></div>
    <div class="pills" role="group" aria-label="${esc(s.fictionTitle)}">${genres.map((g) =>
      `<button class="pill green" data-genre="${g}" aria-pressed="${g === state.genre}">${esc(s.genres[g])}</button>`).join('')}</div>
    <label class="search">${I.search(20)}<span class="sr">${esc(s.search)}</span>
      <input id="fq" type="search" placeholder="${esc(s.fictionSearch)}" autocomplete="off" value="${esc(state.q)}"></label>
    <div class="list" id="flist">${shown.map((b) => ficItem(b, s)).join('') || `<div class="card empty">${esc(s.nothingFound)}</div>`}</div>
    <p class="legal">${esc(s.legal)}</p>
  </main>${nav('badiiy')}`;

  renderPick(ctx);
  app.querySelectorAll('[data-flang]').forEach((b) => b.onclick = () => { state.lang = b.dataset.flang; state.sel = null; scrFiction(ctx); });
  app.querySelectorAll('[data-genre]').forEach((b) => b.onclick = () => { state.genre = b.dataset.genre; scrFiction(ctx); });
  const fq = app.querySelector('#fq');
  fq.oninput = () => {
    state.q = fq.value.trim().toLowerCase();
    const list = inLang.filter((b) => (state.genre === 'all' || b.genre === state.genre) && (b.title + ' ' + b.author).toLowerCase().includes(state.q));
    app.querySelector('#flist').innerHTML = list.map((b) => ficItem(b, s)).join('') || `<div class="card empty">${esc(s.nothingFound)}</div>`;
  };
  app.querySelector('#flist').onclick = (e) => {
    const b = e.target.closest('[data-fsel]');
    if (!b) return;
    state.sel = b.dataset.fsel;
    if (shelf) shelf.select(state.sel);
    renderPick(ctx);
    const pk = app.querySelector('#pick');
    if (pk && pk.scrollIntoView) pk.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  };

  // 3D javon: janr bo'yicha qatorlar (three.js faqat shu bo'limda yuklanadi)
  const ordered = GENRES.slice(1).flatMap((g) => shown.filter((b) => b.genre === g));
  const rows = ordered.length ? [{ label: '', books: ordered.map((b) => ({ id: b.id, title: b.title, author: b.author, authorShort: b.authorShort, color: b.color })) }] : [];
  const host = app.querySelector('#shelf3d');
  if (!rows.length) { host.parentElement.hidden = true; return; }
  try {
    const { createShelf } = await import('./shelf3d.js');
    if (!host.isConnected) return;
    shelf = createShelf(host, rows, (id) => { state.sel = id; renderPick(ctx); });
    if (!shelf) throw new Error('webgl');
    if (state.sel) shelf.select(state.sel);
  } catch (e) {
    host.parentElement.classList.add('flat');
    app.querySelector('#roomHint').textContent = s.noShelf;
  }
}

function ficItem(b, s) {
  const p = store.progress(progKey(b.id));
  const pct = p && p.pages ? Math.round(((p.page - 1 + (p.frac || 0)) / p.pages) * 100) : 0;
  return `<button class="item" data-fsel="${esc(b.id)}" aria-pressed="${state.sel === b.id}">
    <span class="spine" style="background:${b.color}" aria-hidden="true"><i></i></span>
    <span class="grow col" style="gap:4px"><span class="t">${esc(b.title)}</span>
      <span class="s">${esc(b.author)} · ${esc(s.genres[b.genre] || '')}</span>
      ${p ? `<span class="row" style="gap:8px"><span class="bar"><i style="width:${pct}%"></i></span><span class="s">${pct}%</span></span>`
        : onPhone.has(b.id) ? `<span class="meta"><span class="ok">${I.check(14)}${esc(s.onPhone)}</span></span>` : ''}
    </span>${I.chevron(20)}</button>`;
}

function renderPick(ctx) {
  const box = ctx.app.querySelector('#pick');
  if (!box) return;
  const s = ctx.t();
  const b = state.sel && fictionBook(state.sel);
  ctx.app.querySelectorAll('[data-fsel]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.fsel === state.sel)));
  if (!b) { box.innerHTML = ''; return; }
  const p = store.progress(progKey(b.id));
  const here = onPhone.has(b.id);
  const busy = loading && loading.id === b.id;
  box.innerHTML = `<article class="card pick">
    <span class="spine big" style="background:${b.color}" aria-hidden="true"><i></i></span>
    <div class="col grow" style="gap:6px;min-width:0">
      <h2>${esc(b.title)}</h2>
      <span class="by">${esc(b.author)}</span>
      <span class="why">${esc(s.whyFree(b.died))}</span>
      <div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap">
        <button class="btn" data-fread ${busy ? 'disabled' : ''} style="flex:1;min-width:150px;height:48px">${busy ? esc(s.downloadingN(loading.pct)) : `${I.book(20)}${esc(p ? s.continueBook : s.readBook)}`}</button>
        ${here ? `<button class="icon-btn boxed" data-fdel aria-label="${esc(s.removeFromPhone)}" title="${esc(s.removeFromPhone)}">${I.trash(20)}</button>` : ''}
      </div>
      ${here ? '' : `<span class="sub" style="font-size:12.5px">${esc(s.needNet)}</span>`}
      <a class="src" href="${esc(sourceUrl(b))}" target="_blank" rel="noopener">${esc(s.sourceL)}: ${b.src === 'gut' ? 'Project Gutenberg' : 'Vikimanba'}</a>
    </div></article>`;
  box.querySelector('[data-fread]').onclick = () => openFiction(ctx, b);
  const del = box.querySelector('[data-fdel]');
  if (del) del.onclick = async () => { await removeBook(b.id); onPhone.delete(b.id); renderPick(ctx); };
}

async function openFiction(ctx, b) {
  if (onPhone.has(b.id)) return ctx.go('#/oqi/' + encodeURIComponent(b.id));
  loading = { id: b.id, pct: 0 };
  renderPick(ctx);
  try {
    await loadBook(b, (f) => {
      loading.pct = Math.round(f * 100);
      const btn = ctx.app.querySelector('[data-fread]');
      if (btn) btn.textContent = ctx.t().downloadingN(loading.pct);
    });
    onPhone.add(b.id);
    loading = null;
    if (/^#\/badiiy/.test(location.hash)) ctx.go('#/oqi/' + encodeURIComponent(b.id));
  } catch (e) {
    console.error(e);
    loading = null;
    ctx.toast(ctx.t().loadError);
    renderPick(ctx);
  }
}

export function leaveFiction() { disposeShelf(); }

// ---------- Matnli kitob o'quvchisi ----------
let closeText = null;
export function disposeText() { if (closeText) { closeText(); closeText = null; } }

export async function openText(ctx, id) {
  const { overlay, t } = ctx;
  disposeText();
  disposeShelf();
  await fictionLib();
  const b = fictionBook(id);
  if (!b) return ctx.go('#/badiiy');
  const s = t();
  const prog = store.progress(progKey(id)) || {};
  let ch = Math.max(0, (prog.page || 1) - 1);
  let size = store.pref('fsize', 19);
  let theme = store.pref('ftheme', 'light');
  let data = null, speaking = false, sheet = null;

  overlay.innerHTML = `<div class="treader" data-theme="${theme}" role="dialog" aria-label="${esc(b.title)}">
    <div class="tr-top">
      <button class="icon-btn" data-x="close" aria-label="${esc(s.back)}">${I.back()}</button>
      <div class="ttl"><b>${esc(b.title)}</b><span data-x="where">${esc(s.loading)}</span></div>
      <button class="icon-btn" data-x="find" aria-label="${esc(s.searchBook)}">${I.search(22)}</button>
      <button class="icon-btn" data-x="toc" aria-label="${esc(s.chapters)}">${I.listIc(22)}</button>
      <button class="icon-btn" data-x="look" aria-label="${esc(s.textSize)}">${I.textSize(22)}</button>
    </div>
    <div class="tr-progress"><i data-x="bar"></i></div>
    <div class="tr-body" data-x="body"><div class="reader-msg"><div class="spin"></div><span data-x="pct">${esc(s.loading)}</span></div></div>
    <div class="tr-bot">
      <button class="icon-btn" data-x="prev" aria-label="${esc(s.prevChapter)}">${I.left()}</button>
      <button class="icon-btn" data-x="mark" aria-label="${esc(s.addBookmark)}">${I.bookmark(22)}</button>
      ${ttsAvailable() ? `<button class="icon-btn" data-x="say" aria-label="${esc(s.listen)}">${I.speaker(22)}</button>` : ''}
      <button class="icon-btn" data-x="next" aria-label="${esc(s.nextChapter)}">${I.right()}</button>
    </div>
    <div class="sheet-wrap" data-x="sheet" hidden></div>
  </div>`;
  const root = overlay.querySelector('.treader');
  const $ = (k) => root.querySelector(`[data-x="${k}"]`);
  const body = $('body');
  root.style.setProperty('--fs', size + 'px');
  const timer = trackReading(root);
  let closed = false;

  function saveProgress() {
    if (!data) return;
    const max = body.scrollHeight - body.clientHeight;
    const frac = max > 0 ? Math.min(1, body.scrollTop / max) : 0;
    store.setProgress(progKey(id), { page: ch + 1, pages: data.chapters.length, frac, title: b.title, color: b.color, kind: 'fiction' });
    const total = data.chapters.length;
    $('bar').style.width = (((ch + frac) / total) * 100).toFixed(1) + '%';
    updateMarkBtn();
  }
  let saveT = 0;
  body.addEventListener('scroll', () => { clearTimeout(saveT); saveT = setTimeout(saveProgress, 300); }, { passive: true });

  function blockHtml(x, i) {
    if (x.h) return `<h3 data-i="${i}">${esc(x.h)}</h3>`;
    if (x.v) return `<p class="verse" data-i="${i}">${esc(x.v)}</p>`;
    return `<p data-i="${i}">${esc(x.p)}</p>`;
  }
  function showChapter(n, frac = 0, blockIdx = -1) {
    stopReading();
    ch = Math.min(data.chapters.length - 1, Math.max(0, n));
    const c = data.chapters[ch];
    const first = c.blocks[0] && c.blocks[0].h;
    body.innerHTML = `<article class="tr-page" lang="${b.lang}">
      ${first ? '' : `<h2>${esc(c.title)}</h2>`}
      ${c.blocks.map(blockHtml).join('')}
      <nav class="tr-end">${ch < data.chapters.length - 1 ? `<button class="btn soft" data-x="next2">${esc(s.nextChapter)}${I.right(20)}</button>` : ''}</nav>
    </article>`;
    const n2 = $('next2'); if (n2) n2.onclick = () => showChapter(ch + 1);
    $('where').textContent = data.chapters.length > 1 ? s.chapterOf(ch + 1, data.chapters.length) : b.author;
    $('prev').disabled = ch === 0; $('next').disabled = ch === data.chapters.length - 1;
    requestAnimationFrame(() => {
      if (blockIdx >= 0) { const el = body.querySelector(`[data-i="${blockIdx}"]`); if (el) { body.scrollTop = el.offsetTop - 24; flash(el); } }
      else body.scrollTop = frac * (body.scrollHeight - body.clientHeight);
      saveProgress();
    });
  }
  function flash(el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 1600); }

  // Hozir ekranda ko'rinayotgan birinchi xatboshi
  function topBlock() {
    const els = body.querySelectorAll('[data-i]');
    const top = body.scrollTop;
    for (const el of els) if (el.offsetTop + el.offsetHeight > top + 8) return el;
    return els[0];
  }

  // Xatcho'plar
  const marks = () => store.marks(progKey(id));
  function markHere() {
    const el = topBlock(); const i = el ? +el.dataset.i : 0;
    return marks().find((m) => m.ch === ch && Math.abs(m.i - i) <= 1);
  }
  function updateMarkBtn() {
    const on = !!markHere();
    const btn = $('mark'); if (!btn) return;
    btn.innerHTML = on ? I.bookmarkOn(22) : I.bookmark(22);
    btn.setAttribute('aria-pressed', String(on));
  }
  $('mark').onclick = () => {
    if (!data) return;
    const ex = markHere();
    if (ex) { store.setMarks(progKey(id), marks().filter((m) => m !== ex)); ctx.toast(s.bookmarkRemoved); }
    else {
      const el = topBlock(); const i = el ? +el.dataset.i : 0;
      const text = (el ? el.textContent : '').slice(0, 120);
      store.setMarks(progKey(id), marks().concat([{ ch, i, text, at: Date.now() }]));
      ctx.toast(s.bookmarkAdded);
    }
    updateMarkBtn();
  };

  // Pastdan chiquvchi oyna (mundarija, sozlamalar, qidiruv)
  function openSheet(kind) {
    stopReading();
    const w = $('sheet');
    sheet = kind;
    w.hidden = false;
    let inner = '';
    if (kind === 'toc') {
      const ms = marks();
      inner = `<div class="seg" role="tablist"><button role="tab" data-tab="ch" aria-selected="true">${esc(s.chapters)}</button><button role="tab" data-tab="bm" aria-selected="false">${esc(s.bookmarks)} · ${ms.length}</button></div>
        <div class="sheet-list" data-pane="ch">${data.chapters.map((c, i) => `<button class="row-btn" data-goch="${i}" ${i === ch ? 'aria-current="true"' : ''}><span class="n">${i + 1}</span><span class="grow">${esc(c.title)}</span></button>`).join('')}</div>
        <div class="sheet-list" data-pane="bm" hidden>${ms.length ? ms.map((m, k) => `<div class="row" style="gap:4px"><button class="row-btn grow" data-gomark="${k}"><span class="n">${m.ch + 1}</span><span class="grow">${esc(m.text)}…</span></button>
          <button class="icon-btn" data-delmark="${k}" aria-label="${esc(s.bookmarkRemoved)}">${I.trash(18)}</button></div>`).join('') : `<p class="sub" style="padding:14px 4px">${esc(s.noBookmarks)}</p>`}</div>`;
    } else if (kind === 'look') {
      inner = `<h3>${esc(s.textSize)}</h3>
        <div class="row" style="gap:12px"><button class="btn ghost" data-fs="-1" aria-label="A−" style="width:64px">A−</button>
          <span class="grow" style="text-align:center;font-weight:600" data-x="fsv">${size}</span>
          <button class="btn ghost" data-fs="1" aria-label="A+" style="width:64px;font-size:20px">A+</button></div>
        <h3>${esc(s.theme)}</h3>
        <div class="themes">${['light', 'sepia', 'dark'].map((k) => `<button data-th="${k}" class="th-${k}" aria-pressed="${k === theme}">${esc(s.themes[k])}</button>`).join('')}</div>`;
    } else if (kind === 'find') {
      inner = `<label class="search boxed">${I.search(20)}<span class="sr">${esc(s.searchBook)}</span><input data-x="fq" type="search" placeholder="${esc(s.searchPh)}" autocomplete="off"></label>
        <p class="sub" data-x="fcount" style="font-size:13px"></p><div class="sheet-list" data-x="fres"></div>`;
    }
    w.innerHTML = `<div class="scrim" data-x="scrim"></div><div class="sheet" role="dialog" aria-modal="true"><span class="grab" aria-hidden="true"></span>${inner}</div>`;
    w.querySelector('[data-x="scrim"]').onclick = closeSheet;
    if (kind === 'toc') {
      w.querySelectorAll('[data-tab]').forEach((tb) => tb.onclick = () => {
        w.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === tb)));
        w.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tb.dataset.tab; });
      });
      w.querySelectorAll('[data-goch]').forEach((x) => x.onclick = () => { closeSheet(); showChapter(+x.dataset.goch); });
      w.querySelectorAll('[data-gomark]').forEach((x) => x.onclick = () => { const m = marks()[+x.dataset.gomark]; closeSheet(); showChapter(m.ch, 0, m.i); });
      w.querySelectorAll('[data-delmark]').forEach((x) => x.onclick = () => { const ms = marks(); ms.splice(+x.dataset.delmark, 1); store.setMarks(progKey(id), ms); openSheet('toc'); w.querySelector('[data-tab="bm"]').click(); updateMarkBtn(); });
      const cur = w.querySelector('[aria-current="true"]'); if (cur) cur.scrollIntoView({ block: 'center' });
    }
    if (kind === 'look') {
      w.querySelectorAll('[data-fs]').forEach((x) => x.onclick = () => {
        const el = topBlock();
        size = Math.min(30, Math.max(14, size + +x.dataset.fs));
        root.style.setProperty('--fs', size + 'px'); store.setPref('fsize', size);
        w.querySelector('[data-x="fsv"]').textContent = size;
        if (el) body.scrollTop = el.offsetTop - 8;
      });
      w.querySelectorAll('[data-th]').forEach((x) => x.onclick = () => {
        theme = x.dataset.th; root.dataset.theme = theme; store.setPref('ftheme', theme);
        w.querySelectorAll('[data-th]').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
      });
    }
    if (kind === 'find') {
      const inp = w.querySelector('[data-x="fq"]');
      let ft = 0;
      inp.oninput = () => { clearTimeout(ft); ft = setTimeout(() => runFind(inp.value.trim(), w), 250); };
      setTimeout(() => inp.focus(), 50);
    }
  }
  function closeSheet() { const w = $('sheet'); if (w) { w.hidden = true; w.innerHTML = ''; } sheet = null; }

  function runFind(q, w) {
    const res = w.querySelector('[data-x="fres"]'), cnt = w.querySelector('[data-x="fcount"]');
    if (q.length < 2) { res.innerHTML = ''; cnt.textContent = ''; return; }
    const lq = q.toLowerCase(); const hits = [];
    data.chapters.forEach((c, ci) => c.blocks.forEach((x, bi) => {
      const txt = x.p || x.v || x.h || ''; const k = txt.toLowerCase().indexOf(lq);
      if (k >= 0) hits.push({ ci, bi, txt, k });
    }));
    cnt.textContent = hits.length ? s.foundN(hits.length) : s.noResults;
    res.innerHTML = hits.slice(0, 80).map((h, n) => {
      const a = Math.max(0, h.k - 40);
      const pre = (a ? '…' : '') + h.txt.slice(a, h.k), mid = h.txt.slice(h.k, h.k + q.length), post = h.txt.slice(h.k + q.length, h.k + q.length + 60) + '…';
      return `<button class="row-btn" data-hit="${n}"><span class="n">${h.ci + 1}</span><span class="grow">${esc(pre)}<mark>${esc(mid)}</mark>${esc(post)}</span></button>`;
    }).join('');
    res.querySelectorAll('[data-hit]').forEach((x) => x.onclick = () => { const h = hits[+x.dataset.hit]; closeSheet(); showChapter(h.ci, 0, h.bi); });
  }

  // Ovoz chiqarib o'qish: ko'rinib turgan joydan bob oxirigacha
  function stopReading() {
    if (!speaking) return;
    speaking = false; stopSpeak();
    body.querySelectorAll('.speaking').forEach((e) => e.classList.remove('speaking'));
    const sb = $('say'); if (sb) { sb.innerHTML = I.speaker(22); sb.setAttribute('aria-label', s.listen); }
  }
  const say = $('say');
  if (say) say.onclick = async () => {
    if (speaking) return stopReading();
    const start = topBlock(); if (!start) return;
    const els = Array.from(body.querySelectorAll('[data-i]')).filter((e) => +e.dataset.i >= +start.dataset.i);
    speaking = true; say.innerHTML = I.stop(22); say.setAttribute('aria-label', s.stopListen);
    try {
      const done = await speakParts(els.map((e) => e.textContent), b.lang, (k) => {
        body.querySelectorAll('.speaking').forEach((e) => e.classList.remove('speaking'));
        els[k].classList.add('speaking'); timer.poke();
        els[k].scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
      const wasOn = speaking; stopReading();
      if (done && wasOn && ch < data.chapters.length - 1) { showChapter(ch + 1); say.click(); }
    } catch (e) { stopReading(); ctx.toast(e && e.message === 'novoice' ? s.noVoice : s.loadError); }
  };

  $('close').onclick = () => { history.length > 1 ? history.back() : ctx.go('#/badiiy'); };
  $('prev').onclick = () => showChapter(ch - 1);
  $('next').onclick = () => showChapter(ch + 1);
  $('toc').onclick = () => data && openSheet('toc');
  $('look').onclick = () => openSheet('look');
  $('find').onclick = () => data && openSheet('find');
  const onKey = (e) => {
    if (e.key === 'Escape' && sheet) { closeSheet(); return; }
    if (sheet || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (e.key === 'ArrowRight' && data) showChapter(ch + 1);
    if (e.key === 'ArrowLeft' && data) showChapter(ch - 1);
  };
  window.addEventListener('keydown', onKey);

  closeText = () => {
    closed = true; stopReading(); saveProgress(); timer.stop();
    window.removeEventListener('keydown', onKey);
    overlay.innerHTML = '';
  };

  async function load() {
    body.innerHTML = `<div class="reader-msg"><div class="spin"></div><span data-x="pct">${esc(s.loading)}</span></div>`;
    try {
      data = await loadBook(b, (f) => { const el = $('pct'); if (el) el.textContent = s.downloadingN(Math.round(f * 100)); });
      if (closed) return;
      showChapter(ch, prog.frac || 0);
    } catch (e) {
      console.error(e);
      if (closed) return;
      body.innerHTML = `<div class="reader-msg"><p>${esc(s.loadError)}</p><button class="btn" style="max-width:220px" data-x="retry">${esc(s.retry)}</button></div>`;
      $('retry').onclick = load;
    }
  }
  load();
}
