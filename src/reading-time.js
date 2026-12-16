// O'qilgan vaqtni hisoblash (kunlik maqsad uchun): o'quvchi ochiq va ekran ko'rinib turgan paytdagina.
// 2 daqiqa davomida hech narsa bosilmasa/surilmasa — hisob to'xtaydi (telefon shunchaki ochiq qolgan bo'lsa).
import { store } from './store.js';

export function trackReading(el) {
  let last = Date.now(), active = Date.now();
  const poke = () => { active = Date.now(); };
  ['pointerdown', 'scroll', 'keydown', 'touchstart', 'wheel'].forEach((e) => el.addEventListener(e, poke, { passive: true, capture: true }));
  const id = setInterval(() => {
    const now = Date.now();
    if (!document.hidden && now - active < 120000) store.addReading(Math.round((now - last) / 1000));
    last = now;
  }, 15000);
  return { poke, stop() { clearInterval(id); } };
}
