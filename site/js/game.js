/* 🏪 Muzqaymoq Do'koni 3D — Ice Cream Sales dataseti asosidagi ML o'yini (Three.js) */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sfx } from './sound.js';

const $ = (s) => document.querySelector(s);
const fmt = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/,/g, ' ');
const RAIN = ['None', 'Light', 'Moderate', 'Heavy', 'Extreme'];
const RAIN_UZ = { None: "Yomg'ir yo'q", Light: 'Yengil yomg\'ir', Moderate: "O'rtacha yomg'ir", Heavy: "Kuchli yomg'ir", Extreme: "Jala" };
const LEVELS = ['Low', 'Medium', 'High'];
const PRICE = 3.5, COST = 1.2;
const REG = ['Linear Regression', 'Polynomial Regression', 'Decision Tree', 'KNN', 'Random Forest'];
const ROBOT = {
  'Linear Regression': { name: 'Linny', emoji: '📏', color: 0x2a78d6 }, 'Polynomial Regression': { name: 'Poly', emoji: '〰️', color: 0xeb6834 },
  'Decision Tree': { name: 'Treeo', emoji: '🌳', color: 0x1baf7a }, 'KNN': { name: 'Neighbo', emoji: '👥', color: 0xeda100 }, 'Random Forest': { name: 'Forest', emoji: '🌲', color: 0x6250d6 },
};
const G = { coins: 0, score: 0, cuts: null, days: [], dayPtr: 0 };

// ======================= Worker (ML) =======================
const worker = new Worker('js/worker.js');
let jid = 0; const pend = {};
worker.onmessage = (e) => { const { id, kind, data } = e.data; const p = pend[id]; if (!p) return; if (kind === 'progress') p.on && p.on(data); else { delete pend[id]; kind === 'done' ? p.res(data) : p.rej(new Error(data.message)); } };
const run = (type, payload, on) => new Promise((res, rej) => { const id = ++jid; pend[id] = { res, rej, on }; worker.postMessage({ id, type, payload }); });

// ======================= Three.js scene =======================
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd0f5);
scene.fog = new THREE.Fog(0x9fd0f5, 40, 95);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
camera.position.set(0, 14, 30);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.47; controls.minDistance = 8; controls.maxDistance = 55;
const hemi = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.2); sun.position.set(12, 22, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 80 }); scene.add(sun);

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.75, ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
function textCanvas(lines, { w = 512, h = 160, bg = '#ffffff', fg = '#2b1d17', font = 54, radius = 40, border = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, radius); x.fill();
  if (border) { x.lineWidth = 8; x.strokeStyle = border; x.stroke(); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const L = Array.isArray(lines) ? lines : [lines];
  L.forEach((t, i) => { x.font = `900 ${i ? font * 0.7 : font}px Nunito, system-ui, sans-serif`; x.fillText(t, w / 2, h / 2 + (i - (L.length - 1) / 2) * font * 1.05); });
  return c;
}
function sprite(lines, opt = {}, scale = 3) {
  const c = textCanvas(lines, opt); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(scale, scale * c.height / c.width, 1); s.renderOrder = 10; return s;
}
function setSprite(s, lines, opt = {}) { const c = textCanvas(lines, opt); s.material.map.dispose(); s.material.map = new THREE.CanvasTexture(c); s.material.map.colorSpace = THREE.SRGBColorSpace; s.material.needsUpdate = true; }

// --- world ---
mesh(new THREE.CircleGeometry(80, 48), M(0x9ed98a), 0, 0, 0).rotation.x = -Math.PI / 2;
const road = mesh(new THREE.PlaneGeometry(120, 7), M(0x7d7d86), 0, 0.02, 11); road.rotation.x = -Math.PI / 2;
for (let i = -12; i <= 12; i++) { const d = mesh(new THREE.PlaneGeometry(2, 0.3), M(0xffffff), i * 5, 0.03, 11); d.rotation.x = -Math.PI / 2; }
const walk = mesh(new THREE.PlaneGeometry(40, 5), M(0xe9dccb), 0, 0.025, 5.5); walk.rotation.x = -Math.PI / 2;
// shop
const shop = new THREE.Group(); scene.add(shop);
mesh(new THREE.BoxGeometry(10, 5, 6), M(0xffd1dc), 0, 2.5, -1, shop);
mesh(new THREE.BoxGeometry(10.6, 0.5, 6.6), M(0x6b4433), 0, 5.25, -1, shop);
mesh(new THREE.BoxGeometry(6, 2.4, 0.1), M(0x9fd8ff, { transparent: true, opacity: 0.55, roughness: 0.1 }), -1, 2.6, 2.02, shop);
mesh(new THREE.BoxGeometry(1.6, 3, 0.12), M(0x6b4433), 3.6, 1.5, 2.03, shop);
mesh(new THREE.BoxGeometry(7, 1.2, 1.2), M(0xfff6ea), -1, 0.6, 2.8, shop);
for (let i = 0; i < 10; i++) { const s = mesh(new THREE.BoxGeometry(1, 0.15, 2.2), M(i % 2 ? 0xffffff : 0xe2527f), -4.5 + i, 4.2, 3.0, shop); s.rotation.x = 0.35; }
const sign = sprite(['🍦 ML ICE CREAM'], { bg: '#6b4433', fg: '#fff6ea', font: 64, w: 768, h: 140 }, 7); sign.position.set(0, 6.6, 2.2); shop.add(sign);
// giant cone on roof
const giant = new THREE.Group(); giant.position.set(3, 5.5, -1); shop.add(giant);
mesh(new THREE.ConeGeometry(0.9, 2.6, 8), M(0xe0a458), 0, 1.3, 0, giant).rotation.x = Math.PI;
[[0xe2527f, 2.9], [0x9fe3c9, 3.7], [0x6b4433, 4.4]].forEach(([c, y], i) => mesh(new THREE.SphereGeometry(1 - i * 0.12, 12, 10), M(c), 0, y, 0, giant));
// trees
for (const [x, z] of [[-16, -6], [-13, -12], [15, -7], [18, -2], [-20, 2], [12, -14], [22, 4], [-24, -8]]) {
  mesh(new THREE.CylinderGeometry(0.3, 0.4, 2, 6), M(0x7a5236), x, 1, z);
  mesh(new THREE.IcosahedronGeometry(1.8, 0), M(0x4caf6e), x, 3.2, z);
}
// thermometer
const thermo = new THREE.Group(); thermo.position.set(7.5, 0, 3); scene.add(thermo);
mesh(new THREE.CylinderGeometry(0.35, 0.35, 5, 12), M(0xffffff, { transparent: true, opacity: 0.45 }), 0, 3, 0, thermo);
mesh(new THREE.SphereGeometry(0.6, 12, 10), M(0xd03b3b), 0, 0.6, 0, thermo);
const fill = mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 10), M(0xd03b3b), 0, 1, 0, thermo);
const thermoLabel = sprite(['25°C'], { font: 70 }, 2.2); thermoLabel.position.set(0, 6.2, 0); thermo.add(thermoLabel);
function setThermo(t) { const h = 0.3 + ((t + 5) / 50) * 4.2; gsap.to(fill.scale, { y: h, duration: 1 }); gsap.to(fill.position, { y: 0.8 + h / 2, duration: 1 }); setSprite(thermoLabel, [fmt(t, 1) + '°C'], { font: 70 }); }
// stock display (cones on counter)
const coneGeo = new THREE.ConeGeometry(0.16, 0.45, 6); coneGeo.rotateX(Math.PI); coneGeo.translate(0, 0.22, 0);
const scoopGeo = new THREE.SphereGeometry(0.17, 8, 6); scoopGeo.translate(0, 0.5, 0);
const STOCK_MAX = 60;
const stockCones = new THREE.InstancedMesh(coneGeo, M(0xe0a458), STOCK_MAX), stockScoops = new THREE.InstancedMesh(scoopGeo, M(0xe2527f), STOCK_MAX);
const dummy = new THREE.Object3D();
for (let i = 0; i < STOCK_MAX; i++) { dummy.position.set(-4.2 + (i % 20) * 0.34, 1.2, 2.45 + Math.floor(i / 20) * 0.38); dummy.updateMatrix(); stockCones.setMatrixAt(i, dummy.matrix); stockScoops.setMatrixAt(i, dummy.matrix); stockScoops.setColorAt(i, new THREE.Color([0xe2527f, 0x9fe3c9, 0x6b4433, 0xfff1a8][i % 4])); }
scene.add(stockCones, stockScoops);
function setStockVisual(frac) { const n = Math.round(Math.max(0, Math.min(1, frac)) * STOCK_MAX); stockCones.count = n; stockScoops.count = n; }
setStockVisual(0.5);
const stockLabel = sprite(['Zaxira: 0'], { font: 56, bg: '#fff6ea' }, 3); stockLabel.position.set(-1, 2.6, 3.6); scene.add(stockLabel);

