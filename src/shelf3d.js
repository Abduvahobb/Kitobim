// 3D kitob javoni (badiiy adabiyot bo'limi uchun).
// Har bir kitob — muqovasi va umurtqasida nomi yozilgan quti. Barmoq bilan javonni suring,
// kitobni bossangiz u javondan chiqib keladi va onSelect(id) chaqiriladi.
// Telefon kuchsiz bo'lmasligi uchun faqat nimadir qimirlayotganda chiziladi.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, BoxGeometry, Mesh, MeshLambertMaterial,
  CanvasTexture, SRGBColorSpace, AmbientLight, DirectionalLight, Group, Raycaster, Vector2
} from 'three';

const SHELF_GAP = 1.55;   // javon qavatlari orasidagi masofa
const MAX_ROW = 9;        // bir qavatdagi kitoblar soni

function woodTexture(w, h, base) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    x.strokeStyle = `rgba(${i % 2 ? '60,30,10' : '255,230,190'},${0.05 + Math.random() * 0.07})`;
    x.lineWidth = 1 + Math.random() * 2;
    x.beginPath();
    const y = Math.random() * h;
    x.moveTo(0, y);
    for (let k = 0; k <= w; k += 40) x.lineTo(k, y + Math.sin(k / 70 + i) * 4);
    x.stroke();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

