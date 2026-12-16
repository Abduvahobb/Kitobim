// AI ustoz uchun kichik server (Cloudflare Worker). Ilova savolni shu yerga yuboradi,
// bu yerdan Claude API'ga boriladi. API kaliti faqat shu serverda turadi, ilovaga yozilmaydi.
//
// O'rnatish (bir marta):
//   1) https://console.anthropic.com da API kaliti oling (pullik: har bir savol uchun oz miqdorda to'lov).
//   2) npm i -g wrangler && wrangler login
//   3) wrangler secret put ANTHROPIC_API_KEY   (kalitni shu yerga kiriting)
//   4) wrangler deploy tools/ai-ustoz-worker.js --name darsligim-ai
//   5) Chiqqan manzilni (https://darsligim-ai.<siz>.workers.dev) src/config.js dagi AI_ENDPOINT ga yozing.
//
// Xarajatni cheklash: bitta savol 600 belgigacha, javob 700 tokengacha, suhbat oxirgi 8 ta xabar.

const MODEL = 'claude-haiku-5-5'; // eng arzon va tez model
const SYSTEM = `Sen "Darsligim" ilovasidagi maktab o'quvchilari uchun ustozsan (1–11-sinf, O'zbekiston).
Qoidalar:
- O'quvchi qaysi tilda yozsa, o'sha tilda javob ber (o'zbekcha lotin yozuvida, ruscha, inglizcha).
- Tayyor javobni darhol berma: avval mavzuni sodda tushuntir, yo'naltiruvchi savol ber, keyin qadamma-qadam yordam ber.
- Qisqa yoz: 3–8 jumla. Formulalarni oddiy matnda yoz (x², √, π).
- Maktab mavzularidan tashqari, zararli yoki yoshga mos bo'lmagan savollarga muloyimlik bilan rad javobini ber.
- Bilmasang yoki ishonching komil bo'lmasa, shuni ochiq ayt va darslikka murojaat qilishni maslahat ber.`;

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return new Response('POST only', { status: 405, headers: CORS });
    let body;
    try { body = await req.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
    const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-8)
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ error: 'no question' }, 400);
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    const grade = Number(body.grade) || 0;
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system: SYSTEM + (grade ? `\nO'quvchi ${grade}-sinfda o'qiydi.` : ''), messages: msgs })
    });
    if (!r.ok) return json({ error: 'upstream ' + r.status }, 502);
    const d = await r.json();
    const text = (d.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    return json({ text });
  }
};

function json(o, status = 200) { return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) }); }
