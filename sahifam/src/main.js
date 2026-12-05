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
import { APP, AUTHOR, GROUPS, REMOTE_CATALOG, LIVE_CDN } from './config.js';
import { getJson } from './net.js';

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

async function loadCatalog() {
  try {
    const r = await fetch('./catalog.json');
    const local = await r.json();
    if (!catalog.version || local.version >= catalog.version) catalog = local;
  } catch (e) { /* ilova ichidagi ro'yxat har doim bor */ }
  getJson(REMOTE_CATALOG).then((remote) => {
    if (remote && remote.books && remote.version > (catalog.version || 0)) {
      catalog = remote; store.setCachedCatalog(remote); render();
    }
  }).catch(() => {});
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
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="18" fill="#5B3FD4"/>
    <path d="M14 18c6-3 12-3 18 1v29c-6-4-12-4-18-1z" fill="#FFFFFF"/>
    <path d="M50 18c-6-3-12-3-18 1v29c6-4 12-4 18-1z" fill="#FFD25C"/>
    <path d="M50 18c-6-3-12-3-18 1v8c6-3 12-3 18 0z" fill="#FFB020"/>
    <path d="M32 19v29" stroke="#3B2797" stroke-width="2.4" stroke-linecap="round"/>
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
  return `<svg class="art" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="140" fill="${c}"/>${shapes}</svg>
    <div class="art-t"><b>${esc(b.title)}</b>${b.author ? `<span>${esc(b.author)}</span>` : ''}</div>`;
}

function cover(b, cls = '') {
  const g = G[b.g] || GROUPS[0];
  const img = coverUrl(b);
  return `<div class="cover ${cls}" style="--gc:${g.color};--gs:${g.soft}">
    ${img ? `<img src="${img}" alt="" loading="lazy" decoding="async" onerror="if(!this.dataset.r){this.dataset.r=1;this.src='${LIVE_CDN}/covers/${b.id}.jpg'}">` : art(b)}
    <span class="fold"></span>
  </div>`;
}

function card(b) {
  const p = pct(b);
  return `<button class="bk" data-book="${esc(b.id)}">
    ${cover(b)}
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
  const mine = books.filter((b) => b.g === g);
  const top = books.slice().sort((a, b) => (b.dl || 0) - (a.dl || 0)).slice(0, 12);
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
        <div><b>${books.length}</b><span>kitob bor</span></div>
      </div>
    </header>
    ${recent.length ? `<section class="cont">
      <button class="cont-card" data-book="${esc(recent[0].id)}">
        ${cover(recent[0], 'sm')}
        <div class="cont-t"><span>Davom ettiramiz</span><b>${esc(recent[0].title)}</b>
        <span class="bar wide"><i style="width:${pct(recent[0])}%"></i></span>
        <em>${(store.progress(recent[0].id) || {}).page || 1}-sahifa · ${pct(recent[0])}%</em></div>
      </button></section>` : ''}
    <section class="ribbons" aria-label="Yosh bo‘limlari">
      ${GROUPS.map((x) => `<button class="rib ${x.id === g ? 'on' : ''}" data-sel="${x.id}" style="--gc:${x.color};--gs:${x.soft}"><b>${x.age}</b><span>yosh</span></button>`).join('')}
    </section>
    <section class="grp-h" style="--gc:${grp.color}">
      <h2>${grp.title}</h2><p>${grp.sub} · ${mine.length} ta kitob</p>
    </section>
    <div class="grid">${mine.map(card).join('')}</div>
    ${shelf('Eng ko‘p o‘qilganlar', top)}
    <footer class="credit">Kitoblar manbasi: Ziyouz.com kutubxonasi<br>${APP.name} ${APP.version} · Muallif: ${esc(AUTHOR.name)}</footer>
  </main>${nav('home')}`;
}

function scrSearch() {
  const norm = (s) => String(s).toLowerCase().replace(/[‘’ʻʼ'`]/g, '');
  const q = norm(query);
  let res = catalog.books.filter((b) => (!qGroup || b.g === qGroup) && (!q || norm(b.title + ' ' + (b.author || '')).includes(q)));
  $app.innerHTML = `<main class="page">
    <header class="bar-h"><h1>Qidirish</h1></header>
    <div class="search"><span>${I.search()}</span><input id="q" type="search" placeholder="Kitob yoki muallif nomi" value="${esc(query)}"></div>
    <div class="chips">
      <button class="chip ${!qGroup ? 'on' : ''}" data-qg="">Hammasi</button>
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
        <li><b>Reklama yo‘q</b>, ma’lumot yig‘ilmaydi</li>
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
  </main>`;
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
      </div>
    </div>
    ${p && p.page ? `<p class="sh-prog">${p.page}-sahifada to‘xtagansan · ${pct(b)}%</p>` : ''}
    <div class="sh-btns">
      <button class="btn big" data-a="read">${p && p.page ? 'Davom ettirish' : 'O‘qishni boshlash'}</button>
      <button class="btn ghost" data-a="save">${store.isSaved(b.id) ? 'Telefonda saqlangan ✓' : 'Telefonga saqlash'}</button>
    </div>
    <p class="src">Manba: Ziyouz.com kutubxonasi</p>
  </div>`;
  document.body.appendChild(sheet);
  requestAnimationFrame(() => sheet.classList.add('in'));
  const close = () => { sheet.classList.remove('in'); setTimeout(() => sheet.remove(), 220); };
  sheet.onclick = (e) => { if (e.target === sheet) close(); };
  sheet.querySelector('.close').onclick = close;
  sheet.querySelector('[data-a="read"]').onclick = () => { close(); read(b); };
  const sv = sheet.querySelector('[data-a="save"]');
  sv.onclick = async () => {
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
  openReader(host, Object.assign({ color: G[b.g].color }, b), b.title, t, () => { host.remove(); render(); }, toast);
}

// ---------- Boshqaruv ----------
function bind() {
  $app.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => { route = b.dataset.go; render(); window.scrollTo(0, 0); });
  $app.querySelectorAll('[data-sel]').forEach((b) => b.onclick = () => { sel = b.dataset.sel; render(); });
}

function render() {
  if (!user()) { scrWelcome(); return; }
  ({ home: scrHome, search: scrSearch, shelf: scrShelf, author: scrAuthor, me: scrMe }[route] || scrHome)();
  bind();
}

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
render();
// Shu kod muvaffaqiyatli ishga tushdi — yuklovchi buni eslab qoladi
try { localStorage.setItem('sahifam:live-ok', String(LIVE)); } catch (e) { /* */ }
