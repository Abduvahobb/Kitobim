// Sahifam'ni emulyatorda sinash: kirish, bo'limlar, 8 ta kitobni ochish, ekran rasmlari
const WebSocket = require('ws');
const fs = require('fs');
const { execSync } = require('child_process');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => { try { execSync(`adb exec-out screencap -p > ekran/${n}.png`, { timeout: 20000 }); } catch (e) { console.log('shot', e.message); } };
(async () => {
  let ws, id = 0; const pend = new Map();
  for (let k = 0; k < 20; k++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
      const tgt = list.find((t) => t.type === 'page');
      ws = new WebSocket(tgt.webSocketDebuggerUrl);
      await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
      break;
    } catch (e) { await sleep(3000); }
  }
  ws.on('message', (m) => { const d = JSON.parse(m); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
  const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); r({}); } }, 60000); });
  const ev = async (e) => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : r; };
  console.log('UA', await ev('navigator.userAgent'));
  await sleep(2000); shot('1-kirish');
  console.log(await ev(`(async()=>{const n=document.querySelector('#nm'); if(!n) return 'kirish yoq'; n.value='Madina'; document.querySelector('[data-age="e57"]').click(); document.querySelector('#wf [type=submit]').click(); await new Promise(r=>setTimeout(r,2500)); return 'ok'})()`));
  shot('2-asosiy');
  const ids = await ev(`fetch('catalog.json').then(r=>r.json()).then(c=>{const g={};c.books.forEach(b=>{(g[b.g]=g[b.g]||[]).push(b.id)});return [...g.k35.slice(0,2),...g.e57.slice(0,2),...g.h710.slice(0,2),...g.s1014.slice(0,2)]})`);
  console.log('ids', ids);
  const bad = [];
  for (const [n, b] of ids.entries()) {
    await ev(`(async()=>{document.querySelector('[data-go="search"]')&&document.querySelector('[data-go="search"]').click(); await new Promise(r=>setTimeout(r,500));})()`);
    // kitob oynasini to'g'ridan-to'g'ri ochamiz
    await ev(`(async()=>{const el=document.createElement('button');el.dataset.book='${b}';el.style.display='none';document.querySelector('#app').appendChild(el);})()`);
    await ev(`(async()=>{const q=document.querySelector('#q'); if(q){} const btn=[...document.querySelectorAll('[data-book="${b}"]')].pop(); btn && btn.click(); await new Promise(r=>setTimeout(r,900)); if(${n}===0){} return !!document.querySelector('.sheet')})()`);
    if (n === 0) shot('3-kitob');
    await ev(`document.querySelector('.sheet [data-a="read"]') && document.querySelector('.sheet [data-a="read"]').click()`);
    const t0 = Date.now(); let st = '';
    while (Date.now() - t0 < 180000) {
      await sleep(3000);
      st = await ev(`(()=>{const c=[...document.querySelectorAll('canvas')].filter(x=>x.width>50).length; const m=document.querySelector('.reader-msg'); return (c?'OCHILDI ':'')+(m?m.innerText.replace(/\\s+/g,' '):'')})()`);
      if (String(st).startsWith('OCHILDI') || /ochilmadi/.test(st)) break;
    }
    const line = `== ${b} (${Math.round((Date.now() - t0) / 1000)}s): ${st}`;
    console.log(line); fs.appendFileSync('natija.txt', line + '\n');
    if (!String(st).startsWith('OCHILDI')) bad.push(b);
    if (n === 2 || n === 6) { await sleep(1500); shot('4-oqish-' + n); }
    await ev(`document.querySelector('.reader [data-r="close"]') && document.querySelector('.reader [data-r="close"]').click()`);
    await sleep(1200);
  }
  await ev(`document.querySelector('[data-go="home"]').click()`); await sleep(1500); shot('5-asosiy-davom');
  await ev(`document.querySelector('[data-go="shelf"]').click()`); await sleep(1500); shot('6-javonim');
  await ev(`document.querySelector('[data-go="author"]').click()`); await sleep(1500); shot('7-muallif');
  // Android "Orqaga" tugmasi: muallif sahifasidan bosh sahifaga qaytishi, ilova yopilmasligi kerak
  const focus = () => { try { return execSync('adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -2', { timeout: 20000 }).toString(); } catch (e) { return ''; } };
  execSync('adb shell input keyevent 4'); await sleep(1500);
  console.log('ORQAGA-1 bosh sahifa:', await ev(`!!document.querySelector('.hero')`), /sahifam/.test(focus()));
  await ev(`document.querySelector('[data-book]').click()`); await sleep(1200);
  execSync('adb shell input keyevent 4'); await sleep(1200);
  console.log('ORQAGA-2 oyna yopildi:', await ev(`!document.querySelector('.sheet-wrap, .player')`), /sahifam/.test(focus()));
  shot('8-orqaga');
  console.log('OCHILMAGAN:', bad.length, bad.join(' '));
  ws.close(); process.exit(0);
})().catch((e) => { console.error('XATO', e); process.exit(1); });
