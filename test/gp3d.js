/* Grand Prix de nos 30 ans : scènes 3D de la version test.
   Modèles générés avec Meshy (monoplace, casque, trophée), affichés avec three.js r170.
   Chargement à l'approche de chaque scène, pause hors écran, repli silencieux sans WebGL. */
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from './vendor/jsm/environments/RoomEnvironment.js';

const VERSION = new URL(import.meta.url).searchParams.get('v') || '1';
const MODELS = new URL('./3d/', import.meta.url);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const DPR = Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2);
const LL_RED = '#c8102e';

/* ---------- WebGL disponible ? sinon le site reste en 2D ---------- */
function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

/* ---------- Confettis en relief (canvas 2D, pas de WebGL) ---------- */
let confettiCv = null;
function confetti(x, y, colors, n = 140) {
  if (reduced) return;
  if (!confettiCv) {
    confettiCv = document.createElement('canvas'); confettiCv.className = 'confetti-cv'; confettiCv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(confettiCv); confettiCv.parts = [];
  }
  const cv = confettiCv, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 6 + Math.random() * 9;
    cv.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 7, h: 9 + Math.random() * 9,
      c: colors[i % colors.length], rx: Math.random() * 6, ry: Math.random() * 6, sx: 0.1 + Math.random() * 0.25, sy: 0.08 + Math.random() * 0.2, life: 0 });
  }
  if (cv.running) return;
  cv.running = true;
  (function tick() {
    g.clearRect(0, 0, innerWidth, innerHeight);
    cv.parts = cv.parts.filter(p => p.life < 220 && p.y < innerHeight + 40);
    for (const p of cv.parts) {
      p.life++; p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.rx += p.sx; p.ry += p.sy;
      g.save(); g.translate(p.x, p.y); g.rotate(p.ry); g.scale(1, Math.cos(p.rx));
      g.globalAlpha = Math.min(1, (220 - p.life) / 40);
      if (p.c === 'chk') { g.fillStyle = '#efe7d8'; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.fillStyle = '#151210'; g.fillRect(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2); g.fillRect(0, 0, p.w / 2, p.h / 2); }
      else { g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
      g.restore();
    }
    if (cv.parts.length) requestAnimationFrame(tick); else { cv.running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  })();
}

/* ---------- Relief sans WebGL : billet holographique, cartes d'écuries inclinables, titres qui basculent ---------- */
(function relief() {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const ticket = document.querySelector('.ticket');
  if (ticket && fine && !reduced) {
    const glare = document.createElement('span'); glare.className = 'tk-glare'; glare.setAttribute('aria-hidden', 'true');
    ticket.appendChild(glare);
    const stage = ticket.parentElement;
    stage.addEventListener('pointermove', e => {
      const r = ticket.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      ticket.classList.add('tilt');
      ticket.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(2) + 'deg');
      ticket.style.setProperty('--rx', ((0.5 - y) * 10).toFixed(2) + 'deg');
      ticket.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      ticket.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    stage.addEventListener('pointerleave', () => ticket.classList.remove('tilt'));
  }
  if (fine && !reduced) {
    let cur = null;
    document.addEventListener('pointermove', e => {
      const card = e.target.closest && e.target.closest('.team, .flagcard');
      if (cur && cur !== card) { cur.classList.remove('tilt'); cur = null; }
      if (!card) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.classList.add('tilt'); cur = card;
      card.style.setProperty('--ry', ((x - 0.5) * 16).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y) * 14).toFixed(2) + 'deg');
      card.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    }, { passive: true });
  }
  // écusson de l'en-tête : épaisseur de médaille (couches empilées), bascule au survol
  const crest = document.getElementById('crest-btn');
  if (crest && !reduced) {
    const box = document.createElement('span'); box.className = 'crest3d-hd'; box.id = 'crestHd';
    crest.parentNode.insertBefore(box, crest);
    for (let i = 7; i >= 1; i--) {
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      l.setAttribute('aria-hidden', 'true'); l.setAttribute('class', 'cr-layer'); l.style.setProperty('--z', (-i * 0.55) + 'px');
      l.innerHTML = '<use href="#crest"/>'; box.appendChild(l);
    }
    box.appendChild(crest);
    crest.addEventListener('click', () => { box.classList.remove('spin'); void box.offsetWidth; box.classList.add('spin'); });
  }
  // drapeaux : survoler ou toucher une carte fait agiter son drapeau au commissaire correspondant
  document.querySelectorAll('.flags .flagcard').forEach((c, i) => {
    const go = () => document.dispatchEvent(new CustomEvent('gp3d:wave', { detail: i }));
    c.addEventListener('pointerenter', go); c.addEventListener('click', go);
  });
  // confettis quand un pilote s'engage
  const status = document.getElementById('reg-status');
  if (status) new MutationObserver(() => {
    if (status.classList.contains('ok') && /^Engagement confirmé/.test(status.textContent)) {
      const t = document.querySelector('.team[aria-checked="true"]');
      const c = t ? getComputedStyle(t).getPropertyValue('--tc').trim() : '#c8102e';
      const r = status.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top, [c, c, '#efe7d8', '#c8102e', 'chk']);
    }
  }).observe(status, { childList: true, characterData: true, subtree: true, attributes: true });
  if (!reduced && 'IntersectionObserver' in window) {
    const heads = document.querySelectorAll('section .sec-head');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('flip-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    heads.forEach(h => { if (h.getBoundingClientRect().top > innerHeight) { h.classList.add('flip-pre'); io.observe(h); } });
  }
})();

if (!webglOk()) throw new Error('3D indisponible');
document.documentElement.classList.add('has3d');

/* ---------- Écuries : couleurs lues sur les cartes de la grille ---------- */
function teamColor(name) {
  if (!name) return null;
  const card = document.querySelector('.team[data-team="' + CSS.escape(name) + '"]');
  const c = card ? getComputedStyle(card).getPropertyValue('--tc').trim() : '';
  return c || null;
}
function savedTeam() {
  try { const e = JSON.parse(localStorage.getItem('gp30-entry') || 'null'); return e && e.team ? e.team : null; } catch (e) { return null; }
}
function selectedTeam() {
  const card = document.querySelector('.team[aria-checked="true"]');
  return card ? card.getAttribute('data-team') : null;
}

/* ---------- Chargement des modèles ---------- */
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const pending = {};
function loadModel(name) {
  if (!pending[name]) pending[name] = loader.loadAsync(new URL(name + '.glb?v=' + VERSION, MODELS).href);
  return pending[name];
}

/* Pose le modèle au sol, centré, à la taille voulue (plus grande dimension). */
function fit(model, size) {
  const pivot = new THREE.Group();
  pivot.add(model);
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const dim = box.getSize(new THREE.Vector3());
  const k = size / Math.max(dim.x, dim.y, dim.z);
  model.scale.setScalar(k);
  pivot.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(model);
  const c = box2.getCenter(new THREE.Vector3());
  model.position.set(-c.x, -box2.min.y, -c.z);
  pivot.userData.size = box2.getSize(new THREE.Vector3());
  return pivot;
}
function firstMaterial(root) {
  let m = null;
  root.traverse(o => { if (!m && o.isMesh) m = o.material; });
  return m;
}
/* Remplace la matière par une version « laquée » (vernis) en gardant toutes les textures. */
function lacquer(root, opts) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const s = o.material;
    const m = new THREE.MeshPhysicalMaterial({
      map: opts.map || s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.metalnessMap,
      roughness: s.roughness, metalness: s.metalness, color: s.color,
      clearcoat: opts.clearcoat ?? 0.8, clearcoatRoughness: opts.clearcoatRoughness ?? 0.08,
      envMapIntensity: opts.env ?? 1
    });
    if (opts.clearcoatMap) m.clearcoatMap = opts.clearcoatMap;
    o.material = m;
    o.castShadow = false; o.receiveShadow = false;
  });
}

