// Ovoz chiqarib o'qish: Android ilovada telefonning o'z ovoz dvigateli (Capacitor plagini),
// brauzer va kompyuterda — speechSynthesis. O'zbek ovozi ko'p telefonlarda yo'q: shunda xabar beriladi.
import { registerPlugin } from '@capacitor/core';
import { isNative } from './net.js';

const Native = registerPlugin('TextToSpeech');
const TAG = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };

let token = 0;

export function ttsAvailable() {
  return isNative() || (typeof window !== 'undefined' && 'speechSynthesis' in window);
}

async function webVoice(lang) {
  const ss = window.speechSynthesis;
  let v = ss.getVoices();
  if (!v.length) {
    await new Promise((r) => { const t = setTimeout(r, 800); ss.onvoiceschanged = () => { clearTimeout(t); r(); }; });
    v = ss.getVoices();
  }
  return v.find((x) => x.lang && x.lang.toLowerCase().startsWith(lang)) || null;
}

async function sayOne(text, lang, my) {
  if (isNative()) {
    await Native.speak({ text, lang: TAG[lang] || lang, rate: 1.0, pitch: 1.0, volume: 1.0, category: 'playback' });
    return;
  }
  const ss = window.speechSynthesis;
  const voice = await webVoice(lang);
  if (!voice && lang === 'uz') throw new Error('novoice');
  if (my !== token) return;
  await new Promise((res, rej) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TAG[lang] || lang; if (voice) u.voice = voice;
    u.onend = () => res(); u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled') ? res() : rej(e);
    ss.speak(u);
  });
}

// Matn bo'laklarini ketma-ket o'qiydi. onPart(i) — qaysi bo'lak o'qilayotgani (ekranda belgilash uchun)
export async function speakParts(parts, lang, onPart) {
  stopSpeak();
  const my = ++token;
  if (isNative()) {
    try {
      const r = await Native.isLanguageSupported({ lang: TAG[lang] || lang });
      if (r && r.supported === false) throw new Error('novoice');
    } catch (e) { if (e.message === 'novoice') throw e; }
  }
  for (let i = 0; i < parts.length; i++) {
    if (my !== token) return false;
    if (onPart) onPart(i);
    // Juda uzun xatboshi bo'linadi (ba'zi ovoz dvigatellari 4000 belgidan uzunini o'qimaydi)
    const chunks = parts[i].match(/[^.!?…]{1,600}[.!?…]*\s*/g) || [parts[i]];
    for (const c of chunks) { if (my !== token) return false; if (c.trim()) await sayOne(c.trim(), lang, my); }
  }
  return my === token;
}

export function stopSpeak() {
  token++;
  try { if (isNative()) Native.stop(); else if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* */ }
}
