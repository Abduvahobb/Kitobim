// Stikerlar albomi: 48 ta stiker, uch xil nodirlik, har biri o'z rangi va shaklida
// Stikerlar: [rasm, nom, nodirlik 0-oddiy 1-noyob 2-afsonaviy, fon rangi, shakl]
export const STICKERS = [
  ['🦊', 'Ziyrak tulki', 0, '#FF9F55', 'c'], ['🐻', 'Mehribon ayiq', 0, '#C98A5B', 'b'], ['🐰', 'Chaqqon quyon', 0, '#FFB3C7', 'c'], ['🐼', 'Panda', 0, '#9AD9C8', 's'],
  ['🦁', 'Botir sher', 1, '#FFC23D', 'st'], ['🐯', 'Yo‘lbars', 1, '#FF8A3D', 'b'], ['🐸', 'Kulgich qurbaqa', 0, '#8EDB6A', 'c'], ['🐵', 'Maymuncha', 0, '#D9A066', 's'],
  ['🦉', 'Donishmand boyo‘g‘li', 1, '#8C7AE6', 'h'], ['🐢', 'Sabrli toshbaqa', 0, '#6CC4A1', 'b'], ['🐳', 'Kit', 0, '#5AB4F0', 'c'], ['🦄', 'Sehrli yolqin', 2, '#F2A7F5', 'st'],
  ['🐝', 'Mehnatkash ari', 0, '#FFD84D', 'h'], ['🦋', 'Kapalak', 0, '#B8A4FF', 'b'], ['🐞', 'Xonqizi', 0, '#FF7A7A', 'c'], ['🐧', 'Pingvin', 0, '#9EC9FF', 's'],
  ['🐨', 'Koala', 0, '#B5C2CC', 'c'], ['🦒', 'Jirafa', 1, '#F5C26B', 'b'], ['🐘', 'Fil', 0, '#A7B6D6', 'h'], ['🦓', 'Zebra', 1, '#D2D6E0', 's'],
  ['🐿️', 'Olmaxon', 0, '#E7A46A', 'c'], ['🦔', 'Tipratikan', 0, '#C9A98C', 'b'], ['🐬', 'Delfin', 1, '#62C6E8', 'c'], ['🦜', 'To‘tiqush', 1, '#7DDB8B', 'st'],
  ['🐙', 'Sakkizoyoq', 0, '#FF9EC4', 'b'], ['🦕', 'Dinozavr', 2, '#8BD17C', 'h'], ['🐲', 'Ajdarho', 2, '#FF6B6B', 'st'], ['🦅', 'Burgut', 1, '#C2A67E', 's'],
  ['🐫', 'Tuya', 0, '#E6C084', 'c'], ['🐎', 'Tulpor', 1, '#B08968', 'b'], ['🦚', 'Tovus', 2, '#4FC3B8', 'st'], ['🐺', 'Bo‘ri', 1, '#9AA5B5', 'h'],
  ['🌻', 'Kungaboqar', 0, '#FFD54F', 'c'], ['🌈', 'Kamalak', 1, '#9FD3FF', 'b'], ['⭐', 'Yulduz', 0, '#FFE16B', 'st'], ['🚀', 'Raketa', 1, '#8F9BFF', 's'],
  ['🏆', 'Kubok', 2, '#FFC23D', 'st'], ['👑', 'Toj', 2, '#FFD25C', 'h'], ['📚', 'Kitoblar', 0, '#A5B4FC', 'b'], ['🎈', 'Shar', 0, '#FF8FA3', 'c'],
  ['🍉', 'Tarvuz', 0, '#7ED67A', 's'], ['🍎', 'Olma', 0, '#FF8A80', 'c'], ['🎨', 'Rassom', 1, '#FFB86B', 'b'], ['🎻', 'Skripka', 1, '#D7A36B', 'h'],
  ['🌙', 'Oy', 1, '#B3A8FF', 'c'], ['☀️', 'Quyosh', 0, '#FFD84D', 'st'], ['🏰', 'Qasr', 2, '#C6B8FF', 's'], ['🧭', 'Kompas', 1, '#9ED3C8', 'h']
];
export const RARE = ['Oddiy', 'Noyob', 'Afsonaviy'];
// Yutilgan stikerlar: tasodifiy, lekin noyoblari kamroq tushadi
export function earned() { try { return JSON.parse(localStorage.getItem('sahifam:stik') || '[]'); } catch (e) { return []; } }
// Eski versiyadagi yutuqlar yo'qolmasin: tugatilgan kitoblar soniga teng stiker beramiz
try { if (localStorage.getItem('sahifam:stik') == null) { localStorage.setItem('sahifam:stik', '[]'); const n = Object.keys(JSON.parse(localStorage.getItem('sahifam:done') || '{}')).length; for (let k = 0; k < n; k++) earnSticker(); } } catch (e) {}
export function earnSticker() {
  const have = new Set(earned()); const free = STICKERS.map((_, k) => k).filter((k) => !have.has(k));
  if (!free.length) return null;
  const w = free.map((k) => [10, 4, 1][STICKERS[k][2]]); let r = Math.random() * w.reduce((a, b) => a + b, 0);
  let pick = free[0]; for (let k = 0; k < free.length; k++) { r -= w[k]; if (r <= 0) { pick = free[k]; break; } }
  const list = earned(); list.push(pick); try { localStorage.setItem('sahifam:stik', JSON.stringify(list)); } catch (e) {}
  return pick;
}
export function stickerSvg(k, locked) {
  const [e, , rare, col, sh] = STICKERS[k];
  const shape = { c: '<circle cx="50" cy="50" r="44"/>', b: '<path d="M50 6c22 0 40 14 42 36 2 24-16 50-44 50S6 74 8 48C10 22 28 6 50 6z"/>',
    s: '<rect x="8" y="8" width="84" height="84" rx="24"/>', h: '<path d="M50 4l40 23v46L50 96 10 73V27z"/>',
    st: '<path d="M50 4l12 26 28 3-21 19 6 28-25-14-25 14 6-28L10 33l28-3z"/>' }[sh];
  const ring = ['#FFFFFF', '#5AB4F0', '#FFC23D'][rare];
  return `<svg viewBox="0 0 100 100" class="stk ${locked ? 'lock' : ''}" aria-hidden="true"><g fill="${locked ? '#E4E0F5' : col}" stroke="${locked ? '#D2CCEC' : ring}" stroke-width="6">${shape}</g>
    ${rare === 2 && !locked ? '<g fill="#fff"><circle cx="20" cy="20" r="3"/><circle cx="82" cy="24" r="2.5"/><circle cx="78" cy="80" r="3"/></g>' : ''}
    <text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-size="44" ${locked ? 'opacity=".18" filter="grayscale(1)"' : ''}>${e}</text></svg>`;
}
