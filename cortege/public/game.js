// Cortège : l'émission. Rejoue une partie à 6 tour par tour, avec un réalisateur automatique
// qui choisit le combat le plus intéressant de chaque tour et le montre en 3D.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ID = document.body.dataset.id;
const PCOL = ['#46e3c8', '#ff5c8a', '#ffd166', '#a78bfa', '#5cc8ff', '#ff9f5c'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RANG = ['', '', 'verni', 'doré'];
const CAP_NOM = { bouclier: 'Bouclier', frappe: 'Frappe', soin: 'Soin', etourdir: 'Étourdit', onde: 'Onde', salve: 'Salve', soin_equipe: 'Soin de groupe' };

let G = null, CAT = null;
let tourIdx = 0, playing = true, speed = 1.5;
let phase = 'intro', phaseT = 0, phaseDur = 0;
let featured = 0, combat = null, combatT = 0;
let shownPv = [];
const combatCache = new Map();

// ---------- Scène ----------
const view = $('#view');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
view.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0918);
scene.fog = new THREE.FogExp2(0x0a0918, 0.028);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.set(0, 7.4, 9.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.4, 0);
controls.enableDamping = true;
controls.autoRotate = !reduced;
controls.autoRotateSpeed = 0.35;
controls.maxPolarAngle = Math.PI * 0.44;
controls.minDistance = 7; controls.maxDistance = 26;
controls.enablePan = false;

scene.add(new THREE.HemisphereLight(0x9aa8ff, 0x2a1830, 0.9));
const key = new THREE.SpotLight(0xffe2b8, 260, 40, Math.PI / 5, 0.5, 1.6);
key.position.set(4, 14, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x7b6cff, 1.2); rim.position.set(-8, 6, -10); scene.add(rim);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- Décor : le manège ----------
const wx = (x) => x - 3.5, wz = (y) => 3 - y;
const tiles = [];
const bulbs = [];
const lanterns = [];
function buildStage() {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.9, 0.7, 72), new THREE.MeshStandardMaterial({ color: 0x1b1630, metalness: 0.4, roughness: 0.6 }));
  base.position.y = -0.38; base.receiveShadow = true; scene.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.06, 72), new THREE.MeshStandardMaterial({ color: 0x241d3d, metalness: 0.2, roughness: 0.8 }));
  top.position.y = -0.02; top.receiveShadow = true; scene.add(top);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(6.45, 0.09, 12, 96), new THREE.MeshStandardMaterial({ color: 0xd9a948, metalness: 1, roughness: 0.25 }));
  trim.rotation.x = Math.PI / 2; trim.position.y = 0.0; scene.add(trim);
  const trim2 = trim.clone(); trim2.scale.setScalar(1.07); trim2.position.y = -0.72; scene.add(trim2);
  const bulbGeo = new THREE.SphereGeometry(0.09, 12, 8);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const m = new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0xffc46b, emissiveIntensity: 2 });
    const b = new THREE.Mesh(bulbGeo, m); b.position.set(Math.cos(a) * 6.66, -0.36, Math.sin(a) * 6.66); scene.add(b); bulbs.push(b);
  }
  const tileGeo = new THREE.BoxGeometry(0.94, 0.08, 0.94);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x2c2650, metalness: 0.1, roughness: 0.55, emissive: 0x000000 });
    const t = new THREE.Mesh(tileGeo, m); t.position.set(wx(x + 0.5), 0.04, wz(y + 0.5)); t.receiveShadow = true; scene.add(t);
    tiles.push({ mesh: t, side: y < 3 ? 0 : 1, x, y });
  }
  const mid = new THREE.Mesh(new THREE.BoxGeometry(7, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff2c8 }));
  mid.position.set(0, 0.09, 0); scene.add(mid);
  // lanternes flottantes
  const lg = new THREE.SphereGeometry(0.22, 16, 12);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, r = 15 + (i % 3) * 3;
    const col = new THREE.Color(PCOL[i % 6]).lerp(new THREE.Color(0xffd9a0), 0.55);
    const l = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: col, emissiveIntensity: 2.2 }));
    l.position.set(Math.cos(a) * r, 4 + (i % 4) * 1.6, Math.sin(a) * r);
    l.userData.y0 = l.position.y; l.userData.ph = i * 1.7;
    scene.add(l); lanterns.push(l);
  }
  // étoiles
  const n = 600, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 0.45 + 0.05, r = 70; pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xc9c4ff, size: 0.25, sizeAttenuation: true, fog: false })));
  // sol lointain
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x0d0b1c, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.75; ground.receiveShadow = true; scene.add(ground);
}
function tintTiles(ca, cb) {
  for (const t of tiles) {
    const c = new THREE.Color(t.side === 0 ? ca : cb);
    t.mesh.material.color.copy(new THREE.Color(0x221d3e).lerp(c, ((t.x + t.y) % 2 ? 0.07 : 0.12)));
    t.mesh.material.emissive.copy(c).multiplyScalar(0.025);
  }
}

