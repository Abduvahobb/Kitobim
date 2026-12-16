// PDF o'quvchi: kitob sahifalarini asl holida (rasm, jadval, bet raqamlari bilan) ko'rsatadi.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import { store } from './store.js';
import { I } from './icons.js';
import { trackReading } from './reading-time.js';
import { isNative, nativeBook, nativeBookUrl, nativeDelete, nativeEnsure, nativeReadAll, bookPath, fetchBook as netFetchBook } from './net.js';

// es2017 ga o'girilgan ishchi fayl (tools/worker.mjs) — eski telefonlarda ham ishlaydi
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.es2017.js', location.href).href;

// Kitob faylini olib kelish: avval qurilmadagi nusxadan, bo'lmasa internetdan.
export async function fetchBook(book, onProgress) {
  if (isNative()) {
    const r = await nativeBook(book, onProgress);
    if (r.downloaded && !store.isSaved(book.id)) {
      store.markSaved(book.id, { title: book.title, color: book.color, size: r.buffer.byteLength });
    }
    return r.buffer;
  }
  const local = await store.loadFile(book.id);
  if (local) return local;
  return netFetchBook(book, onProgress);
}

// Kitobni qurilmaga saqlab qo'yish (ochmasdan) — "butun sinfni yuklab olish" uchun
export async function ensureSaved(book, onProgress) {
  if (book.bundled) return; // ilova ichida bor
  if (isNative()) {
    const size = await nativeEnsure(book, onProgress);
    store.markSaved(book.id, { title: book.title, color: book.color, size });
    return;
  }
  if (store.isSaved(book.id)) return;
  const buf = await netFetchBook(book, onProgress);
  await store.saveFile(book.id, { title: book.title, color: book.color }, buf);
}