// --- weather ---
const clouds = [];
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group(); const m = M(0xffffff, { transparent: true, opacity: 0.95 });
  for (let j = 0; j < 4; j++) mesh(new THREE.SphereGeometry(1.4 + Math.random(), 8, 6), m, j * 1.6 - 2.4, Math.random() * 0.6, Math.random() * 0.8, g);
  g.position.set(-30 + i * 8, 16 + Math.random() * 3, -12 + Math.random() * 14); g.visible = false; g.userData.speed = 0.3 + Math.random() * 0.5; scene.add(g); clouds.push(g);
}
const sunBall = mesh(new THREE.SphereGeometry(2.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe27a }), -22, 24, -30); sunBall.castShadow = false;
const RAIN_N = 4000; const rainPos = new Float32Array(RAIN_N * 3);
for (let i = 0; i < RAIN_N; i++) { rainPos[i * 3] = (Math.random() - 0.5) * 60; rainPos[i * 3 + 1] = Math.random() * 25; rainPos[i * 3 + 2] = (Math.random() - 0.5) * 40; }
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.PointsMaterial({ color: 0x7fa8d8, size: 0.18, transparent: true, opacity: 0.8 });
const rain = new THREE.Points(rainGeo, rainMat); rain.geometry.setDrawRange(0, 0); scene.add(rain);
const weekendBanner = sprite(['🎉 DAM OLISH KUNI'], { bg: '#f2a93b', fg: '#ffffff', font: 60, w: 640 }, 5); weekendBanner.position.set(-6, 7.5, 0); weekendBanner.visible = false; scene.add(weekendBanner);
let rainSpeed = 0.5, snowing = false;
function applyWeather(d) {
  const rc = RAIN.indexOf(d.Rainfall_Intensity), t = d.Temperature;
  const cold = new THREE.Color(0xc4d2e0), mild = new THREE.Color(0x9fd0f5), hot = new THREE.Color(0xffd7a3), grey = new THREE.Color(0x8c96a3);
  let sky = t < 10 ? cold.clone().lerp(mild, (t + 5) / 15) : t < 28 ? mild.clone() : mild.clone().lerp(hot, Math.min(1, (t - 28) / 15));
  sky.lerp(grey, rc * 0.17);
  gsap.to(scene.background, { r: sky.r, g: sky.g, b: sky.b, duration: 1.2 }); gsap.to(scene.fog.color, { r: sky.r, g: sky.g, b: sky.b, duration: 1.2 });
  gsap.to(sun, { intensity: [2.4, 1.7, 1.2, 0.8, 0.55][rc], duration: 1.2 }); sunBall.visible = rc < 2;
  clouds.forEach((c, i) => (c.visible = i < rc * 2));
  snowing = t < 3 && rc > 0;
  rainMat.color.set(snowing ? 0xffffff : 0x7fa8d8); rainMat.size = snowing ? 0.35 : 0.18; rainSpeed = snowing ? 0.08 : 0.5 + rc * 0.12;
  rain.geometry.setDrawRange(0, [0, 900, 1800, 2900, 4000][rc]);
  setThermo(t); weekendBanner.visible = !!d.Is_Weekend;
  sfx.weather(rc, t); if (d.Is_Weekend) sfx.party();
  const w = $('#weather'); w.style.display = 'block';
  w.innerHTML = `<div class="big">${t > 28 ? '☀️' : t < 5 ? '🥶' : rc ? '🌧' : '🌤'} ${fmt(t, 1)}°C</div><div><span>💧 Namlik</span><span>${fmt(d.Humidity)}%</span></div><div><span>🌧 Yomg'ir</span><span>${RAIN_UZ[d.Rainfall_Intensity]}</span></div><div><span>📅 Kun</span><span>${d.Is_Weekend ? 'Dam olish 🎉' : 'Ish kuni'}</span></div>`;
  gsap.from(w, { y: -10, opacity: 0, duration: 0.4 });
}

// --- robots ---
const robots = {};
REG.forEach((m, i) => {
  const g = new THREE.Group(); g.position.set(-8 + i * 4, 0, 7.4); scene.add(g);
  const c = ROBOT[m].color;
  mesh(new THREE.BoxGeometry(1.1, 1.2, 0.8), M(c), 0, 1.1, 0, g);
  mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 6), M(0x555555), -0.3, 0.25, 0, g); mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 6), M(0x555555), 0.3, 0.25, 0, g);
  const head = mesh(new THREE.SphereGeometry(0.5, 12, 10), M(0xeeeeee), 0, 2.1, 0, g);
  mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: c }), -0.18, 2.15, 0.43, g); mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: c }), 0.18, 2.15, 0.43, g);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4), M(0x555555), 0, 2.75, 0, g); mesh(new THREE.SphereGeometry(0.1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff4444 }), 0, 3.05, 0, g);
  const name = sprite([ROBOT[m].emoji + ' ' + ROBOT[m].name], { font: 60, bg: '#ffffff' }, 2.4); name.position.set(0, -0.2, 0.6); name.scale.multiplyScalar(0.8); g.add(name);
  const bubble = sprite(['…'], { font: 58, bg: '#ffffff', border: '#' + c.toString(16).padStart(6, '0') }, 2.6); bubble.position.set(0, 3.8, 0); bubble.visible = false; g.add(bubble);
  g.visible = false; g.userData = { head, bubble, model: m };
  robots[m] = g;
});
function showRobots(v) { if (v) sfx.robotsAppear(); Object.values(robots).forEach((r, i) => { r.visible = v; if (v) gsap.from(r.position, { y: -3, duration: 0.6, delay: i * 0.1, ease: 'back.out(2)' }); }); }

// --- customers ---
const people = [];
const skin = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
for (let i = 0; i < 26; i++) {
  const g = new THREE.Group();
  const body = mesh(new THREE.CapsuleGeometry(0.32, 0.7, 4, 8), M(new THREE.Color().setHSL(Math.random(), 0.55, 0.55)), 0, 0.75, 0, g);
  mesh(new THREE.SphereGeometry(0.28, 10, 8), M(skin[i % 5]), 0, 1.55, 0, g);
  const cone = new THREE.Group(); mesh(coneGeo, M(0xe0a458), 0, 0, 0, cone); mesh(scoopGeo, M([0xe2527f, 0x9fe3c9, 0x6b4433][i % 3]), 0, 0, 0, cone); cone.position.set(0.4, 1.0, 0.2); cone.visible = false; g.add(cone);
  const mark = sprite(['❌'], { bg: 'rgba(0,0,0,0)', font: 90, w: 160, h: 160 }, 0.9); mark.position.set(0, 2.3, 0); mark.visible = false; g.add(mark);
  g.visible = false; g.userData = { cone, mark, body }; scene.add(g); people.push(g);
}
function walkTo(p, x, z, dur) { p.lookAt(x, 0, z); return gsap.to(p.position, { x, z, duration: dur, ease: 'none' }); }

// --- truck / bins (Mission 1) ---
const truck = new THREE.Group(); truck.position.set(-40, 0, 11); scene.add(truck);
mesh(new THREE.BoxGeometry(6, 3, 2.8), M(0xffffff), 0, 2, 0, truck); mesh(new THREE.BoxGeometry(2, 2.2, 2.6), M(0xe2527f), 4, 1.6, 0, truck);
mesh(new THREE.BoxGeometry(0.1, 1, 2), M(0x9fd8ff), 5.02, 2, 0, truck);
for (const [x, z] of [[-2, 1.4], [-2, -1.4], [3.5, 1.4], [3.5, -1.4]]) { const w = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), M(0x222222), x, 0.55, z, truck); w.rotation.x = Math.PI / 2; }
const tlabel = sprite(['🚚 XOM DATA'], { bg: '#e2527f', fg: '#fff', font: 64, w: 600 }, 4); tlabel.position.set(0, 4.2, 0); truck.add(tlabel);
const bins = {};
[['store', 'OMBOR ✅', 0x2aa784, -12], ['fix', 'TUZATISH 🔧', 0xf2a93b, -8], ['trash', 'AXLAT 🗑', 0xd03b3b, -4]].forEach(([k, t, c, x]) => {
  const g = new THREE.Group(); g.position.set(x, 0, 2); scene.add(g);
  mesh(new THREE.BoxGeometry(2.6, 1.6, 2.2), M(c), 0, 0.8, 0, g);
  const l = sprite([t], { bg: '#' + c.toString(16).padStart(6, '0'), fg: '#fff', font: 60, w: 520 }, 2.8); l.position.set(0, 2.4, 0); g.add(l);
  g.visible = false; bins[k] = g;
});
const crateGeo = new THREE.BoxGeometry(1, 1, 1);
let crates = [];