// ---------- Automates ----------
const MAT = {
  laiton: () => new THREE.MeshStandardMaterial({ color: 0xd8a945, metalness: 0.95, roughness: 0.28 }),
  porcelaine: () => new THREE.MeshStandardMaterial({ color: 0xf4f1ea, metalness: 0.05, roughness: 0.18 }),
  osier: () => new THREE.MeshStandardMaterial({ color: 0xb37a3e, metalness: 0, roughness: 0.92 }),
  verre: () => new THREE.MeshStandardMaterial({ color: 0x9be9ff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.62, emissive: 0x2bb8e0, emissiveIntensity: 0.35 }),
  suie: () => new THREE.MeshStandardMaterial({ color: 0x2b2727, metalness: 0.3, roughness: 0.75 }),
};
const ACCENT = { laiton: 0xffe7a3, porcelaine: 0x3a6fd8, osier: 0xffd38a, verre: 0xbff6ff, suie: 0xff6a1a };
const FX = { laiton: 0xffd166, porcelaine: 0x8fb4ff, osier: 0xffb35c, verre: 0x7fe9ff, suie: 0xff7a2e };

function makeAutomate(id, rang, color) {
  const u = CAT.unites[id];
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const mat = MAT[u.matiere]();
  const acc = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: ACCENT[u.matiere], emissiveIntensity: u.matiere === 'suie' ? 3 : 1.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1a2a, metalness: 0.6, roughness: 0.4 });
  const add = (geo, m, x, y, z, parent = body) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; };
  let weapon = null;
  switch (u.metier) {
    case 'rempart': {
      add(new THREE.CylinderGeometry(0.3, 0.36, 0.62, 8), mat, 0, 0.42, 0);
      add(new THREE.SphereGeometry(0.2, 16, 12), mat, 0, 0.88, 0);
      add(new THREE.BoxGeometry(0.22, 0.05, 0.04), acc, 0, 0.9, 0.18);
      weapon = add(new THREE.BoxGeometry(0.5, 0.62, 0.07), mat, 0, 0.45, 0.36);
      add(new THREE.TorusGeometry(0.13, 0.03, 8, 20), acc, 0, 0.47, 0.4);
      break;
    }
    case 'duelliste': {
      add(new THREE.CylinderGeometry(0.17, 0.26, 0.6, 10), mat, 0, 0.4, 0);
      add(new THREE.ConeGeometry(0.17, 0.34, 10), mat, 0, 0.87, 0);
      add(new THREE.SphereGeometry(0.05, 8, 6), acc, 0.07, 0.82, 0.14); add(new THREE.SphereGeometry(0.05, 8, 6), acc, -0.07, 0.82, 0.14);
      weapon = new THREE.Group(); weapon.position.set(0.3, 0.5, 0.1); body.add(weapon);
      add(new THREE.BoxGeometry(0.05, 0.05, 0.7), new THREE.MeshStandardMaterial({ color: 0xe8ecff, metalness: 1, roughness: 0.15 }), 0, 0, 0.3, weapon);
      break;
    }
    case 'arbaletrier': {
      add(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), mat, 0, 0.48, 0);
      add(new THREE.SphereGeometry(0.16, 14, 10), mat, 0, 0.92, 0);
      add(new THREE.BoxGeometry(0.22, 0.05, 0.05), acc, 0, 0.94, 0.13);
      weapon = new THREE.Group(); weapon.position.set(0, 0.6, 0.22); body.add(weapon);
      add(new THREE.BoxGeometry(0.08, 0.08, 0.5), dark, 0, 0, 0.1, weapon);
      add(new THREE.BoxGeometry(0.62, 0.04, 0.05), mat, 0, 0, 0.3, weapon);
      break;
    }
    case 'souffleur': {
      add(new THREE.SphereGeometry(0.3, 20, 14), mat, 0, 0.55, 0);
      add(new THREE.SphereGeometry(0.1, 12, 8), acc, 0, 0.6, 0.24);
      weapon = add(new THREE.TorusGeometry(0.42, 0.035, 8, 32), acc, 0, 0.62, 0);
      weapon.rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.06, 0.12, 0.25, 8), dark, 0, 0.18, 0);
      break;
    }
    case 'rouage': {
      add(new THREE.CylinderGeometry(0.2, 0.25, 0.5, 10), mat, 0, 0.32, 0);
      weapon = new THREE.Group(); weapon.position.set(0, 0.82, 0); body.add(weapon);
      add(new THREE.TorusGeometry(0.26, 0.07, 8, 24), mat, 0, 0, 0, weapon);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat, Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0, weapon).rotation.z = a; }
      add(new THREE.SphereGeometry(0.08, 10, 8), acc, 0, 0, 0, weapon);
      break;
    }
  }
  const scale = [0, 1, 1.18, 1.38][rang];
  body.scale.setScalar(scale);
  // socle aux couleurs du joueur
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.09; g.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.5, 40), new THREE.MeshBasicMaterial({ color: rang === 3 ? 0xffd166 : rang === 2 ? 0xdfe6ff : color, transparent: true, opacity: rang > 1 ? 1 : 0.5 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.095; g.add(ring);
  if (rang === 3) { const halo = new THREE.PointLight(0xffd166, 3, 2.2); halo.position.y = 0.8; g.add(halo); }
  // barres (vie, bouclier, charge) toujours face caméra
  const bars = new THREE.Group(); bars.position.y = 1.25 * scale + 0.05; g.add(bars);
  const plane = (w, h, c, o = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false })); m.renderOrder = 20; return m; };
  const bg = plane(0.74, 0.11, 0x0b0a16, 0.85); bars.add(bg);
  const hp = plane(0.7, 0.07, new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.15)); hp.renderOrder = 21; bars.add(hp);
  const sh = plane(0.7, 0.07, 0xffffff, 0.75); sh.renderOrder = 22; bars.add(sh);
  const ch = plane(0.7, 0.03, 0x8fd0ff); ch.position.y = -0.085; ch.renderOrder = 21; bars.add(ch);
  if (rang > 1) for (let i = 0; i < rang - 1; i++) { const s = plane(0.08, 0.08, 0xffd166); s.rotation.z = Math.PI / 4; s.position.set(-0.3 + i * 0.12, 0.13, 0); s.renderOrder = 23; bars.add(s); }
  const stun = new THREE.Group(); stun.position.y = 1.08 * scale; stun.visible = false; g.add(stun);
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: 0xfff3a0 })); const a = (i / 3) * Math.PI * 2; s.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25); stun.add(s); }
  return { g, body, weapon, bars, hp, sh, ch, stun, matiere: u.matiere, metier: u.metier, scale };
}

