import './polyfill.js';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import './style.css';
import { store } from './store.js';
import { I } from './icons.js';
import { openReader, ensureSaved, esc } from './reader.js';
import { APP, AUTHOR, GROUPS, REMOTE_CATALOG, LIVE_CDN, VILOYATLAR } from './config.js';
import { sendScore, deleteScore, top3 } from './reyting.js';
import { getJson } from './net.js';
import { get as idbGet, set as idbSet } from 'idb-keyval';
import { drawCertificate, saveImage } from './cert.js';
import { STICKERS, RARE, earned, earnSticker, stickerSvg } from './stikerlar.js';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';

const $app = document.getElementById('app');
const G = Object.fromEntries(GROUPS.map((g) => [g.id, g]));

// O'quvchi uchun matnlar (PDF o'quvchi ham shularni ishlatadi)
const t = {
  back: 'Orqaga', loading: 'Yuklanmoqda…', saveOffline: 'Telefonga saqlash', savedOffline: 'Kitob telefonga saqlandi',
  zoomIn: 'Kattalashtirish', zoomOut: 'Kichiklashtirish', prev: 'Oldingi bet', next: 'Keyingi bet', fit: 'Ekranga moslash',
  goToPage: 'Betga o‘tish', loadError: 'Kitob ochilmadi. Internetni tekshirib, qayta urinib ko‘ring.', retry: 'Qayta urinish'
};

// ---------- Ma'lumotlar ----------
let catalog = store.cachedCatalog() || { books: [] };
const byId = () => Object.fromEntries(catalog.books.map((b) => [b.id, b]));

// Matn va muqovalar uchun aniq (o'zgarmas) manzil: live.json dagi versiya papkasi
let CDN = LIVE_CDN;
try { CDN = localStorage.getItem('sahifam:cdn') || LIVE_CDN; } catch (e) {}
async function loadCatalog() {
  try {
    const r = await fetch('./catalog.json');
    const local = await r.json();
    if (!catalog.version || local.version >= catalog.version) catalog = local;
  } catch (e) { /* ilova ichidagi ro'yxat har doim bor */ }
  // Eng yangi versiya manzili (jsDelivr'da branch keshlanadi, aniq versiya esa yo'q)
  try {
    const m = await (await fetch(LIVE_CDN + '/live.json?t=' + Date.now(), { cache: 'no-store' })).json();
    if (m && m.js) { CDN = m.js.replace(/\/app\.js$/, ''); try { localStorage.setItem('sahifam:cdn', CDN); } catch (e) {} }
  } catch (e) { /* internet yo'q */ }
  for (const url of [CDN + '/catalog.json', REMOTE_CATALOG]) {
    try {
      const remote = await getJson(url);
      if (remote && remote.books && remote.version > (catalog.version || 0)) { catalog = remote; store.setCachedCatalog(remote); render(); }
      if (remote && remote.books) break;
    } catch (e) { /* keyingisini sinaymiz */ }
  }
}

const user = () => store.user;
const pct = (b) => { const p = store.progress(b.id); return p && p.pages ? Math.min(100, Math.round((p.page / p.pages) * 100)) : 0; };
const coverUrl = (b) => b.cover ? './covers/' + b.id + '.jpg' : '';