// --- confusion matrix shelf (Mission 4) ---
const shelf = new THREE.Group(); shelf.position.set(13, 0, 1); shelf.rotation.y = -0.5; shelf.visible = false; scene.add(shelf);
mesh(new THREE.BoxGeometry(7.2, 0.3, 7.2), M(0xfff6ea), 0, 0.15, 0, shelf);
const cmCells = [];
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
  const pad = mesh(new THREE.BoxGeometry(2.1, 0.1, 2.1), M(i === j ? 0x9fe3c9 : 0xf3c6d3), (j - 1) * 2.3, 0.35, (i - 1) * 2.3, shelf);
  cmCells.push({ i, j, pad, n: 0 });
}
LEVELS.forEach((l, k) => { const a = sprite(['Bashorat: ' + l], { font: 50, w: 560 }, 2.2); a.position.set((k - 1) * 2.3, 0.6, -4.1); shelf.add(a); const b = sprite(['Haqiqiy: ' + l], { font: 50, w: 560 }, 2.2); b.position.set(-4.7, 0.6, (k - 1) * 2.3); shelf.add(b); });
const shelfTitle = sprite(['CONFUSION MATRIX'], { bg: '#6b4433', fg: '#fff', font: 60, w: 700 }, 4.5); shelfTitle.position.set(0, 3.2, 0); shelf.add(shelfTitle);
function addScoop(i, j) {
  const cell = cmCells[i * 3 + j]; const n = cell.n++;
  const s = mesh(new THREE.SphereGeometry(0.32, 10, 8), M(i === j ? 0x2aa784 : 0xe2527f), cell.pad.position.x + ((n % 3) - 1) * 0.6, 6, cell.pad.position.z + (Math.floor(n / 3) % 3 - 1) * 0.6, shelf);
  sfx.plop(i === j);
  gsap.to(s.position, { y: 0.7 + Math.floor(n / 9) * 0.6, duration: 0.8, ease: 'bounce.out' });
}

// --- tuning machine (Mission 5) ---
const machine = new THREE.Group(); machine.position.set(-14, 0, -2); machine.rotation.y = 0.6; machine.visible = false; scene.add(machine);
mesh(new THREE.BoxGeometry(5, 4.5, 2.5), M(0x6250d6), 0, 2.25, 0, machine);
const screenCanvas = document.createElement('canvas'); screenCanvas.width = 512; screenCanvas.height = 256;
const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: screenTex }), 0, 3.1, 1.27, machine);
const dials = [-1, 1].map((x) => { const d = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 16), M(0xf2a93b), x, 1.2, 1.35, machine); d.rotation.x = Math.PI / 2; mesh(new THREE.BoxGeometry(0.12, 0.5, 0.1), M(0x222222), 0, 0.2, 0.2, d).rotation.x = -Math.PI / 2; return d; });
const lamps = [-1.8, -0.9, 0, 0.9, 1.8].map((x) => mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333 }), x, 4.75, 0.6, machine));
const machTitle = sprite(['🎛 SOZLASH MASHINASI'], { bg: '#6250d6', fg: '#fff', font: 56, w: 700 }, 4.5); machTitle.position.set(0, 5.6, 0); machine.add(machTitle);
function machineScreen(lines, color = '#7CFFB2') {
  const x = screenCanvas.getContext('2d'); x.fillStyle = '#0d1b14'; x.fillRect(0, 0, 512, 256);
  x.fillStyle = color; x.font = '700 34px ui-monospace, Consolas, monospace'; x.textBaseline = 'top';
  lines.forEach((l, i) => x.fillText(l, 20, 20 + i * 44)); screenTex.needsUpdate = true;
}
machineScreen(['READY_', 'max_depth  = ?', 'min_leaf   = ?']);

// --- render loop ---
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  giant.rotation.y += dt * 0.6;
  const p = rain.geometry.attributes.position;
  const n = rain.geometry.drawRange.count;
  if (n) { for (let i = 0; i < n; i++) { let y = p.array[i * 3 + 1] - rainSpeed * 60 * dt; if (snowing) p.array[i * 3] += Math.sin(t + i) * 0.01; if (y < 0) y = 25; p.array[i * 3 + 1] = y; } p.needsUpdate = true; }
  clouds.forEach((c) => { if (!c.visible) return; c.position.x += c.userData.speed * dt; if (c.position.x > 40) c.position.x = -40; });
  Object.values(robots).forEach((r, i) => { if (r.visible) r.userData.head.rotation.y = Math.sin(t * 1.5 + i) * 0.4; });
  people.forEach((pp) => { if (pp.visible && pp.userData.walking) pp.userData.body.position.y = 0.75 + Math.abs(Math.sin(t * 10 + pp.userData.idx)) * 0.08; });
  lamps.forEach((l, i) => { if (machine.userData.busy) l.material.color.setHex(Math.sin(t * 12 + i) > 0 ? 0x7CFFB2 : 0x333333); });
  controls.update(); renderer.render(scene, camera);
});
function camTo(pos, target, dur = 1.6) {
  sfx.camera();
  return new Promise((r) => { gsap.to(camera.position, { ...pos, duration: dur, ease: 'power2.inOut' }); gsap.to(controls.target, { ...target, duration: dur, ease: 'power2.inOut', onComplete: r }); });
}