// ---------- Effets ----------
const effects = [];
const sphereGeo = new THREE.SphereGeometry(1, 12, 8);
function addEffect(e) { effects.push(e); if (e.obj) scene.add(e.obj); }
function clearEffects() { for (const e of effects) if (e.obj) scene.remove(e.obj); effects.length = 0; }
function projectile(from, to, color, size = 0.09) {
  const m = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color })); m.scale.setScalar(size);
  addEffect({ obj: m, t: 0, dur: 0.28, upd(k) { m.position.lerpVectors(from, to, k); m.position.y = 0.65 + Math.sin(k * Math.PI) * 0.6; } });
}
function spark(pos, color, n = 10, spread = 1) {
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), v = [];
  for (let i = 0; i < n; i++) { p.set([pos.x, 0.7, pos.z], i * 3); v.push(new THREE.Vector3((Math.random() - 0.5) * 3 * spread, Math.random() * 3 * spread, (Math.random() - 0.5) * 3 * spread)); }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const mat = new THREE.PointsMaterial({ color, size: 0.12, transparent: true });
  const pts = new THREE.Points(geo, mat);
  addEffect({ obj: pts, t: 0, dur: 0.55, upd(k, dt) { const a = geo.attributes.position; for (let i = 0; i < n; i++) { a.array[i * 3] += v[i].x * dt; a.array[i * 3 + 1] += (v[i].y - 6 * k) * dt; a.array[i * 3 + 2] += v[i].z * dt; } a.needsUpdate = true; mat.opacity = 1 - k; } });
}
function ringFx(pos, color, r = 1.6, y = 0.12) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, y, pos.z);
  addEffect({ obj: m, t: 0, dur: 0.6, upd(k) { m.scale.setScalar(0.2 + k * r); m.material.opacity = 1 - k; } });
}
function bubble(unit, color) {
  const m = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
  addEffect({ obj: m, t: 0, dur: 1.1, upd(k) { m.position.copy(unit.g.position); m.position.y = 0.6; m.scale.setScalar(0.6 * unit.scale + Math.sin(k * Math.PI) * 0.15); m.material.opacity = 0.3 * (1 - k); } });
}
function floatText(pos, text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d'); g.font = '800 54px Bricolage Grotesque, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 9; g.strokeStyle = '#0a0918'; g.strokeText(text, 128, 48); g.fillStyle = color; g.fillText(text, 128, 48);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  s.renderOrder = 30; s.scale.set(1.3, 0.48, 1);
  addEffect({ obj: s, t: 0, dur: 0.9, upd(k) { s.position.set(pos.x, 1.4 + k * 0.9, pos.z); s.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; } });
}