export function openReader(root, book, title, t, onClose, toast) {
  let pdf = null;
  let page = (store.progress(book.id) && store.progress(book.id).page) || 1;
  let zoom = 1;          // 1 = ekran kengligiga moslangan
  let buffer = null;
  let renderTask = null;
  let closed = false;

  root.innerHTML = `
  <div class="reader" role="dialog" aria-label="${esc(title)}">
    <div class="reader-top">
      <button class="icon-btn" data-r="close" aria-label="${t.back}">${I.back()}</button>
      <div class="ttl"><b>${esc(title)}</b><span data-r="count">${t.loading}</span></div>
      <button class="icon-btn" data-r="find" aria-label="${esc(t.searchBook)}">${I.search(22)}</button>
      <button class="icon-btn" data-r="marks" aria-label="${esc(t.bookmarks)}">${I.listIc(22)}</button>
      <button class="icon-btn" data-r="save" aria-label="${t.saveOffline}">${I.download()}</button>
    </div>
    <div class="pages" data-r="pages"><div class="reader-msg"><div class="spin"></div>${t.loading}</div></div>
    <div class="reader-bot">
      <button class="icon-btn" data-r="zout" aria-label="${t.zoomOut}">${I.minus()}</button>
      <button class="icon-btn" data-r="zin" aria-label="${t.zoomIn}">${I.plus()}</button>
      <div class="pg">
        <button class="icon-btn" data-r="prev" aria-label="${t.prev}">${I.left()}</button>
        <label class="sr" for="pgInput">${t.goToPage}</label>
        <input id="pgInput" data-r="pg" type="number" inputmode="numeric" min="1" value="${page}">
        <span data-r="total">/ …</span>
        <button class="icon-btn" data-r="next" aria-label="${t.next}">${I.right()}</button>
      </div>
      <button class="icon-btn" data-r="mark" aria-label="${esc(t.addBookmark)}">${I.bookmark(22)}</button>
      <button class="icon-btn" data-r="night" aria-label="${esc(t.nightMode)}" aria-pressed="${store.pref('pdfNight', false)}">${I.moon(22)}</button>
    </div>
    <div class="sheet-wrap" data-r="sheet" hidden></div>
  </div>`;

  const $ = (k) => root.querySelector(`[data-r="${k}"]`);
  const isSavedHere = () => store.isSaved(book.id) || !!book.bundled;
  const pagesEl = $('pages');
  const rootEl = root.querySelector('.reader');
  const timer = trackReading(rootEl);
  rootEl.classList.toggle('night', store.pref('pdfNight', false));

  function updateSaveBtn() {
    const b = $('save');
    if (!b) return;
    const saved = isSavedHere();
    b.style.color = saved ? '#0F7A64' : '';
    b.setAttribute('aria-label', saved ? t.savedOffline : t.saveOffline);
    b.title = saved ? t.savedOffline : t.saveOffline;
  }
  updateSaveBtn();

  let tries = 0;
  // Telefondagi faylni ochish: 1) bo'laklab o'qish, 2) butun faylni bir martada, 3) fayl tizimi orqali
  async function openLocal(r) {
    let last;
    // Faqat kerakli bo'laklar o'qiladi (butun fayl xotiraga olinmaydi) — 100–250 MB lik kitoblar ham
    try { return await pdfjsLib.getDocument({ url: r.url, rangeChunkSize: 1 << 20, disableAutoFetch: true, disableStream: true }).promise; } catch (e) { last = e; console.warn('range', e); }
    if (closed) throw last;
    try { return await pdfjsLib.getDocument({ url: r.url, disableRange: true, disableStream: true }).promise; } catch (e) { last = e; console.warn('full', e); }
    if (closed) throw last;
    // Juda katta faylni to'liq xotiraga o'qish telefonni "qotiradi" — faqat 60 MB gacha
    if (r.size && r.size > 60 * 1024 * 1024) throw last;
    const data = await nativeReadAll(r.path);
    return await pdfjsLib.getDocument({ data }).promise;
  }

  async function load() {
    pagesEl.innerHTML = `<div class="reader-msg"><div class="spin"></div><span data-r="pct">${t.loading}</span></div>`;
    try {
      const prog = (f) => {
        const el = $('pct');
        if (el) el.textContent = `${t.loading} ${Math.round(f * 100)}%`;
      };
      if (book.bundled) {
        // Ilova ichidagi kitob: yuklab olish shart emas
        pdf = await pdfjsLib.getDocument({ url: book.bundled, rangeChunkSize: 1 << 20 }).promise;
      } else if (isNative()) {
        // Telefonda: fayl xotiraga to'liq yuklanmaydi (katta kitoblar ham ochiladi)
        const r = await nativeBookUrl(book, prog, { reverse: tries % 2 === 1 });
        if (!store.isSaved(book.id)) store.markSaved(book.id, { title: book.title, color: book.color, size: r.size });
        updateSaveBtn();
        try {
          pdf = await openLocal(r);
        } catch (err) {
          // Buzilgan yoki chala yuklangan fayl — o'chirib, bir marta boshqa serverdan qayta yuklaymiz
          await nativeDelete(r.path);
          store.removeFile && await store.removeFile(book.id);
          const r2 = await nativeBookUrl(book, prog, { reverse: true });
          store.markSaved(book.id, { title: book.title, color: book.color, size: r2.size });
          pdf = await openLocal(r2);
        }
      } else {
        buffer = await fetchBook(book, prog);
        updateSaveBtn();
        pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
      }
      if (closed) { dispose(); return; }
      if (page > pdf.numPages) page = 1;
      $('total').textContent = '/ ' + pdf.numPages;
      $('pg').max = pdf.numPages;
      pagesEl.innerHTML = '<div class="stage"><canvas></canvas></div>';
      await render();
    } catch (e) {
      console.error(e);
      // Ochilmagan fayl telefonda qolib ketmasin: keyingi urinishda qaytadan yuklanadi
      if (isNative() && !book.bundled) { try { await nativeDelete(bookPath(book.id)); } catch (x) { /* */ } }
      const why = String((e && (e.message || e.name)) || e || '').slice(0, 120);
      pagesEl.innerHTML = `<div class="reader-msg"><p>${t.loadError}</p><button class="btn" style="max-width:220px" data-r="retry">${t.retry}</button><small style="opacity:.55;margin-top:10px;font-size:11px;word-break:break-all">${why.replace(/[<>&]/g, '')}</small></div>`;
      $('retry').onclick = () => { tries++; load(); };
    }
  }

  async function render() {
    if (!pdf || closed) return;
    const p = await pdf.getPage(page);
    const base = p.getViewport({ scale: 1 });
    // Telefonda bet ekran kengligiga, kompyuterda butun bet ekranga sig'adigan qilib ko'rsatiladi
    const availW = Math.max(200, pagesEl.clientWidth - 24);
    const availH = Math.max(200, pagesEl.clientHeight - 24);
    const fitW = availW / base.width;
    const fit = pagesEl.clientWidth > 700 ? Math.min(fitW, availH / base.height) : fitW;
    const cssScale = fit * zoom;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    // Kanva hajmi cheklanadi (≈8 mln piksel): katta kattalashtirishda telefon xotirasi to'lib,
    // ilova yopilib qolmasin. Ko'rinish o'lchami o'zgarmaydi, faqat aniqlik biroz pasayadi.
    let sc = cssScale * dpr;
    const MAX_PX = 8e6;
    if (base.width * base.height * sc * sc > MAX_PX) sc = Math.sqrt(MAX_PX / (base.width * base.height));
    const vp = p.getViewport({ scale: sc });
    const canvas = pagesEl.querySelector('canvas');
    if (!canvas) return;
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    canvas.style.width = Math.floor(base.width * cssScale) + 'px';
    canvas.style.height = Math.floor(base.height * cssScale) + 'px';
    if (renderTask) { try { renderTask.cancel(); } catch (e) { /* */ } }
    renderTask = p.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
    try { await renderTask.promise; } catch (e) { return; }
    $('pg').value = page;
    $('count').textContent = `${page} / ${pdf.numPages}`;
    store.setProgress(book.id, { page, pages: pdf.numPages, title: book.title, color: book.color });
    updateMark();
  }

  // ---- Xatcho'plar va eslatmalar (bet bo'yicha) ----
  const marks = () => store.marks(book.id);
  function updateMark() {
    const on = marks().some((m) => m.page === page);
    const b = $('mark'); if (!b) return;
    b.innerHTML = on ? I.bookmarkOn(22) : I.bookmark(22);
    b.setAttribute('aria-pressed', String(on));
  }
  function toggleMark() {
    if (!pdf) return;
    const ms = marks();
    if (ms.some((m) => m.page === page)) { store.setMarks(book.id, ms.filter((m) => m.page !== page)); toast(t.bookmarkRemoved); }
    else { store.setMarks(book.id, ms.concat([{ page, note: '', at: Date.now() }]).sort((a, b) => a.page - b.page)); toast(t.bookmarkAdded); }
    updateMark();
  }

  function sheet(inner) {
    const w = $('sheet');
    w.hidden = false;
    w.innerHTML = `<div class="scrim" data-r="scrim"></div><div class="sheet" role="dialog" aria-modal="true"><span class="grab" aria-hidden="true"></span>${inner}</div>`;
    w.querySelector('[data-r="scrim"]').onclick = closeSheet;
    return w;
  }
  function closeSheet() { const w = $('sheet'); if (w) { w.hidden = true; w.innerHTML = ''; } }

  function openMarks() {
    const ms = marks();
    const cur = ms.find((m) => m.page === page);
    const w = sheet(`<h3>${esc(t.notes)} · ${esc(t.pageN(page))}</h3>
      <textarea class="input note" data-r="note" rows="3" placeholder="${esc(t.notePh)}">${esc(cur ? cur.note : '')}</textarea>
      <button class="btn soft" data-r="savenote" style="height:44px">${esc(t.saveNote)}</button>
      <h3>${esc(t.bookmarks)} · ${ms.length}</h3>
      <div class="sheet-list">${ms.length ? ms.map((m, k) => `<div class="row" style="gap:4px"><button class="row-btn grow" data-gopage="${m.page}"><span class="n">${m.page}</span><span class="grow">${esc(m.note || t.pageN(m.page))}</span></button>
        <button class="icon-btn" data-delm="${k}" aria-label="${esc(t.bookmarkRemoved)}">${I.trash(18)}</button></div>`).join('') : `<p class="sub" style="padding:8px">${esc(t.noBookmarks)}</p>`}</div>`);
    w.querySelector('[data-r="savenote"]').onclick = () => {
      const note = w.querySelector('[data-r="note"]').value.trim();
      let list = marks().filter((m) => m.page !== page);
      list = list.concat([{ page, note, at: Date.now() }]).sort((a, b) => a.page - b.page);
      store.setMarks(book.id, list); toast(t.noteSaved); updateMark(); openMarks();
    };
    w.querySelectorAll('[data-gopage]').forEach((x) => x.onclick = () => { closeSheet(); go(+x.dataset.gopage); });
    w.querySelectorAll('[data-delm]').forEach((x) => x.onclick = () => { const l = marks(); l.splice(+x.dataset.delm, 1); store.setMarks(book.id, l); updateMark(); openMarks(); });
  }

  // ---- Kitob matnidan qidirish (pdf.js matn qatlami) ----
  const textCache = new Map();
  let findToken = 0;
  async function pageText(n) {
    if (textCache.has(n)) return textCache.get(n);
    const p = await pdf.getPage(n);
    const tc = await p.getTextContent();
    const txt = tc.items.map((i) => i.str).join(' ').replace(/\s+/g, ' ');
    textCache.set(n, txt);
    return txt;
  }
  function openFind() {
    if (!pdf) return;
    const w = sheet(`<label class="search boxed">${I.search(20)}<span class="sr">${esc(t.searchBook)}</span><input data-r="fq" type="search" placeholder="${esc(t.searchPh)}" autocomplete="off"></label>
      <p class="sub" data-r="fcount" style="font-size:13px">${esc(t.searchHint)}</p><div class="sheet-list" data-r="fres"></div>`);
    const inp = w.querySelector('[data-r="fq"]');
    let ft = 0;
    inp.oninput = () => { clearTimeout(ft); ft = setTimeout(() => runFind(inp.value.trim(), w), 400); };
    setTimeout(() => inp.focus(), 50);
  }
  async function runFind(q, w) {
    const my = ++findToken;
    const res = w.querySelector('[data-r="fres"]'), cnt = w.querySelector('[data-r="fcount"]');
    res.innerHTML = '';
    if (q.length < 2) { cnt.textContent = t.searchHint; return; }
    const lq = q.toLowerCase();
    let n = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      if (my !== findToken || closed || !w.isConnected) return;
      cnt.textContent = `${t.searching} ${Math.round((i / pdf.numPages) * 100)}%`;
      let txt = '';
      try { txt = await pageText(i); } catch (e) { continue; }
      const k = txt.toLowerCase().indexOf(lq);
      if (k < 0) continue;
      n++;
      const a = Math.max(0, k - 40);
      const row = document.createElement('button');
      row.className = 'row-btn';
      row.innerHTML = `<span class="n">${i}</span><span class="grow">${esc((a ? '…' : '') + txt.slice(a, k))}<mark>${esc(txt.slice(k, k + q.length))}</mark>${esc(txt.slice(k + q.length, k + q.length + 60))}…</span>`;
      row.onclick = () => { closeSheet(); go(i); };
      res.appendChild(row);
      if (n >= 200) break;
    }
    if (my === findToken) cnt.textContent = n ? t.foundN(n) : t.noResults;
  }

  function go(n) {
    if (!pdf) return;
    const np = Math.min(pdf.numPages, Math.max(1, n));
    if (np === page) return;
    page = np;
    pagesEl.scrollTop = 0;
    render();
  }
  function setZoom(z) { zoom = Math.min(4, Math.max(1, z)); render(); }

  $('close').onclick = () => { dispose(); onClose(); };
  $('prev').onclick = () => go(page - 1);
  $('next').onclick = () => go(page + 1);
  $('zin').onclick = () => setZoom(zoom + 0.5);
  $('zout').onclick = () => setZoom(zoom - 0.5);
  $('mark').onclick = toggleMark;
  $('marks').onclick = openMarks;
  $('find').onclick = openFind;
  $('night').onclick = () => {
    const on = !rootEl.classList.contains('night');
    rootEl.classList.toggle('night', on); store.setPref('pdfNight', on);
    $('night').setAttribute('aria-pressed', String(on));
  };
  $('pg').onchange = (e) => go(parseInt(e.target.value, 10) || 1);
  $('save').onclick = async () => {
    if (isSavedHere()) { toast(t.savedOffline); return; }
    try {
      if (!buffer) buffer = await fetchBook(book);
      await store.saveFile(book.id, { title: book.title, color: book.color }, buffer.slice(0));
      updateSaveBtn();
      toast(t.savedOffline);
    } catch (e) { toast(t.loadError); }
  };

  // Barmoq bilan surish (sahifa almashtirish), ikki barmoq bilan kattalashtirish,
  // ikki marta bosish bilan tez kattalashtirish.
  let sx = 0, sy = 0, st = 0, pinch0 = 0, lastTap = 0;
  pagesEl.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      pinch0 = dist(e.touches);
    } else if (e.touches.length === 1) {
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
    }
  }, { passive: true });
  pagesEl.addEventListener('touchend', (e) => {
    if (pinch0 && e.touches.length < 2) { pinch0 = 0; return; }
    if (e.changedTouches.length !== 1 || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    const dt = Date.now() - st;
    if (zoom === 1 && dt < 500 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      go(dx < 0 ? page + 1 : page - 1);
      return;
    }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 250) {
      const now = Date.now();
      if (now - lastTap < 300) { setZoom(zoom > 1 ? 1 : 2); lastTap = 0; } else lastTap = now;
    }
  }, { passive: true });
  pagesEl.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinch0) {
      const d = dist(e.touches);
      const ratio = d / pinch0;
      if (ratio > 1.25 || ratio < 0.8) { pinch0 = d; setZoom(zoom * (ratio > 1 ? 1.25 : 0.8)); }
    }
  }, { passive: true });

  // Kompyuterda klaviatura bilan boshqarish
  const onKey = (e) => {
    if (closed) { window.removeEventListener('keydown', onKey); return; }
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape' && !$('sheet').hidden) { closeSheet(); return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(page + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(page - 1);
    else if (e.key === '+' || e.key === '=') setZoom(zoom + 0.5);
    else if (e.key === '-') setZoom(zoom - 0.5);
  };
  window.addEventListener('keydown', onKey);
  const onResize = () => { if (!closed) render(); else window.removeEventListener('resize', onResize); };
  window.addEventListener('resize', onResize);

  // Kitob yopilganda xotirani bo'shatish: aks holda har ochilgan kitob (pdf.js hujjati va ishchisi)
  // xotirada qolib, bir necha o'nta kitobdan keyin ilova yopilib qolardi
  function dispose() {
    closed = true;
    timer.stop();
    textCache.clear();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    if (renderTask) { try { renderTask.cancel(); } catch (e) { /* */ } }
    if (pdf) { try { pdf.destroy(); } catch (e) { /* */ } pdf = null; }
    buffer = null;
    const cv = root.querySelector && root.querySelector('canvas');
    if (cv) { cv.width = 0; cv.height = 0; }
  }

  load();
  return dispose;
}

function dist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