// ======================= HUD =======================
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function hud(mission, day) { $('#hudMission').textContent = mission; const d = $('#hudDay'); d.style.display = day ? '' : 'none'; d.textContent = day || ''; }
function addCoins(n, at) {
  if (n > 0) sfx.coin(); else if (n < 0) sfx.loss();
  const el = $('#hudCoins'); const o = { v: G.coins }; G.coins += n; gsap.to(o, { v: G.coins, duration: 0.8, onUpdate: () => (el.textContent = fmt(o.v)) });
  if (at) floatText((n >= 0 ? '+' : '') + fmt(n) + ' 🪙', at, n >= 0 ? '#ffd166' : '#ff6b6b');
}
function addScore(n) { const el = $('#hudScore'); const o = { v: G.score }; G.score += n; gsap.to(o, { v: G.score, duration: 0.8, onUpdate: () => (el.textContent = fmt(o.v)) }); }
function floatText(txt, world, color = '#fff') {
  const v = world.clone().project(camera); const el = document.createElement('div'); el.className = 'float'; el.textContent = txt; el.style.color = color;
  el.style.left = ((v.x + 1) / 2) * innerWidth + 'px'; el.style.top = ((1 - v.y) / 2) * innerHeight + 'px'; document.body.appendChild(el);
  gsap.to(el, { y: -60, opacity: 0, duration: 1.4, ease: 'power1.out', onComplete: () => el.remove() });
}
/** Panel ko'rsatadi va tugma bosilishini kutadi. buttons: [{label, value, cls}] */
function panel(html, buttons = [], layout = '') {
  const p = $('#panel'); p.style.display = 'block';
  p.innerHTML = html + (buttons.length ? `<div class="btns ${layout}">${buttons.map((b, i) => `<button class="${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>` : '');
  gsap.fromTo(p, { x: 30, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35 });
  return new Promise((res) => { p.querySelectorAll('.btns button').forEach((b) => (b.onclick = () => { sfx.click(); res(buttons[+b.dataset.i].value); })); });
}
const hidePanel = () => ($('#panel').style.display = 'none');
$('#soundBtn').onclick = () => { sfx.theme(); const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'; document.documentElement.dataset.theme = dark ? 'light' : 'dark'; };
const muteBtn = document.createElement('button'); muteBtn.className = 'pill'; muteBtn.style.cursor = 'pointer'; muteBtn.title = "Ovozni o'chirish / yoqish"; muteBtn.textContent = sfx.muted ? '🔇' : '🔊'; $('#soundBtn').before(muteBtn);
muteBtn.onclick = () => { muteBtn.textContent = sfx.toggleMute() ? '🔇' : '🔊'; if (!sfx.muted) sfx.click(); };

// ======================= Data =======================
function parseCSV(text) { const L = text.replace(/\r/g, '').trim().split('\n'); const h = L[0].split(','); return L.slice(1).map((l) => { const v = l.split(','); const o = {}; h.forEach((k, i) => (o[k] = v[i] ?? '')); return o; }); }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const levelOf = (s) => (s <= G.cuts[0] ? 'Low' : s <= G.cuts[1] ? 'Medium' : 'High');
const cones = (s) => Math.round(s / PRICE);

async function boot() {
  const [clean, raw, report] = await Promise.all([fetch('data/clean.csv').then((r) => r.text()), fetch('data/raw.csv').then((r) => r.text()), fetch('data/report.json').then((r) => r.json())]);
  const rows = parseCSV(clean).map((r) => ({ Temperature: +r.Temperature, Humidity: +r.Humidity, Is_Weekend: +r.Is_Weekend, Rainfall_Intensity: r.Rainfall_Intensity, Rain_Code: +r.Rain_Code, Sales_Revenue: +r.Sales_Revenue }));
  const r = rng(Date.now() % 1e9);
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  // O'yin kunlari: modelga ko'rsatilmagan (hold-out) haqiqiy kunlar, har xil ob-havo
  const pool = rows.slice(0, 600), train = rows.slice(600, 6600);
  const pickVaried = (n) => { const out = []; const bins = [[-5, 8], [8, 18], [18, 28], [28, 36], [36, 45]]; let k = 0; while (out.length < n) { const [lo, hi] = bins[k++ % bins.length]; const d = pool.find((x) => !x.used && x.Temperature >= lo && x.Temperature < hi); if (d) { d.used = true; out.push(d); } else if (k > 50) break; } return out; };
  G.days = pickVaried(40);
  G.report = report; G.rawRows = parseCSV(raw); G.fence = report.steps.find((s) => s.id === 'outliers').sales_fence[1];
  const plain = train.map(({ Temperature, Humidity, Is_Weekend, Rain_Code, Sales_Revenue }) => ({ Temperature, Humidity, Is_Weekend, Rain_Code, Sales_Revenue }));
  G.train = plain;
  $('#loading').innerHTML = '<span class="spinner"></span> 🤖 Robotlar o\'qitilmoqda (Regression)…';
  await run('regression', { rows: plain, testSize: 0.2, degree: 3, k: 15, depth: 8, trees: 20, seed: 7 });
  $('#loading').innerHTML = '<span class="spinner"></span> 🎯 Classification modellari o\'qitilmoqda…';
  const cls = await run('classification', { rows: plain, testSize: 0.2, k: 15, depth: 8, trees: 20, seed: 7 });
  G.cuts = cls.cuts;
  $('#loading').style.display = 'none'; $('#menu').style.display = 'block';
  const missions = [['🚚', '1. Yuk mashinasi: Data Cleaning', m1], ['🌤', '2. Bashorat kuni: Regression (o\'zingiz)', m2], ['🤖', '3. Maslahatchi robotlar: modellar', m3], ['🎯', '4. Navbat: Classification', m4], ['🎛', '5. Sozlash mashinasi: Grid / Random Search', m5]];
  $('#mlist').innerHTML = missions.map(([e, t], i) => `<button data-i="${i}"><span class="e">${e}</span>${t}</button>`).join('');
  $('#mlist').onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; startGame([missions[+b.dataset.i][2]]); };
  $('#playAll').onclick = () => startGame(missions.map((m) => m[2]));
  gsap.from('#menu', { opacity: 0, y: 10 });
}
async function startGame(list) {
  sfx.start();
  gsap.to('#start', { opacity: 0, duration: 0.5, onComplete: () => ($('#start').style.display = 'none') });
  await camTo({ x: 0, y: 12, z: 26 }, { x: 0, y: 2, z: 0 }, 2);
  for (const m of list) await m();
  await finale();
}
function nextDay() { const d = G.days[G.dayPtr++ % G.days.length]; return d; }
async function predictDay(d) { return run('predict', { x: [d.Temperature, d.Humidity, d.Is_Weekend, d.Rain_Code] }); }

// ======================= Mission 1: Data Cleaning =======================
function rowType(r, seen) {
  const key = ['Temperature', 'Humidity', 'Is_Weekend', 'Rainfall_Intensity', 'Sales_Revenue'].map((c) => r[c]).join('|');
  if (seen.has(key)) return 'dup';
  seen.add(key);
  if (['Temperature', 'Humidity', 'Sales_Revenue'].some((c) => r[c] === '')) return 'nan';
  if (/mm$/.test(r.Rainfall_Intensity)) return 'mm';
  if (+r.Temperature > 45 || +r.Temperature < -5 || +r.Sales_Revenue > G.fence) return 'out';
  return 'clean';
}
const TYPE = { clean: { bin: 'store', label: '✅ Toza', why: 'Hamma qiymat bor, chegarada va to\'g\'ri tipda. Omborga!' }, nan: { bin: 'trash', label: '🕳 NaN', why: 'Bo\'sh katak bor. Target yoki feature yo\'q bo\'lsa, qatorni o\'chiramiz (dropna).' }, dup: { bin: 'trash', label: '👯 Dublikat', why: 'Oldingi qator bilan 100% bir xil. drop_duplicates() bilan olib tashlaymiz.' }, out: { bin: 'trash', label: '📈 Outlier', why: 'Qiymat real chegaradan tashqarida (harorat −5…45°C, tushum Q3 + 3·IQR dan katta). Sensor xatosi.' }, mm: { bin: 'fix', label: '🔤 Tip xato', why: '"25.5mm" bu son, kategoriya emas. Uni tashlamaymiz, tuzatamiz: mm → Light/Moderate/Heavy.' } };
async function m1() {
  hud('🚚 1-missiya: Data Cleaning');
  const seen = new Set(), byType = { clean: [], nan: [], dup: [], out: [], mm: [] }, idxOf = new Map();
  G.rawRows.forEach((r, i) => { const t = rowType(r, seen); byType[t].push(i); });
  const keyOf = (r) => ['Temperature', 'Humidity', 'Is_Weekend', 'Rainfall_Intensity', 'Sales_Revenue'].map((c) => r[c]).join('|');
  G.rawRows.forEach((r, i) => { const k = keyOf(r); if (!idxOf.has(k)) idxOf.set(k, i); });
  const R = rng(Date.now() % 1e6), pick = (a, n) => { const out = []; while (out.length < n) { const v = a[Math.floor(R() * a.length)]; if (!out.includes(v)) out.push(v); } return out; };
  const dupI = pick(byType.dup, 1)[0], dupOrig = idxOf.get(keyOf(G.rawRows[dupI]));
  let seq = [...pick(byType.clean, 3), ...pick(byType.nan, 2), ...pick(byType.out, 2), ...pick(byType.mm, 2)].map((i) => [i, rowType(G.rawRows[i], new Set())]);
  for (let i = seq.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [seq[i], seq[j]] = [seq[j], seq[i]]; }
  const at = 2 + Math.floor(R() * 5); seq.splice(at, 0, [dupOrig, rowType(G.rawRows[dupOrig], new Set())], [dupI, 'dup']);
  await panel(`<h2>🚚 Yuk mashinasi keldi!</h2><p>Mashinada <b>${seq.length}</b> ta quti bor. Har bir quti bu xom datasetdagi <b>haqiqiy qator</b>. Har birini tekshirib, muammosini aniqlang:</p><ul class="small"><li>✅ <b>Toza</b> → omborga</li><li>🕳 <b>NaN</b>, 👯 <b>Dublikat</b>, 📈 <b>Outlier</b> → axlatga</li><li>🔤 <b>Tip xato</b> ("mm") → tuzatishga</li></ul>`, [{ label: 'Boshladik! 💪', value: 1, cls: 'btn-primary' }]);
  Object.values(bins).forEach((b) => { b.visible = true; gsap.from(b.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.6, ease: 'back.out(2)' }); });
  await camTo({ x: -5, y: 11, z: 21 }, { x: -6, y: 1.5, z: 5 });
  crates.forEach((c) => scene.remove(c)); crates = [];
  seq.forEach((_, i) => { const c = mesh(crateGeo, M(0xb07a4f), 0, 0, 0, truck); c.position.set(-2.4 + (i % 5) * 1.05, 4 + Math.floor(i / 5) * 1.05, 0); crates.push(c); });
  truck.position.x = -40; truck.visible = true;
  sfx.truck(2.5, true);
  await new Promise((r) => gsap.to(truck.position, { x: 6, duration: 2.5, ease: 'power2.out', onComplete: r }));
  let correct = 0; const history = [];
  for (let k = 0; k < seq.length; k++) {
    const [ri, type] = seq[k], row = G.rawRows[ri], crate = crates[k];
    const wp = new THREE.Vector3(); crate.getWorldPosition(wp); truck.remove(crate); scene.add(crate); crate.position.copy(wp);
    sfx.crateLift();
    await new Promise((r) => gsap.to(crate.position, { x: -8, y: 1.2, z: 6.5, duration: 0.8, ease: 'power2.inOut', onComplete: r }));
    gsap.to(crate.rotation, { y: Math.PI * 2, duration: 0.8 });
    const cell = (c) => { const v = row[c]; const bad = v === '' || (c === 'Rainfall_Intensity' && /mm$/.test(v)) || (c === 'Temperature' && v !== '' && (+v > 45 || +v < -5)) || (c === 'Sales_Revenue' && v !== '' && +v > G.fence); return `<span>${c}</span><span>${v === '' ? '<i class="muted">(bo\'sh)</i>' : /^-?\d+\.\d{3,}$/.test(v) ? (+v).toFixed(2) : v}</span>`; };
    const ans = await panel(`<h2>📦 Quti ${k + 1} / ${seq.length}</h2><div class="small muted">CSV'dagi ${ri + 2}-qator</div><div class="rowcard mt">${['Temperature', 'Humidity', 'Is_Weekend', 'Rainfall_Intensity', 'Sales_Revenue'].map(cell).join('')}</div>
      ${history.length ? `<div class="hist mt">Oldingi qutilar:<br>${history.slice(-3).map((h) => h).join('<br>')}</div>` : ''}<p class="small mt">Bu qatorda qanday muammo bor?</p>`,
      Object.entries(TYPE).map(([k2, v]) => ({ label: v.label, value: k2, cls: k2 === 'clean' ? 'btn-mint' : '' })), 'two');
    const ok = ans === type;
    const target = bins[TYPE[type].bin].position;
    sfx.whoosh();
    await new Promise((r) => gsap.to(crate.position, { x: target.x, y: 2.2, z: target.z, duration: 0.7, ease: 'power1.inOut', onComplete: r }));
    sfx[{ store: 'binStore', trash: 'binTrash', fix: 'binFix' }[TYPE[type].bin]]();
    setTimeout(() => (ok ? sfx.correct() : sfx.wrong()), 450);
    gsap.to(crate.position, { y: 0.9, duration: 0.3 }); gsap.to(crate.scale, { x: 0.6, y: 0.6, z: 0.6, duration: 0.3 });
    if (type === 'mm') { crate.material = M(0x2aa784); gsap.to(crate.position, { x: bins.store.position.x, delay: 0.5, duration: 0.6 }); }
    if (ok) { correct++; addCoins(10, crate.position); addScore(10); }
    history.push(`${['Temperature', 'Sales_Revenue'].map((c) => (row[c] === '' ? 'NaN' : (+row[c]).toFixed(1))).join(' · ')} · ${row.Rainfall_Intensity || 'NaN'}`);
    await panel(`<h2>${ok ? '✅ To\'g\'ri!' : '❌ Noto\'g\'ri'}</h2><p>Javob: <b>${TYPE[type].label}</b></p><p class="small">${TYPE[type].why}</p>`, [{ label: k < seq.length - 1 ? 'Keyingi quti →' : 'Natija', value: 1, cls: 'btn-primary' }]);
  }
  sfx.truck(2, false);
  gsap.to(truck.position, { x: 40, duration: 2, ease: 'power2.in' });
  const st = G.report.steps;
  await panel(`<h2>🧹 Tozalash tugadi: ${correct}/${seq.length}</h2><p>Butun datasetda shu ishni Python bajardi:</p><table class="mini"><tr><td>👯 Dublikatlar</td><td class="num"><b>${st[2].removed}</b></td></tr><tr><td>🕳 NaN qatorlar</td><td class="num"><b>${st[3].removed}</b></td></tr><tr><td>📈 Outlierlar</td><td class="num"><b>${st[4].temp_removed + st[4].sales_removed}</b></td></tr><tr><td>🔤 Tuzatilgan "mm"</td><td class="num"><b>${st[1].fixed}</b></td></tr><tr><td><b>Natija</b></td><td class="num"><b>${fmt(G.report.raw_rows)} → ${fmt(G.report.clean_rows)}</b></td></tr></table><p class="small mt">Toza data bo'lmasa, modellar xato o'rganadi: “Garbage in, garbage out”.</p>`, [{ label: 'Keyingi missiya →', value: 1, cls: 'btn-primary' }]);
  addScore(correct * 5);
  Object.values(bins).forEach((b) => (b.visible = false)); crates.forEach((c) => scene.remove(c)); crates = [];
}