// ---------- Combat en 3D ----------
let actors = [];
function clearActors() { for (const a of actors) scene.remove(a.g); actors = []; clearEffects(); }
function buildCombat(c) {
  clearActors();
  const cols = [PCOL[c.a], PCOL[c.b]];
  tintTiles(cols[0], cols[1]);
  actors = c.unites.map((u) => {
    const a = makeAutomate(u.id, u.rang, cols[u.side]);
    a.uid = u.uid; a.side = u.side; a.pvMax = u.pvMax; a.dead = false; a.deathT = null; a.lunge = -1; a.target = null; a.cap = u.cap;
    a.g.rotation.y = u.side === 0 ? Math.PI : 0;
    scene.add(a.g);
    return a;
  });
  c.evIdx = 0;
  c.duree = (c.frames.length - 1) * c.dt;
}
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function posAt(c, uid, t, out = new THREE.Vector3()) {
  const f = Math.min(c.frames.length - 1, t / c.dt), i = Math.floor(f), k = f - i;
  const A = c.frames[i][uid], B = c.frames[Math.min(c.frames.length - 1, i + 1)][uid];
  return out.set(wx(A[0] + (B[0] - A[0]) * k), 0.1, wz(A[1] + (B[1] - A[1]) * k));
}
function drawCombat(c, t, realDt, spawnK = 1) {
  const f = Math.min(c.frames.length - 1, Math.floor(t / c.dt));
  const fr = c.frames[f];
  // événements
  while (c.evIdx < c.evenements.length && c.evenements[c.evIdx].t <= t) {
    const e = c.evenements[c.evIdx++];
    const A = actors[e.a], B = e.b != null ? actors[e.b] : null;
    if (!A) continue;
    const pa = posAt(c, e.a, e.t, new THREE.Vector3()), pb = B ? posAt(c, e.b, e.t, new THREE.Vector3()) : null;
    if (B) A.target = e.b;
    switch (e.k) {
      case 'coup': A.lunge = 0; if (pb) spark(pb, FX[A.matiere], 6, 0.6); break;
      case 'tir': if (pb) projectile(pa, pb, FX[A.matiere]); A.lunge = 0; break;
      case 'capcoup': if (pb) { ringFx(pb, FX[A.matiere], e.v > 250 ? 2.2 : 1.4); spark(pb, FX[A.matiere], 16, 1); floatText(pb, String(e.v), '#ffe9a8'); } break;
      case 'captir': if (pb) { projectile(pa, pb, 0xffffff, 0.13); floatText(pb, String(e.v), '#ffe9a8'); } break;
      case 'cap': {
        ringFx(pa, FX[A.matiere], 1.2, 0.14);
        if (e.type === 'bouclier') bubble(A, 0xbfe0ff);
        if (e.type === 'onde' && pb) ringFx(pb, FX[A.matiere], 3.2, 0.16);
        break;
      }
      case 'soin': if (B) { spark(pb, 0x7dffa8, 14, 0.7); } else for (const o of actors) if (!o.dead && o.side === A.side) spark(o.g.position, 0x7dffa8, 8, 0.5); break;
      case 'mort': A.dead = true; A.deathT = 0; spark(pa, 0xffffff, 26, 1.4); ringFx(pa, 0xffffff, 1.5); break;
    }
  }
  for (const a of actors) {
    const st = fr[a.uid];
    posAt(c, a.uid, t, a.g.position);
    // apparition : chute depuis le ciel
    if (spawnK < 1) { const k = Math.max(0, Math.min(1, spawnK * 1.6 - (a.uid % 8) * 0.08)); a.g.position.y += (1 - k * (2 - k)) * 6; a.g.visible = k > 0; } else a.g.visible = true;
    // orientation vers la cible
    if (a.target != null && actors[a.target] && !a.dead) {
      posAt(c, a.target, t, tmpB);
      const want = Math.atan2(tmpB.x - a.g.position.x, tmpB.z - a.g.position.z);
      let d = want - a.g.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      a.g.rotation.y += d * Math.min(1, realDt * 8);
    }
    // animation propre au métier
    const time = performance.now() / 1000;
    a.body.position.y = a.dead ? 0 : Math.sin(time * 5 + a.uid) * 0.03;
    if (a.lunge >= 0) { a.lunge += realDt * 4; const k = Math.sin(Math.min(1, a.lunge) * Math.PI); a.body.position.z = k * (a.metier === 'arbaletrier' || a.metier === 'souffleur' ? -0.08 : 0.28); if (a.metier === 'duelliste' && a.weapon) a.weapon.rotation.y = -k * 1.4; if (a.lunge >= 1) a.lunge = -1; }
    if (a.metier === 'rouage' && a.weapon) a.weapon.rotation.z += realDt * 3;
    if (a.metier === 'souffleur' && a.weapon) a.weapon.rotation.z += realDt * 1.5;
    // barres
    const pv = st[2] / a.pvMax, sh = Math.min(1, st[3] / a.pvMax);
    a.hp.scale.x = Math.max(0.001, pv); a.hp.position.x = -0.35 * (1 - pv);
    const sw = Math.min(sh, 1), start = Math.min(pv, 1 - sw);
    a.sh.visible = sw > 0.005; a.sh.scale.x = Math.max(0.001, sw); a.sh.position.x = -0.35 + 0.7 * (start + sw / 2);
    a.ch.scale.x = Math.max(0.001, st[4] / 100); a.ch.position.x = -0.35 * (1 - st[4] / 100);
    a.bars.quaternion.copy(camera.quaternion);
    a.bars.visible = !a.dead;
    a.stun.visible = !!st[5] && !a.dead; if (a.stun.visible) a.stun.rotation.y += realDt * 5;
    if (a.dead) { a.deathT += realDt; const k = Math.min(1, a.deathT / 0.7); a.body.rotation.x = -k * 1.4; a.g.position.y = -k * 0.6; a.g.scale.setScalar(1 - k * 0.6); if (k >= 1) a.g.visible = false; }
    else { a.body.rotation.x = 0; a.g.scale.setScalar(1); }
  }
}
// retour arrière : on reconstruit et on rejoue les événements jusqu'à t sans effets
function seekCombat(c, t) {
  buildCombat(c);
  while (c.evIdx < c.evenements.length && c.evenements[c.evIdx].t <= t) {
    const e = c.evenements[c.evIdx++];
    if (e.k === 'mort' && actors[e.a]) { actors[e.a].dead = true; actors[e.a].deathT = 5; }
    if (e.b != null && actors[e.a]) actors[e.a].target = e.b;
  }
}