/* ---------- Repeinte de la livrée : le rouge du modèle prend la couleur de l'écurie ---------- */
function makeLivery(material) {
  const src = material.map, img = src && src.image;
  if (!img || !img.width) return null;
  const w = img.width, h = img.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const frame = ctx.getImageData(0, 0, w, h);
  const base = new Uint8ClampedArray(frame.data);
  const idx = [], lum = [], cIdx = [], cLum = [];
  let sum = 0, cSum = 0;
  // vernis : fort sur la peinture (rouge et crème), faible sur le noir (pneus, carbone)
  const cc = document.createElement('canvas'); cc.width = w; cc.height = h;
  const cctx = cc.getContext('2d'); const ccd = cctx.createImageData(w, h);
  for (let p = 0, i = 0; p < base.length; p += 4, i++) {
    const r = base[p], g = base[p + 1], b = base[p + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    const isRed = mx === r && r > 55 && sat > 0.42 && g < r * 0.62 && b < r * 0.62;
    if (isRed) { idx.push(p); lum.push(mx); sum += mx; }
    // filets crème (chauds, peu saturés) : couleur d'accent de l'écurie ; les jantes argent, neutres, restent intactes
    else if (r > 150 && sat < 0.3 && r - b > 12) { cIdx.push(p); cLum.push(mx); cSum += mx; }
    const paint = isRed || (mx > 175 && sat < 0.28);
    const v = paint ? 255 : 46;
    ccd.data[p] = ccd.data[p + 1] = ccd.data[p + 2] = v; ccd.data[p + 3] = 255;
  }
  cctx.putImageData(ccd, 0, 0);
  const ref = idx.length ? sum / idx.length : 200, cRef = cIdx.length ? cSum / cIdx.length : 220;
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = src.flipY; tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = src.wrapS; tex.wrapT = src.wrapT; tex.anisotropy = 4;
  const coat = new THREE.CanvasTexture(cc);
  coat.flipY = src.flipY; coat.wrapS = src.wrapS; coat.wrapT = src.wrapT;
  let current = null;
  return {
    texture: tex, clearcoat: coat,
    paint(hex, accent = null) {
      const keyc = (hex || '') + '|' + (accent || '');
      if (!hex || keyc === current) return;
      current = keyc;
      const d = frame.data; d.set(base);
      const recolor = (list, lums, refv, col, lo) => {
        const c = new THREE.Color(col).getRGB({}, THREE.SRGBColorSpace); // valeurs sRGB pour le canvas
        const tr = c.r * 255, tg = c.g * 255, tb = c.b * 255;
        // les teintes claires (blanc, argent) gardent leur éclat ; les couleurs vives sont un peu retenues pour l'éclairage
        const f = (tr + tg + tb) / 3 > 170 ? 0.97 : 0.84;
        for (let n = 0; n < list.length; n++) {
          const p = list[n], k = Math.min(1.05, Math.max(lo, lums[n] / refv)) * f;
          d[p] = Math.min(255, tr * k); d[p + 1] = Math.min(255, tg * k); d[p + 2] = Math.min(255, tb * k);
        }
      };
      if (hex.toLowerCase() !== LL_RED) recolor(idx, lum, ref, hex, 0.3);
      if (accent) recolor(cIdx, cLum, cRef, accent, 0.55);
      ctx.putImageData(frame, 0, 0);
      tex.needsUpdate = true;
    }
  };
}

/* ---------- Une scène = un canvas, sa caméra, sa boucle, ses gestes ---------- */
function makeStage(host, opts) {
  const canvas = document.createElement('canvas');
  canvas.className = 's3-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { host.classList.add('s3-off'); canvas.remove(); return null; }
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure || 1;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = opts.envIntensity ?? 1;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(opts.fov || 30, 1, 0.05, 200);

  const st = { host, canvas, renderer, scene, camera, visible: false, yaw: 0, vel: 0, dragging: false, idleAt: 0, t: 0 };

  const padX = opts.padX || 0;
  if (padX) { canvas.style.left = -padX + 'px'; canvas.style.right = 'auto'; }
  function resize() {
    const w = host.clientWidth + 2 * padX, h = host.clientHeight;
    if (!w || !h) return;
    if (padX) canvas.style.width = w + 'px';
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (opts.onResize) opts.onResize(st, w, h);
    render();
  }
  function render() { renderer.render(scene, camera); }
  st.render = render;
  new ResizeObserver(resize).observe(host);

  /* glisser à l'horizontale pour faire tourner ; le défilement vertical reste au navigateur */
  let lastX = 0, lastT = 0;
  canvas.addEventListener('pointerdown', e => {
    st.dragging = true; lastX = e.clientX; lastT = performance.now(); st.vel = 0;
    host.classList.add('grabbing');
    if (opts.onGrab) opts.onGrab(st);
  });
  window.addEventListener('pointermove', e => {
    if (!st.dragging) return;
    const now = performance.now(), dx = e.clientX - lastX;
    const d = dx / Math.max(240, host.clientWidth) * Math.PI * 1.6;
    st.yaw += d; st.vel = d / Math.max(8, now - lastT) * 1000;
    lastX = e.clientX; lastT = now;
    if (!running) render();
  });
  const end = () => { if (!st.dragging) return; st.dragging = false; st.idleAt = performance.now(); host.classList.remove('grabbing'); };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  /* boucle : uniquement quand la scène est visible et l'onglet actif */
  let running = false, last = 0;
  const minGap = opts.fps ? 1000 / opts.fps - 2 : 0;
  function frame(now) {
    if (!st.visible || document.hidden) { running = false; return; }
    requestAnimationFrame(frame);
    if (minGap && now - last < minGap) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; st.t += dt;
    if (!st.dragging) {
      st.yaw += st.vel * dt; st.vel *= Math.pow(0.04, dt);
      const calm = now - st.idleAt > 2600;
      if (calm && !reduced && opts.spin) st.yaw += opts.spin * dt;
    }
    if (opts.update) opts.update(st, dt, now);
    render();
  }
  function wake() { if (running || !st.visible || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  st.wake = wake;
  new IntersectionObserver(es => { st.visible = es[0].isIntersecting; wake(); }, { rootMargin: '80px' }).observe(host);
  document.addEventListener('visibilitychange', wake);
  resize();
  return st;
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function contactShadow(w, d, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.renderOrder = 1;
  return m;
}

/* Sol de la grille de départ : asphalte, case P30, ligne à damier, large fondu vers le noir.
   Le sol fait 30 m mais le marquage n'en occupe que le centre (14 m), d'où le zoom de la texture. */
function gridFloor() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#17130f'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const v = 18 + Math.random() * 22; g.fillStyle = `rgba(${v + 8},${v + 4},${v},0.55)`; g.fillRect(6 + Math.random() * (S - 12), 6 + Math.random() * (S - 12), 2, 2); }
  g.strokeStyle = 'rgba(239,231,216,0.85)'; g.lineWidth = 10;
  g.beginPath(); g.moveTo(330, 330); g.lineTo(330, 300); g.lineTo(694, 300); g.lineTo(694, 330); g.stroke();
  g.save(); g.translate(512, 690); g.fillStyle = 'rgba(200,16,46,0.42)';
  g.font = '800 104px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('P30', 0, 0); g.restore();
  const sq = 32;
  for (let x = 0; x < S; x += sq) for (let r = 0; r < 2; r++) { g.fillStyle = ((x / sq + r) % 2) ? '#efe7d8' : '#111'; g.fillRect(x, 168 + r * sq, sq, sq); }
  g.fillStyle = '#17130f'; g.fillRect(0, 0, 4, S); g.fillRect(S - 4, 0, 4, S); g.fillRect(0, 0, S, 4); g.fillRect(0, S - 4, S, 4);
  const SIZE = 30, k = SIZE / 14;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.repeat.set(k, k); tex.offset.set((1 - k) / 2, (1 - k) / 2);
  const a = document.createElement('canvas'); a.width = a.height = 256;
  const ag = a.getContext('2d'); const gr = ag.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.17, '#fff'); gr.addColorStop(0.31, '#8a8a8a'); gr.addColorStop(0.46, '#262626'); gr.addColorStop(0.62, '#000'); gr.addColorStop(1, '#000');
  ag.fillStyle = gr; ag.fillRect(0, 0, 256, 256);
  const alpha = new THREE.CanvasTexture(a);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshStandardMaterial({ map: tex, alphaMap: alpha, transparent: true, roughness: 0.7, metalness: 0.0, envMapIntensity: 0.28, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

let SMOKE = null;
function smokeTexture() {
  if (SMOKE) return SMOKE;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const x = 40 + Math.random() * 48, y = 40 + Math.random() * 48, r = 26 + Math.random() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  return (SMOKE = new THREE.CanvasTexture(c));
}
let SPARK = null;
function sparkTexture() {
  if (SPARK) return SPARK;
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sg = sc.getContext('2d'); const gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,248,220,1)'); gr.addColorStop(0.25, 'rgba(255,214,120,0.8)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
  sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64);
  return (SPARK = new THREE.CanvasTexture(sc));
}


/* ---------- Autocollants : logos d'écuries fournis, numéro 30, nom de l'invité ---------- */
const LOGOS = { 'Ferrari': 'ferrari', 'McLaren': 'mclaren', 'Mercedes': 'mercedes', 'Red Bull Racing': 'redbull', 'Aston Martin': 'astonmartin',
  'Alpine': 'alpine', 'Williams': 'williams', 'Haas': 'haas', 'Racing Bulls': 'racingbulls', 'Audi': 'audi', 'Cadillac': 'cadillac' };
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
let DecalGeometry = null;
async function decalKit() {
  if (!DecalGeometry) DecalGeometry = (await import('./vendor/jsm/geometries/DecalGeometry.js')).DecalGeometry;
  try { await document.fonts.ready; } catch (e) {}
  return DecalGeometry;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.userData.redraw = (...a) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, ...a); tex.needsUpdate = true; };
  tex.userData.redraw();
  return tex;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// couleurs de carrosserie, d'accent et de marquage de chaque écurie
const PALETTE = {
  'Ferrari':         { body: '#d40018', accent: '#ffffff', tint: '#ffffff' },
  'McLaren':         { body: '#ff8000', accent: '#2b2d31', tint: '#1d1e21' },
  'Mercedes':        { body: '#1a1c1f', accent: '#27f4d2', tint: '#c9ccd1' },
  'Red Bull Racing': { body: '#1e2a4a', accent: '#d4202c', tint: '#f5c518' },
  'Aston Martin':    { body: '#00594f', accent: '#cedc00', tint: '#ffffff' },
  'Alpine':          { body: '#0078c1', accent: '#ff87bc', tint: '#ffffff' },
  'Williams':        { body: '#0a1f44', accent: '#00a3e0', tint: '#ffffff' },
  'Haas':            { body: '#e9e9e9', accent: '#d71921', tint: '#1a1a1a' },
  'Racing Bulls':    { body: '#f2f2f2', accent: '#1534cc', tint: '#14203a' },
  'Audi':            { body: '#8e9399', accent: '#bb0a30', tint: '#111111' },
  'Cadillac':        { body: '#141414', accent: '#d7c28e', tint: '#ffffff' }
};
const LL_PAL = { body: LL_RED, accent: null, tint: '#f2ede2' };
function palette(team) { return PALETTE[team] || LL_PAL; }
// logo en une seule teinte, fond blanc retiré, recadré au plus juste
const STICKERS = {};
function sticker(team) {
  const key = LOGOS[team] ? team : 'L&L', tint = palette(key === 'L&L' ? null : key).tint;
  if (STICKERS[key]) return STICKERS[key];
  let mono = null;
  const tex = canvasTex(512, 256, g => {
    g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    if (key === 'L&L') {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = tint;
      g.font = '800 150px ' + FONT; g.fillText('L&L', 256, 108);
      g.font = '700 44px ' + FONT; g.fillText('R A C I N G', 256, 206);
    } else if (mono) {
      const k = Math.min(460 / mono.width, 200 / mono.height), w = mono.width * k, h = mono.height * k;
      g.imageSmoothingQuality = 'high';
      g.drawImage(mono, 256 - w / 2, 128 - h / 2, w, h);
    }
  });
  if (key !== 'L&L') {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const im = g.getImageData(0, 0, c.width, c.height), d = im.data, t = new THREE.Color(tint).getRGB({}, THREE.SRGBColorSpace);
      let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const p = (y * c.width + x) * 4;
        const dark = Math.max(255 - d[p], 255 - d[p + 1], 255 - d[p + 2]) / 255;
        const a = Math.max(0, Math.min(1, (dark - 0.07) / 0.45));
        d[p] = t.r * 255; d[p + 1] = t.g * 255; d[p + 2] = t.b * 255; d[p + 3] = a * 255;
        if (a > 0.15) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      g.putImageData(im, 0, 0);
      mono = document.createElement('canvas'); mono.width = Math.max(1, x1 - x0 + 3); mono.height = Math.max(1, y1 - y0 + 3);
      mono.getContext('2d').drawImage(c, x0 - 1, y0 - 1, mono.width, mono.height, 0, 0, mono.width, mono.height);
      tex.userData.redraw();
    };
    img.src = new URL('logos/' + LOGOS[key] + '.png', document.baseURI).href;
  }
  return (STICKERS[key] = tex);
}
// numéro 30 peint directement sur la carrosserie
const NUMBERS = {};
function numberTex(tint = '#ffffff') {
  return NUMBERS[tint] || (NUMBERS[tint] = canvasTex(256, 256, g => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 190px ' + FONT;
    g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    g.fillStyle = tint; g.fillText('30', 128, 140);
  }));
}
const _rc = new THREE.Raycaster(), _dummy = new THREE.Object3D(), _inv = new THREE.Matrix4();
// projette un autocollant sur la surface touchée par un rayon (repère du pivot du modèle)
function stick(mesh, pivot, parent, from, dir, size, map, up) {
  const o = pivot.localToWorld(new THREE.Vector3(...from));
  const d = new THREE.Vector3(...dir).transformDirection(pivot.matrixWorld);
  _rc.set(o, d);
  const hit = _rc.intersectObject(mesh, false)[0];
  if (!hit) return null;
  _dummy.up.copy(up ? new THREE.Vector3(...up).transformDirection(pivot.matrixWorld) : new THREE.Vector3(0, 1, 0));
  _dummy.position.copy(hit.point); _dummy.lookAt(hit.point.clone().sub(d)); _dummy.updateMatrix();
  const geo = new DecalGeometry(mesh, hit.point, _dummy.rotation, new THREE.Vector3(...size));
  parent.updateMatrixWorld(true);
  geo.applyMatrix4(_inv.copy(parent.matrixWorld).invert());
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, transparent: true, opacity: 0.93, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08 }));
  parent.add(m);
  return m;
}
function firstMesh(root) { let m = null; root.traverse(o => { if (!m && o.isMesh) m = o; }); return m; }
// voiture : dans le repère du pivot, le nez est vers -X et les flancs vers ±Z
async function decorateCar(pivot, parent) {
  await decalKit();
  const mesh = firstMesh(pivot); pivot.updateMatrixWorld(true);
  const sides = [
    stick(mesh, pivot, parent, [0.55, 0.45, 2.5], [0, 0, -1], [0.86, 0.43, 0.7], sticker()),
    stick(mesh, pivot, parent, [0.55, 0.45, -2.5], [0, 0, 1], [0.86, 0.43, 0.7], sticker())
  ].filter(Boolean);
  const nums = [
    stick(mesh, pivot, parent, [1.05, 3, 0], [0, -1, 0], [0.4, 0.4, 0.5], numberTex(), [0, 0, 1]),
    stick(mesh, pivot, parent, [-1.6, 3, 0], [0, -1, 0], [0.28, 0.28, 0.45], numberTex(), [0, 0, 1])
  ].filter(Boolean);
  return { team(name) {
    const t = sticker(name), n = numberTex(palette(LOGOS[name] ? name : null).tint);
    sides.forEach(m => { m.material.map = t; m.material.needsUpdate = true; });
    nums.forEach(m => { m.material.map = n; m.material.needsUpdate = true; });
  } };
}
// casque : visière vers +Z (90°), arrière vers -Z (270°) ; logo sur les deux flancs, nom de l'invité à l'arrière, 30 sur le dessus
const ray = (deg, y) => { const r = deg * Math.PI / 180; return [[Math.cos(r) * 2, y, Math.sin(r) * 2], [-Math.cos(r), 0, -Math.sin(r)]]; };
async function decorateHelmet(pivot, parent) {
  await decalKit();
  const mesh = firstMesh(pivot); pivot.updateMatrixWorld(true);
  let name = '';
  const nameTex = canvasTex(640, 128, g => {
    const txt = (name || 'Votre nom').toUpperCase();
    g.font = '800 92px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(txt).width, k = Math.min(1, 600 / w);
    g.save(); g.translate(320, 68); g.scale(k, 1);
    g.lineWidth = 12; g.strokeStyle = 'rgba(21,18,16,.85)'; g.strokeText(txt, 0, 0);
    g.fillStyle = '#ffffff'; g.fillText(txt, 0, 0); g.restore();
  });
  const sides = [
    stick(mesh, pivot, parent, ...ray(-38, 0.84), [0.46, 0.23, 0.5], sticker()),
    stick(mesh, pivot, parent, ...ray(218, 0.84), [0.46, 0.23, 0.5], sticker())
  ].filter(Boolean);
  stick(mesh, pivot, parent, ...ray(270, 0.62), [0.74, 0.15, 0.5], nameTex);
  const top = stick(mesh, pivot, parent, [-0.1, 3, 0], [0, -1, 0], [0.3, 0.3, 0.4], numberTex(), [1, 0, 0]);
  return {
    team(t) {
      const tx = sticker(t); sides.forEach(m => { m.material.map = tx; m.material.needsUpdate = true; });
      if (top) { top.material.map = numberTex(palette(LOGOS[t] ? t : null).tint); top.material.needsUpdate = true; }
    },
    name(n) { n = (n || '').trim(); if (n === name) return; name = n; nameTex.userData.redraw(); }
  };
}