// ======================= Day simulation =======================
async function runDay(d, prepared) {
  sfx.doorbell();
  const demand = cones(d.Sales_Revenue);
  let stock = prepared, sold = 0;
  setStockVisual(prepared / 700);
  setSprite(stockLabel, ['Zaxira: ' + fmt(stock)], { font: 56, bg: '#fff6ea' });
  const nVis = Math.min(people.length, Math.max(4, Math.round(demand / 28)));
  const per = demand / nVis;
  await camTo({ x: 2, y: 8, z: 22 }, { x: 0, y: 1.5, z: 3 }, 1.2);
  const jobs = [];
  for (let i = 0; i < nVis; i++) {
    const p = people[i]; p.visible = true; p.userData.cone.visible = false; p.userData.mark.visible = false; p.userData.walking = true; p.userData.idx = i;
    const fromLeft = i % 2; p.position.set(fromLeft ? -26 : 26, 0, 10 + (i % 3) * 0.8);
    const qx = -3 + (i % 6) * 1.1;
    jobs.push(wait(i * (6000 / nVis)).then(async () => {
      await new Promise((r) => walkTo(p, qx, 4.2, 1.6).eventCallback('onComplete', r));
      p.lookAt(qx, 0, 0);
      const want = Math.round(per * (i + 1)) - Math.round(per * i);
      const got = Math.min(want, stock); stock -= got; sold += got;
      setStockVisual(stock / 700); setSprite(stockLabel, ['Zaxira: ' + fmt(stock)], { font: 56, bg: stock ? '#fff6ea' : '#ffd0d0' });
      if (got > 0) { sfx.sale(); p.userData.cone.visible = true; floatText('+$' + fmt(got * PRICE), p.position.clone().add(new THREE.Vector3(0, 2.4, 0)), '#ffd166'); }
      if (got < want) { sfx.sad(); p.userData.mark.visible = true; gsap.fromTo(p.userData.mark.scale, { x: 0.1, y: 0.1 }, { x: 0.9, y: 0.9, duration: 0.4, ease: 'back.out(3)' }); }
      await wait(350);
      await new Promise((r) => walkTo(p, fromLeft ? 26 : -26, 12, 1.8).eventCallback('onComplete', r));
      p.visible = false; p.userData.walking = false;
    }));
  }
  await Promise.all(jobs);
  sfx.dayEnd();
  const profit = sold * PRICE - prepared * COST, best = demand * (PRICE - COST);
  return { demand, sold, profit, best, lost: Math.max(0, demand - prepared), waste: Math.max(0, prepared - demand) };
}
function dayCard(d) { return `<div class="small muted">Haqiqiy kun (datasetdan): ${fmt(d.Temperature, 1)}°C · ${fmt(d.Humidity)}% · ${RAIN_UZ[d.Rainfall_Intensity]} · ${d.Is_Weekend ? 'dam olish' : 'ish kuni'}</div>`; }
const mae = (e) => e.reduce((s, v) => s + Math.abs(v), 0) / e.length, rmse = (e) => Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length);