// ---------- Réalisateur ----------
const tour = () => G.result.tours[tourIdx];
const name = (i) => G.joueurs[i].nom;
function pickFeatured(t) {
  let best = 0, bs = -1;
  t.combats.forEach((c, k) => {
    let s = 0;
    if ((t.elimines || []).some((i) => i === c.a || (!c.fantome && i === c.b))) s += 100;
    const margin = c.vainqueur == null ? 0 : Math.max(...c.survivants);
    s += 30 - margin * 6;
    s += c.duree / 2;
    if (c.fantome) s -= 25;
    const lead = [...t.joueurs.keys()].filter((i) => t.joueurs[i]).sort((x, y) => t.joueurs[y].pv - t.joueurs[x].pv)[0];
    if (c.a === lead || c.b === lead) s += 8;
    if (s > bs) { bs = s; best = k; }
  });
  return best;
}
async function loadCombat(n, k) {
  const key = n + ':' + k;
  if (!combatCache.has(key)) combatCache.set(key, fetch(`/api/p/${ID}/combat/${n}/${k}`).then((r) => r.json()));
  return combatCache.get(key);
}

// phases : intro (titre du tour) → versus (chute des automates) → combat → outro (résultat, PV) → tour suivant
const DUR = { intro: 2.6, versus: 2.2, outro: 3.4 };
async function startTour(i, keepFeatured = false) {
  tourIdx = Math.max(0, Math.min(G.result.tours.length - 1, i));
  const t = tour();
  if (!keepFeatured) featured = pickFeatured(t);
  phase = 'loading';
  shownPv = G.joueurs.map((_, p) => (t.joueurs[p] ? t.joueurs[p].pv : lastPv(p, tourIdx)));
  renderStandings(); renderFights(); hide('#result'); hide('#podium');
  $('#tour-label').textContent = `Tour ${t.n}`;
  $('#tour-sub').textContent = `sur ${G.result.tours.length} · ${t.joueurs.filter(Boolean).length} en lice`;
  combat = await loadCombat(t.n, featured);
  buildCombat(combat);
  combatT = 0;
  for (const a of actors) a.g.visible = false;
  // le tour suivant se prépare en coulisse
  const nt = G.result.tours[tourIdx + 1];
  if (nt) loadCombat(nt.n, pickFeatured(nt));
  if (keepFeatured) setPhase('versus'); else setPhase('intro');
}
function lastPv(p, idx) { for (let k = idx; k >= 0; k--) { const j = G.result.tours[k].joueurs[p]; if (j) return j.pv_apres ?? j.pv; } return 0; }
function setPhase(p) {
  phase = p; phaseT = 0;
  const t = tour();
  hide('#title'); hide('#versus');
  if (p === 'intro') {
    phaseDur = DUR.intro;
    const box = $('#title'); box.replaceChildren(el('small', null, `${t.joueurs.filter(Boolean).length} cortèges en lice`), el('div', 'big', `Tour ${t.n}`));
    const hl = highlights(t).slice(0, 3);
    if (hl.length) { const ul = el('ul'); for (const h of hl) { const li = el('li'); const dot = el('i'); dot.style.background = PCOL[h.i]; li.append(dot, el('span', null, h.text)); ul.append(li); } box.append(ul); }
    show(box);
  } else if (p === 'versus') {
    phaseDur = DUR.versus;
    const c = t.combats[featured];
    const v = $('#versus'); v.replaceChildren();
    const side = (i, cls) => {
      const d = el('div', 'vs-side ' + cls); d.style.setProperty('--c', PCOL[i]);
      const j = t.joueurs[i] || {};
      d.append(el('b', null, name(i)), el('span', null, c.fantome && cls === 'r' ? 'fantôme' : `${j.phase || ''} · niveau ${j.niveau ?? '?'}`));
      const bon = el('div', 'chips'); for (const [k, l] of Object.entries(j.bonus || {})) bon.append(chip(k, l)); d.append(bon);
      return d;
    };
    v.append(side(c.a, 'l'), el('div', 'vs', 'VS'), side(c.b, 'r'));
    show(v);
    controls.autoRotate = false;
  } else if (p === 'combat') {
    phaseDur = combat.duree;
    controls.autoRotate = !reduced;
  } else if (p === 'outro') {
    phaseDur = DUR.outro;
    const c = t.combats[featured];
    const r = $('#result'); r.replaceChildren();
    const winner = c.vainqueur;
    const loser = winner == null ? null : winner === c.a ? c.b : c.a;
    if (winner == null) r.append(el('b', null, 'Égalité'), el('span', null, 'les deux cortèges perdent des PV'));
    else {
      const w = el('b', null, `${name(winner)} l'emporte`); w.style.color = PCOL[winner];
      r.append(w, el('span', null, c.fantome && loser === c.b ? 'contre un fantôme' : `${name(loser)} perd ${c.degats[loser]} PV`));
    }
    show(r);
    // tous les PV du tour tombent
    shownPv = G.joueurs.map((_, p) => (t.joueurs[p] ? t.joueurs[p].pv_apres : lastPv(p, tourIdx)));
    renderStandings(); renderFights(true);
    for (const cc of t.combats) if (cc !== c && cc.vainqueur != null) ticker(`${name(cc.vainqueur)} bat ${name(cc.vainqueur === cc.a ? cc.b : cc.a)}${cc.fantome ? ' (fantôme)' : ''}`, cc.vainqueur);
    for (const e of t.elimines || []) {
      const place = G.result.joueurs[e].place;
      ticker(`${name(e)} est éliminé · ${place}e`, e, true);
      const tt = $('#title'); tt.replaceChildren(el('small', null, 'éliminé'), el('div', 'big', name(e)), el('small', null, `${place}e place`)); tt.querySelector('.big').style.color = PCOL[e]; show(tt);
    }
  } else if (p === 'fin') {
    showPodium();
  }
}
function highlights(t) {
  const out = [];
  t.joueurs.forEach((j, i) => {
    if (!j) return;
    for (const x of j.journal) {
      if (x.type === 'pivot') out.push({ i, text: `${name(i)} change de plan : ${x.t.split(':')[1]?.trim() || 'plan B'}`, w: 5 });
      else if (x.type === 'dore') out.push({ i, text: `${name(i)} obtient ${x.t.replace('fusion : ', '')} !`, w: 6 });
      else if (x.type === 'fusion') out.push({ i, text: `${name(i)} : ${x.t.replace('fusion : ', '')}`, w: 2 });
      else if (x.type === 'phase') out.push({ i, text: `${name(i)} passe en phase « ${x.t.replace('nouvelle phase : ', '')} »`, w: x.t.includes('tout jouer') ? 4 : 3 });
      else if (x.type === 'niveau' && /niveau [78]/.test(x.t)) out.push({ i, text: `${name(i)} ${x.t}`, w: 3 });
    }
  });
  return out.sort((a, b) => b.w - a.w);
}