/* =========================================================
   1. Monoplace de la page d'accueil
   ========================================================= */
function heroCar(host) {
  const st = makeStage(host, {
    fov: 28, exposure: 1.05, envIntensity: 0.9, spin: 0.22,
    onResize(s, w, h) {
      // cadrage : la voiture occupe la moitié de la largeur sur PC, presque toute la largeur sur mobile
      const aspect = w / h, narrow = aspect < 1.25;
      const vfov = narrow ? 36 : 26, fill = narrow ? 0.9 : 0.5;
      const hf = 2 * Math.atan(Math.tan(vfov * Math.PI / 360) * aspect);
      const d = (4.4 / fill / 2) / Math.tan(hf / 2);
      s.camera.fov = vfov;
      s.camera.position.set(0.62, 0.25, 0.74).normalize().multiplyScalar(d);
      s.camera.userData.look = new THREE.Vector3(0, narrow ? 1.05 : 1.0, 0);
      s.camera.userData.base = s.camera.position.clone();
      s.camera.lookAt(s.camera.userData.look);
      s.camera.updateProjectionMatrix();
    },
    update
  });
  if (!st) return;
  const { scene } = st;
  const speedFx = document.createElement('div'); speedFx.className = 's3-speed'; host.appendChild(speedFx);
  scene.add(gridFloor());
  const key = new THREE.DirectionalLight(0xfff1dc, 1.4); key.position.set(-4, 7, 5); scene.add(key);
  const rim = new THREE.PointLight(0xff2a3c, 0, 18, 1.6); rim.position.set(0, 1.6, -3.2); scene.add(rim);
  const fill = new THREE.PointLight(0xffffff, 6, 12, 2); fill.position.set(3, 2, 3); scene.add(fill);
  const smokeTex = smokeTexture(), smoke = [];
  const rearLight = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: 0xff2030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));

  const car = new THREE.Group(); scene.add(car);
  const body = new THREE.Group(); car.add(body);
  let livery = null, carLen = 4.6;
  const label = host.querySelector('.s3-livery b');

  loadModel('car').then(gltf => {
    const model = gltf.scene.clone(true);
    livery = makeLivery(firstMaterial(gltf.scene));
    lacquer(model, { map: livery && livery.texture, clearcoat: 1, clearcoatRoughness: 0.06, clearcoatMap: livery && livery.clearcoat, env: 1.1 });
    const pivot = fit(model, carLen);
    // le modèle Meshy est orienté nez vers -X : on le tourne pour que l'avant soit vers +Z
    pivot.rotation.y = Math.PI / 2;
    body.add(pivot);
    const sz = pivot.userData.size;
    car.add(contactShadow(sz.z * 1.35, sz.x * 1.12, 0.9));
    decorateCar(pivot, body).then(k => { kit = k; applyTeam(); }).catch(() => {});
    rearLight.position.set(0, 0.42, -2.3); rearLight.scale.setScalar(0.32); body.add(rearLight);
    applyTeam();
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));

  /* livrée : l'écurie choisie à l'inscription, ou celle qu'on essaie avec les pastilles */
  let tryTeam = null, kit = null;
  function applyTeam() {
    if (!livery) return;
    const name = tryTeam === '' ? null : (tryTeam || savedTeam());
    if (kit) kit.team(name);
    const color = (name && teamColor(name)) || LL_RED, pal = palette(name);
    livery.paint(pal.body, pal.accent);
    if (label) label.textContent = name || 'L&L Racing';
    host.style.setProperty('--livery', color);
    host.querySelectorAll('.s3-swatch').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.team || null) === (name || null))));
    st.render();
  }
  buildSwatches();
  function buildSwatches() {
    const box = host.querySelector('.s3-swatches');
    if (!box) return;
    const teams = Array.from(document.querySelectorAll('.team[data-team]')).map(c => ({ name: c.dataset.team, color: getComputedStyle(c).getPropertyValue('--tc').trim() }));
    if (!teams.length) { setTimeout(buildSwatches, 600); return; }
    box.innerHTML = '<button type="button" class="s3-swatch" style="--sw:' + LL_RED + '" title="L&L Racing" aria-label="Livrée L&L Racing"></button>' +
      teams.map(t => '<button type="button" class="s3-swatch" data-team="' + t.name.replace(/"/g, '') + '" style="--sw:' + t.color + '" title="' + t.name + '" aria-label="Livrée ' + t.name + '"></button>').join('');
    box.addEventListener('click', e => {
      const b = e.target.closest('.s3-swatch'); if (!b) return;
      tryTeam = b.dataset.team || '';
      applyTeam(); pop();
    });
    applyTeam();
  }
  window.addEventListener('storage', applyTeam);
  document.getElementById('reg-form')?.addEventListener('submit', () => setTimeout(() => { tryTeam = null; applyTeam(); }, 1400));

  /* ----- procédure de départ synchronisée avec les feux 2D ----- */
  let state = 'idle', speed = 0, z = 0, retT = 0, launchYaw = 0, revs = 0, shake = 0, popT = 0, launchT = 0;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  if (matchMedia('(pointer: fine)').matches) window.addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const _w = new THREE.Vector3();
  function puff(strength) {
    if (reduced || smoke.length > 140) return;
    for (const side of [-1, 1]) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xe6e0d6, transparent: true, depthWrite: false, opacity: 0 }));
      car.localToWorld(_w.set(side * 0.8, 0.22, -1.7 + Math.random() * 0.2));
      sp.position.copy(_w);
      sp.userData = { v: new THREE.Vector3(side * (0.4 + Math.random() * 0.8), 0.35 + Math.random() * 0.6, -0.4 - Math.random()).applyAxisAngle(AX.y, car.rotation.y), life: 0, max: 1.8 + Math.random() * 1.6, a: 0.55 * strength };
      sp.scale.setScalar(0.5);
      scene.add(sp); smoke.push(sp);
    }
  }
  const lights = document.getElementById('lights');
  function readLights() {
    if (!lights) return;
    const reds = lights.querySelectorAll('.light.red').length / 2;
    const green = lights.querySelector('.light.green');
    rim.color.set(green ? 0x38f27a : 0xff2a3c);
    rim.intensity = green ? 22 : reds * 4.5;
    revs = reds;
    if (reds > 0 && state === 'idle') { state = 'armed'; }
    if (green && (state === 'armed' || state === 'idle')) launch();
    st.wake();
  }
  if (lights) new MutationObserver(readLights).observe(lights, { subtree: true, attributes: true, attributeFilter: ['class'] });

  function launch() {
    if (reduced) { state = 'idle'; return; }
    state = 'launch'; speed = 0; shake = 1; launchT = 0;
    host.classList.remove('launch'); void host.offsetWidth; host.classList.add('launch');
  }
  function pop() { popT = 0.35; st.wake(); }

  const dirToCam = () => Math.atan2(st.camera.position.x, st.camera.position.z);
  function wrapAngle(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

  function update(s, dt) {
    const base = s.camera.userData.base, look = s.camera.userData.look;
    if (!base) return;
    if (state === 'armed') {
      // la voiture se présente de trois quarts, moteur qui tremble au rythme des feux
      launchYaw = dirToCam() + 0.95;
      s.yaw += wrapAngle(launchYaw - s.yaw) * Math.min(1, dt * 3);
      s.vel = 0;
      body.position.y = (Math.random() - 0.5) * 0.012 * revs;
    } else if (state === 'launch') {
      launchT += dt;
      if (launchT < 1.1) puff(1 - launchT * 0.6);
      speed += 26 * dt; z += speed * dt;
      shake = Math.max(0, shake - dt * 1.6);
      if (z > 26) { state = 'return'; z = -26; retT = 0; }
    } else if (state === 'return') {
      retT += dt; const k = Math.min(1, retT / 1.5); const e = 1 - Math.pow(1 - k, 3);
      z = -26 * (1 - e);
      if (k >= 1) { state = 'idle'; z = 0; s.idleAt = performance.now(); host.classList.remove('launch'); }
    } else {
      body.position.y = 0;
    }
    car.rotation.y = s.yaw;
    // avance dans la direction du nez (+Z local)
    car.position.set(Math.sin(s.yaw) * z, 0, Math.cos(s.yaw) * z);
    if (popT > 0) { popT = Math.max(0, popT - dt); const k = Math.sin((1 - popT / 0.35) * Math.PI); car.scale.setScalar(1 + k * 0.04); } else car.scale.setScalar(1);
    // caméra : léger tremblement au départ, et parallaxe au défilement
    const r = host.getBoundingClientRect();
    const scroll = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight));
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3);
    s.camera.position.set(base.x + mouse.sx * 0.6 + (Math.random() - 0.5) * shake * 0.12, base.y + scroll * -0.8 - mouse.sy * 0.35 + (Math.random() - 0.5) * shake * 0.08, base.z - mouse.sx * 0.4);
    s.camera.lookAt(look);
    if (state === 'idle' && rim.intensity > 0) rim.intensity = Math.max(0, rim.intensity - dt * 14);
    // feu arrière : clignote pendant la procédure et le départ
    rearLight.material.opacity = (state === 'armed' || state === 'launch') ? (Math.sin(performance.now() / 70) > 0 ? 1 : 0.15) : 0;
    for (let n = smoke.length - 1; n >= 0; n--) {
      const p = smoke[n], u = p.userData;
      u.life += dt; p.position.addScaledVector(u.v, dt); u.v.multiplyScalar(Math.pow(0.35, dt));
      const k = u.life / u.max;
      p.scale.setScalar(0.5 + u.life * 1.7);
      p.material.opacity = u.a * Math.min(1, u.life * 6) * (1 - k);
      if (k >= 1) { scene.remove(p); p.material.dispose(); smoke.splice(n, 1); }
    }
  }
}