// ======================= Mission 2: Regression (player) =======================
async function m2() {
  hud('🌤 2-missiya: Bashorat kuni');
  await panel(`<h2>🌤 Bashorat kuni</h2><p>Har kuni ertalab ob-havoga qarab nechta muzqaymoq tayyorlashni hal qilasiz.</p><ul class="small"><li>Narx: <b>$${PRICE}</b>, tannarx: <b>$${COST}</b></li><li>Kam tayyorlasangiz, xaridorlar ❌ bo'sh qaytadi</li><li>Ko'p tayyorlasangiz, ortiqchasi eriydi 💧</li></ul><p class="small">Sizning xatoingiz <b>MAE</b> va <b>RMSE</b> bilan o'lchanadi. Bu Regression!</p><p class="small muted">💡 Maslahat: muzqaymoq ham juda issiq, ham juda sovuq kunlarda ko'p sotiladi.</p>`, [{ label: 'Birinchi kun →', value: 1, cls: 'btn-primary' }]);
  G.m2 = [];
  for (let k = 0; k < 4; k++) {
    const d = nextDay(); hud('🌤 2-missiya: Bashorat kuni', `📅 Kun ${k + 1}/4`); applyWeather(d);
    await camTo({ x: 0, y: 10, z: 24 }, { x: 0, y: 2, z: 0 }, 1);
    const pred = await predictDay(d); d._pred = pred;
    const html = `<h2>📅 Kun ${k + 1}: nechta tayyorlaysiz?</h2>${dayCard(d)}<label class="ctl mt">🍦 Muzqaymoqlar soni <output id="gOut">200</output><input type="range" id="gIn" min="20" max="700" step="5" value="200"></label>`;
    const p = panel(html, [{ label: '☀️ Kunni boshlash', value: 1, cls: 'btn-primary' }]);
    $('#gIn').oninput = () => ($('#gOut').textContent = $('#gIn').value);
    await p; const guess = +$('#gIn').value; hidePanel();
    const res = await runDay(d, guess);
    G.m2.push({ d, guess, demand: res.demand, pred });
    addCoins(Math.round(res.profit), new THREE.Vector3(0, 6, 2)); addScore(Math.max(0, 50 - Math.round(Math.abs(guess - res.demand) / 5)));
    const errs = G.m2.map((x) => (x.guess - x.demand) * PRICE);
    await panel(`<h2>${Math.abs(guess - res.demand) < res.demand * 0.15 ? '🎉 Zo\'r!' : '📊 Kun yakuni'}</h2><table class="mini"><tr><td>Talab (haqiqiy)</td><td class="num"><b>${fmt(res.demand)}</b> ta = $${fmt(d.Sales_Revenue)}</td></tr><tr><td>Siz tayyorladingiz</td><td class="num"><b>${fmt(guess)}</b></td></tr><tr><td>Sotildi</td><td class="num">${fmt(res.sold)}</td></tr><tr><td>❌ Bo'sh qaytganlar</td><td class="num">${fmt(res.lost)}</td></tr><tr><td>💧 Erib ketdi</td><td class="num">${fmt(res.waste)}</td></tr><tr><td><b>Foyda</b></td><td class="num"><b>$${fmt(res.profit)}</b> (max $${fmt(res.best)})</td></tr></table>
      <p class="small mt">Xato: ${guess - res.demand > 0 ? '+' : ''}${fmt(guess - res.demand)} ta ($${fmt((guess - res.demand) * PRICE)})<br>Hozirgacha <b>MAE = $${fmt(mae(errs))}</b>, <b>RMSE = $${fmt(rmse(errs))}</b></p>`, [{ label: k < 3 ? 'Keyingi kun →' : 'Natija', value: 1, cls: 'btn-primary' }]);
  }
  const errs = G.m2.map((x) => (x.guess - x.demand) * PRICE);
  const rows = REG.map((m) => ({ m, e: G.m2.map((x) => x.pred.reg[m] - x.d.Sales_Revenue) })).map((x) => ({ ...x, mae: mae(x.e), rmse: rmse(x.e) })).sort((a, b) => a.mae - b.mae);
  await panel(`<h2>📏 Siz va modellar</h2><p class="small">Siz o'ynagan 4 kunda <b>yashirin robotlar</b> ham bashorat qilgan edi:</p><table class="mini"><tr><th></th><th class="num">MAE</th><th class="num">RMSE</th></tr><tr class="best"><td>🧑 Siz</td><td class="num">$${fmt(mae(errs))}</td><td class="num">$${fmt(rmse(errs))}</td></tr>${rows.map((x) => `<tr><td>${ROBOT[x.m].emoji} ${x.m}</td><td class="num">$${fmt(x.mae)}</td><td class="num">$${fmt(x.rmse)}</td></tr>`).join('')}</table><p class="small mt"><b>MAE</b>: o'rtacha absolyut xato. <b>RMSE</b>: katta xatolarni ko'proq jazolaydi. Keyingi missiyada robotlar ochiq maslahat beradi!</p>`, [{ label: 'Keyingi missiya →', value: 1, cls: 'btn-primary' }]);
}

// ======================= Mission 3: Robot advisors =======================
async function m3() {
  hud('🤖 3-missiya: Maslahatchilar');
  showRobots(true);
  await camTo({ x: 0, y: 7, z: 20 }, { x: 0, y: 2, z: 6 });
  await panel(`<h2>🤖 Maslahatchi robotlar</h2><p>5 ta robot, har biri boshqa ML algoritmi:</p><table class="mini">${REG.map((m) => `<tr><td>${ROBOT[m].emoji} <b>${ROBOT[m].name}</b></td><td>${m}</td></tr>`).join('')}</table><p class="small mt">Har kuni ular bashorat aytadi. Birini tanlang yoki o'zingiz kiriting. Kun oxirida har bir robotning MAE xatosi yangilanadi.</p>`, [{ label: 'Boshladik →', value: 1, cls: 'btn-primary' }]);
  const log = []; const robotErr = Object.fromEntries(REG.map((m) => [m, []])); const mine = [];
  for (let k = 0; k < 4; k++) {
    const d = nextDay(); hud('🤖 3-missiya: Maslahatchilar', `📅 Kun ${k + 1}/4`); applyWeather(d);
    const pred = await predictDay(d);
    REG.forEach((m, i) => { setTimeout(() => sfx.robotBeep(i), i * 150); const b = robots[m].userData.bubble; b.visible = true; setSprite(b, [fmt(cones(pred.reg[m])) + ' 🍦'], { font: 58, bg: '#ffffff', border: '#' + ROBOT[m].color.toString(16).padStart(6, '0') }); gsap.fromTo(b.scale, { x: 0.1, y: 0.03 }, { x: 2.6, y: 2.6 * 160 / 512, duration: 0.5, delay: i * 0.15, ease: 'back.out(2)' }); });
    const nb = pred.neighbors ? pred.neighbors.map((n) => `${fmt(n.x[0], 0)}°C→$${fmt(n.y)}`).join(', ') : '';
    const path = pred.path ? pred.path.slice(0, 3).map((s) => `${['Temp', 'Humid', 'Weekend', 'Rain'][s.f]} ${s.left ? '≤' : '>'} ${fmt(s.t, 1)}`).join(' → ') : '';
    const scoreTxt = (m) => (robotErr[m].length ? ` <span class="muted small">MAE $${fmt(mae(robotErr[m]))}</span>` : '');
    const choice = await panel(`<h2>📅 Kun ${k + 1}: kimga ishonasiz?</h2>${dayCard(d)}<div class="small mt">👥 <b>KNN</b> eng yaqin 5 kunni ko'rdi: ${nb}<br>🌳 <b>Tree</b> yo'li: ${path} …</div>`,
      [...REG.map((m) => ({ label: `${ROBOT[m].emoji} ${ROBOT[m].name}: ${fmt(cones(pred.reg[m]))}${scoreTxt(m)}`, value: m })), { label: '🧑 O\'zim kiritaman', value: 'me', cls: 'btn-mint' }], 'robot-pick');
    let prepared;
    if (choice === 'me') { const p = panel(`<h2>🧑 O'z bashoratingiz</h2>${dayCard(d)}<label class="ctl mt">🍦 Soni <output id="gOut">200</output><input type="range" id="gIn" min="20" max="700" step="5" value="200"></label>`, [{ label: '☀️ Boshlash', value: 1, cls: 'btn-primary' }]); $('#gIn').oninput = () => ($('#gOut').textContent = $('#gIn').value); await p; prepared = +$('#gIn').value; }
    else { sfx.robotSelect(); prepared = cones(pred.reg[choice]); gsap.fromTo(robots[choice].scale, { y: 1 }, { y: 1.25, yoyo: true, repeat: 3, duration: 0.15 }); }
    hidePanel();
    const res = await runDay(d, prepared);
    REG.forEach((m) => robotErr[m].push(pred.reg[m] - d.Sales_Revenue)); mine.push((prepared - res.demand) * PRICE);
    REG.forEach((m) => (robots[m].userData.bubble.visible = false));
    addCoins(Math.round(res.profit), new THREE.Vector3(0, 6, 2)); addScore(Math.max(0, 50 - Math.round(Math.abs(prepared - res.demand) / 5)));
    log.push({ choice, err: prepared - res.demand });
    const ranking = REG.map((m) => ({ m, mae: mae(robotErr[m]) })).sort((a, b) => a.mae - b.mae);
    await panel(`<h2>📊 Kun ${k + 1} yakuni</h2><p>Talab: <b>${fmt(res.demand)}</b> ta · Siz: <b>${fmt(prepared)}</b> (${choice === 'me' ? 'o\'zingiz' : ROBOT[choice].name}) · Foyda: <b>$${fmt(res.profit)}</b></p><table class="mini"><tr><th>Robot</th><th class="num">Bugungi xato</th><th class="num">MAE</th></tr>${ranking.map((x, i) => `<tr class="${i ? '' : 'best'}"><td>${ROBOT[x.m].emoji} ${ROBOT[x.m].name}</td><td class="num">${fmt(cones(robotErr[x.m].at(-1)))} ta</td><td class="num">$${fmt(x.mae)}</td></tr>`).join('')}</table>`, [{ label: k < 3 ? 'Keyingi kun →' : 'Xulosa', value: 1, cls: 'btn-primary' }]);
  }
  const best = REG.reduce((a, m) => (mae(robotErr[m]) < mae(robotErr[a]) ? m : a));
  await panel(`<h2>🏆 Eng aniq robot: ${ROBOT[best].emoji} ${ROBOT[best].name}</h2><p>${best} · MAE $${fmt(mae(robotErr[best]))}</p><p class="small">📏 <b>Linny</b> (Linear) to'g'ri chiziq chizadi, U shaklidagi bog'liqlikni ushlay olmaydi. 〰️ <b>Poly</b> egri chiziq chizadi, shuning uchun odatda eng aniq. 👥 KNN o'xshash kunlarga, 🌳 Tree savollarga, 🌲 Forest esa ko'p daraxtlar ovoziga tayanadi.</p>`, [{ label: 'Keyingi missiya →', value: 1, cls: 'btn-primary' }]);
  showRobots(false);
}

