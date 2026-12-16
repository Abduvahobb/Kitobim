// Reyting: testlardan yig'ilgan ballar Firestore'dagi "reyting" to'plamida.
// SDK yuklanmaydi: Firebase "Anonymous" kirish (REST) va Firestore REST ishlatiladi.
// Muallif Firebase konsolida Authentication → Sign-in method → Anonymous ni yoqishi kerak.
// Reytingga faqat ism (birinchi so'z), familiyaning bosh harfi, sinf va ball chiqadi — telefon raqami yuborilmaydi.
import { FIREBASE } from './config.js';

const KEY = 'kitobim:anon';
const DB = () => `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;

function saved() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { /* */ } }

async function token() {
  let a = saved();
  if (a && a.exp > Date.now() + 60000) return a;
  if (a && a.refresh) {
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refresh)
    });
    if (r.ok) {
      const d = await r.json();
      a = { uid: d.user_id, id: d.id_token, refresh: d.refresh_token, exp: Date.now() + (+d.expires_in) * 1000 };
      save(a); return a;
    }
  }
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true })
  });
  if (!r.ok) throw new Error('anon ' + r.status);
  const d = await r.json();
  a = { uid: d.localId, id: d.idToken, refresh: d.refreshToken, exp: Date.now() + (+d.expiresIn) * 1000 };
  save(a); return a;
}

export function publicName(full) {
  const w = String(full || '').trim().split(/\s+/);
  return (w[0] || '?').slice(0, 20) + (w[1] ? ' ' + w[1][0] + '.' : '');
}

export function myUid() { const a = saved(); return a && a.uid; }

// Ballni yuborish (internet bo'lmasa — jim o'tadi, keyingi testda yana yuboriladi)
export async function pushScore(user, points) {
  if (!FIREBASE || !FIREBASE.apiKey) return false;
  try {
    const a = await token();
    const body = { fields: {
      name: { stringValue: publicName(user.name) },
      grade: { integerValue: String(user.grade || 0) },
      points: { integerValue: String(points) },
      at: { timestampValue: new Date().toISOString() }
    } };
    const r = await fetch(`${DB()}/reyting/${a.uid}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.id }, body: JSON.stringify(body)
    });
    return r.ok;
  } catch (e) { return false; }
}

// Eng yaxshi 200 ta (sinf bo'yicha saralash telefonda — Firestore'da qo'shimcha indeks kerak bo'lmasin)
export async function topScores() {
  const q = { structuredQuery: {
    from: [{ collectionId: 'reyting' }],
    orderBy: [{ field: { fieldPath: 'points' }, direction: 'DESCENDING' }],
    limit: 200
  } };
  const r = await fetch(`${DB()}:runQuery?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
  if (!r.ok) throw new Error('reyting ' + r.status);
  const d = await r.json();
  return d.filter((x) => x.document).map((x) => {
    const f = x.document.fields;
    return { uid: x.document.name.split('/').pop(), name: f.name.stringValue, grade: +f.grade.integerValue, points: +f.points.integerValue };
  });
}