/* =========================================================
   2. Casque de la fiche d'engagement (couleur de l'écurie cliquée)
   ========================================================= */
function helmet(host) {
  const st = makeStage(host, {
    fov: 30, exposure: 1.05, envIntensity: 1, spin: 0.5,
    onResize(s) { s.camera.position.set(0, 1.05, 4.6); s.camera.lookAt(0, 0.82, 0); },
    update(s) { group.rotation.y = s.yaw; group.position.y = Math.sin(s.t * 1.6) * 0.03; }
  });
  if (!st) return;
  const { scene } = st;
  const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(-3, 4, 4); scene.add(key);
  const group = new THREE.Group(); scene.add(group);
  st.canvas.addEventListener('click', () => { st.vel = 11; st.wake(); });
  scene.add(contactShadow(1.7, 1.7, 0.55));
  let livery = null;
  const cap = host.parentElement.querySelector('.helmet-cap b');
  loadModel('helmet').then(gltf => {
    const model = gltf.scene;
    livery = makeLivery(firstMaterial(model));
    if (livery) model.traverse(o => { if (o.isMesh) o.material.map = livery.texture; });
    lacquer(model, { clearcoat: 1, clearcoatRoughness: 0.05, env: 1.15 });
    const pivot = fit(model, 1.6);
    pivot.rotation.y = 0.9;
    group.add(pivot);
    decorateHelmet(pivot, group).then(k => { kit = k; paint(); }).catch(() => {});
    paint();
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));
  let kit = null;
  const nameInput = document.getElementById('f-p1');
  function pilotName() {
    const v = nameInput && nameInput.value.trim();
    if (v) return v;
    try { const e = JSON.parse(localStorage.getItem('gp30-entry') || 'null'); return (e && e.pilot1) || ''; } catch (e) { return ''; }
  }
  if (nameInput) nameInput.addEventListener('input', () => { if (kit) { kit.name(pilotName()); st.render(); } });
  function paint() {
    if (!livery) return;
    const name = selectedTeam() || savedTeam();
    const pal = palette(name);
    livery.paint(pal.body, pal.accent);
    if (kit) { kit.team(name); kit.name(pilotName()); }
    if (cap) cap.textContent = name || 'L&L Racing';
    st.yaw += 0.0001; st.render();
  }
  const teams = document.getElementById('teams');
  if (teams) new MutationObserver(paint).observe(teams, { subtree: true, attributes: true, attributeFilter: ['aria-checked'], childList: true });
}

/* =========================================================
   3. Trophée du concours de pit stop
   ========================================================= */
function trophy(host) {
  const sparks = [];
  const st = makeStage(host, {
    fov: 30, exposure: 1.1, envIntensity: 1.35, spin: 0.45,
    onResize(s) { s.camera.position.set(0, 1.25, 5.4); s.camera.lookAt(0, 1.0, 0); },
    update(s) {
      group.rotation.y = s.yaw;
      for (const p of sparks) {
        p.userData.t += 0.016;
        const a = Math.max(0, Math.sin(p.userData.t * p.userData.f + p.userData.o));
        p.material.opacity = a * a; p.scale.setScalar(0.05 + a * 0.08);
      }
    }
  });
  if (!st) return;
  const { scene } = st;
  const spot = new THREE.SpotLight(0xfff1c4, 30, 14, 0.5, 0.6, 1.4); spot.position.set(1.5, 6, 3); spot.target.position.set(0, 1, 0); scene.add(spot, spot.target);
  const warm = new THREE.PointLight(0xffb347, 5, 8, 2); warm.position.set(-2, 1.2, 1.5); scene.add(warm);
  st.canvas.addEventListener('click', e => { st.vel = 14; st.wake(); confetti(e.clientX, e.clientY, ['#f5c518', '#ffd76a', '#c9962c', '#efe7d8'], 90); });
  const group = new THREE.Group(); scene.add(group);
  scene.add(contactShadow(1.6, 1.6, 0.6));
  // étincelles dorées autour du trophée
  const stex = sparkTexture();
  for (let i = 0; i < (reduced ? 0 : 16); i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: stex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 0.6;
    sp.position.set(Math.cos(a) * r, 0.4 + Math.random() * 1.8, Math.sin(a) * r);
    sp.userData = { t: Math.random() * 6, f: 1.5 + Math.random() * 2.5, o: Math.random() * 6 };
    scene.add(sp); sparks.push(sp);
  }
  loadModel('trophy').then(gltf => {
    const model = gltf.scene;
    lacquer(model, { clearcoat: 0.6, clearcoatRoughness: 0.12, env: 1.4 });
    group.add(fit(model, 2.1));
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));
}


/* =========================================================
   4. Pit stop : la monoplace sur son emplacement, les 4 roues à toucher
   ========================================================= */
// centres des roues mesurés sur le modèle (nez vers +X, gauche = -Z) : data-w 0 AR G, 1 AR D, 2 AV G, 3 AV D
const WHEELS = [[-1.6, -0.78], [-1.6, 0.78], [1.2, -0.78], [1.2, 0.78]];
function pitBoxFloor() {
  const W = 1024, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#1c1916'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 7000; i++) { const v = 22 + Math.random() * 20; g.fillStyle = `rgba(${v + 6},${v + 4},${v},0.5)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const px = x => (x / 12 + 0.5) * W, pz = z => (z / 7.5 + 0.5) * H;
  // ligne de la voie rapide, côté muret
  g.fillStyle = 'rgba(239,231,216,0.55)'; g.fillRect(0, pz(-2.35), W, 6);
  // emplacement jaune de l'écurie
  g.strokeStyle = '#f5c518'; g.lineWidth = 7;
  g.strokeRect(px(-2.85), pz(-1.35), px(2.85) - px(-2.85), pz(1.35) - pz(-1.35));
  // repères des 4 roues et ligne d'arrêt
  g.fillStyle = 'rgba(245,197,24,0.85)';
  for (const [x, z] of WHEELS) g.fillRect(px(x) - 18, pz(z * 1.38) - 3, 36, 6);
  g.fillRect(px(2.55) - 3, pz(-1.1), 6, pz(1.1) - pz(-1.1));
  // marquage au sol
  g.save(); g.translate(px(-4.1), pz(0)); g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(239,231,216,0.32)'; g.font = '800 46px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('BOX 30', 0, 0); g.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.5), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0, envMapIntensity: 0.35 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