// ======================= Mission 4: Classification =======================
function cmTable(cm) { return `<div class="cmgrid"><div class="h"></div>${LEVELS.map((l) => `<div class="h">→${l}</div>`).join('')}${cm.map((r, i) => `<div class="h">${LEVELS[i]}</div>${r.map((v, j) => `<div class="${i === j ? 'd' : ''}">${v}</div>`).join('')}`).join('')}</div>`; }
function clsMetrics(t, p) { const cm = LEVELS.map(() => [0, 0, 0]); t.forEach((v, i) => cm[LEVELS.indexOf(v)][LEVELS.indexOf(p[i])]++); const per = LEVELS.map((_, i) => { const tp = cm[i][i], fp = cm.reduce((s, r, k) => s + (k !== i ? r[i] : 0), 0), fn = cm[i].reduce((a, b) => a + b, 0) - tp; const P = tp + fp ? tp / (tp + fp) : 0, R = tp + fn ? tp / (tp + fn) : 0; return { P, R, F: P + R ? 2 * P * R / (P + R) : 0 }; }); const avg = (k) => per.reduce((s, x) => s + x[k], 0) / 3; return { cm, acc: cm.reduce((s, r, i) => s + r[i], 0) / t.length, P: avg('P'), R: avg('R'), F: avg('F') }; }
async function m4() {
  hud('🎯 4-missiya: Classification');
  shelf.visible = true; cmCells.forEach((c) => (c.n = 0)); shelf.children.filter((c) => c.geometry && c.geometry.type === 'SphereGeometry').forEach((c) => shelf.remove(c));
  await camTo({ x: 9, y: 11, z: 16 }, { x: 11, y: 1, z: 1 });
  await panel(`<h2>🎯 Kun turini aniqlang</h2><p>Endi aniq son emas, <b>sinf</b> bashorat qilamiz:</p><p><span class="level-pill level-Low">Low ≤ $${fmt(G.cuts[0])}</span> <span class="level-pill level-Medium">Medium</span> <span class="level-pill level-High">High &gt; $${fmt(G.cuts[1])}</span></p><p class="small">Har javobingiz 3D <b>Confusion Matrix</b> javoniga sharcha bo'lib tushadi. Yashil diagonal = to'g'ri, pushti = xato. 🌲 Random Forest ham siz bilan bellashadi!</p>`, [{ label: 'Boshladik →', value: 1, cls: 'btn-primary' }]);
  const T = [], P = [], RF = [];
  for (let k = 0; k < 9; k++) {
    const d = nextDay(); hud('🎯 4-missiya: Classification', `📅 Kun ${k + 1}/9`); applyWeather(d);
    const pred = await predictDay(d); const truth = levelOf(d.Sales_Revenue);
    const ans = await panel(`<h2>📅 Kun ${k + 1}/9</h2>${dayCard(d)}<p class="mt">Bugun qanday kun bo'ladi?</p>`, LEVELS.map((l) => ({ label: l === 'Low' ? '🔵 Low' : l === 'Medium' ? '🟡 Medium' : '🔴 High', value: l })), 'three');
    T.push(truth); P.push(ans); RF.push(pred.cls['Random Forest']);
    addScoop(LEVELS.indexOf(truth), LEVELS.indexOf(ans));
    const ok = ans === truth; setTimeout(() => (ok ? sfx.correct() : sfx.wrong()), 900); if (ok) { addCoins(15, new THREE.Vector3(11, 3, 1)); addScore(15); }
    await panel(`<h2>${ok ? '✅ To\'g\'ri!' : '❌ Xato'}</h2><p>Haqiqiy: <span class="level-pill level-${truth}">${truth}</span> ($${fmt(d.Sales_Revenue)}) · Siz: <span class="level-pill level-${ans}">${ans}</span> · 🌲 RF: <span class="level-pill level-${RF.at(-1)}">${RF.at(-1)}</span></p>`, [{ label: k < 8 ? 'Keyingi kun →' : 'Natija', value: 1, cls: 'btn-primary' }]);
  }
  const me = clsMetrics(T, P), rf = clsMetrics(T, RF);
  const row = (n, m) => `<tr><td>${n}</td><td class="num">${fmt(m.acc * 100)}%</td><td class="num">${fmt(m.P * 100)}%</td><td class="num">${fmt(m.R * 100)}%</td><td class="num">${fmt(m.F * 100)}%</td></tr>`;
  await panel(`<h2>🎯 Classification natijasi</h2><table class="mini"><tr><th></th><th class="num">Acc</th><th class="num">Prec</th><th class="num">Rec</th><th class="num">F1</th></tr>${row('🧑 Siz', me)}${row('🌲 Random Forest', rf)}</table><div class="grid g2 mt" style="gap:10px"><div><div class="small"><b>Sizning CM</b></div>${cmTable(me.cm)}</div><div><div class="small"><b>RF CM</b></div>${cmTable(rf.cm)}</div></div><p class="small mt"><b>Precision</b>: “High” deganlaringizning qanchasi to'g'ri. <b>Recall</b>: haqiqiy High kunlarning qanchasini topdingiz. <b>F1</b>: ikkalasining muvozanati.</p>`, [{ label: 'Keyingi missiya →', value: 1, cls: 'btn-primary' }]);
  addScore(Math.round(me.F * 50));
}