// ---------- Interface ----------
function show(s) { (typeof s === 'string' ? $(s) : s).classList.remove('hidden'); }
function hide(s) { (typeof s === 'string' ? $(s) : s).classList.add('hidden'); }
const AFF_COL = { laiton: '#d8a945', porcelaine: '#cfd8ff', osier: '#c48a4a', verre: '#7fe9ff', suie: '#ff7a2e', rempart: '#9aa3c7', duelliste: '#ff8fa3', arbaletrier: '#b6ff8f', souffleur: '#c5a8ff', rouage: '#ffd166' };
function chip(k, l) { const nom = (CAT.matieres[k] || CAT.metiers[k]).nom; const c = el('span', 'chip-aff', `${nom}${l === 2 ? ' ★' : ''}`); c.style.setProperty('--a', AFF_COL[k]); return c; }
function renderStandings() {
  const b = $('#board'); b.replaceChildren(el('h3', null, 'Classement'));
  const t = tour();
  const rows = G.joueurs.map((j, i) => ({ i, pv: shownPv[i], alive: shownPv[i] > 0 })).sort((x, y) => y.pv - x.pv || x.i - y.i);
  for (const r of rows) {
    const j = t.joueurs[r.i];
    const row = el('button', 'st-row' + (r.alive ? '' : ' out')); row.style.setProperty('--c', PCOL[r.i]);
    row.title = 'Voir le cerveau'; row.onclick = () => openDrawer(r.i);
    const top = el('div', 'st-top');
    top.append(el('i', 'dot'), el('b', null, name(r.i)), el('span', 'pv', r.alive ? String(r.pv) : `${G.result.joueurs[r.i].place}e`));
    const bar = el('div', 'bar'); const fill = el('div'); fill.style.width = Math.max(0, (r.pv / 30) * 100) + '%'; bar.append(fill);
    row.append(top, bar);
    if (j && r.alive) {
      const sub = el('div', 'st-sub');
      sub.append(el('span', 'phase', j.phase), el('span', 'lvl', `niv. ${j.niveau}`));
      const chips = el('div', 'chips'); for (const [k, l] of Object.entries(j.bonus)) chips.append(chip(k, l));
      row.append(sub, chips);
    }
    b.append(row);
  }
}
function renderFights(reveal = false) {
  const f = $('#fights'); f.replaceChildren(el('h3', null, 'Combats du tour'));
  tour().combats.forEach((c, k) => {
    const b = el('button', 'fight' + (k === featured ? ' on' : ''));
    const n = (i, ghost) => { const s = el('span', 'fn', name(i) + (ghost ? ' 👻' : '')); s.style.color = PCOL[i]; if (reveal && c.vainqueur != null && c.vainqueur !== i) s.classList.add('lost'); return s; };
    b.append(n(c.a), el('span', 'fvs', 'vs'), n(c.b, c.fantome));
    b.append(el('small', null, k === featured && !reveal ? 'à l\'écran' : reveal ? (c.vainqueur == null ? 'égalité' : `${c.survivants[c.vainqueur === c.a ? 0 : 1]} survivant(s)`) : 'cliquer pour regarder'));
    b.onclick = () => { featured = k; startTour(tourIdx, true); };
    f.append(b);
  });
}
const tick = $('#ticker');
function ticker(text, i, big = false) {
  const d = el('div', 'tk' + (big ? ' big' : '')); d.style.setProperty('--c', PCOL[i] || '#fff'); d.append(el('i'), el('span', null, text));
  tick.prepend(d);
  while (tick.children.length > 5) tick.lastChild.remove();
  setTimeout(() => d.classList.add('old'), 6000);
}
async function openDrawer(i) {
  const d = $('#drawer'); d.replaceChildren();
  const close = el('button', 'btn icon close', '✕'); close.onclick = () => hide(d);
  const h = el('h3', null, name(i)); h.style.color = PCOL[i];
  d.append(close, h);
  const j = tour().joueurs[i];
  if (j) {
    d.append(el('p', 'muted', `Tour ${tour().n} · phase « ${j.phase} » · ${j.eclats_debut} → ${j.eclats} éclats`));
    const ul = el('ul', 'journal'); for (const x of j.journal) ul.append(el('li', x.type, x.t)); if (!j.journal.length) ul.append(el('li', 'muted', 'rien acheté ce tour'));
    d.append(el('h4', null, 'Décisions du pilote'), ul);
    const pl = el('div', 'roster');
    for (const u of j.plateau) { const s = el('span', 'unit', CAT.unites[u.id].nom + (u.rang > 1 ? ' · ' + RANG[u.rang] : '')); s.style.setProperty('--a', AFF_COL[CAT.unites[u.id].matiere]); pl.append(s); }
    d.append(el('h4', null, 'Plateau'), pl);
  }
  if (G.joueurs[i].philosophie) d.append(el('h4', null, 'Philosophie'), el('blockquote', null, G.joueurs[i].philosophie));
  const md = await (await fetch(`/api/p/${ID}/cerveau/${i}`)).text();
  d.append(el('h4', null, 'Le cerveau (.md)'), el('pre', 'md', md));
  show(d);
}
function showPodium() {
  const p = $('#podium'); p.replaceChildren();
  p.append(el('small', null, `Partie terminée en ${G.result.tours.length} tours`));
  const row = el('div', 'steps');
  for (const place of [2, 1, 3]) {
    const i = G.result.classement[place - 1];
    if (i == null) continue;
    const s = el('div', 'step s' + place); s.style.setProperty('--c', PCOL[i]);
    s.append(el('div', 'pl', place === 1 ? '1er' : place + 'e'), el('b', null, name(i)));
    if (G.joueurs[i].philosophie) s.append(el('q', null, G.joueurs[i].philosophie.split('\n')[0].slice(0, 140)));
    row.append(s);
  }
  p.append(row);
  const act = el('div', 'row');
  const again = el('button', 'btn', 'Revoir depuis le début'); again.onclick = () => { hide(p); startTour(0); };
  const nw = el('button', 'btn primary', 'Nouvelle partie'); nw.onclick = async () => { const r = await (await fetch('/api/partie', { method: 'POST' })).json(); location.href = '/p/' + r.id; };
  act.append(again, nw); p.append(act);
  show(p);
}