function pitCar(host) {
  const buttons = Array.from(host.querySelectorAll('.wheel'));
  let livery = null, ready = false;
  let state = 'idle', lift = 0, liftTo = 0, x = 0, speed = 0, t = 0, jolt = 0;
  const st = makeStage(host, {
    fov: 30, exposure: 1.05, envIntensity: 0.95, spin: 0,
    onResize(s, w, h) {
      const aspect = w / h, v = 30 * Math.PI / 360;
      const hf = Math.atan(Math.tan(v) * aspect);
      const d = Math.max((6.5 / 2) / Math.tan(hf), (3.5 / 2) / Math.tan(v));
      s.camera.fov = 30;
      s.camera.position.set(0, 0.78, 0.63).normalize().multiplyScalar(d);
      s.camera.lookAt(0, 0.2, 0);
      s.camera.updateProjectionMatrix();
      placeButtons();
    },
    update
  });
  if (!st) return;
  const { scene, camera } = st;
  scene.add(pitBoxFloor());
  const key = new THREE.DirectionalLight(0xfff4e0, 1.3); key.position.set(-3, 8, 4); scene.add(key);
  const car = new THREE.Group(); scene.add(car);
  const body = new THREE.Group(); car.add(body);

  // position des boutons ronds : projetée sur les vraies roues
  const tmp = new THREE.Vector3();
  function placeButtons() {
    if (!ready) return;
    car.updateMatrixWorld(true);
    buttons.forEach(b => {
      const [x, z] = WHEELS[+b.dataset.w] || [0, 0];
      tmp.set(x, 0.42, z).applyMatrix4(car.matrixWorld).project(camera);
      b.style.left = ((tmp.x + 1) / 2 * 100).toFixed(2) + '%';
      b.style.top = ((1 - tmp.y) / 2 * 100).toFixed(2) + '%';
    });
  }
  let kit = null;
  function paint() {
    if (!livery) return;
    const lab = document.getElementById('pit-team');
    const nm = lab ? lab.textContent.replace(/^\s*Stand\s*/i, '').trim() : '';
    const team = LOGOS[nm] ? nm : null, pal = palette(team);
    if (kit) kit.team(team);
    livery.paint(pal.body, pal.accent);
    st.render();
  }
  loadModel('car').then(gltf => {
    const model = gltf.scene.clone(true);
    livery = makeLivery(firstMaterial(gltf.scene));
    lacquer(model, { map: livery && livery.texture, clearcoat: 1, clearcoatRoughness: 0.07, clearcoatMap: livery && livery.clearcoat, env: 1.05 });
    const pivot = fit(model, 4.6);
    pivot.rotation.y = Math.PI;
    body.add(pivot);
    car.add(contactShadow(5.4, 2.3, 0.85));
    decorateCar(pivot, body).then(k => { kit = k; paint(); }).catch(() => {});
    ready = true; paint(); placeButtons();
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));
  new MutationObserver(paint).observe(host, { attributes: true, attributeFilter: ['style'] });

  /* déroulé de l'arrêt : crics, pistolets, relâche */
  const sparks = [];
  function burst(i) {
    const [wx, wz] = WHEELS[i];
    for (let n = 0; n < (reduced ? 0 : 16); n++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0c0 }));
      sp.position.set(wx, 0.35, wz * 1.12); sp.scale.setScalar(0.12);
      const a = Math.random() * Math.PI * 2;
      sp.userData = { v: new THREE.Vector3(Math.cos(a) * 2.2, 1.2 + Math.random() * 2.2, Math.sign(wz) * (0.8 + Math.random() * 1.8)), life: 0.45 + Math.random() * 0.25 };
      car.add(sp); sparks.push(sp);
    }
    jolt = 1; st.wake();
  }
  let seen = new Set();
  new MutationObserver(() => {
    const done = buttons.filter(b => b.classList.contains('done')).map(b => +b.dataset.w);
    done.forEach(i => { if (!seen.has(i)) burst(i); });
    seen = new Set(done);
    if (done.length === 4 && state === 'lifted') { state = 'drop'; t = 0; liftTo = 0; }
  }).observe(host, { subtree: true, attributes: true, attributeFilter: ['class'] });
  document.getElementById('pit-go')?.addEventListener('click', () => {
    seen = new Set(); x = 0; speed = 0; car.position.x = 0; host.classList.remove('s3-moving');
    state = 'lifted'; liftTo = 0.07; st.wake();
  });

  function update(s, dt) {
    lift += (liftTo - lift) * Math.min(1, dt * 12);
    jolt = Math.max(0, jolt - dt * 5);
    body.position.y = lift + (Math.random() - 0.5) * 0.01 * jolt;
    body.rotation.z = (Math.random() - 0.5) * 0.006 * jolt;
    if (state === 'drop') {
      t += dt;
      if (t > 0.35) { state = 'go'; speed = 0; host.classList.add('s3-moving'); }
    } else if (state === 'go') {
      speed += 20 * dt; x += speed * dt;
      if (x > 15) { state = 'back'; x = -15; t = 0; }
    } else if (state === 'back') {
      t += dt; const k = Math.min(1, t / 1.6), e = 1 - Math.pow(1 - k, 3);
      x = -15 * (1 - e);
      if (k >= 1) { state = 'idle'; x = 0; host.classList.remove('s3-moving'); }
    }
    car.position.x = x;
    for (let n = sparks.length - 1; n >= 0; n--) {
      const p = sparks[n], u = p.userData;
      u.life -= dt; u.v.y -= 9 * dt; p.position.addScaledVector(u.v, dt);
      p.material.opacity = Math.max(0, u.life * 2.2);
      if (u.life <= 0) { car.remove(p); p.material.dispose(); sparks.splice(n, 1); }
    }
  }
}


/* =========================================================
   5. Commissaires de course : personnage Meshy riggé, posé et animé à la main
   ========================================================= */
const FLAGS = ['#1ec760', '#f5c518', '#e0141c', 'checker'];
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const _va = new THREE.Vector3(), _vb = new THREE.Vector3();
// tourne un os pour que son segment (os vers enfant) pointe dans une direction donnée, en repère monde
function aimBone(bone, child, dir) {
  bone.getWorldPosition(_va); child.getWorldPosition(_vb);
  _qa.setFromUnitVectors(_vb.sub(_va).normalize(), dir);
  bone.getWorldQuaternion(_qb); bone.parent.getWorldQuaternion(_qp);
  bone.quaternion.copy(_qp.invert().multiply(_qa.multiply(_qb)));
}
function turnBone(bone, axis, angle) {
  _qa.setFromAxisAngle(axis, angle);
  bone.getWorldQuaternion(_qb); bone.parent.getWorldQuaternion(_qp);
  bone.quaternion.copy(_qp.invert().multiply(_qa.multiply(_qb)));
}
function flagTexture(kind) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d');
  if (kind === 'checker') { for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#141210' : '#f2ede2'; g.fillRect(x * 16, y * 16, 16, 16); } }
  else { g.fillStyle = kind; g.fillRect(0, 0, 128, 96); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeFlag(kind) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0xd9d2c5, metalness: 0.7, roughness: 0.3 }));
  pole.position.y = 0.3;
  const geo = new THREE.PlaneGeometry(0.56, 0.4, 14, 6);
  geo.translate(0.28, 0.68 - 0.2, 0);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTexture(kind), side: THREE.DoubleSide, roughness: 0.8 }));
  group.add(pole, cloth);
  group.userData = { geo, base: geo.attributes.position.array.slice() };
  return group;
}
function waveFlag(flag, t, energy) {
  const { geo, base } = flag.userData, p = geo.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const x = base[i], k = x / 0.56;
    p[i + 2] = Math.sin(t * (6 + energy * 6) - x * 12 + base[i + 1] * 4) * 0.07 * k * (1 + energy * 0.8);
    p[i + 1] = base[i + 1] - k * k * 0.05 * (1 - energy * 0.6);
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
}
function marshals(host) {
  const cols = Array.from(host.querySelectorAll('.mshl svg'));
  const crew = [];
  let ready = false;
  const st = makeStage(host, {
    fov: 20, exposure: 1.08, envIntensity: 1, spin: 0, padX: 16,
    onResize(s, w, h) {
      const D = h / 2 / Math.tan(10 * Math.PI / 180);
      s.camera.fov = 20; s.camera.near = D / 20; s.camera.far = D * 4;
      s.camera.position.set(0, 0, D); s.camera.lookAt(0, 0, 0); s.camera.updateProjectionMatrix();
      layout();
    },
    update
  });
  if (!st) return;
  const { scene } = st;
  const key = new THREE.DirectionalLight(0xfff1dc, 1.5); key.position.set(-1, 2, 3); scene.add(key);
  const back = new THREE.DirectionalLight(0xffb070, 0.9); back.position.set(2, 1, -2); scene.add(back);
  const shTex = shadowTexture();

  function layout() {
    if (!ready) return;
    const hr = host.getBoundingClientRect();
    crew.forEach((m, i) => {
      const r = cols[i].getBoundingClientRect();
      const k = (r.height * 0.68) / 1.75;
      m.root.scale.setScalar(k); m.flag.scale.setScalar(k);
      m.root.position.set(r.left + r.width / 2 - hr.left - hr.width / 2, hr.height / 2 - (r.bottom - hr.top) + 2, 0);
      m.shadow.position.set(m.root.position.x, m.root.position.y + 1, -40);
      m.shadow.scale.set(r.width * 0.62, r.width * 0.11, 1);
    });
  }
  Promise.all([loadModel('marshal'), import('./vendor/jsm/utils/SkeletonUtils.js')]).then(([gltf, SU]) => {
    cols.forEach((svg, i) => {
      const model = SU.clone(gltf.scene);
      model.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
      const root = fit(model, 1.75);
      scene.add(root);
      const B = n => model.getObjectByName(n);
      const b = { hips: B('Hips'), spine: B('Spine01') || B('Spine'), head: B('Head'), front: B('headfront'),
        rArm: B('RightArm'), rFore: B('RightForeArm'), rHand: B('RightHand'), lArm: B('LeftArm'), lFore: B('LeftForeArm'), lHand: B('LeftHand') };
      root.updateMatrixWorld(true);
      // le personnage regarde la caméra, en léger éventail
      const face = b.front.getWorldPosition(new THREE.Vector3()).sub(b.head.getWorldPosition(new THREE.Vector3()));
      face.y = 0;
      root.rotation.y = (face.lengthSq() > 1e-10 ? -Math.atan2(face.x, face.z) : 0) + (1.5 - i) * 0.14;
      root.updateMatrixWorld(true);
      const side = Math.sign(b.rArm.getWorldPosition(new THREE.Vector3()).x - b.lArm.getWorldPosition(new THREE.Vector3()).x) || 1;
      const rest = [];
      model.traverse(o => { if (o.isBone) rest.push([o, o.quaternion.clone()]); });
      const flag = makeFlag(FLAGS[i]); scene.add(flag);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 0.7 }));
      scene.add(shadow);
      crew.push({ root, b, side, rest, flag, shadow, ph: i * 1.7, energy: 0 });
    });
    ready = true; layout();
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));

  document.addEventListener('gp3d:wave', e => { const m = crew[e.detail]; if (m) { m.energy = 1; st.wake(); } });
  // toucher un commissaire : il agite son drapeau de plus belle
  st.canvas.addEventListener('click', e => {
    if (!ready) return;
    const hr = host.getBoundingClientRect(), x = e.clientX - hr.left - hr.width / 2;
    let best = null, d = Infinity;
    crew.forEach(m => { const dd = Math.abs(m.root.position.x - x); if (dd < d) { d = dd; best = m; } });
    if (best) { best.energy = 1; st.wake(); }
  });

  const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
  const hand = new THREE.Vector3(), fore = new THREE.Vector3(), pole = new THREE.Vector3(), out = new THREE.Vector3(), zz = new THREE.Vector3(), basis = new THREE.Matrix4();
  function update(s, dt) {
    if (!ready) return;
    for (const m of crew) {
      m.energy = Math.max(0, m.energy - dt * 0.55);
      const t = s.t + m.ph, e = m.energy, b = m.b, sd = m.side;
      for (const [bone, q] of m.rest) bone.quaternion.copy(q);
      m.root.updateMatrixWorld(true);
      if (!reduced) {
        turnBone(b.hips, AX.y, 0.08 * Math.sin(t * 0.6));
        turnBone(b.spine, AX.z, 0.035 * Math.sin(t * 1.1) - sd * 0.04);
        turnBone(b.head, AX.y, 0.32 * Math.sin(t * 0.42 + 1));
      }
      aimBone(b.lArm, b.lFore, V(-sd * 0.22, -1, 0.06));
      aimBone(b.lFore, b.lHand, V(-sd * 0.1, -1, 0.3));
      const a = reduced ? 0 : Math.sin(t * (2.1 + e * 3.2)) * (0.3 + e * 0.45);
      aimBone(b.rArm, b.rFore, V(sd * 0.38, 0.9, 0.12).applyAxisAngle(AX.z, -sd * a));
      aimBone(b.rFore, b.rHand, V(sd * 0.22, 0.96, 0.18).applyAxisAngle(AX.z, -sd * a * 1.35));
      // le drapeau suit la main
      b.rHand.getWorldPosition(hand); b.rFore.getWorldPosition(fore);
      pole.copy(hand).sub(fore).normalize().multiplyScalar(0.55).add(AX.y.clone().multiplyScalar(0.45)).normalize();
      out.set(sd, 0, 0); out.addScaledVector(pole, -out.dot(pole)).normalize();
      zz.crossVectors(out, pole);
      basis.makeBasis(out, pole, zz);
      m.flag.quaternion.setFromRotationMatrix(basis);
      m.flag.position.copy(hand);
      waveFlag(m.flag, t, e);
    }
  }
}