// Kitob umurtqasi: rangli fon, oltin chiziqlar, tik yozilgan nom va muallif
function spineTexture(book) {
  const W = 96, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = book.color; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(.25, 'rgba(255,255,255,.10)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.30)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#E9C46A';
  [[22, 3], [30, 2], [H - 34, 2], [H - 26, 3]].forEach(([y, hh]) => x.fillRect(8, y, W - 16, hh));
  x.save(); x.translate(W / 2 + 10, H - 52); x.rotate(-Math.PI / 2);
  x.fillStyle = '#FFF8E7'; x.textBaseline = 'middle';
  let size = 34; x.font = `800 ${size}px Nunito, sans-serif`;
  while (x.measureText(book.title).width > H - 120 && size > 18) { size -= 2; x.font = `800 ${size}px Nunito, sans-serif`; }
  x.fillText(book.title, 0, -10, H - 110);
  x.font = '500 20px Inter, sans-serif'; x.globalAlpha = .82;
  x.fillText(book.authorShort || book.author, 0, 24, H - 110);
  x.restore();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}

function pagesTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#F4EBD3'; x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 64; i += 3) { x.fillStyle = `rgba(120,95,60,${0.06 + Math.random() * 0.08})`; x.fillRect(i, 0, 1, 256); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

// rows: [{ label, books: [{id,title,author,color}] }]
export function createShelf(host, rows, onSelect) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: (window.devicePixelRatio || 1) < 2, alpha: true, powerPreference: 'low-power' });
  } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';

  const scene = new Scene();
  scene.fog = new Fog(new Color('#1D1410'), 9, 20);
  const camera = new PerspectiveCamera(38, 1, 0.1, 50);
  scene.add(new AmbientLight(0xfff2dd, 1.4));
  const sun = new DirectionalLight(0xffe2b8, 2.2); sun.position.set(-3, 4, 6); scene.add(sun);

  const wood = woodTexture(512, 128, '#7A4A2A');
  const woodDark = woodTexture(512, 512, '#3E2416');
  const woodMat = new MeshLambertMaterial({ map: wood });
  const backMat = new MeshLambertMaterial({ map: woodDark });
  const pages = new MeshLambertMaterial({ map: pagesTexture() });
  const disposables = [wood, woodDark, woodMat, backMat, pages];

  // Qatorlarni bo'laklarga ajratamiz: bir qavatda ko'pi bilan MAX_ROW kitob
  const lines = [];
  rows.forEach((r) => { for (let i = 0; i < r.books.length; i += MAX_ROW) lines.push({ label: r.label, books: r.books.slice(i, i + MAX_ROW) }); });

  const caseGroup = new Group(); scene.add(caseGroup);
  const width = 4.6;
  const height = lines.length * SHELF_GAP + 0.3;
  const top = height / 2;
  const back = new Mesh(new BoxGeometry(width + 0.4, height + 0.2, 0.1), backMat);
  back.position.z = -0.6; caseGroup.add(back);
  [-1, 1].forEach((s) => {
    const side = new Mesh(new BoxGeometry(0.16, height + 0.3, 1.3), woodMat);
    side.position.set(s * (width / 2 + 0.12), 0, 0); caseGroup.add(side);
  });

  const bookMeshes = [];
  lines.forEach((line, li) => {
    const yBase = top - (li + 1) * SHELF_GAP + 0.05;
    const plank = new Mesh(new BoxGeometry(width + 0.2, 0.1, 1.2), woodMat);
    plank.position.set(0, yBase - 0.05, 0); caseGroup.add(plank);
    let x = -width / 2 + 0.12;
    line.books.forEach((b, i) => {
      const thick = 0.34 + ((b.size || 2) * 0.05);
      const h = 1.05 + ((i * 37) % 5) * 0.06;
      const spine = spineTexture(b);
      const cover = new MeshLambertMaterial({ color: new Color(b.color) });
      const spineMat = new MeshLambertMaterial({ map: spine });
      disposables.push(spine, cover, spineMat);
      // tartib: +x, -x, +y, -y, +z (umurtqa, bizga qaragan), -z
      const m = new Mesh(new BoxGeometry(thick, h, 0.9), [cover, cover, pages, pages, spineMat, cover]);
      m.position.set(x + thick / 2, yBase + h / 2, 0.05);
      m.rotation.z = (i % 4 === 3) ? 0.04 : 0;
      m.userData = { id: b.id, home: m.position.clone(), out: 0, target: 0 };
      caseGroup.add(m); bookMeshes.push(m);
      x += thick + 0.025;
    });
  });

  // Kamera: javonning yuqori qismidan boshlanadi, barmoq bilan tepaga-pastga suriladi
  const view = { y: top - SHELF_GAP * 0.9, ty: top - SHELF_GAP * 0.9, rx: 0, trx: 0 };
  const minY = -top + SHELF_GAP * 0.9, maxY = top - SHELF_GAP * 0.9;

  function size() {
    const w = host.clientWidth || 300, h = host.clientHeight || 300;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h;
    // Javon kengligi ekranga sig'sin
    const dist = (width + 0.9) / 2 / Math.tan((camera.fov * Math.PI / 180) / 2) / camera.aspect;
    camera.userData.dist = Math.max(4.2, dist);
    camera.updateProjectionMatrix();
    wake();
  }

  let raf = 0, last = 0;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(t) {
    raf = 0;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
    const k = reduce ? 1 : 1 - Math.pow(0.0008, dt);
    let moving = false;
    view.y += (view.ty - view.y) * k; view.rx += (view.trx - view.rx) * k;
    if (Math.abs(view.ty - view.y) > 0.001 || Math.abs(view.trx - view.rx) > 0.0005) moving = true;
    for (const m of bookMeshes) {
      const u = m.userData;
      u.out += (u.target - u.out) * k;
      if (Math.abs(u.target - u.out) > 0.002) moving = true;
      m.position.z = u.home.z + u.out * 0.75;
      m.position.y = u.home.y + u.out * 0.12;
      m.rotation.y = u.out * -0.35;
    }
    const d = camera.userData.dist || 6;
    camera.position.set(Math.sin(view.rx) * d, view.y + 0.25, Math.cos(view.rx) * d);
    camera.lookAt(0, view.y, 0);
    renderer.render(scene, camera);
    if (moving) wake(); else last = 0;
  }
  function wake() { if (!raf && !disposed) raf = requestAnimationFrame(frame); }

  // Barmoq bilan boshqarish
  const ray = new Raycaster(); const p = new Vector2();
  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, vy: view.ty, rx: view.trx, moved: false }; el.setPointerCapture && el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) + Math.abs(dy) > 8) down.moved = true;
    view.ty = Math.min(maxY, Math.max(minY, down.vy + dy * 0.012));
    view.trx = Math.min(0.35, Math.max(-0.35, down.rx - dx * 0.0025));
    wake();
  });
  const up = (e) => {
    if (!down) return;
    const tap = !down.moved; down = null;
    if (!tap) { view.trx = 0; wake(); return; }
    const r = el.getBoundingClientRect();
    p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(p, camera);
    const hit = ray.intersectObjects(bookMeshes, false)[0];
    if (hit) select(hit.object.userData.id, true);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', () => { down = null; });

  function select(id, fire) {
    let found = null;
    for (const m of bookMeshes) { const on = m.userData.id === id; m.userData.target = on ? 1 : 0; if (on) found = m; }
    if (found) view.ty = Math.min(maxY, Math.max(minY, found.userData.home.y - 0.35));
    wake();
    if (fire && found && onSelect) onSelect(id);
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null;
  if (ro) ro.observe(host); else window.addEventListener('resize', size);
  let disposed = false;
  size();

  return {
    select: (id) => select(id, false),
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', size);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      disposables.forEach((d) => d.dispose && d.dispose());
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) { /* */ }
      el.remove();
    }
  };
}