// ---------- Contrôles ----------
$('#play').onclick = () => { playing = !playing; $('#play').textContent = playing ? '❚❚' : '▶'; };
$('#prev').onclick = () => startTour(tourIdx - 1);
$('#next').onclick = () => (tourIdx < G.result.tours.length - 1 ? startTour(tourIdx + 1) : setPhase('fin'));
$('#speed').onchange = (e) => { speed = Number(e.target.value); };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') { e.preventDefault(); $('#play').click(); }
  if (e.code === 'ArrowRight') $('#next').click();
  if (e.code === 'ArrowLeft') $('#prev').click();
  if (e.code === 'Escape') hide('#drawer');
});

// ---------- Boucle ----------
let last = performance.now();
function loop(now) {
  const real = Math.min(0.05, (now - last) / 1000); last = now;
  const dt = playing ? real * speed : 0;
  if (G && combat && phase !== 'loading') {
    phaseT += dt;
    if (phase === 'versus') {
      const k = Math.min(1, phaseT / phaseDur);
      drawCombat(combat, 0, real, k);
      // la caméra descend sur l'arène
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(new THREE.Vector3(0, 14, 13), new THREE.Vector3(0, 7.4, 9.6), e);
      controls.target.set(0, 0.4, 0);
    } else if (phase === 'combat') {
      combatT = Math.min(combat.duree, combatT + dt);
      drawCombat(combat, combatT, real);
    } else if (phase === 'intro' || phase === 'outro') {
      drawCombat(combat, phase === 'outro' ? combat.duree : 0, real, phase === 'intro' ? 0 : 1);
    }
    for (const e of effects) e.t += dt;
    for (let i = effects.length - 1; i >= 0; i--) { const e = effects[i]; const k = Math.min(1, e.t / e.dur); e.upd(k, dt); if (k >= 1) { if (e.obj) scene.remove(e.obj); effects.splice(i, 1); } }
    if (phaseT >= phaseDur && phase !== 'fin') {
      if (phase === 'intro') setPhase('versus');
      else if (phase === 'versus') setPhase('combat');
      else if (phase === 'combat') setPhase('outro');
      else if (phase === 'outro') { if (tourIdx < G.result.tours.length - 1) startTour(tourIdx + 1); else setPhase('fin'); }
    }
  }
  const time = now / 1000;
  bulbs.forEach((b, i) => { b.material.emissiveIntensity = 1.2 + 1.4 * (0.5 + 0.5 * Math.sin(time * 3 - i * 0.55)); });
  lanterns.forEach((l) => { l.position.y = l.userData.y0 + Math.sin(time * 0.8 + l.userData.ph) * 0.25; });
  controls.update();
  composer.render();
  requestAnimationFrame(loop);
}

async function init() {
  buildStage(); resize();
  [G, CAT] = await Promise.all([fetch('/api/p/' + ID).then((r) => r.json()), fetch('/api/catalogue').then((r) => r.json())]);
  if (G.error) { $('#title').replaceChildren(el('div', 'big', 'Partie introuvable')); show('#title'); return; }
  document.title = `${G.joueurs[G.result.classement[0]].nom} · Cortège`;
  const start = Number(new URLSearchParams(location.search).get('tour')) || 1;
  await startTour(start - 1);
  requestAnimationFrame(loop);
}
init();
window.__cortege = { seek: (t, k) => { if (combat) { featured = k ?? featured; combatT = t; seekCombat(combat, t); phase = 'combat'; phaseT = t; phaseDur = combat.duree; hide('#title'); hide('#versus'); } }, pause: () => { playing = false; }, phase: (p) => setPhase(p), fin: () => { tourIdx = G.result.tours.length - 1; setPhase('fin'); } };