/* =========================================================
   6. Circuit de la Palette Verte : le tracé du site en 3D, deux monoplaces qui bouclent
   ========================================================= */
function circuit(host) {
  const path = host.querySelector('#trk'), svg = host.querySelector('svg');
  if (!path || !svg) return;
  const vb = svg.viewBox.baseVal, K = 1 / 40, CX = vb.width / 2, CY = vb.height / 2;
  const at = (x, y, h = 0) => new THREE.Vector3((x - CX) * K, h, (y - CY) * K);
  const N = 720, L = path.getTotalLength(), W = 0.62;
  const P = [], T = [], NRM = [], DIST = [0];
  for (let i = 0; i < N; i++) { const q = path.getPointAtLength(i / N * L); P.push(at(q.x, q.y)); }
  for (let i = 0; i < N; i++) {
    const t = P[(i + 1) % N].clone().sub(P[(i - 1 + N) % N]).normalize();
    T.push(t); NRM.push(new THREE.Vector3(-t.z, 0, t.x));
    if (i) DIST.push(DIST[i - 1] + P[i].distanceTo(P[i - 1]));
  }
  const total = DIST[N - 1] + P[0].distanceTo(P[N - 1]);
  // courbure lissée : vibreurs dans les virages et vitesse plus lente en courbe
  const CURV = T.map((t, i) => { const a = T[(i + 6) % N], b = T[(i - 6 + N) % N]; return Math.acos(Math.max(-1, Math.min(1, a.dot(b)))); });
  function ribbon(inner, outer, y, uScale, filter) {
    const pos = [], uv = [];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      if (filter && !filter(i)) continue;
      const u0 = DIST[i] * uScale, u1 = (j ? DIST[j] : total) * uScale;
      const a0 = P[i].clone().addScaledVector(NRM[i], inner), a1 = P[j].clone().addScaledVector(NRM[j], inner);
      const b0 = P[i].clone().addScaledVector(NRM[i], outer), b1 = P[j].clone().addScaledVector(NRM[j], outer);
      for (const v of [a0, b0, a1, b0, b1, a1]) pos.push(v.x, y, v.z);
      uv.push(u0, 0, u0, 1, u1, 0, u0, 1, u1, 1, u1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  const tex = (w, h, draw, rep) => { const t = canvasTex(w, h, draw); if (rep) { t.wrapS = THREE.RepeatWrapping; } return t; };
  const asphalt = tex(256, 64, g => {
    g.fillStyle = '#2f2925'; g.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 900; i++) { const v = 40 + Math.random() * 30; g.fillStyle = `rgba(${v},${v - 4},${v - 8},0.5)`; g.fillRect(Math.random() * 256, Math.random() * 64, 1.5, 1.5); }
    g.fillStyle = 'rgba(239,231,216,0.85)'; g.fillRect(0, 2, 256, 3); g.fillRect(0, 59, 256, 3);
    g.fillStyle = 'rgba(239,231,216,0.35)'; g.fillRect(0, 31, 110, 2);
  }, true);
  const kerb = tex(64, 16, g => { g.fillStyle = '#c8102e'; g.fillRect(0, 0, 32, 16); g.fillStyle = '#efe7d8'; g.fillRect(32, 0, 32, 16); }, true);
  const checker = tex(64, 64, g => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#efe7d8'; g.fillRect(x * 8, y * 8, 8, 8); } });

  const st = makeStage(host, {
    fov: 32, exposure: 1.05, envIntensity: 0.7, spin: 0,
    onResize(s, w, h) {
      const aspect = w / h, v = 16 * Math.PI / 180, hf = Math.atan(Math.tan(v) * aspect);
      const d = Math.max((16 / 2) / Math.tan(hf), (8.6 / 2) / Math.tan(v));
      s.camera.position.set(0, 0.68, 0.73).normalize().multiplyScalar(d);
      s.camera.lookAt(0, 0, 0.15); s.camera.updateProjectionMatrix();
    },
    update
  });
  if (!st) return;
  const { scene } = st;
  const world = new THREE.Group(); scene.add(world);
  const key = new THREE.DirectionalLight(0xfff1dc, 1.2); key.position.set(-4, 9, 5); scene.add(key);
  // pelouse de la Palette Verte, tondue en bandes
  const grass = tex(512, 512, g => {
    g.fillStyle = '#0f1a11'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(40,70,38,0.35)' : 'rgba(10,22,12,0.25)'; g.fillRect(0, i * 32, 512, 32); }
  });
  const fade = tex(256, 256, g => { const gr = g.createRadialGradient(128, 128, 40, 128, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#777'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(22, 15), new THREE.MeshStandardMaterial({ map: grass, alphaMap: fade, transparent: true, depthWrite: false, roughness: 0.95, envMapIntensity: 0.3 }));
  ground.rotation.x = -Math.PI / 2; world.add(ground);
  world.add(new THREE.Mesh(ribbon(-W / 2 - 0.16, W / 2 + 0.16, 0.006, 1, null), new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.9, envMapIntensity: 0.3 })));
  asphalt.repeat.set(1, 1);
  world.add(new THREE.Mesh(ribbon(-W / 2, W / 2, 0.014, 1 / 0.9, null), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.75, envMapIntensity: 0.45 })));
  const inTurn = i => CURV[i] > 0.16;
  for (const [a, b] of [[W / 2, W / 2 + 0.09], [-W / 2 - 0.09, -W / 2]]) world.add(new THREE.Mesh(ribbon(a, b, 0.02, 1 / 0.18, inTurn), new THREE.MeshStandardMaterial({ map: kerb, roughness: 0.6, envMapIntensity: 0.5 })));
  // ligne de départ à damier, au point le plus proche du drapeau du site
  const startPt = at(290, 372); let si = 0; P.forEach((p, i) => { if (p.distanceTo(startPt) < P[si].distanceTo(startPt)) si = i; });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.16), new THREE.MeshStandardMaterial({ map: checker, roughness: 0.6 }));
  line.rotation.x = -Math.PI / 2; line.rotation.z = -Math.atan2(T[si].z, T[si].x) + Math.PI / 2; line.position.copy(P[si]).setY(0.024); world.add(line);
  // repères rouges des virages et noms du site, en étiquettes flottantes
  const glow = sparkTexture(), apexes = [];
  svg.querySelectorAll('circle').forEach(c => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff2a3c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.copy(at(+c.getAttribute('cx'), +c.getAttribute('cy'), 0.12)); sp.scale.setScalar(0.5); world.add(sp); apexes.push(sp);
  });
  svg.querySelectorAll('text').forEach(t => {
    const txt = t.textContent.trim(); if (!txt) return;
    const anchor = t.getAttribute('text-anchor') || (t.parentNode.getAttribute && t.parentNode.getAttribute('text-anchor')) || 'start';
    const lab = canvasTex(1024, 64, g => {
      g.font = '600 40px "Chakra Petch", ' + FONT; g.fillStyle = '#d9d0c2'; g.textBaseline = 'middle';
      g.textAlign = anchor === 'middle' ? 'center' : anchor === 'end' ? 'right' : 'left';
      g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 8;
      g.fillText(txt.split('').join(String.fromCharCode(8202)), anchor === 'middle' ? 512 : anchor === 'end' ? 1016 : 8, 34);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lab, transparent: true, depthWrite: false }));
    sp.center.set(anchor === 'middle' ? 0.5 : anchor === 'end' ? 1 : 0, 0.5);
    sp.scale.set(5.6, 0.35, 1);
    sp.position.copy(at(+t.getAttribute('x'), +t.getAttribute('y'), 0.45));
    world.add(sp);
  });
  // profil de vitesse : on freine dans les virages, on accélère en ligne droite
  const TIME = [0];
  for (let i = 1; i <= N; i++) { const seg = (i < N ? DIST[i] - DIST[i - 1] : total - DIST[N - 1]); const sp = 1 / (1 + 5 * CURV[i - 1]); TIME.push(TIME[i - 1] + seg / sp); }
  const LAP = 15, scaleT = LAP / TIME[N];
  function sample(time, out, dir) {
    let t = ((time % LAP) + LAP) % LAP / scaleT, lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TIME[m] <= t) lo = m; else hi = m; }
    const f = (t - TIME[lo]) / (TIME[lo + 1] - TIME[lo]);
    out.lerpVectors(P[lo], P[(lo + 1) % N], f);
    dir.lerpVectors(T[lo], T[(lo + 1) % N], f).normalize();
  }
  // deux monoplaces : celle de votre écurie et une rivale, avec traînée lumineuse
  const cars = [];
  function trailMesh(color) {
    const M = 46, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 2 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(M * 2 * 3), 3));
    const idx = []; for (let i = 0; i < M - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.userData = { M, hist: [], color: new THREE.Color(color) };
    return m;
  }
  loadModel('car').then(gltf => {
    const mine = savedTeam();
    const rival = mine === 'McLaren' ? 'Ferrari' : 'McLaren';
    [[mine, 0], [rival, -0.55]].forEach(([team, lag]) => {
      const color = (team && teamColor(team)) || LL_RED;
      const model = gltf.scene.clone(true);
      const pal = palette(team), liv = makeLivery(firstMaterial(gltf.scene)); if (liv) liv.paint(pal.body, pal.accent);
      lacquer(model, { map: liv && liv.texture, clearcoat: 1, clearcoatRoughness: 0.08, clearcoatMap: liv && liv.clearcoat, env: 1.1 });
      const pivot = fit(model, 0.95); pivot.rotation.y = Math.PI / 2;
      const g = new THREE.Group(); g.add(pivot); world.add(g);
      const trail = trailMesh(color); world.add(trail);
      cars.push({ g, lag, trail });
    });
    host.classList.add('ready'); st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));

  const pos = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();
  function update(s, dt) {
    if (!s.dragging && performance.now() - s.idleAt > 2500) s.yaw += (Math.sin(s.t * 0.12) * 0.12 - s.yaw) * Math.min(1, dt * 0.6);
    world.rotation.y = s.yaw;
    apexes.forEach((a, i) => { a.material.opacity = 0.55 + 0.45 * Math.sin(s.t * 2.4 + i); });
    for (const c of cars) {
      sample(s.t + c.lag, pos, dir);
      c.g.position.copy(pos).setY(0.03);
      c.g.rotation.y = Math.atan2(dir.x, dir.z);
      const u = c.trail.userData, h = u.hist;
      h.unshift(pos.clone().setY(0.05)); if (h.length > u.M) h.pop();
      const pa = c.trail.geometry.attributes.position.array, ca = c.trail.geometry.attributes.color.array;
      for (let i = 0; i < u.M; i++) {
        const p = h[Math.min(i, h.length - 1)], q = h[Math.min(i + 1, h.length - 1)];
        side.subVectors(p, q); side.set(-side.z, 0, side.x).normalize().multiplyScalar(0.07 * (1 - i / u.M));
        pa.set([p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z], i * 6);
        const k = Math.pow(1 - i / u.M, 1.6) * 0.9;
        ca.set([u.color.r * k, u.color.g * k, u.color.b * k, u.color.r * k, u.color.g * k, u.color.b * k], i * 6);
      }
      c.trail.geometry.attributes.position.needsUpdate = true; c.trail.geometry.attributes.color.needsUpdate = true;
    }
  }
}


