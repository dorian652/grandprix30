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
  const box = new THREE.Box3().setFromObject(model);
  const dim = box.getSize(new THREE.Vector3());
  const k = size / Math.max(dim.x, dim.y, dim.z);
  model.scale.setScalar(k);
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
      map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, metalnessMap: s.metalnessMap,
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
        const c = new THREE.Color(hex); // couleur sRGB d'origine pour le canvas
        const tr = Math.round(c.r * 255), tg = Math.round(c.g * 255), tb = Math.round(c.b * 255);
        // pour les teintes claires (argent, beige), on garde un peu plus de modelé
        const lift = (tr + tg + tb) / 3 > 170 ? 0.85 : 1;
        for (let n = 0; n < idx.length; n++) {
          const p = idx[n];
          const k = Math.min(1.2, Math.max(0.32, lum[n] / ref)) * lift;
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

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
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
    const model = gltf.scene;
    const mat = firstMaterial(model);
    livery = makeLivery(mat);
    if (livery) model.traverse(o => { if (o.isMesh) o.material.map = livery.texture; });
    lacquer(model, { clearcoat: 1, clearcoatRoughness: 0.06, clearcoatMap: livery && livery.clearcoat, env: 1.1 });
    const pivot = fit(model, carLen);
    // le modèle Meshy est orienté nez vers -X : on le tourne pour que l'avant soit vers +Z
    pivot.rotation.y = Math.PI / 2;
    body.add(pivot);
    const sz = pivot.userData.size;
    car.add(contactShadow(sz.z * 1.35, sz.x * 1.12, 0.9));
    applyTeam();
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));

  /* livrée : l'écurie choisie à l'inscription, ou celle qu'on essaie avec les pastilles */
  let tryTeam = null;
  function applyTeam() {
    if (!livery) return;
    const name = tryTeam === '' ? null : (tryTeam || savedTeam());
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
    pivot.rotation.y = 0.5;
    group.add(pivot);
    paint();
    host.classList.add('ready');
    st.wake(); st.render();
  }).catch(() => host.classList.add('s3-off'));
  function paint() {
    if (!livery) return;
    const name = selectedTeam() || savedTeam();
    const color = (name && teamColor(name)) || LL_RED;
    livery.paint(color);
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
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sg = sc.getContext('2d'); const gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,248,220,1)'); gr.addColorStop(0.25, 'rgba(255,214,120,0.8)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
  sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64);
  const stex = new THREE.CanvasTexture(sc);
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

/* ---------- Lancement paresseux : chaque scène démarre à l'approche ---------- */
const SCENES = { hero3d: heroCar, helmet3d: helmet, trophy3d: trophy };
const lazy = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  lazy.unobserve(e.target);
  const fn = SCENES[e.target.id];
  if (fn) try { fn(e.target); } catch (err) { e.target.classList.add('s3-off'); }
}), { rootMargin: '400px 0px' });
Object.keys(SCENES).forEach(id => { const el = document.getElementById(id); if (el) lazy.observe(el); });
