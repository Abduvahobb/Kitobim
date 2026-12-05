import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
// Sahifam sertifikati (PNG): viktorina va oylik musobaqa uchun

function wrap(ctx, text, x, y, maxW, lh) {
  const words = String(text).split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = w; y += lh; } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
  return y;
}

function logo(x, cx, cy, s) {
  x.save(); x.translate(cx - s / 2, cy - s / 2); x.scale(s / 64, s / 64);
  x.fillStyle = '#5B3FD4'; x.beginPath(); x.roundRect ? x.roundRect(0, 0, 64, 64, 18) : x.rect(0, 0, 64, 64); x.fill();
  x.fillStyle = '#FFFFFF'; x.fill(new Path2D('M14 18c6-3 12-3 18 1v29c-6-4-12-4-18-1z'));
  x.fillStyle = '#FFD25C'; x.fill(new Path2D('M50 18c-6-3-12-3-18 1v29c6-4 12-4 18-1z'));
  x.fillStyle = '#FFB020'; x.fill(new Path2D('M50 18c-6-3-12-3-18 1v8c6-3 12-3 18 0z'));
  x.restore();
}

// c: { name, title, line, score, total, date, id, medal }
export async function drawCertificate(c) {
  try { await document.fonts.ready; } catch (e) { /* */ }
  const W = 1600, H = 1130;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const head = '"Fredoka","Nunito",sans-serif', body = '"Nunito",system-ui,sans-serif';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#F7F5FF'); g.addColorStop(1, '#FFF8E6');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#5B3FD4'; x.lineWidth = 20; x.strokeRect(34, 34, W - 68, H - 68);
  x.strokeStyle = '#FFC23D'; x.lineWidth = 6; x.strokeRect(70, 70, W - 140, H - 140);
  // burchaklardagi yulduzchalar
  x.fillStyle = '#FFC23D';
  for (const [sx, sy] of [[120, 120], [W - 120, 120], [120, H - 120], [W - 120, H - 120]]) {
    x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 28, a = Math.PI / 5 * i - Math.PI / 2; x.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a)); } x.fill();
  }
  logo(x, W / 2 - 120, 190, 90);
  x.fillStyle = '#3B2797'; x.font = `600 58px ${head}`; x.textAlign = 'left'; x.fillText('Sahifam', W / 2 - 60, 210);
  x.textAlign = 'center';
  x.fillStyle = '#5B3FD4'; x.font = `600 64px ${head}`; x.fillText(c.medal ? 'Faxriy yorliq' : 'Sertifikat', W / 2, 330);
  x.fillStyle = '#6B6590'; x.font = `600 32px ${body}`; x.fillText('Ushbu sertifikat beriladi', W / 2, 410);
  x.fillStyle = '#1E1838'; x.font = `600 84px ${head}`; x.fillText(c.name, W / 2, 520);
  x.strokeStyle = '#D2CCEC'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 420, 555); x.lineTo(W / 2 + 420, 555); x.stroke();
  x.fillStyle = '#1E1838'; x.font = `600 36px ${body}`;
  wrap(x, c.line, W / 2, 630, 1150, 52);
  if (c.medal) {
    x.beginPath(); x.arc(W / 2, 800, 70, 0, Math.PI * 2); x.fillStyle = c.medal.color; x.fill();
    x.fillStyle = '#fff'; x.font = `600 40px ${head}`; x.fillText(c.medal.label, W / 2, 815);
  } else {
    x.fillStyle = '#E8A200'; x.font = `600 64px ${head}`;
    x.fillText('★'.repeat(c.score) + '☆'.repeat(Math.max(0, c.total - c.score)), W / 2, 820);
  }
  x.fillStyle = '#6B6590'; x.font = `600 26px ${body}`;
  x.textAlign = 'left'; x.fillText('Sana', 170, 930);
  x.textAlign = 'right'; x.fillText('Raqam', W - 170, 930);
  x.fillStyle = '#1E1838'; x.font = `800 32px ${body}`;
  x.textAlign = 'left'; x.fillText(c.date, 170, 975);
  x.textAlign = 'right'; x.fillText(c.id, W - 170, 975);
  return cv.toDataURL('image/png');
}

export async function saveImage(dataUrl, filename) {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Filesystem') && Capacitor.isPluginAvailable('Share')) {
    const res = await Filesystem.writeFile({ path: filename, data: dataUrl.split(',')[1], directory: 'CACHE' });
    await Share.share({ title: filename, url: res.uri });
    return;
  }
  const a = document.createElement('a'); a.href = dataUrl; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}
