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
  const idx = [], lum = [];
  let sum = 0;
  // vernis : fort sur la peinture (rouge et crème), faible sur le noir (pneus, carbone)
  const cc = document.createElement('canvas'); cc.width = w; cc.height = h;
  const cctx = cc.getContext('2d'); const ccd = cctx.createImageData(w, h);
  for (let p = 0, i = 0; p < base.length; p += 4, i++) {
    const r = base[p], g = base[p + 1], b = base[p + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    const isRed = mx === r && r > 55 && sat > 0.42 && g < r * 0.62 && b < r * 0.62;
    if (isRed) { idx.push(p); lum.push(mx); sum += mx; }
    const paint = isRed || (mx > 175 && sat < 0.28);
    const v = paint ? 255 : 46;
    ccd.data[p] = ccd.data[p + 1] = ccd.data[p + 2] = v; ccd.data[p + 3] = 255;
  }
  cctx.putImageData(ccd, 0, 0);
  const ref = idx.length ? sum / idx.length : 200;
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = src.flipY; tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = src.wrapS; tex.wrapT = src.wrapT; tex.anisotropy = 4;
  const coat = new THREE.CanvasTexture(cc);
  coat.flipY = src.flipY; coat.wrapS = src.wrapS; coat.wrapT = src.wrapT;
  let current = null;
  return {
    texture: tex, clearcoat: coat,
    paint(hex) {
      if (!hex || hex === current) return;
      current = hex;
      const d = frame.data; d.set(base);
      if (hex.toLowerCase() !== LL_RED) {
        const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace); // valeurs sRGB pour le canvas
        const tr = Math.round(c.r * 255), tg = Math.round(c.g * 255), tb = Math.round(c.b * 255);
        // pour les teintes claires (argent, beige), on garde un peu plus de modelé
        const lift = (tr + tg + tb) / 3 > 170 ? 0.85 : 1;
        for (let n = 0; n < idx.length; n++) {
          const p = idx[n];
          const k = Math.min(1.05, Math.max(0.3, lum[n] / ref)) * lift * 0.84;
          d[p] = Math.min(255, tr * k); d[p + 1] = Math.min(255, tg * k); d[p + 2] = Math.min(255, tb * k);
        }
      }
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
  function frame(now) {
    if (!st.visible || document.hidden) { running = false; return; }
    requestAnimationFrame(frame);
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
const STICKERS = {};
function sticker(team) {
  const key = LOGOS[team] ? team : 'L&L';
  if (STICKERS[key]) return STICKERS[key];
  let img = null;
  const tex = canvasTex(512, 256, g => {
    if (key === 'L&L') {
      g.fillStyle = '#f2ede2'; roundRect(g, 6, 6, 500, 244, 46); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#c8102e'; g.font = '800 128px ' + FONT; g.fillText('L&L', 256, 112);
      g.fillStyle = '#151210'; g.font = '700 46px ' + FONT; g.fillText('R A C I N G', 256, 196);
    } else if (img) {
      const k = Math.min(440 / img.width, 190 / img.height), w = img.width * k, h = img.height * k;
      g.fillStyle = '#ffffff'; roundRect(g, 256 - w / 2 - 22, 128 - h / 2 - 22, w + 44, h + 44, 34); g.fill();
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 256 - img.width * k / 2, 128 - img.height * k / 2, img.width * k, img.height * k);
    }
  });
  if (key !== 'L&L') {
    img = new Image();
    img.onload = () => tex.userData.redraw();
    img.src = new URL('logos/' + LOGOS[key] + '.png', document.baseURI).href;
  }
  return (STICKERS[key] = tex);
}
let NUMBER = null;
function numberTex() {
  return NUMBER || (NUMBER = canvasTex(256, 256, g => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#151210'; g.beginPath(); g.arc(128, 128, 106, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#151210'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 150px ' + FONT; g.fillText('30', 128, 138);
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
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.1 }));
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
  stick(mesh, pivot, parent, [1.05, 3, 0], [0, -1, 0], [0.42, 0.42, 0.5], numberTex(), [0, 0, 1]);
  stick(mesh, pivot, parent, [-1.6, 3, 0], [0, -1, 0], [0.3, 0.3, 0.45], numberTex(), [0, 0, 1]);
  return { team(name) { const t = sticker(name); sides.forEach(m => { m.material.map = t; m.material.needsUpdate = true; }); } };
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
    stick(mesh, pivot, parent, ...ray(-38, 0.84), [0.52, 0.26, 0.5], sticker()),
    stick(mesh, pivot, parent, ...ray(218, 0.84), [0.52, 0.26, 0.5], sticker())
  ].filter(Boolean);
  stick(mesh, pivot, parent, ...ray(270, 0.62), [0.74, 0.15, 0.5], nameTex);
  stick(mesh, pivot, parent, [-0.1, 3, 0], [0, -1, 0], [0.3, 0.3, 0.4], numberTex(), [1, 0, 0]);
  return {
    team(t) { const tx = sticker(t); sides.forEach(m => { m.material.map = tx; m.material.needsUpdate = true; }); },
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
    const color = (name && teamColor(name)) || LL_RED;
    livery.paint(color);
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
  let state = 'idle', speed = 0, z = 0, retT = 0, launchYaw = 0, revs = 0, shake = 0, popT = 0;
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
    state = 'launch'; speed = 0; shake = 1;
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
    s.camera.position.set(base.x + (Math.random() - 0.5) * shake * 0.12, base.y + scroll * -0.8 + (Math.random() - 0.5) * shake * 0.08, base.z);
    s.camera.lookAt(look);
    if (state === 'idle' && rim.intensity > 0) rim.intensity = Math.max(0, rim.intensity - dt * 14);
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
    const color = (name && teamColor(name)) || LL_RED;
    livery.paint(color);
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
    if (kit) kit.team(LOGOS[nm] ? nm : null);
    const c = getComputedStyle(host).color;
    livery.paint('#' + new THREE.Color(c).getHexString());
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

/* ---------- Lancement paresseux : chaque scène démarre à l'approche ---------- */
const SCENES = { hero3d: heroCar, helmet3d: helmet, trophy3d: trophy, pit: pitCar, marshals3d: marshals };
const lazy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  lazy.unobserve(e.target);
  const fn = SCENES[e.target.id];
  if (fn) try { fn(e.target); } catch (err) { e.target.classList.add('s3-off'); }
}), { rootMargin: '400px 0px' });
Object.keys(SCENES).forEach(id => { const el = document.getElementById(id); if (el) lazy.observe(el); });