/* =========================================================
   7. Écusson L&L Racing en 3D : médaille chromée, émail, 30 en relief
   ========================================================= */
const CREST_OUT = 'M60 4 L107 16 C109 44 107 78 86 104 C76 116 67 125 60 131 C53 125 44 116 34 104 C13 78 11 44 13 16 Z';
const CREST_IN = 'M60 8.5 L103 19.5 C105 45 103 77 83.5 101.5 C74 112.5 66.5 120.5 60 126.5 C53.5 120.5 46 112.5 36.5 101.5 C17 77 15 45 17 19.5 Z';
const CREST_LINE = 'M60 11 L101 22 C103 46 101 76 82 99 C73 110 66 118 60 124 C54 118 47 110 38 99 C19 76 17 46 19 22 Z';
const CREST_30 = "M58.18 75.70Q58.35 77.41 58.35 79.17L58.35 79.17Q58.35 80.49 58.23 82.88L58.23 82.88Q58.00 87.21 54.98 89.83Q51.96 92.46 47.06 92.46L47.06 92.46Q43.70 92.46 41.08 91.23Q38.45 90.00 36.97 87.78Q35.49 85.56 35.43 82.71L35.43 82.71Q35.32 80.77 35.32 79.69L35.32 79.69Q35.32 79.00 36.00 79.00L36.00 79.00L44.10 79.00Q44.78 79.00 44.78 79.69L44.78 79.69Q44.78 80.49 44.89 81.74L44.89 81.74Q45.01 82.94 45.58 83.62Q46.15 84.31 47.06 84.31L47.06 84.31Q47.97 84.31 48.57 83.65Q49.17 82.99 49.28 81.85L49.28 81.85Q49.34 80.60 49.34 78.15L49.34 78.15Q49.34 75.64 49.23 74.50L49.23 74.50Q49.17 73.42 48.57 72.76Q47.97 72.11 47.06 72.11L47.06 72.11Q46.15 72.11 45.12 73.02L45.12 73.02Q44.89 73.25 44.67 73.25L44.67 73.25Q44.50 73.25 44.15 73.02L44.15 73.02L39.99 68.69Q39.77 68.34 39.77 68.17L39.77 68.17Q39.77 67.95 39.99 67.72L39.99 67.72L46.72 60.48Q46.95 60.14 46.61 60.14L46.61 60.14L36.80 60.14Q36.52 60.14 36.32 59.94Q36.12 59.74 36.12 59.45L36.12 59.45L36.12 52.78Q36.12 52.50 36.32 52.30Q36.52 52.10 36.80 52.10L36.80 52.10L57.61 52.10Q57.89 52.10 58.09 52.30Q58.29 52.50 58.29 52.78L58.29 52.78L58.29 59.68Q58.29 60.14 57.95 60.48L57.95 60.48L51.79 67.60Q51.56 67.95 51.91 67.95L51.91 67.95Q54.47 68.12 56.24 70.34Q58.00 72.56 58.18 75.70L58.18 75.70ZM72.71 92.68Q67.41 92.68 64.22 89.38Q61.03 86.07 61.03 80.66L61.03 80.66L61.03 63.44Q61.03 58.03 64.22 54.72Q67.41 51.42 72.71 51.42L72.71 51.42Q78.01 51.42 81.20 54.72Q84.40 58.03 84.40 63.44L84.40 63.44L84.40 80.66Q84.40 86.07 81.20 89.38Q78.01 92.68 72.71 92.68L72.71 92.68ZM72.71 84.53Q73.74 84.53 74.34 83.62Q74.93 82.71 74.93 81.23L74.93 81.23L74.93 62.87Q74.93 61.39 74.34 60.48Q73.74 59.57 72.71 59.57L72.71 59.57Q71.69 59.57 71.09 60.48Q70.49 61.39 70.49 62.87L70.49 62.87L70.49 81.23Q70.49 82.71 71.09 83.62Q71.69 84.53 72.71 84.53L72.71 84.53Z";
const CREST_RACING = "M23.44 46.50Q23.38 46.50 23.34 46.46Q23.30 46.42 23.30 46.36L23.30 46.36L23.30 38.24Q23.30 38.18 23.34 38.14Q23.38 38.10 23.44 38.10L23.44 38.10L25.15 38.10Q25.21 38.10 25.25 38.14Q25.29 38.18 25.29 38.24L25.29 38.24L25.29 44.74Q25.29 44.80 25.35 44.80L25.35 44.80L27.80 44.80Q27.86 44.80 27.90 44.84Q27.94 44.88 27.94 44.94L27.94 44.94L27.94 46.36Q27.94 46.42 27.90 46.46Q27.86 46.50 27.80 46.50L27.80 46.50L23.44 46.50ZM37.64 46.32Q37.69 46.39 37.69 46.42L37.69 46.42Q37.69 46.50 37.55 46.50L37.55 46.50L35.71 46.50Q35.60 46.50 35.53 46.42L35.53 46.42L35.30 46.14Q35.27 46.09 35.21 46.12L35.21 46.12Q34.31 46.62 33.25 46.62L33.25 46.62Q32.11 46.62 31.45 46.06Q30.79 45.50 30.79 44.44L30.79 44.44Q30.79 43.67 31.11 43.14Q31.43 42.61 32.00 42.19L32.00 42.19Q32.05 42.16 32.01 42.11L32.01 42.11Q31.49 41.42 31.34 41.07Q31.18 40.72 31.18 40.27L31.18 40.27Q31.18 39.25 31.84 38.63Q32.49 38.00 33.56 38.00L33.56 38.00Q34.28 38.00 34.85 38.30Q35.42 38.59 35.74 39.12Q36.07 39.65 36.07 40.33L36.07 40.33Q36.07 41.09 35.70 41.61Q35.33 42.13 34.71 42.56L34.71 42.56Q34.66 42.60 34.70 42.65L34.70 42.65Q34.75 42.72 34.87 42.86L34.87 42.86L35.37 43.50Q35.42 43.55 35.45 43.49L35.45 43.49Q35.80 43.06 36.01 42.60L36.01 42.60Q36.07 42.47 36.20 42.54L36.20 42.54L37.46 43.26Q37.58 43.34 37.52 43.45L37.52 43.45Q37.06 44.35 36.59 44.92L36.59 44.92Q36.56 44.96 36.58 45L36.58 45Q36.97 45.44 37.64 46.32L37.64 46.32ZM33.62 39.80Q33.41 39.80 33.29 39.95Q33.17 40.10 33.17 40.34L33.17 40.34Q33.17 40.52 33.23 40.67Q33.28 40.81 33.51 41.14L33.51 41.14Q33.55 41.17 33.59 41.15L33.59 41.15Q34.07 40.76 34.07 40.34L34.07 40.34Q34.07 40.10 33.94 39.95Q33.81 39.80 33.62 39.80L33.62 39.80ZM33.56 44.92Q33.79 44.88 34.07 44.75L34.07 44.75Q34.15 44.70 34.09 44.66L34.09 44.66L33.87 44.40L33.22 43.62Q33.19 43.58 33.14 43.61L33.14 43.61Q32.79 43.92 32.79 44.26L32.79 44.26Q32.79 44.53 32.98 44.74Q33.17 44.95 33.56 44.92L33.56 44.92ZM40.97 46.50Q40.91 46.50 40.87 46.46Q40.83 46.42 40.83 46.36L40.83 46.36L40.83 38.24Q40.83 38.18 40.87 38.14Q40.91 38.10 40.97 38.10L40.97 38.10L42.68 38.10Q42.74 38.10 42.78 38.14Q42.82 38.18 42.82 38.24L42.82 38.24L42.82 44.74Q42.82 44.80 42.88 44.80L42.88 44.80L45.33 44.80Q45.39 44.80 45.43 44.84Q45.47 44.88 45.47 44.94L45.47 44.94L45.47 46.36Q45.47 46.42 45.43 46.46Q45.39 46.50 45.33 46.50L45.33 46.50L40.97 46.50ZM56.55 46.50Q56.42 46.50 56.38 46.38L56.38 46.38L55.57 43.20Q55.55 43.15 55.51 43.15L55.51 43.15L55.33 43.15Q55.27 43.15 55.27 43.21L55.27 43.21L55.27 46.36Q55.27 46.42 55.22 46.46Q55.18 46.50 55.12 46.50L55.12 46.50L53.42 46.50Q53.36 46.50 53.32 46.46Q53.27 46.42 53.27 46.36L53.27 46.36L53.27 38.24Q53.27 38.18 53.32 38.14Q53.36 38.10 53.42 38.10L53.42 38.10L56.00 38.10Q56.69 38.10 57.23 38.43Q57.77 38.76 58.07 39.35Q58.36 39.95 58.36 40.70L58.36 40.70Q58.36 41.38 58.12 41.91Q57.87 42.44 57.43 42.77L57.43 42.77Q57.40 42.78 57.39 42.80Q57.38 42.82 57.39 42.84L57.39 42.84L58.42 46.33L58.43 46.38Q58.43 46.50 58.30 46.50L58.30 46.50L56.55 46.50ZM55.33 39.80Q55.27 39.80 55.27 39.86L55.27 39.86L55.27 41.57Q55.27 41.63 55.33 41.63L55.33 41.63L55.66 41.63Q55.99 41.63 56.18 41.39Q56.37 41.15 56.37 40.73L56.37 40.73Q56.37 40.28 56.18 40.04Q55.99 39.80 55.66 39.80L55.66 39.80L55.33 39.80ZM65.08 46.50Q64.94 46.50 64.93 46.37L64.93 46.37L64.77 45.32Q64.77 45.26 64.70 45.26L64.70 45.26L63.40 45.26Q63.33 45.26 63.33 45.32L63.33 45.32L63.19 46.37Q63.17 46.50 63.03 46.50L63.03 46.50L61.33 46.50Q61.17 46.50 61.21 46.34L61.21 46.34L62.95 38.23Q62.97 38.10 63.10 38.10L63.10 38.10L65.06 38.10Q65.19 38.10 65.21 38.23L65.21 38.23L66.94 46.34L66.95 46.39Q66.95 46.50 66.82 46.50L66.82 46.50L65.08 46.50ZM63.59 43.67Q63.59 43.73 63.64 43.73L63.64 43.73L64.45 43.73Q64.49 43.73 64.49 43.67L64.49 43.67L64.06 40.93Q64.05 40.88 64.03 40.88Q64.00 40.88 63.99 40.93L63.99 40.93L63.59 43.67ZM72.35 46.60Q71.21 46.60 70.53 45.92Q69.85 45.25 69.85 44.14L69.85 44.14L69.85 40.45Q69.85 39.32 70.53 38.66Q71.21 38.00 72.35 38.00L72.35 38.00Q73.49 38.00 74.18 38.66Q74.87 39.32 74.87 40.45L74.87 40.45L74.87 40.56Q74.87 40.62 74.83 40.66Q74.79 40.70 74.73 40.70L74.73 40.70L73.03 40.78Q72.88 40.78 72.88 40.63L72.88 40.63L72.88 40.31Q72.88 40.03 72.74 39.87Q72.59 39.71 72.35 39.71L72.35 39.71Q72.13 39.71 71.98 39.87Q71.84 40.03 71.84 40.31L71.84 40.31L71.84 44.30Q71.84 44.57 71.98 44.73Q72.13 44.89 72.35 44.89L72.35 44.89Q72.59 44.89 72.74 44.73Q72.88 44.57 72.88 44.30L72.88 44.30L72.88 43.96Q72.88 43.90 72.92 43.85Q72.97 43.81 73.03 43.81L73.03 43.81L74.73 43.88Q74.79 43.88 74.83 43.93Q74.87 43.97 74.87 44.03L74.87 44.03L74.87 44.14Q74.87 45.25 74.18 45.92Q73.49 46.60 72.35 46.60L72.35 46.60ZM78.13 46.50Q78.07 46.50 78.02 46.46Q77.98 46.42 77.98 46.36L77.98 46.36L77.98 38.24Q77.98 38.18 78.02 38.14Q78.07 38.10 78.13 38.10L78.13 38.10L79.83 38.10Q79.89 38.10 79.93 38.14Q79.97 38.18 79.97 38.24L79.97 38.24L79.97 46.36Q79.97 46.42 79.93 46.46Q79.89 46.50 79.83 46.50L79.83 46.50L78.13 46.50ZM86.66 38.24Q86.66 38.18 86.70 38.14Q86.74 38.10 86.80 38.10L86.80 38.10L88.48 38.10Q88.54 38.10 88.58 38.14Q88.63 38.18 88.63 38.24L88.63 38.24L88.63 46.36Q88.63 46.42 88.58 46.46Q88.54 46.50 88.48 46.50L88.48 46.50L86.57 46.50Q86.44 46.50 86.41 46.38L86.41 46.38L85.22 42.20Q85.21 42.17 85.18 42.16Q85.15 42.16 85.15 42.20L85.15 42.20L85.17 46.36Q85.17 46.42 85.13 46.46Q85.09 46.50 85.03 46.50L85.03 46.50L83.35 46.50Q83.29 46.50 83.24 46.46Q83.20 46.42 83.20 46.36L83.20 46.36L83.20 38.24Q83.20 38.18 83.24 38.14Q83.29 38.10 83.35 38.10L83.35 38.10L85.23 38.10Q85.36 38.10 85.40 38.22L85.40 38.22L86.60 42.42Q86.61 42.46 86.64 42.46Q86.67 42.46 86.67 42.41L86.67 42.41L86.66 38.24ZM94.28 46.60Q93.14 46.60 92.45 45.95Q91.77 45.31 91.77 44.23L91.77 44.23L91.77 40.36Q91.77 39.28 92.45 38.64Q93.14 38.00 94.28 38.00L94.28 38.00Q95.42 38.00 96.11 38.65Q96.80 39.30 96.80 40.38L96.80 40.38L96.80 40.82Q96.80 40.88 96.76 40.93Q96.71 40.97 96.65 40.97L96.65 40.97L94.95 40.97Q94.89 40.97 94.85 40.93Q94.81 40.88 94.81 40.82L94.81 40.82L94.81 40.36Q94.81 40.07 94.66 39.89Q94.52 39.71 94.28 39.71L94.28 39.71Q94.05 39.71 93.91 39.89Q93.76 40.07 93.76 40.36L93.76 40.36L93.76 44.24Q93.76 44.53 93.91 44.71Q94.05 44.89 94.28 44.89L94.28 44.89Q94.52 44.89 94.66 44.71Q94.81 44.53 94.81 44.24L94.81 44.24L94.81 43.48Q94.81 43.42 94.75 43.42L94.75 43.42L94.43 43.42Q94.37 43.42 94.33 43.37Q94.29 43.33 94.29 43.27L94.29 43.27L94.29 42Q94.29 41.94 94.33 41.90Q94.37 41.86 94.43 41.86L94.43 41.86L96.65 41.86Q96.71 41.86 96.76 41.90Q96.80 41.94 96.80 42L96.80 42L96.80 44.23Q96.80 45.31 96.11 45.95Q95.42 46.60 94.28 46.60L94.28 46.60Z";
function crestEnamel() {
  return canvasTex(960, 1056, g => {
    g.scale(8, 8);
    const inner = new Path2D(CREST_IN), line = new Path2D(CREST_LINE);
    const sh = g.createLinearGradient(0, 0, 0, 132); sh.addColorStop(0, '#2a2320'); sh.addColorStop(0.55, '#171311'); sh.addColorStop(1, '#0c0a09');
    g.fillStyle = sh; g.fill(inner);
    g.save(); g.clip(line);
    for (let x = 10; x < 110; x += 3.5) for (let r = 0; r < 3; r++) { g.fillStyle = ((x - 10) / 3.5 + r) % 2 < 1 ? '#efe7d8' : '#151210'; g.fillRect(x, 20 + r * 3.5, 3.5, 3.5); }
    g.fillStyle = 'rgba(239,231,216,.6)'; g.fillRect(10, 31, 100, 1.4);
    const rd = g.createLinearGradient(0, 96, 0, 105); rd.addColorStop(0, '#e6213f'); rd.addColorStop(1, '#a30c24');
    g.fillStyle = rd; g.fillRect(10, 96, 100, 9);
    g.restore();
    g.lineWidth = 1.8; g.strokeStyle = '#c8102e'; g.stroke(line);
    g.fillStyle = '#efe7d8'; g.textAlign = 'center'; g.font = '700 6.2px "Chakra Petch", ' + FONT;
    g.fillText('E S T .  1 9 9 7', 60, 102.6);
  });
}
async function crest3d(host, mini = false) {
  const { SVGLoader } = await import('./vendor/jsm/loaders/SVGLoader.js');
  const shapesOf = d => {
    const data = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="' + d + '"/></svg>');
    const out = [];
    data.paths.forEach(p => SVGLoader.createShapes(p).forEach(sh => {
      const pts = sh.extractPoints(12), f = v => new THREE.Vector2(v.x - 60, 67.5 - v.y);
      const shape = new THREE.Shape(pts.shape.map(f));
      pts.holes.forEach(h => shape.holes.push(new THREE.Path(h.map(f))));
      out.push(shape);
    }));
    return out;
  };
  const st = makeStage(host, {
    fov: mini ? 18 : 26, exposure: 0.82, envIntensity: 0.7, spin: 0, fps: mini ? 30 : 0,
    onResize(s, w, h) {
      const half = mini ? 66 : 75, d = half / Math.tan((mini ? 9 : 13) * Math.PI / 180) * Math.max(1, (mini ? 0.82 : 0.9) / (w / h));
      s.camera.near = 10; s.camera.far = 4000; s.camera.position.set(0, mini ? 0 : 4, d); s.camera.lookAt(0, 0, 0); s.camera.updateProjectionMatrix();
    },
    update
  });
  if (!st) return;
  const { scene } = st;
  const key = new THREE.DirectionalLight(0xfff4e0, 0.8); key.position.set(-60, 80, 120); scene.add(key);
  const sweep = new THREE.PointLight(0xfff2dc, 0, 420, 1.4); scene.add(sweep);
  const redRim = new THREE.PointLight(0xff2a3c, mini ? 6000 : 9000, 500, 2); redRim.position.set(90, -20, -60); scene.add(redRim);
  const medal = new THREE.Group(); scene.add(medal);
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xcdbfa4, metalness: 1, roughness: 0.32, clearcoat: 0.2, clearcoatRoughness: 0.3, envMapIntensity: 0.95 });
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(shapesOf(CREST_OUT), { depth: 7, bevelEnabled: true, bevelThickness: 1.6, bevelSize: 1.4, bevelSegments: 4, curveSegments: 24 }), chrome);
  rim.position.z = -7; medal.add(rim);
  const enamelTex = crestEnamel(); enamelTex.repeat.set(1 / 120, 1 / 132); enamelTex.offset.set(0.5, 1 - 67.5 / 132);
  const enamel = new THREE.Mesh(new THREE.ExtrudeGeometry(shapesOf(CREST_IN), { depth: 1.6, bevelEnabled: false, curveSegments: 24 }),
    [new THREE.MeshPhysicalMaterial({ map: enamelTex, roughness: 0.45, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.45 }), new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.6 })]);
  enamel.position.z = 0.4; medal.add(enamel);
  const raised = (d, depth, bevel, z) => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shapesOf(d), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelSegments: 3, curveSegments: 10 }), chrome); m.position.z = z; medal.add(m); return m; };
  raised(CREST_30, 3.2, 0.9, 2);
  raised(CREST_RACING, 0.8, 0.25, 2);
  // quelques reflets dorés discrets autour de la grande médaille
  const glints = [];
  for (let i = 0; i < (reduced || mini ? 0 : 10); i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xd9b67a }));
    const a = Math.random() * Math.PI * 2, r = 75 + Math.random() * 40;
    sp.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 120, Math.sin(a) * 30 - 10); sp.userData = { o: Math.random() * 6, f: 0.8 + Math.random() * 1.4 };
    scene.add(sp); glints.push(sp);
  }
  host.classList.add('ready'); st.wake(); st.render();
  let flip = 0;
  (mini ? host : st.canvas).addEventListener('click', e => {
    flip = 1; st.vel = 0; st.wake();
    if (!mini) confetti(e.clientX, e.clientY, ['#c8102e', '#efe7d8', 'chk'], 80);
  });
  function update(s, dt) {
    if (flip > 0) { const k = Math.min(dt * 0.9, flip); flip -= k; s.yaw += Math.PI * 4 * k * (0.4 + flip * 1.6) / 1.2; }
    else if (!s.dragging && performance.now() - s.idleAt > 2200) {
      const target = Math.round(s.yaw / (Math.PI * 2)) * Math.PI * 2 + Math.sin(s.t * 0.6) * (mini ? 0.38 : 0.45);
      s.yaw += (target - s.yaw) * Math.min(1, dt * 1.5);
    }
    medal.rotation.y = s.yaw; medal.rotation.x = Math.sin(s.t * 0.8) * 0.06;
    if (!mini) medal.position.y = Math.sin(s.t * 1.1) * 2.5;
    // reflet doux qui balaie la médaille, sans flash
    const sw = (s.t * 0.22) % 1;
    sweep.position.set(-160 + sw * 320, 50, 110); sweep.intensity = 8000 * Math.pow(Math.sin(sw * Math.PI), 2);
    glints.forEach(g => { const k = Math.max(0, Math.sin(s.t * g.userData.f + g.userData.o)); g.material.opacity = k * k * 0.55; g.scale.setScalar(5 + k * 7); });
  }
}
/* ---------- Lancement paresseux : chaque scène démarre à l'approche ---------- */
const SCENES = { hero3d: heroCar, helmet3d: helmet, trophy3d: trophy, pit: pitCar, marshals3d: marshals, track3d: circuit, crest3d, crestHd: el => crest3d(el, true) };
const lazy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  lazy.unobserve(e.target);
  const fn = SCENES[e.target.id];
  if (fn) try { fn(e.target); } catch (err) { e.target.classList.add('s3-off'); }
}), { rootMargin: '400px 0px' });
Object.keys(SCENES).forEach(id => { const el = document.getElementById(id); if (el) lazy.observe(el); });