// O'qish kunlari (ketma-ket kunlar seriyasi)
const DKEY = 'sahifam:days';
const today = () => new Date().toISOString().slice(0, 10);
function days() { try { return JSON.parse(localStorage.getItem(DKEY) || '[]'); } catch (e) { return []; } }
function markDay() { const d = days(); if (!d.includes(today())) { d.push(today()); try { localStorage.setItem(DKEY, JSON.stringify(d.slice(-400))); } catch (e) {} } }
function streak() {
  const set = new Set(days()); let n = 0; const d = new Date();
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function stats() {
  const r = store.recent();
  const pages = r.reduce((s, p) => s + (p.page || 0), 0);
  const done = r.filter((p) => p.pages && p.page >= p.pages - 1).length;
  return { started: r.length, pages, done, streak: streak() };
}

// ---------- Umumiy bo'laklar ----------
function logo(size = 44) {
  // Logo ma'nosi: kitoblar — zinapoya. Har bir o'qilgan kitob bolani bir pog'ona yuqoriga ko'taradi va u orzusi — yulduzga yetadi.
  return `<svg width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true">
    <rect width="512" height="512" rx="120" fill="#5B3FD4"/>
    <g transform="translate(256 256) scale(1.06) translate(-256 -256) translate(-12 -2)"> <g fill="#FFE29A"><circle cx="98" cy="96" r="6"/><circle cx="150" cy="150" r="4"/><circle cx="420" cy="200" r="5"/></g> <rect x="96" y="380" width="320" height="52" rx="12" fill="#fff"/> <rect x="96" y="380" width="22" height="52" rx="8" fill="#E3DEFA"/> <rect x="168" y="318" width="248" height="52" rx="12" fill="#FFC23D"/> <rect x="168" y="318" width="22" height="52" rx="8" fill="#F5A600"/> <rect x="240" y="256" width="176" height="52" rx="12" fill="#FF8FB1"/> <rect x="240" y="256" width="22" height="52" rx="8" fill="#E8628B"/> <circle cx="330" cy="166" r="22" fill="#FFE29A"/> <path d="M330 190v42" stroke="#FFE29A" stroke-width="16" stroke-linecap="round"/> <path d="M330 232l-16 22M330 232l16 22" stroke="#FFE29A" stroke-width="14" stroke-linecap="round"/> <path d="M330 202l-22 16M330 202l40-48" stroke="#FFE29A" stroke-width="12" stroke-linecap="round"/> <path d="M398 84l12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z" fill="#FFC23D"/> </g>
  </svg>`;
}

// Har bir yosh bo'limi uchun muqova ranglari (asosiy, och, to'q)
const SHADES = {
  k35: [['#FF8A3D', '#FFB27A', '#D9631A'], ['#F4A100', '#FFD15C', '#C77F00'], ['#FF6F4E', '#FFA48E', '#D24B2D']],
  e57: [['#E8508E', '#F69BC0', '#B9306A'], ['#B04FD6', '#D79BEE', '#8430AA'], ['#F0606E', '#F9A2AA', '#C23B49']],
  h710: [['#1E9BE0', '#7FC9F2', '#1172AC'], ['#13A89E', '#74D3CC', '#0B7C74'], ['#3F7BE8', '#94B6F5', '#2552B5']],
  s1014: [['#5B3FD4', '#9D8AF0', '#3B2797'], ['#2E3A8C', '#7584D6', '#1C2463'], ['#7A2E9E', '#B983D3', '#561E70']]
};
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 13; h = Math.imul(h, 2246822507) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

// Muqova rasmi: kitob nomidagi so'zlarga qarab (kema, qasr, hayvon, koinot…)
const MOTIFS = [
  [/dengiz|kapitan|kema|orol|robinzon|xazina|okean|suv ostida|chol va|noljon|vrungel|kolumb|dengizchi/, 'ship'],
  [/yulduz|mars|koinot|galaktika|oy\b|quyosh|kets|atlantida|tutash|7-ser|sirli nur|alisa|amfibiya|garin|moro/, 'space'],
  [/shahzoda|qirol|podsho|malika|pari|sehrli|ertak|afsona|shoh|xalifa|ming bir|alibobo|kalila|to‘tinoma|qasr|gulqiz|alpomish|doston|botir|pahlavon/, 'castle'],
  [/bo‘ri|it\b|mushuk|quyon|ilon|ayiq|tulki|maugli|hayvon|oq so‘yloq|kaptar|bulbul|qush|turna|kapalak|ot\b|tuya|fil|laycha|rikki|olapar|gulsari|dingo/, 'animal'],
  [/gul|lola|bog‘|chinor|tabiat|daraxt|bahor|yoz|qizg‘aldoq|maysa|g‘uncha|kapalak/, 'flower'],
  [/maktab|muallim|bola|bolalik|o‘quvchi|do‘st|shum|jasur|ikki do‘st|qissa|hikoya/, 'kid'],
  [/she‘r|she’r|qo‘shiq|topishmoq|alifbe|odob|hikmat|g‘azal|masal|latifa|afandi/, 'note']
];
const MOT = {
  ship: (l, d) => `<path d="M20 70h60l-8 14H28z" fill="${d}"/><path d="M50 22v46" stroke="#fff" stroke-width="2"/><path d="M52 24l22 36H52z" fill="#fff"/><path d="M48 30L30 60h18z" fill="${l}"/><path d="M8 92q10-6 20 0t20 0 20 0 20 0 20 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>`,
  space: (l, d) => `<circle cx="50" cy="52" r="20" fill="${l}"/><ellipse cx="50" cy="52" rx="34" ry="8" fill="none" stroke="#fff" stroke-width="2.5" transform="rotate(-18 50 52)"/><circle cx="42" cy="46" r="4" fill="${d}" opacity=".4"/><g fill="#fff"><circle cx="18" cy="22" r="1.6"/><circle cx="82" cy="28" r="2"/><circle cx="76" cy="86" r="1.4"/><circle cx="20" cy="80" r="1.8"/></g>`,
  castle: (l, d) => `<path d="M22 88V50h10v-8h6v8h8V40h8v10h8v-8h6v8h10v38z" fill="${l}"/><path d="M44 88V72a6 6 0 0 1 12 0v16z" fill="${d}"/><path d="M50 40V24" stroke="#fff" stroke-width="2"/><path d="M50 24l12 4-12 4z" fill="#FFD25C"/><rect x="30" y="58" width="6" height="8" rx="3" fill="${d}"/><rect x="64" y="58" width="6" height="8" rx="3" fill="${d}"/>`,
  animal: (l, d) => `<path d="M30 40l6-16 10 14h8l10-14 6 16q6 12 0 26-8 16-20 16t-20-16q-6-14 0-26z" fill="${l}"/><circle cx="41" cy="54" r="3.4" fill="${d}"/><circle cx="59" cy="54" r="3.4" fill="${d}"/><path d="M46 64q4 4 8 0" stroke="${d}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M48 60h4l-2 3z" fill="${d}"/>`,
  flower: (l, d) => `<path d="M50 88V56" stroke="#fff" stroke-width="3"/><path d="M50 74q-14-2-16-12 12 0 16 12zM50 70q12-4 16-14-12 2-16 14z" fill="#fff" opacity=".85"/><g fill="${l}"><circle cx="50" cy="34" r="9"/><circle cx="62" cy="42" r="9"/><circle cx="58" cy="56" r="9"/><circle cx="42" cy="56" r="9"/><circle cx="38" cy="42" r="9"/></g><circle cx="50" cy="46" r="7" fill="#FFD25C"/>`,
  kid: (l, d) => `<circle cx="50" cy="40" r="13" fill="${l}"/><path d="M28 88q2-30 22-30t22 30z" fill="${l}"/><circle cx="45" cy="40" r="2" fill="${d}"/><circle cx="55" cy="40" r="2" fill="${d}"/><path d="M45 46q5 4 10 0" stroke="${d}" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="36" y="66" width="28" height="18" rx="2" fill="#fff"/><path d="M50 66v18" stroke="${d}" stroke-width="1.5"/>`,
  note: (l, d) => `<rect x="28" y="28" width="44" height="56" rx="4" fill="#fff" transform="rotate(-6 50 56)"/><g stroke="${d}" stroke-width="2.2" stroke-linecap="round" opacity=".6" transform="rotate(-6 50 56)"><path d="M36 42h28M36 50h28M36 58h20M36 66h24"/></g><path d="M70 24l8 8-26 26-10 2 2-10z" fill="#FFD25C"/>`,
  book: (l, d) => `<path d="M20 40q15-8 30 0v44q-15-8-30 0z" fill="#fff"/><path d="M80 40q-15-8-30 0v44q15-8 30 0z" fill="${l}"/><path d="M50 40v44" stroke="${d}" stroke-width="2"/><g fill="#FFD25C"><path d="M70 18l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z"/></g>`
};
const motifOf = (b) => { const t = (b.title + ' ').toLowerCase().replace(/[ʻ’'`]/g, '‘'); for (const [re, m] of MOTIFS) if (re.test(t)) return m; return 'book'; };

// Kitob muqovasi: rangli asl muqova bo'lmasa, ilova o'zi chizadi
function art(b) {
  const h = hash(b.id);
  const [c, l, d] = (SHADES[b.g] || SHADES.h710)[h % 3];
  const v = (h >> 3) % 4;
  const shapes = [
    `<circle cx="${70 + (h % 30)}" cy="${30 + (h % 20)}" r="34" fill="${l}" opacity=".55"/><circle cx="${10 + (h % 25)}" cy="118" r="26" fill="${d}" opacity=".45"/>`,
    `<path d="M0 ${70 + (h % 20)} Q25 ${55 + (h % 15)} 50 ${70 + (h % 20)} T100 ${70 + (h % 20)} V140 H0z" fill="${d}" opacity=".35"/><circle cx="76" cy="26" r="12" fill="#FFD25C"/>`,
    `<g fill="${l}" opacity=".6"><path d="M72 18l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/><circle cx="28" cy="34" r="3"/><circle cx="86" cy="54" r="2.5"/><circle cx="50" cy="20" r="2"/></g><circle cx="20" cy="18" r="9" fill="#FFF3C4" opacity=".9"/><circle cx="24" cy="15" r="8" fill="${c}"/>`,
    `<g stroke="${l}" stroke-width="7" opacity=".45"><path d="M-10 ${20 + (h % 20)} L110 ${-10 + (h % 20)}"/><path d="M-10 ${42 + (h % 20)} L110 ${12 + (h % 20)}"/></g><rect x="0" y="0" width="7" height="140" fill="${d}" opacity=".5"/>`
  ][v];
  return `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="140" fill="${c}"/>${shapes}<g opacity=".95">${MOT[motifOf(b)](l, d)}</g></svg>
    <div class="art-t"><b>${esc(b.title)}</b>${b.author ? `<span>${esc(b.author)}</span>` : ''}</div>`;
}

function cover(b, cls = '') {
  const g = G[b.g] || GROUPS[0];
  const img = coverUrl(b);
  return `<div class="cover ${cls}" style="--gc:${g.color};--gs:${g.soft}">
    ${img ? `<img src="${img}" alt="" loading="lazy" decoding="async" onerror="if(!this.dataset.r){this.dataset.r=1;this.src='${CDN}/covers/${b.id}.jpg'}">` : art(b)}
    <span class="fold"></span>
  </div>`;
}

function card(b) {
  const p = pct(b);
  return `<button class="bk ${b.kind === 'audio' ? 'aud' : ''}" data-book="${esc(b.id)}">
    ${cover(b)}${b.kind === 'audio' ? '<span class="ear" aria-label="Ovozli">🎧</span>' : ''}
    ${p ? `<span class="bar"><i style="width:${p}%"></i></span>` : ''}
    <span class="bk-t">${esc(b.title)}</span>
    <span class="bk-a">${esc(b.author || '')}</span>
  </button>`;
}

function shelf(title, books, more) {
  if (!books.length) return '';
  return `<section class="shelf">
    <div class="shelf-h"><h2>${title}</h2>${more ? `<button class="link" data-go="${more}">Hammasi</button>` : ''}</div>
    <div class="row">${books.map(card).join('')}</div>
  </section>`;
}

function nav(active) {
  const items = [
    ['home', 'Asosiy', I.home()], ['search', 'Qidirish', I.search()],
    ['shelf', 'Javonim', I.library()], ['author', 'Muallif', I.user()]
  ];
  return `<nav class="tabs">${items.map(([id, l, ic]) =>
    `<button class="tab ${active === id ? 'on' : ''}" data-go="${id}" aria-label="${l}">${ic}<span>${l}</span></button>`).join('')}</nav>`;
}

function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
}


// ---------- Yutuqlar: tugatilgan kitoblar, stikerlar, oylik musobaqa ----------
const DONE = 'sahifam:done';
const LEVELS = [{ n: 5, label: 'Bronza', color: '#C98A4B' }, { n: 10, label: 'Kumush', color: '#9AA6B8' }, { n: 20, label: 'Oltin', color: '#E8A200' }];
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
function doneMap() { try { return JSON.parse(localStorage.getItem(DONE) || '{}'); } catch (e) { return {}; } }
function markDone(id, kind) {
  const d = doneMap(); if (d[id]) return false;
  d[id] = { t: Date.now(), k: kind };
  try { localStorage.setItem(DONE, JSON.stringify(d)); } catch (e) {}
  const k = earnSticker();
  syncScore();
  setTimeout(() => celebrate(k, kind === 'quiz' ? 'Viktorina yechildi!' : kind === 'audio' ? 'Ertak tinglandi!' : 'Kitob tugatildi!'), 300);
  return true;
}
function monthCount() {
  const now = new Date(); const d = doneMap();
  return Object.values(d).filter((v) => { const t = new Date(v.t); return t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear(); }).length;
}
function celebrate(k, text) {
  const el = document.createElement('div'); el.className = 'celebrate';
  el.innerHTML = k == null ? `<div class="cel-card"><div class="cel-e">🏆</div><b>${text}</b><span>Albomingdagi hamma stikerni yig‘ding!</span></div>`
    : `<div class="cel-card r${STICKERS[k][2]}"><div class="cel-s">${stickerSvg(k)}</div><b>${text}</b><span>Yangi stiker: <em>${STICKERS[k][1]}</em> · ${RARE[STICKERS[k][2]]}</span></div>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
  el.onclick = () => el.remove(); setTimeout(() => el.remove(), 2600);
}
function challengeCard() {
  const n = monthCount(); const now = new Date();
  const next = LEVELS.find((l) => n < l.n) || LEVELS[LEVELS.length - 1];
  const got = LEVELS.filter((l) => n >= l.n);
  const pctv = Math.min(100, Math.round((n / LEVELS[2].n) * 100));
  return `<section class="chal">
    <div class="chal-h"><b>${OY[now.getMonth()][0].toUpperCase() + OY[now.getMonth()].slice(1)} musobaqasi</b><span>${n} / ${LEVELS[2].n}</span></div>
    <div class="chal-bar"><i style="width:${pctv}%"></i>${LEVELS.map((l) => `<em class="${n >= l.n ? 'on' : ''}" style="left:${(l.n / LEVELS[2].n) * 100}%;--mc:${l.color}" title="${l.label}">${l.n}</em>`).join('')}</div>
    <p>${n >= LEVELS[2].n ? 'Barakalla! Oltin medalni qo‘lga kiritding! 🏆' : `Kitob o‘qi, ertak tingla, viktorina yech — <b>${next.label}</b> medalgacha ${next.n - n} ta qoldi.`}</p>
    ${got.length ? `<button class="btn small" data-medal="${got[got.length - 1].label}">${got[got.length - 1].label} medal faxriy yorlig‘i</button>` : ''}
  </section>`;
}
async function showCert(c) {
  const url = await drawCertificate(c);
  const el = document.createElement('div'); el.className = 'sheet-wrap in cert-wrap';
  el.innerHTML = `<div class="sheet cert-sheet" style="transform:none"><button class="icon-btn close" aria-label="Yopish">${I.close()}</button>
    <img class="cert-img" src="${url}" alt="Sertifikat"><div class="sh-btns"><button class="btn big" data-c="save">Sertifikatni saqlash / ulashish</button></div></div>`;
  document.body.appendChild(el);
  el.querySelector('.close').onclick = () => el.remove();
  el.onclick = (e) => { if (e.target === el) el.remove(); };
  el.querySelector('[data-c="save"]').onclick = () => saveImage(url, 'Sahifam-sertifikat-' + c.id + '.png').catch(() => toast('Saqlab bo‘lmadi'));
}
const certId = () => 'S-' + Date.now().toString(36).toUpperCase().slice(-6);
const today2 = () => { const d = new Date(); return d.getDate() + '-' + OY[d.getMonth()] + ', ' + d.getFullYear(); };

// ---------- Ota-onalar: o'qish vaqti, cheklov, reyting ----------
const PAR = 'sahifam:ota';
const VQ = 'sahifam:vaqt';
const dkey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function par() { try { return Object.assign({ limit: 0, reyting: false, viloyat: '' }, JSON.parse(localStorage.getItem(PAR) || '{}')); } catch (e) { return { limit: 0, reyting: false, viloyat: '' }; } }
function setPar(x) { try { localStorage.setItem(PAR, JSON.stringify(Object.assign(par(), x))); } catch (e) {} }
function vaqt() { try { return JSON.parse(localStorage.getItem(VQ) || '{}'); } catch (e) { return {}; } }
const todaySec = () => vaqt()[dkey()] || 0;
let unlockedUntil = 0;
// O'qish/tinglash oynasi ochiq va ekran ko'rinib tursa, har 15 soniyada vaqt qo'shiladi
setInterval(() => {
  if (document.hidden || !document.querySelector('.treader, .reader, .player, .rd')) return;
  const v = vaqt(); const k = dkey(); v[k] = (v[k] || 0) + 15;
  Object.keys(v).sort().slice(0, -60).forEach((x) => delete v[x]);
  try { localStorage.setItem(VQ, JSON.stringify(v)); } catch (e) {}
  checkLimit();
}, 15000);
function checkLimit() {
  const lim = par().limit; if (!lim || Date.now() < unlockedUntil || document.querySelector('.limit-wrap')) return false;
  if (todaySec() < lim * 60) return false;
  document.querySelectorAll('audio').forEach((a) => a.pause());
  const el = document.createElement('div'); el.className = 'limit-wrap';
  el.innerHTML = `<div class="limit-card"><div class="lm-e">🌙</div><h2>Bugungi o‘qish vaqti tugadi</h2>
    <p>Ko‘zlaringga dam ber. Ertaga yangi kitoblar seni kutadi!</p>
    <button class="btn big" data-l="ok">Yaxshi</button><button class="lnk" data-l="par">Ota-ona: yana 15 daqiqa</button></div>`;
  document.body.appendChild(el);
  el.querySelector('[data-l="ok"]').onclick = () => { el.remove(); document.querySelectorAll('.treader, .reader, .player, .rd, .sheet-wrap').forEach((x) => x.remove()); route = 'home'; render(); };
  el.querySelector('[data-l="par"]').onclick = () => parentGate(() => { unlockedUntil = Date.now() + 15 * 60000; el.remove(); });
  return true;
}
// Ota-ona darvozasi: bola yecha olmaydigan ko'paytirish misoli
function parentGate(ok) {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
  const el = document.createElement('div'); el.className = 'sheet-wrap in cert-wrap';
  el.innerHTML = `<div class="sheet gate" style="transform:none"><button class="icon-btn close" aria-label="Yopish">${I.close()}</button>
    <h2>Faqat ota-onalar uchun</h2><p>Davom etish uchun misolni yeching:</p>
    <div class="g-q">${a} × ${b} = ?</div>
    <input id="gAns" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Javob">
    <button class="btn big" id="gOk">Kirish</button></div>`;
  document.body.appendChild(el);
  const inp = el.querySelector('#gAns'); setTimeout(() => inp.focus(), 50);
  const go = () => { if (+inp.value === a * b) { el.remove(); ok(); } else { inp.value = ''; inp.classList.add('bad'); setTimeout(() => inp.classList.remove('bad'), 500); } };
  el.querySelector('#gOk').onclick = go; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
  el.querySelector('.close').onclick = () => el.remove();
}
const mins = (sec) => { const m = Math.round(sec / 60); return m < 60 ? m + ' daq' : Math.floor(m / 60) + ' s ' + (m % 60) + ' d'; };
function scrParents() {
  const u = user(); const p = par(); const v = vaqt(); const d = doneMap();
  const days = [...Array(7)].map((_, k) => { const x = new Date(); x.setDate(x.getDate() - 6 + k); return { k: dkey(x), l: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][x.getDay()], s: v[dkey(x)] || 0 }; });
  const mx = Math.max(600, ...days.map((x) => x.s));
  const week = days.reduce((a, x) => a + x.s, 0);
  const kinds = Object.values(d).reduce((a, x) => { a[x.k] = (a[x.k] || 0) + 1; return a; }, {});
  const last = Object.entries(d).sort((a, b) => b[1].t - a[1].t).slice(0, 5).map(([id, x]) => [byId()[id], x]).filter((x) => x[0]);
  $app.innerHTML = `<main class="page par">
    <header class="bar-h"><button class="icon-btn" data-go="me" aria-label="Orqaga">${I.back()}</button><h1>Ota-onalar bo‘limi</h1></header>
    <section class="p-card">
      <h2>${esc(u.name)}ning o‘qishi</h2>
      <div class="p-stats"><div><b>${mins(todaySec())}</b><span>bugun</span></div><div><b>${mins(week)}</b><span>shu hafta</span></div><div><b>${monthCount()}</b><span>shu oy tugatgan</span></div></div>
      <div class="p-chart" role="img" aria-label="Oxirgi 7 kunlik o‘qish vaqti">${days.map((x) => `<div><i style="height:${Math.max(3, Math.round((x.s / mx) * 100))}%" title="${mins(x.s)}"></i><span>${x.l}</span></div>`).join('')}</div>
      <p class="p-sum">Jami: ${kinds.text || 0} ta kitob o‘qildi · ${kinds.audio || 0} ta ertak tinglandi · ${kinds.quiz || 0} ta viktorina · ${earned().length} ta stiker</p>
      ${last.length ? `<h3>Oxirgi tugatganlari</h3><ul class="p-last">${last.map(([b, x]) => `<li><b>${esc(b.title)}</b><span>${new Date(x.t).getDate()}-${OY[new Date(x.t).getMonth()]}</span></li>`).join('')}</ul>` : ''}
    </section>
    <section class="p-card">
      <h2>Kunlik o‘qish vaqti</h2><p class="p-note">Belgilangan vaqt tugagach, ilova dam olishni taklif qiladi.</p>
      <div class="p-opts">${[0, 15, 30, 45, 60, 90].map((m) => `<button class="chip ${p.limit === m ? 'on' : ''}" data-lim="${m}">${m ? m + ' daqiqa' : 'Cheklovsiz'}</button>`).join('')}</div>
    </section>
    <section class="p-card">
      <h2>Oy yulduzlari reytingi</h2>
      <p class="p-note">Har oy eng ko‘p kitob o‘qigan 3 ta bola bosh sahifada ko‘rsatiladi. Ruxsat bersangiz, faqat <b>ismi</b>, <b>viloyati</b> va <b>shu oy o‘qigan kitoblari soni</b> yuboriladi. Telefon raqami, rasm yoki boshqa ma’lumot yuborilmaydi. Istalgan vaqtda o‘chirib qo‘yishingiz mumkin.</p>
      <label class="p-sw"><input type="checkbox" id="rOn" ${p.reyting ? 'checked' : ''}><span>Reytingda ishtirok etish</span></label>
      <select id="rVil" ${p.reyting ? '' : 'disabled'} aria-label="Viloyat"><option value="">Viloyatni tanlang</option>${VILOYATLAR.map((x) => `<option ${p.viloyat === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
    </section>
  </main>`;
  $app.querySelectorAll('[data-lim]').forEach((b) => b.onclick = () => { setPar({ limit: +b.dataset.lim }); unlockedUntil = 0; scrParents(); toast('Saqlandi'); });
  const on = $app.querySelector('#rOn'), vil = $app.querySelector('#rVil');
  on.onchange = () => { vil.disabled = !on.checked; setPar({ reyting: on.checked }); if (on.checked) { if (!par().viloyat) toast('Endi viloyatni tanlang'); syncScore(); } else { deleteScore(); toast('Reytingdan chiqarildi'); } };
  vil.onchange = () => { setPar({ viloyat: vil.value }); syncScore(); toast('Saqlandi'); };
}
// ---------- Oy yulduzlari (Top 3) — faqat ota-ona ruxsati bilan ----------
function syncScore() {
  const p = par(); if (!p.reyting || !p.viloyat) return;
  sendScore(user().name.split(' ')[0], p.viloyat, monthCount()).then(loadTop).catch(() => {});
}
let TOP = null;
function loadTop() {
  top3().then((r) => { TOP = r; const el = document.getElementById('topBox'); if (el) el.outerHTML = topCard(); }).catch(() => { TOP = []; });
}
function topCard() {
  if (!TOP || !TOP.length) return '<div id="topBox"></div>';
  const m = ['🥇', '🥈', '🥉']; const now = new Date();
  return `<section class="top3" id="topBox"><h2>${OY[now.getMonth()][0].toUpperCase() + OY[now.getMonth()].slice(1)} oyi yulduzlari</h2>
    <ol>${TOP.map((x, k) => `<li class="t${k}"><span class="tm">${m[k]}</span><div><b>${esc(x.ism)}</b><em>${esc(x.viloyat)}</em></div><strong>${x.soni}<small>ta</small></strong></li>`).join('')}</ol>
    ${par().reyting ? '' : '<p>Reytingga qo‘shilish uchun ota-onang <b>Profil → Ota-onalar bo‘limi</b>ga kirsin.</p>'}</section>`;
}

// ---------- Viktorina ----------
let QUIZ = null;
async function quizData() {
  if (QUIZ) return QUIZ;
  try { QUIZ = await (await fetch('./quiz.json')).json(); } catch (e) { QUIZ = {}; }
  try { const r = await fetch(CDN + '/quiz.json'); if (r.ok) QUIZ = Object.assign(QUIZ, await r.json()); } catch (e) {}
  return QUIZ;
}
async function openQuiz(b) {
  const all = (await quizData())[b.id]; if (!all) return;
  const g = G[b.g]; let i = 0, score = 0;
  const host = document.createElement('div'); host.className = 'quiz'; host.style.setProperty('--gc', g.color); host.style.setProperty('--gs', g.soft);
  document.body.appendChild(host);
  const close = () => { host.remove(); render(); };
  function step() {
    if (i >= all.length) return finish();
    const q = all[i];
    host.innerHTML = `<div class="reader-top"><button class="icon-btn" data-q="close" aria-label="Yopish">${I.close()}</button><div class="ttl"><b>Viktorina</b><span>${esc(b.title)}</span></div><span style="width:44px"></span></div>
      <div class="qz-body"><div class="qz-dots">${all.map((_, k) => `<i class="${k < i ? 'd' : k === i ? 'c' : ''}"></i>`).join('')}</div>
      <p class="qz-n">${i + 1}-savol</p><h2>${esc(q.q)}</h2>
      <div class="qz-ans">${q.a.map((a, k) => `<button class="qz-a" data-k="${k}"><span>${'ABCD'[k]}</span>${esc(a)}</button>`).join('')}</div></div>`;
    host.querySelector('[data-q="close"]').onclick = close;
    host.querySelectorAll('.qz-a').forEach((bt) => bt.onclick = () => {
      const k = +bt.dataset.k; const ok = k === q.c; if (ok) score++;
      host.querySelectorAll('.qz-a').forEach((x) => { x.disabled = true; if (+x.dataset.k === q.c) x.classList.add('ok'); });
      if (!ok) bt.classList.add('no');
      setTimeout(() => { i++; step(); }, ok ? 700 : 1400);
    });
  }
  function finish() {
    const pass = score >= 4;
    if (pass) markDone('quiz:' + b.id, 'quiz');
    try { const r = JSON.parse(localStorage.getItem('sahifam:quiz') || '{}'); r[b.id] = Math.max(r[b.id] || 0, score); localStorage.setItem('sahifam:quiz', JSON.stringify(r)); } catch (e) {}
    host.innerHTML = `<div class="reader-top"><button class="icon-btn" data-q="close" aria-label="Yopish">${I.close()}</button><div class="ttl"><b>Natija</b><span>${esc(b.title)}</span></div><span style="width:44px"></span></div>
      <div class="qz-body center"><div class="qz-stars">${'★'.repeat(score)}<s>${'★'.repeat(all.length - score)}</s></div>
      <h2>${score} / ${all.length}</h2><p>${pass ? 'Ajoyib! Kitobni diqqat bilan o‘qibsan. Sertifikatingni ol!' : 'Yaxshi urinish! Kitobni yana bir bor o‘qib, qayta urinib ko‘r.'}</p>
      <div class="sh-btns">${pass ? '<button class="btn big" data-q="cert">🎓 Sertifikatni olish</button>' : '<button class="btn big" data-q="again">Qayta urinish</button>'}<button class="btn ghost" data-q="close2">Yopish</button></div></div>`;
    host.querySelector('[data-q="close"]').onclick = close; host.querySelector('[data-q="close2"]').onclick = close;
    const a = host.querySelector('[data-q="again"]'); if (a) a.onclick = () => { i = 0; score = 0; step(); };
    const c = host.querySelector('[data-q="cert"]');
    if (c) c.onclick = () => showCert({ name: user().name, line: `“${b.title}”${b.author ? ' (' + b.author + ')' : ''} kitobini o‘qib, viktorinani muvaffaqiyatli yechgani uchun`, score, total: all.length, date: today2(), id: certId() });
  }
  step();
}

// ---------- Lug'at ----------
let LUG = null;
async function lugat() {
  if (!LUG) { try { LUG = await (await fetch('./lugat.json')).json(); } catch (e) { try { LUG = await (await fetch(CDN + '/lugat.json')).json(); } catch (x) { LUG = {}; } } }
  return LUG;
}
function wordAt(x, y) {
  let r = null;
  if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
  else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); } }
  if (!r || !r.startContainer || r.startContainer.nodeType !== 3) return '';
  const t = r.startContainer.textContent; let a = r.startOffset, b2 = r.startOffset;
  const W = /[A-Za-zʻ‘’'ʼ\-]/;
  while (a > 0 && W.test(t[a - 1])) a--; while (b2 < t.length && W.test(t[b2])) b2++;
  return t.slice(a, b2);
}
async function explain(word, x, y) {
  const L = await lugat(); let w = word.toLowerCase().replace(/['’ʼ`]/g, '‘').replace(/^-|-$/g, '');
  let hit = null;
  for (let n = w.length; n >= 3 && !hit; n--) if (L[w.slice(0, n)]) hit = w.slice(0, n);
  document.querySelectorAll('.bubble').forEach((e) => e.remove());
  if (!hit) return;
  const el = document.createElement('div'); el.className = 'bubble';
  el.innerHTML = `<b>${esc(hit)}</b><span>${esc(L[hit])}</span>`;
  document.body.appendChild(el);
  const bw = Math.min(300, window.innerWidth - 24);
  el.style.width = bw + 'px'; el.style.left = Math.max(12, Math.min(window.innerWidth - bw - 12, x - bw / 2)) + 'px';
  el.style.top = (y > window.innerHeight * 0.6 ? y - el.offsetHeight - 16 : y + 24) + 'px';
  setTimeout(() => el.remove(), 5000);
}

// ---------- Bo'limni telefonga saqlash ----------
async function saveGroup(g) {
  const list = catalog.books.filter((b) => b.g === g && b.kind !== 'audio');
  const bar = document.createElement('div'); bar.className = 'toast upd'; document.body.appendChild(bar);
  let ok = 0;
  for (let k = 0; k < list.length; k++) {
    const b = list[k]; bar.textContent = `Saqlanmoqda: ${k + 1} / ${list.length}`;
    try {
      if (b.latin || b.kind === 'text') {
        const key = 'text:' + b.id;
        if (!(await idbGet(key))) { let r = await fetch(CDN + '/text/' + b.id + '.txt').catch(() => null); if (!r || !r.ok) r = await fetch(LIVE_CDN + '/text/' + b.id + '.txt'); if (r.ok) await idbSet(key, await r.text()); }
      } else await ensureSaved(b);
      ok++;
    } catch (e) { /* keyingisiga o'tamiz */ }
  }
  bar.textContent = `${ok} ta kitob telefonga saqlandi ✓`; setTimeout(() => bar.remove(), 3000);
}

// ---------- Ekranlar ----------
let route = 'home';
let sel = null;        // tanlangan yosh bo'limi
let query = '';
let qGroup = '';

function scrWelcome() {
  let age = (user() && user().g) || 'h710';
  $app.innerHTML = `<main class="welcome">
    <div class="w-top">
      ${logo(72)}
      <h1>Sahifam</h1>
      <p>Har kuni bir sahifa — kitobga do‘st bo‘lamiz!</p>
    </div>
    <form class="w-card" id="wf">
      <label for="nm">Isming nima?</label>
      <input id="nm" autocomplete="given-name" placeholder="Masalan: Madina" maxlength="30" required>
      <span class="lbl">Yoshing nechada?</span>
      <div class="ages">${GROUPS.map((g) => `<button type="button" class="age ${g.id === age ? 'on' : ''}" data-age="${g.id}" style="--gc:${g.color};--gs:${g.soft}">
        <b>${g.age}</b><span>${g.title}</span></button>`).join('')}</div>
      <button class="btn big" type="submit">Boshlash</button>
    </form>
  </main>`;
  $app.querySelectorAll('[data-age]').forEach((b) => b.onclick = () => {
    age = b.dataset.age; $app.querySelectorAll('[data-age]').forEach((x) => x.classList.toggle('on', x === b));
  });
  $app.querySelector('#wf').onsubmit = (e) => {
    e.preventDefault();
    const name = $app.querySelector('#nm').value.trim();
    if (!name) return;
    store.setUser({ name, g: age, at: Date.now() });
    sel = age; route = 'home'; render();
  };
}

function scrHome() {
  const u = user(); const g = sel || u.g; sel = g;
  const books = catalog.books;
  const ids = byId();
  const recent = store.recent().filter((p) => ids[p.id]).slice(0, 1).map((p) => ids[p.id]);
  const mine = books.filter((b) => b.g === g && b.kind !== 'audio' && !b.lang);
  const langs = books.filter((b) => b.lang);
  const aud = books.filter((b) => b.g === g && b.kind === 'audio');
  const nBooks = books.filter((b) => b.kind !== 'audio').length;
  const top = books.filter((b) => b.kind !== 'audio').sort((a, b) => (b.dl || 0) - (a.dl || 0)).slice(0, 12);
  const st = stats();
  const grp = G[g];
  const hour = new Date().getHours();
  const hi = hour < 11 ? 'Xayrli tong' : hour < 18 ? 'Salom' : 'Xayrli kech';
  $app.innerHTML = `<main class="page">
    <header class="hero">
      <div class="hero-row">
        <div><p class="hi">${hi},</p><h1>${esc(u.name)}!</h1></div>
        <button class="ava" data-go="me" aria-label="Profil">${esc(u.name.slice(0, 1).toUpperCase())}</button>
      </div>
      <div class="streak">
        <div><b>${st.streak}</b><span>kun ketma-ket</span></div>
        <div><b>${st.pages}</b><span>sahifa o‘qildi</span></div>
        <div><b>${nBooks}</b><span>kitob bor</span></div>
      </div>
    </header>
    ${recent.length ? `<section class="cont">
      <button class="cont-card" data-book="${esc(recent[0].id)}">
        ${cover(recent[0], 'sm')}
        <div class="cont-t"><span>Davom ettiramiz</span><b>${esc(recent[0].title)}</b>
        <span class="bar wide"><i style="width:${pct(recent[0])}%"></i></span>
        <em>${(store.progress(recent[0].id) || {}).page || 1}-sahifa · ${pct(recent[0])}%</em></div>
      </button></section>` : ''}
    <figure class="quote">
      <blockquote>Kitob o‘qiydigan odam teran va sog‘lom fikrlaydi.</blockquote>
      <figcaption><b>Shavkat Mirziyoyev</b><span>O‘zbekiston Respublikasi Prezidenti</span></figcaption>
    </figure>
    ${challengeCard()}
    ${topCard()}
    <section class="ribbons" aria-label="Yosh bo‘limlari">
      ${GROUPS.map((x) => `<button class="rib ${x.id === g ? 'on' : ''}" data-sel="${x.id}" style="--gc:${x.color};--gs:${x.soft}"><b>${x.age}</b><span>yosh</span></button>`).join('')}
    </section>
    <section class="grp-h" style="--gc:${grp.color}">
      <div class="grp-row"><div><h2>${grp.title}</h2><p>${grp.sub} · ${mine.length} ta kitob${aud.length ? ' · ' + aud.length + ' ta ovozli ertak' : ''}</p></div>
      <button class="dl-btn" data-savegrp="${g}" aria-label="Bo‘limni telefonga saqlash">${I.download(20)}<span>Saqlash</span></button></div>
    </section>
    ${aud.length ? `<section class="shelf audio-shelf"><div class="shelf-h"><h2>🎧 Ovozli ertaklar</h2><span class="hint">Tinglaymiz</span></div><div class="row">${aud.map(card).join('')}</div></section>
    <section class="shelf-h only"><h2>📚 Kitoblar</h2></section>` : ''}
    <div class="grid">${mine.map(card).join('')}</div>
    ${shelf('Eng ko‘p o‘qilganlar', top)}
    ${shelf('🌍 Ingliz va rus tilida', langs)}
    <footer class="credit">Kitoblar manbasi: Ziyouz.com kutubxonasi<br>${APP.name} ${APP.version} · Muallif: ${esc(AUTHOR.name)}</footer>
  </main>${nav('home')}`;
}

function scrSearch() {
  const norm = (s) => String(s).toLowerCase().replace(/[‘’ʻʼ'`]/g, '');
  const q = norm(query);
  let res = catalog.books.filter((b) => (!qGroup || (qGroup === 'en' || qGroup === 'ru' ? b.lang === qGroup : b.g === qGroup && !b.lang)) && (!q || norm(b.title + ' ' + (b.author || '')).includes(q)));
  $app.innerHTML = `<main class="page">
    <header class="bar-h"><h1>Qidirish</h1></header>
    <div class="search"><span>${I.search()}</span><input id="q" type="search" placeholder="Kitob yoki muallif nomi" value="${esc(query)}"></div>
    <div class="chips">
      <button class="chip ${!qGroup ? 'on' : ''}" data-qg="">Hammasi</button>
      <button class="chip ${qGroup === 'en' ? 'on' : ''}" data-qg="en">Inglizcha</button>
      <button class="chip ${qGroup === 'ru' ? 'on' : ''}" data-qg="ru">Ruscha</button>
      ${GROUPS.map((g) => `<button class="chip ${qGroup === g.id ? 'on' : ''}" data-qg="${g.id}" style="--gc:${g.color}">${g.age} yosh</button>`).join('')}
    </div>
    <p class="count">${res.length} ta kitob</p>
    <div class="grid">${res.slice(0, 120).map(card).join('')}</div>
    ${res.length ? '' : `<div class="empty"><b>Hech narsa topilmadi</b><span>Boshqa so‘z bilan qidirib ko‘ring.</span></div>`}
  </main>${nav('search')}`;
  const inp = $app.querySelector('#q');
  inp.oninput = () => { query = inp.value; const pos = inp.selectionStart; scrSearch(); bind(); const n = $app.querySelector('#q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
  $app.querySelectorAll('[data-qg]').forEach((b) => b.onclick = () => { qGroup = b.dataset.qg; render(); });
}

function scrShelf() {
  const ids = byId();
  const reading = store.recent().filter((p) => ids[p.id]).map((p) => ids[p.id]);
  const saved = store.savedList().filter((s) => ids[s.id] && !reading.find((b) => b.id === s.id)).map((s) => ids[s.id]);
  const st = stats();
  const badges = [
    [1, 'Birinchi kitob', st.started >= 1], [100, '100 sahifa', st.pages >= 100], [3, '3 kun ketma-ket', st.streak >= 3],
    [5, '5 ta kitob', st.started >= 5], [500, '500 sahifa', st.pages >= 500], [7, 'Bir hafta', st.streak >= 7]
  ];
  $app.innerHTML = `<main class="page">
    <header class="bar-h"><h1>Javonim</h1></header>
    <section class="stats">
      <div><b>${st.started}</b><span>boshlangan</span></div>
      <div><b>${st.done}</b><span>tugatilgan</span></div>
      <div><b>${st.pages}</b><span>sahifa</span></div>
    </section>
    <section class="album"><h2>Stikerlar albomim <span>${earned().length} / ${STICKERS.length}</span></h2>
      <div class="al-grid">${STICKERS.map((st, k) => { const on = earned().includes(k); return `<figure class="${on ? 'on r' + st[2] : ''}">${stickerSvg(k, !on)}<figcaption>${on ? st[1] : RARE[st[2]]}</figcaption></figure>`; }).join('')}</div>
      <p class="al-hint">Har bir tugatilgan kitob, tinglangan ertak va yechilgan viktorina uchun yangi stiker olasan.</p>
    </section>
    <section class="badges"><h2>Yutuqlarim</h2>
      <div class="bd-row">${badges.map(([n, l, ok]) => `<div class="bd ${ok ? 'ok' : ''}"><i>${ok ? '★' : '☆'}</i><span>${l}</span></div>`).join('')}</div>
    </section>
    ${reading.length ? `<section class="shelf"><div class="shelf-h"><h2>O‘qiyotganlarim</h2></div><div class="grid">${reading.map(card).join('')}</div></section>` : ''}
    ${saved.length ? `<section class="shelf"><div class="shelf-h"><h2>Telefonga saqlanganlar</h2></div><div class="grid">${saved.map(card).join('')}</div></section>` : ''}
    ${!reading.length && !saved.length ? `<div class="empty"><b>Javon hozircha bo‘sh</b><span>Biror kitobni ochsang, u shu yerda turadi.</span><button class="btn" data-go="home">Kitob tanlash</button></div>` : ''}
  </main>${nav('shelf')}`;
}

function scrAuthor() {
  const tg = 'https://t.me/' + AUTHOR.telegram;
  const tel = 'tel:' + AUTHOR.phone.replace(/\s/g, '');
  $app.innerHTML = `<main class="page">
    <header class="bar-h"><h1>Muallif</h1></header>
    <section class="author">
      <div class="au-ava">${esc(AUTHOR.name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</div>
      <h2>${esc(AUTHOR.name)}</h2>
      <p class="au-role">Sahifam va Darsligim ilovalari muallifi</p>
      <div class="au-btns">
        <a class="btn" href="${tg}" target="_blank" rel="noopener">${I.globe ? I.globe(20) : ''}Telegram: @${esc(AUTHOR.telegram)}</a>
        <a class="btn ghost" href="${tel}">${I.phone(20)}${esc(AUTHOR.phone)}</a>
      </div>
    </section>
    <section class="about">
      <h2>Sahifam haqida</h2>
      <p>Sahifam — 3 yoshdan 14 yoshgacha bo‘lgan bolalar uchun bepul kitob javoni. Kitoblar yosh bo‘yicha to‘rt bo‘limga ajratilgan: kichkintoylar uchun she’rlar, ertaklar, hikoyalar va sarguzasht kitoblari.</p>
      <ul>
        <li><b>${catalog.books.length} ta kitob</b> — barchasi bepul</li>
        <li><b>Internetsiz o‘qish</b> — kitobni bir marta saqlasang bo‘ldi</li>
        <li><b>Reklama yo‘q</b>. Ma’lumot faqat ota-ona reytingga ruxsat bersa yuboriladi (ism, viloyat, kitoblar soni)</li>
        <li><b>Qayerda to‘xtaganing</b> eslab qolinadi</li>
      </ul>
      <p class="src">Kitoblar manbasi: Ziyouz.com elektron kutubxonasi. Mualliflik huquqi asar mualliflari va nashriyotlarga tegishli.</p>
    </section>
    <section class="about twin">
      <h2>Maktab darsliklari kerakmi?</h2>
      <p>1–11-sinf darsliklari va testlar <b>Darsligim</b> ilovasida.</p>
      <a class="btn ghost" href="https://is.gd/darsligimuz" target="_blank" rel="noopener">Darsligim’ni yuklab olish</a>
    </section>
    <footer class="credit">${APP.name} ${APP.version} · yangilanish ${APP.build || ''}</footer>
  </main>${nav('author')}`;
}

function scrMe() {
  const u = user();
  $app.innerHTML = `<main class="page">
    <header class="bar-h"><button class="icon-btn" data-go="home" aria-label="Orqaga">${I.back()}</button><h1>Profilim</h1></header>
    <form class="w-card flat" id="pf">
      <label for="nm">Ismim</label>
      <input id="nm" value="${esc(u.name)}" maxlength="30" required>
      <span class="lbl">Yoshim</span>
      <div class="ages">${GROUPS.map((g) => `<button type="button" class="age ${g.id === u.g ? 'on' : ''}" data-age="${g.id}" style="--gc:${g.color};--gs:${g.soft}"><b>${g.age}</b><span>${g.title}</span></button>`).join('')}</div>
      <button class="btn big" type="submit">Saqlash</button>
    </form>
    <section class="w-card flat"><span class="lbl">Ko‘rinish</span>
      <div class="theme-row">${[['auto', 'Telefonga qarab'], ['light', '☀️ Kunduzgi'], ['dark', '🌙 Tungi']].map(([k, l]) => `<button type="button" class="chip ${theme() === k ? 'on' : ''}" data-theme="${k}">${l}</button>`).join('')}</div>
    </section>
    <button class="par-entry" id="shareApp"><span>💌</span><div><b>Do‘stlarga ulashish</b><em>Sahifam havolasini yuborish</em></div>${I.back()}</button>
    <button class="par-entry" id="toPar"><span>👨‍👩‍👧</span><div><b>Ota-onalar bo‘limi</b><em>O‘qish vaqti, statistika, kunlik cheklov</em></div>${I.back()}</button>
  </main>`;
  $app.querySelector('#toPar').onclick = () => parentGate(() => { route = 'ota'; render(); });
  $app.querySelector('#shareApp').onclick = shareApp;
  $app.querySelectorAll('[data-theme]').forEach((b) => b.onclick = () => { try { localStorage.setItem(THEME, b.dataset.theme); } catch (e) {} applyTheme(); $app.querySelectorAll('[data-theme]').forEach((x) => x.classList.toggle('on', x === b)); });
  let age = u.g;
  $app.querySelectorAll('[data-age]').forEach((b) => b.onclick = () => { age = b.dataset.age; $app.querySelectorAll('[data-age]').forEach((x) => x.classList.toggle('on', x === b)); });
  $app.querySelector('#pf').onsubmit = (e) => {
    e.preventDefault(); const name = $app.querySelector('#nm').value.trim(); if (!name) return;
    store.setUser(Object.assign({}, u, { name, g: age })); sel = age; route = 'home'; render(); toast('Saqlandi');
  };
}

// Kitob haqida pastdan chiquvchi oyna
function openBook(id) {
  const b = byId()[id]; if (!b) return;
  if (checkLimit()) return;
  if (b.kind === 'audio') { openAudio(b); return; }
  const g = G[b.g];
  const p = store.progress(b.id);
  const sheet = document.createElement('div');
  sheet.className = 'sheet-wrap';
  sheet.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(b.title)}" style="--gc:${g.color};--gs:${g.soft}">
    <button class="icon-btn close" aria-label="Yopish">${I.close()}</button>
    <div class="sh-top">${cover(b, 'lg')}
      <div class="sh-info">
        <span class="tag">${g.age} yosh · ${g.title}</span>
        <h2>${esc(b.title)}</h2>
        ${b.author ? `<p class="au">${esc(b.author)}</p>` : ''}
        <p class="meta">${b.pages ? b.pages + ' sahifa' : ''}${b.mb ? ' · ' + b.mb + ' MB' : ''}</p>
        ${b.script || b.latin ? `<p class="script ${b.script}">${b.script === 'kirill' ? 'Asl kitob kirill yozuvida' : b.script === 'lotin' ? 'Asl kitob lotin yozuvida' : ''}${b.latin && b.script !== 'lotin' ? (b.script ? ' · ' : '') + 'lotinchasi bor' : ''}</p>` : ''}
      </div>
    </div>
    ${p && p.page ? `<p class="sh-prog">${p.page}-sahifada to‘xtagansan · ${pct(b)}%</p>` : ''}
    <div class="sh-btns">
      ${b.kind === 'text' ? `<button class="btn big" data-a="text">${p && p.page ? 'Davom ettirish' : 'O‘qishni boshlash'}</button>` : b.latin && b.script !== 'lotin' ? `<button class="btn big" data-a="text">${p && p.mode === 'text' ? 'Lotinchada davom ettirish' : 'Lotincha o‘qish'}</button>
      <button class="btn ghost" data-a="read">Asl kitobni ochish (PDF)</button>` : `<button class="btn big" data-a="read">${p && p.page ? 'Davom ettirish' : 'O‘qishni boshlash'}</button>`}
      ${b.kind === 'text' ? '' : `<button class="btn ghost" data-a="save">${store.isSaved(b.id) ? 'Telefonda saqlangan ✓' : 'Telefonga saqlash'}</button>`}
    </div>
    <div data-quiz></div>
    <p class="src">${b.lang === 'en' ? 'Manba: Project Gutenberg' : b.lang === 'ru' ? 'Manba: Vikiteka (ru.wikisource.org)' : 'Manba: Ziyouz.com kutubxonasi'}</p>
  </div>`;
  document.body.appendChild(sheet);
  quizData().then((Q) => {
    if (!Q[b.id]) return;
    const best = (() => { try { return JSON.parse(localStorage.getItem('sahifam:quiz') || '{}')[b.id]; } catch (e) { return 0; } })();
    const h = sheet.querySelector('[data-quiz]');
    h.innerHTML = `<button class="quiz-btn">🧩 Viktorina — 5 savol${best ? ` <em>eng yaxshi natija: ${best}/5</em>` : ''}</button>`;
    h.querySelector('button').onclick = () => { close(); openQuiz(b); };
  });
  requestAnimationFrame(() => sheet.classList.add('in'));
  const close = () => { sheet.classList.remove('in'); setTimeout(() => sheet.remove(), 220); };
  sheet.onclick = (e) => { if (e.target === sheet) close(); };
  sheet.querySelector('.close').onclick = close;
  const rd = sheet.querySelector('[data-a="read"]');
  if (rd) rd.onclick = () => { close(); read(b); };
  const tx = sheet.querySelector('[data-a="text"]');
  if (tx) tx.onclick = () => { close(); readText(b); };
  const sv = sheet.querySelector('[data-a="save"]');
  if (sv) sv.onclick = async () => {
    if (store.isSaved(b.id)) return;
    sv.disabled = true;
    try {
      await ensureSaved(b, (f) => { sv.textContent = 'Saqlanmoqda… ' + Math.round(f * 100) + '%'; });
      sv.textContent = 'Telefonda saqlangan ✓'; toast(t.savedOffline);
    } catch (e) { sv.textContent = 'Telefonga saqlash'; toast(t.loadError); }
    sv.disabled = false;
  };
}

function read(b) {
  markDay();
  const host = document.createElement('div');
  document.body.appendChild(host);
  openReader(host, Object.assign({ color: G[b.g].color }, b), b.title, t, () => {
    host.remove();
    const p = store.progress(b.id); if (p && p.pages && p.page >= p.pages - 1) markDone(b.id, 'book');
    render();
  }, toast);
}

// Ovozli ertak pleyeri
function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
function openAudio(b) {
  markDay();
  const list = catalog.books.filter((x) => x.kind === 'audio' && x.g === b.g);
  let idx = Math.max(0, list.findIndex((x) => x.id === b.id));
  const host = document.createElement('div');
  host.className = 'player';
  document.body.appendChild(host);
  const audio = new Audio(); audio.preload = 'metadata';
  let sleepMin = 0, sleepT = 0;
  const setSleep = () => {
    sleepMin = { 0: 10, 10: 20, 20: 30, 30: 0 }[sleepMin]; clearTimeout(sleepT);
    if (sleepMin) sleepT = setTimeout(() => { let v = 1; const f = setInterval(() => { v -= 0.1; audio.volume = Math.max(0, v); if (v <= 0) { clearInterval(f); audio.pause(); audio.volume = 1; toast('Xayrli tun! 🌙'); } }, 400); }, sleepMin * 60000);
    const e = host.querySelector('[data-p="sleep"]'); if (e) e.textContent = '🌙 Uyqu taymeri: ' + (sleepMin ? sleepMin + ' daqiqa' : 'o‘chiq');
  };
  let saveT = 0;
  function show() {
    const cur = list[idx]; const g = G[cur.g];
    host.style.setProperty('--gc', g.color); host.style.setProperty('--gs', g.soft);
    host.innerHTML = `<div class="reader-top"><button class="icon-btn" data-p="close" aria-label="Yopish">${I.back()}</button><div class="ttl"><b>Ovozli ertak</b><span>${idx + 1} / ${list.length}</span></div><span style="width:44px"></span></div>
      <div class="pl-body">
        <div class="pl-cover">${cover(cur, 'xl')}</div>
        <h2>${esc(cur.title)}</h2>
        <p class="pl-src">Ziyouz.com · “Bolalik kunlarimda”</p>
        <input type="range" min="0" max="1000" value="0" data-p="seek" aria-label="Vaqt">
        <div class="pl-time"><span data-p="t">0:00</span><span data-p="d">…</span></div>
        <div class="pl-ctl">
          <button class="icon-btn" data-p="prev" aria-label="Oldingi">${I.left(30)}</button>
          <button class="pl-play" data-p="play" aria-label="Tinglash">▶</button>
          <button class="icon-btn" data-p="next" aria-label="Keyingi">${I.right(30)}</button>
        </div>
        <button class="sleep" data-p="sleep">🌙 Uyqu taymeri: ${sleepMin ? sleepMin + ' daqiqa' : 'o‘chiq'}</button>
        <p class="pl-msg" data-p="msg"></p>
      </div>`;
    const q = (k) => host.querySelector('[data-p="' + k + '"]');
    audio.src = cur.audio;
    const pos = store.audioPos(cur.id); if (pos) audio.currentTime = pos;
    q('play').onclick = () => { if (audio.paused) audio.play().catch(() => { q('msg').textContent = 'Ovoz yuklanmadi. Internetni tekshiring.'; }); else audio.pause(); };
    q('prev').onclick = () => { if (idx > 0) { idx--; show(); audio.play().catch(() => {}); } };
    q('next').onclick = () => { if (idx < list.length - 1) { idx++; show(); audio.play().catch(() => {}); } };
    q('seek').oninput = (e) => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; };
    q('close').onclick = () => { clearTimeout(sleepT); audio.pause(); audio.src = ''; host.remove(); render(); };
    q('sleep').onclick = setSleep;
  }
  audio.addEventListener('play', () => { const e = host.querySelector('[data-p="play"]'); if (e) e.textContent = '❚❚'; });
  audio.addEventListener('pause', () => { const e = host.querySelector('[data-p="play"]'); if (e) e.textContent = '▶'; });
  audio.addEventListener('waiting', () => { const e = host.querySelector('[data-p="msg"]'); if (e) e.textContent = 'Yuklanmoqda…'; });
  audio.addEventListener('playing', () => { const e = host.querySelector('[data-p="msg"]'); if (e) e.textContent = ''; });
  audio.addEventListener('loadedmetadata', () => { const e = host.querySelector('[data-p="d"]'); if (e) e.textContent = fmt(audio.duration); });
  audio.addEventListener('timeupdate', () => {
    const s1 = host.querySelector('[data-p="seek"]'); const t1 = host.querySelector('[data-p="t"]');
    if (s1 && audio.duration) s1.value = Math.round((audio.currentTime / audio.duration) * 1000);
    if (t1) t1.textContent = fmt(audio.currentTime);
    clearTimeout(saveT); saveT = setTimeout(() => store.setAudioPos(list[idx].id, audio.currentTime), 1000);
  });
  audio.addEventListener('ended', () => { store.setAudioPos(list[idx].id, 0); markDone(list[idx].id, 'audio'); if (idx < list.length - 1) { idx++; show(); audio.play().catch(() => {}); } });
  show();
  audio.play().catch(() => {});
}

// Lotincha matnli o'quvchi: kirill yozuvidagi kitob matni lotinga o'girilgan
const FKEY = 'sahifam:font';
async function readText(b) {
  markDay();
  const host = document.createElement('div');
  host.className = 'treader';
  let fs = 19; try { fs = +localStorage.getItem(FKEY) || 19; } catch (e) {}
  host.innerHTML = `<div class="reader-top">
      <button class="icon-btn" data-t="close" aria-label="Orqaga">${I.back()}</button>
      <div class="ttl"><b>${esc(b.title)}</b><span data-t="pct">${b.lang === 'en' ? 'Ingliz tilida' : b.lang === 'ru' ? 'Rus tilida' : b.kind === 'text' ? 'Kitob' : 'Lotin yozuvida'}</span></div>
      <button class="icon-btn" data-t="night" aria-label="Tungi rejim">🌙</button>
      <button class="icon-btn" data-t="minus" aria-label="Kichikroq harf">A−</button>
      <button class="icon-btn" data-t="plus" aria-label="Kattaroq harf">A+</button>
    </div>
    <div class="tbody" data-t="body"><div class="reader-msg"><div class="spin"></div>Yuklanmoqda…</div></div>`;
  document.body.appendChild(host);
  const body = host.querySelector('[data-t="body"]');
  const setFs = () => { body.style.fontSize = fs + 'px'; try { localStorage.setItem(FKEY, fs); } catch (e) {} };
  setFs();
  const key = 'text:' + b.id;
  let text = null;
  try { text = await idbGet(key); } catch (e) {}
  if (!text) {
    try {
      let r = await fetch(CDN + '/text/' + b.id + '.txt').catch(() => null);
      if (!r || !r.ok) r = await fetch(LIVE_CDN + '/text/' + b.id + '.txt');
      if (!r.ok) throw new Error(r.status);
      text = await r.text();
      try { await idbSet(key, text); } catch (e) {}
    } catch (e) {
      body.innerHTML = `<div class="reader-msg"><p>Matn yuklanmadi. Internetni tekshirib, qayta urinib ko‘ring.</p></div>`;
    }
  }
  if (text) {
    body.innerHTML = '<article>' + (b.tx === 'tr' ? '<p class="note">Bu kitob kirill yozuvidan lotinchaga avtomatik o‘girilgan. Ba’zi so‘zlarda kichik xatolar bo‘lishi mumkin — asl kitobni “Asl kitob” tugmasi bilan ochsa bo‘ladi.</p>' : '') + text.split('\n\n').map((p) => '<p>' + esc(p) + '</p>').join('') + '<p class="end">Tamom</p></article>';
    const p = store.progress(b.id);
    if (p && p.mode === 'text' && p.pages) requestAnimationFrame(() => { body.scrollTop = (p.page / p.pages) * (body.scrollHeight - body.clientHeight); });
  }
  let t0 = 0;
  body.addEventListener('scroll', () => {
    const max = body.scrollHeight - body.clientHeight; if (max <= 0) return;
    const pc = Math.round((body.scrollTop / max) * 100);
    host.querySelector('[data-t="pct"]').textContent = (b.lang === 'en' ? 'Ingliz tilida' : b.lang === 'ru' ? 'Rus tilida' : 'Lotin yozuvida') + ' · ' + pc + '%';
    clearTimeout(t0); t0 = setTimeout(() => store.setProgress(b.id, { page: pc, pages: 100, mode: 'text', title: b.title }), 400);
    if (pc >= 96) markDone(b.id, 'book');
  });
  const NKEY = 'sahifam:night';
  const setNight = (on) => { host.classList.toggle('night', on); try { localStorage.setItem(NKEY, on ? '1' : ''); } catch (e) {} };
  try { setNight(!!localStorage.getItem(NKEY)); } catch (e) {}
  host.querySelector('[data-t="night"]').onclick = () => setNight(!host.classList.contains('night'));
  body.addEventListener('click', (e) => { const w = wordAt(e.clientX, e.clientY); if (w && w.length > 2) explain(w, e.clientX, e.clientY); });
  host.querySelector('[data-t="minus"]').onclick = () => { fs = Math.max(14, fs - 2); setFs(); };
  host.querySelector('[data-t="plus"]').onclick = () => { fs = Math.min(30, fs + 2); setFs(); };
  host.querySelector('[data-t="close"]').onclick = () => { host.remove(); render(); };
}

// ---------- Boshqaruv ----------
function bind() {
  $app.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => { route = b.dataset.go; render(); window.scrollTo(0, 0); });
  $app.querySelectorAll('[data-sel]').forEach((b) => b.onclick = () => { sel = b.dataset.sel; render(); });
  $app.querySelectorAll('[data-savegrp]').forEach((b) => b.onclick = () => saveGroup(b.dataset.savegrp));
  $app.querySelectorAll('[data-medal]').forEach((b) => b.onclick = () => {
    const l = LEVELS.find((x) => x.label === b.dataset.medal); const now = new Date();
    showCert({ name: user().name, line: `${OY[now.getMonth()]} oyidagi “Yosh kitobxon” musobaqasida ${monthCount()} ta kitob va ertak bilan ${l.label.toLowerCase()} medalga sazovor bo‘lgani uchun`, medal: l, score: 0, total: 0, date: today2(), id: certId() });
  });
}

let shownRoute = '';
function render() {
  if (!user()) { scrWelcome(); return; }
  ({ home: scrHome, search: scrSearch, shelf: scrShelf, author: scrAuthor, me: scrMe, ota: scrParents }[route] || scrHome)();
  // Faqat boshqa ekranga o'tilganda yumshoq paydo bo'lish
  if (shownRoute !== route) { const pg = $app.querySelector('.page'); if (pg) pg.classList.add('enter'); window.scrollTo(0, 0); shownRoute = route; }
  bind();
}

// ---------- Tungi rejim ----------
const THEME = 'sahifam:tema';
function theme() { try { return localStorage.getItem(THEME) || 'auto'; } catch (e) { return 'auto'; } }
const sysDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme() {
  const t = theme(); const dark = t === 'dark' || (t === 'auto' && sysDark && sysDark.matches);
  document.documentElement.classList.toggle('dark', !!dark);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = dark ? '#13112A' : '#5B3FD4';
}
applyTheme();
if (sysDark && sysDark.addEventListener) sysDark.addEventListener('change', applyTheme);

// ---------- Android "Orqaga" tugmasi: ilova yopilib qolmasin ----------
function goBack() {
  const lim = document.querySelector('.limit-wrap'); if (lim) { lim.querySelector('[data-l="ok"]').click(); return true; }
  const layers = [...document.querySelectorAll('.bubble, .sheet-wrap, .quiz, .player, .treader, .reader')];
  const top = layers[layers.length - 1];
  if (top) {
    if (top.classList.contains('bubble')) { top.remove(); return true; }
    const btn = top.querySelector('.close, [data-q="close"], [data-p="close"], [data-r="close"], [data-t="close"], [aria-label="Yopish"], [aria-label="Orqaga"]');
    if (btn) btn.click(); else top.remove();
    return true;
  }
  if (user() && route !== 'home') { route = route === 'ota' ? 'me' : 'home'; render(); return true; }
  return false;
}
try {
  if (Capacitor.isNativePlatform()) App.addListener('backButton', () => { if (!goBack()) App.exitApp(); });
} catch (e) { /* eski ilovada plagin yo'q */ }

// ---------- Ilovani do'stga ulashish ----------
async function shareApp() {
  const text = 'Sahifam — 3–14 yoshli bolalar uchun bepul kitoblar va ovozli ertaklar. Yuklab olish: https://is.gd/sahifam';
  try {
    if (Capacitor.isNativePlatform()) { await Share.share({ title: 'Sahifam', text, dialogTitle: 'Ulashish' }); return; }
    if (navigator.share) { await navigator.share({ title: 'Sahifam', text }); return; }
  } catch (e) { return; }
  try { await navigator.clipboard.writeText(text); toast('Havola nusxalandi'); } catch (e) { toast(text); }
}

// ---------- Internet yo'qligini ko'rsatish ----------
function netBadge() {
  let el = document.querySelector('.offline');
  if (navigator.onLine) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'offline'; el.setAttribute('role', 'status'); el.textContent = 'Internet yo‘q — saqlangan kitoblarni o‘qish mumkin'; document.body.appendChild(el); }
}
window.addEventListener('online', netBadge); window.addEventListener('offline', netBadge); netBadge();

// Kitob kartochkasi bosilganda (ro'yxat qayta chizilsa ham ishlaydi)
$app.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-book]');
  if (b) openBook(b.dataset.book);
});

// Ilova kodi yangilanishi (qayta o'rnatmasdan): yuklovchi (tools/live.mjs) yangi kodni olib kelsa
const LIVE = window.__LIVE || 0;
APP.build = LIVE;
window.addEventListener('sahifam-update', () => {
  if (document.querySelector('.reader')) return;
  const el = document.createElement('div'); el.className = 'toast upd';
  el.innerHTML = 'Ilovaning yangi ko‘rinishi tayyor <button>Yangilash</button>';
  el.querySelector('button').onclick = () => location.reload();
  document.body.appendChild(el); setTimeout(() => el.remove(), 12000);
});

loadCatalog().then(render);
loadTop(); syncScore();
render();
// Shu kod muvaffaqiyatli ishga tushdi — yuklovchi buni eslab qoladi
try { localStorage.setItem('sahifam:live-ok', String(LIVE)); } catch (e) { /* */ }