// ======================= Mission 5: Tuning =======================
async function m5() {
  hud('🎛 5-missiya: Sozlash mashinasi');
  machine.visible = true; $('#weather').style.display = 'none';
  applyWeather({ Temperature: 26, Humidity: 50, Is_Weekend: 0, Rainfall_Intensity: 'None' }); $('#weather').style.display = 'none';
  await camTo({ x: -6, y: 6, z: 9 }, { x: -14, y: 2.5, z: -2 });
  await panel(`<h2>🎛 Sozlash mashinasi</h2><p>Decision Tree'ning ikkita tutqichi (giperparametri) bor:</p><ul class="small"><li><b>max_depth</b>: daraxt nechta savol chuqurlikka borishi mumkin</li><li><b>min_samples_leaf</b>: bargda kamida nechta kun bo'lishi kerak</li></ul><p class="small">Sizda <b>6 ta urinish</b> bor. Har urinish <b>3-fold Cross-Validation</b> bilan baholanadi. Keyin mashina o'zi GridSearch va RandomizedSearch qiladi. Kim yutadi?</p>`, [{ label: 'Boshladik →', value: 1, cls: 'btn-primary' }]);
  const tries = [];
  for (let k = 0; k < 6; k++) {
    const best = tries.length ? tries.reduce((a, b) => (b.score > a.score ? b : a)) : null;
    const p = panel(`<h2>🔧 Urinish ${k + 1}/6</h2><label class="ctl">max_depth <output id="dOut">5</output><input type="range" id="dIn" min="1" max="15" value="5"></label><label class="ctl mt">min_samples_leaf <output id="lOut">10</output><input type="range" id="lIn" min="1" max="50" value="10"></label>
      ${tries.length ? `<table class="mini mt"><tr><th>depth</th><th>leaf</th><th class="num">CV acc</th></tr>${tries.map((t) => `<tr class="${t === best ? 'best' : ''}"><td>${t.d}</td><td>${t.l}</td><td class="num">${fmt(t.score * 100, 2)}%</td></tr>`).join('')}</table>` : ''}`, [{ label: '🔧 Sinash (3-fold CV)', value: 1, cls: 'btn-primary' }]);
    let prevD = null, prevL = null;
    const upd = () => { const nd = +$('#dIn').value, nl = +$('#lIn').value; if (prevD !== null) sfx.dial(Math.abs(nd - prevD) + Math.abs(nl - prevL)); prevD = nd; prevL = nl; $('#dOut').textContent = $('#dIn').value; $('#lOut').textContent = $('#lIn').value; gsap.to(dials[0].rotation, { y: (+$('#dIn').value / 15) * Math.PI * 1.6, duration: 0.3 }); gsap.to(dials[1].rotation, { y: (+$('#lIn').value / 50) * Math.PI * 1.6, duration: 0.3 }); machineScreen(['READY_', `max_depth  = ${$('#dIn').value}`, `min_leaf   = ${$('#lIn').value}`]); };
    $('#dIn').oninput = upd; $('#lIn').oninput = upd; upd();
    await p; const dv = +$('#dIn').value, lv = +$('#lIn').value;
    $('#panel').querySelector('.btns button').disabled = true;
    machine.userData.busy = true; sfx.humStart();
    const scores = [];
    const res = await run('cv', { rows: G.train, task: 'cls', model: 'Decision Tree', k: 3, sample: 3000, seed: 5, params: { depth: dv, leaf: lv } }, (d) => { if (d.status === 'fold-done') { sfx.blip(); scores.push(d.score); machineScreen([`depth=${dv} leaf=${lv}`, ...scores.map((s, i) => `fold ${i + 1}: ${(s * 100).toFixed(2)}%`)]); } });
    sfx.humStop(); sfx.machineDone(); machine.userData.busy = false; lamps.forEach((l) => l.material.color.setHex(0x7CFFB2));
    machineScreen([`depth=${dv} leaf=${lv}`, `CV acc = ${(res.mean * 100).toFixed(2)}%`, `± ${(res.std * 100).toFixed(2)}`]);
    tries.push({ d: dv, l: lv, score: res.mean });
    floatText(fmt(res.mean * 100, 1) + '%', new THREE.Vector3(-14, 5, -2), '#7CFFB2');
    await wait(600);
  }
  const mine = tries.reduce((a, b) => (b.score > a.score ? b : a));
  await panel(`<h2>🤖 Endi mashina navbati</h2><p>Sizning eng yaxshingiz: depth=${mine.d}, leaf=${mine.l} → <b>${fmt(mine.score * 100, 2)}%</b> (6 ta urinish)</p>`, [{ label: '▶ GridSearch + RandomizedSearch', value: 1, cls: 'btn-primary' }]);
  machine.userData.busy = true; sfx.humStart();
  const res = await run('search', { rows: G.train, sample: 3000, folds: 3, nIter: 6, seed: 5, depths: [2, 4, 6, 8, 10, 12], leaves: [1, 5, 10, 20, 35, 50] }, (d) => {
    sfx.tick(d.kind); machineScreen([d.kind === 'grid' ? 'GRID SEARCH' : 'RANDOM SEARCH', `${d.i + 1}/${d.total}: d=${d.params.max_depth} l=${d.params.min_samples_leaf}`, `score ${(d.score * 100).toFixed(2)}%`, `best  ${(d.best.score * 100).toFixed(2)}%`], d.kind === 'grid' ? '#7CFFB2' : '#ffd166');
  });
  sfx.humStop(); sfx.machineDone(); machine.userData.busy = false;
  const g = res.grid, r = res.random;
  const win = mine.score >= g.best.score - 0.005;
  if (win) { sfx.win(); addCoins(100, new THREE.Vector3(-14, 5, -2)); addScore(100); } else sfx.wrong();
  await panel(`<h2>${win ? '🏆 Siz GridSearch darajasidasiz!' : '🤖 Mashina yutdi'}</h2><table class="mini"><tr><th></th><th>depth / leaf</th><th class="num">CV acc</th><th class="num">Sinovlar</th></tr><tr><td>🧑 Siz</td><td>${mine.d} / ${mine.l}</td><td class="num">${fmt(mine.score * 100, 2)}%</td><td class="num">6</td></tr><tr><td>🔲 Grid</td><td>${g.best.max_depth} / ${g.best.min_samples_leaf}</td><td class="num">${fmt(g.best.score * 100, 2)}%</td><td class="num">${g.table.length}</td></tr><tr><td>🎲 Random</td><td>${r.best.max_depth} / ${r.best.min_samples_leaf}</td><td class="num">${fmt(r.best.score * 100, 2)}%</td><td class="num">${r.table.length}</td></tr></table><p class="small mt"><b>GridSearch</b> hamma ${g.table.length} kombinatsiyani sinaydi: ishonchli, lekin sekin (${fmt(g.seconds, 2)} s). <b>RandomizedSearch</b> faqat ${r.table.length} tasini sinaydi (${fmt(r.seconds, 2)} s) va ko'pincha deyarli shunday natija beradi.</p>`, [{ label: 'Yakunlash →', value: 1, cls: 'btn-primary' }]);
  machine.visible = false;
}

// ======================= Finale =======================
async function finale() {
  sfx.ambientOff(); setTimeout(() => { sfx.fanfare(); sfx.confetti(); }, 1800);
  hud('🏁 O\'yin tugadi');
  await camTo({ x: 0, y: 6, z: 18 }, { x: 0, y: 4, z: 0 }, 2);
  const stars = G.score > 900 ? 3 : G.score > 450 ? 2 : 1;
  for (let i = 0; i < 40; i++) { const s = mesh(new THREE.SphereGeometry(0.2, 6, 5), M([0xe2527f, 0x9fe3c9, 0xf2a93b, 0x6250d6][i % 4]), (Math.random() - 0.5) * 16, 14 + Math.random() * 6, (Math.random() - 0.5) * 8); gsap.to(s.position, { y: 0.2, duration: 1.5 + Math.random(), ease: 'bounce.out', delay: Math.random() }); }
  const again = await panel(`<h2>🏁 Tabriklaymiz!</h2><div style="font-size:42px;text-align:center">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><table class="mini"><tr><td>🪙 Tangalar (foyda)</td><td class="num"><b>${fmt(G.coins)}</b></td></tr><tr><td>⭐ Ochko</td><td class="num"><b>${fmt(G.score)}</b></td></tr></table><p class="small mt">Siz o'rgandingiz: <b>Data Cleaning</b> (NaN, dublikat, outlier, tip) · <b>Regression</b> va MAE/RMSE · <b>Linear, Polynomial, KNN, Decision Tree, Random Forest</b> · <b>Classification</b>, Confusion Matrix, Precision/Recall/F1 · <b>Cross-Validation</b> · <b>GridSearch va RandomizedSearch</b>.</p>`, [{ label: '🔁 Qayta o\'ynash', value: 'again', cls: 'btn-primary' }, { label: '📊 Saytga qaytish', value: 'site' }], 'two');
  if (again === 'again') location.reload(); else location.href = 'index.html#leaderboard';
}

boot().catch((e) => { $('#loading').innerHTML = '⚠️ Xatolik: ' + e.message; console.error(e); });
