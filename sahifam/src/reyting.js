// Oylik "Oy yulduzlari" reytingi (Top 3). Firestore REST, SDK'siz.
// Har oy alohida to'plam: sahifam_reyting_YYYY-MM, hujjat = qurilmaning tasodifiy raqami.
// Yuboriladi faqat: ism (faqat ism), viloyat, shu oydagi kitoblar soni. Telefon raqami yoki boshqa ma'lumot yuborilmaydi.
import { FIREBASE } from './config.js';

const BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
const month = () => new Date().toISOString().slice(0, 7);
const col = () => 'sahifam_reyting_' + month();

export function deviceId() {
  let id = '';
  try { id = localStorage.getItem('sahifam:qid'); } catch (e) {}
  if (!id) {
    id = 'q' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    try { localStorage.setItem('sahifam:qid', id); } catch (e) {}
  }
  return id;
}

export async function sendScore(name, region, count) {
  const url = `${BASE}/${col()}/${deviceId()}?key=${FIREBASE.apiKey}`;
  const body = { fields: { ism: { stringValue: String(name).slice(0, 20) }, viloyat: { stringValue: String(region).slice(0, 30) },
    soni: { integerValue: String(Math.min(500, count)) }, vaqt: { integerValue: String(Date.now()) } } };
  const r = await fetch(url, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('reyting ' + r.status);
}

export async function deleteScore() {
  try { await fetch(`${BASE}/${col()}/${deviceId()}?key=${FIREBASE.apiKey}`, { method: 'DELETE' }); } catch (e) { /* */ }
}

export async function top3() {
  const r = await fetch(`${BASE}:runQuery?key=${FIREBASE.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col() }], orderBy: [{ field: { fieldPath: 'soni' }, direction: 'DESCENDING' }], limit: 3 } })
  });
  if (!r.ok) throw new Error('reyting ' + r.status);
  const rows = await r.json();
  return rows.filter((x) => x.document).map((x) => {
    const f = x.document.fields || {};
    return { id: x.document.name.split('/').pop(), ism: (f.ism || {}).stringValue || '', viloyat: (f.viloyat || {}).stringValue || '', soni: +((f.soni || {}).integerValue || 0) };
  }).filter((x) => x.soni > 0);
}
