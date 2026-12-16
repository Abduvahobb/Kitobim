// Badiiy adabiyot: matnni manbadan (Vikimanba yoki Project Gutenberg) olish va telefonda saqlash.
// Matn ilovaga joylanmaydi — o'quvchi kitobni birinchi marta ochganda yuklanadi, keyin internetsiz ochiladi.
import { get as idbGet, set as idbSet, del as idbDel, keys as idbKeys } from 'idb-keyval';
import { getText } from './net.js';

const UA = 'Darsligim/1.0 (https://github.com/Abduvahobb/Kitobim)';
const HOST = { ws: 'https://wikisource.org', ruws: 'https://ru.wikisource.org' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(src, params) {
  const q = new URLSearchParams(Object.assign({ format: 'json', formatversion: '2', origin: '*' }, params));
  for (let i = 0; i < 4; i++) {
    let r;
    try { r = await fetch(`${HOST[src]}/w/api.php?${q}`, { headers: { 'Api-User-Agent': UA } }); } catch (e) { if (i === 3) throw e; await sleep(1500 * (i + 1)); continue; }
    if (r.status === 429 || r.status >= 500) { await sleep(2000 * (i + 1)); continue; }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    if (d.error) throw new Error(d.error.info || d.error.code);
    return d;
  }
  throw new Error('Server band, keyinroq urinib ko‘ring');
}

// Vikimanba sahifasining HTML'idan toza matn bloklari: [{h: 'sarlavha'} | {p: 'xatboshi'} | {v: 'she’r qatorlari'}]
function htmlToBlocks(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  doc.querySelectorAll('.mw-editsection, .reference, .references, sup, style, script, table, .ws-noexport, .noprint, #headertemplate, .headertemplate, .ws-header, .mw-references-wrap, .navbox, .metadata').forEach((e) => e.remove());
  const out = [];
  const walk = (el) => {
    for (const n of Array.from(el.children)) {
      const tag = n.tagName;
      if (/^H[1-6]$/.test(tag)) { const t = n.textContent.trim(); if (t) out.push({ h: t }); continue; }
      if (n.classList.contains('poem') || tag === 'PRE') { const t = n.textContent.replace(/\n{3,}/g, '\n\n').trim(); if (t) out.push({ v: t }); continue; }
      if (tag === 'P' || tag === 'DD' || tag === 'LI' || tag === 'BLOCKQUOTE' && !n.querySelector('p')) {
        const t = n.textContent.replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').trim(); if (t) out.push(/\n/.test(t) ? { v: t } : { p: t }); continue;
      }
      if (n.children.length) walk(n);
      else { const t = n.textContent.trim(); if (t && t.length > 1) out.push({ p: t }); }
    }
  };
  walk(doc.body.firstChild);
  return out;
}

async function parsePage(src, page) {
  const d = await api(src, { action: 'parse', page, prop: 'text|links', redirects: '1', disableeditsection: '1' });
  const links = (d.parse.links || []).filter((l) => l.exists && l.ns === 0).map((l) => l.title);
  return { title: d.parse.title, html: d.parse.text, links };
}

// Asar sahifasidan boblarni topish: "Asar/01", "Asar/02"... yoki nashrlar "Asar/1960 (СО)"
async function resolveChapters(src, page, depth = 0) {
  const p = await parsePage(src, page);
  const base = p.title + '/';
  const subs = p.links.filter((t) => t.startsWith(base) && !t.slice(base.length).includes('/'));
  // Boblar tartibini sahifadagi havolalar tartibidan olamiz
  const order = [];
  const doc = new DOMParser().parseFromString(p.html, 'text/html');
  doc.querySelectorAll('a[href]').forEach((a) => {
    const m = (a.getAttribute('href') || '').match(/\/wiki\/([^?#]+)/);
    if (!m) return;
    const t = decodeURIComponent(m[1]).replace(/_/g, ' ');
    if (subs.includes(t) && !order.includes(t)) order.push(t);
  });
  subs.forEach((t) => { if (!order.includes(t)) order.push(t); });
  const editions = order.filter((t) => /\(\s*[А-ЯA-Z]{2,4}\s*\)|\d{4}/.test(t.slice(base.length)));
  if (depth === 0 && editions.length && editions.length === order.length) {
    // Bir nechta nashr: zamonaviy imlodagisini (СО), eng yangisini tanlaymiz
    const pick = editions.slice().sort((a, b) => (/СО/.test(b) - /СО/.test(a)) || ((+(b.match(/\d{4}/) || [0])[0]) - (+(a.match(/\d{4}/) || [0])[0])))[0];
    return resolveChapters(src, pick, 1);
  }
  if (order.length >= 2) return { title: p.title, chapters: order.map((t) => ({ page: t })) };
  return { title: p.title, chapters: [{ page: p.title, blocks: htmlToBlocks(p.html) }] };
}

function cleanGutenberg(txt) {
  txt = txt.replace(/\r/g, '');
  const s = txt.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i);
  if (s >= 0) txt = txt.slice(txt.indexOf('\n', s) + 1);
  const e = txt.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (e >= 0) txt = txt.slice(0, e);
  const paras = txt.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  const chapters = [];
  let cur = { title: '', blocks: [] };
  const isHead = (p) => p.length < 90 && /^(CHAPTER|Chapter|BOOK|Book|PART|Part|STAVE|ACT|Act|SCENE|Scene)\b|^[IVXLC]+\.\s|^ADVENTURE\s+[IVXLC]+/.test(p);
  for (const p of paras) {
    if (isHead(p)) {
      if (cur.blocks.length > 2) chapters.push(cur);
      cur = { title: p, blocks: [{ h: p }] };
    } else cur.blocks.push({ p });
  }
  if (cur.blocks.length) chapters.push(cur);
  // Kirish qismi (mundarija va h.k.) juda qisqa bo'lsa, keyingisiga qo'shamiz
  return chapters.length ? chapters : [{ title: '', blocks: paras.map((p) => ({ p })) }];
}

const key = (id) => 'fic:' + id;
export async function isDownloaded(id) { try { return !!(await idbGet(key(id))); } catch (e) { return false; } }
export async function downloadedIds() { try { return (await idbKeys()).filter((k) => String(k).startsWith('fic:')).map((k) => String(k).slice(4)); } catch (e) { return []; } }
export async function removeBook(id) { try { await idbDel(key(id)); } catch (e) { /* */ } }

// Kitobni olish: avval telefondan, bo'lmasa manbadan yuklab, saqlab qo'yiladi
export async function loadBook(book, onProgress) {
  const cached = await idbGet(key(book.id)).catch(() => null);
  if (cached) return cached;
  let chapters;
  if (book.src === 'gut') {
    const txt = await getText(`https://www.gutenberg.org/cache/epub/${book.gut}/pg${book.gut}.txt`, onProgress);
    chapters = cleanGutenberg(txt);
  } else {
    const list = book.pages ? book.pages.map((t) => ({ page: t, title: t })) : (await resolveChapters(book.src, book.page)).chapters;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c.blocks) {
        const p = await parsePage(book.src, c.page);
        c.blocks = htmlToBlocks(p.html);
        // Bob nomi: sahifadagi birinchi sarlavha yoki "Asar/05" dagi raqam
        const h = c.blocks.find((b) => b.h);
        c.title = c.title || (h ? h.h : c.page.split('/').pop());
      }
      c.title = c.title || book.title;
      if (onProgress) onProgress((i + 1) / list.length);
      if (list.length > 1) await sleep(350); // manba serverini qiynamaslik uchun
    }
    chapters = list.filter((c) => c.blocks && c.blocks.length).map((c) => ({ title: c.title, blocks: c.blocks }));
  }
  if (!chapters.length) throw new Error('Matn topilmadi');
  const data = { id: book.id, at: Date.now(), chapters };
  try { await idbSet(key(book.id), data); } catch (e) { /* joy yetmasa ham o'qiladi */ }
  return data;
}

export function sourceUrl(book) {
  if (book.src === 'gut') return `https://www.gutenberg.org/ebooks/${book.gut}`;
  const page = book.page || (book.pages && book.pages[0]) || '';
  return `${HOST[book.src]}/wiki/${encodeURIComponent(page.replace(/ /g, '_'))}`;
}
