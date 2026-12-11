// Replay 3D d'un match de Relais (Three.js). Lit /api/m/:id et /api/m/:id/replay/:carte/:manche.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ID = document.body.dataset.id;
const COLORS = [0x46e3c8, 0xff5c8a];
const CSS = ['t0', 't1'];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let match = null, carte = null, map = null;
let sel = null; // { c, n }
let replay = null, tNow = 0, playing = false, speed = 2, interUntil = 0;

// ---------- Scène ----------
const view = $('#view');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
view.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070915);
scene.fog = new THREE.Fog(0x070915, 70, 130);
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 300);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 12; controls.maxDistance = 110;
scene.add(new THREE.HemisphereLight(0xbfc8ff, 0x1a1530, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-20, 40, 15); scene.add(sun);

const CAMS = [
  { pos: [0, 44, 30], target: [0, 0, 3] },
  { pos: [0, 75, 0.1], target: [0, 0, 0] },
  { pos: [-38, 30, 30], target: [-4, 0, 0] },
  { pos: [38, 30, 30], target: [4, 0, 0] },
];
let camIdx = 0;
function setCam(i) { const c = CAMS[i]; camera.position.set(...c.pos); controls.target.set(...c.target); controls.update(); }
$('#cam').onclick = () => { camIdx = (camIdx + 1) % CAMS.length; setCam(camIdx); };

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const W2 = () => carte.w / 2, H2 = () => carte.h / 2;
const wx = (x) => x - W2(), wz = (y) => y - H2();

function labelSprite(text, color, size = 1) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '600 30px Figtree, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = '#000c'; g.strokeText(text, 128, 32);
  g.fillStyle = color; g.fillText(text, 128, 32);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  s.scale.set(4 * size, 1 * size, 1); s.renderOrder = 10;
  return s;
}

function buildMap() {
  const { w, h, grille, points } = carte;
  // Sol : texture dessinée à partir de la grille
  const cv = document.createElement('canvas'); cv.width = w * 16; cv.height = h * 16;
  const g = cv.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = grille[y * w + x];
    g.fillStyle = v === 0 ? '#0d0f20' : v === 2 ? '#3a2d18' : v === 3 ? '#3a2d18' : ((x + y) % 2 ? '#262a45' : '#23273f');
    g.fillRect(x * 16, y * 16, 16, 16);
  }
  g.font = '800 120px Bricolage Grotesque, sans-serif'; g.fillStyle = '#ffd16655'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('A', points.site_a.x * 16, points.site_a.y * 16); g.fillText('B', points.site_b.x * 16, points.site_b.y * 16);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // Murs : seulement ceux qui bordent le sol (instanciés)
  const walls = [];
  const isFloor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grille[y * w + x] !== 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (grille[y * w + x] !== 0) continue;
    let edge = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isFloor(x + dx, y + dy)) edge = true;
    if (edge) walls.push([x, y]);
  }
  const inner = (x, y) => x > 3 && y > 1 && x < w - 4 && y < h - 2 && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isFloor(x + dx, y + dy)).length >= 2;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshLambertMaterial({ color: 0x5a6096 });
  const im = new THREE.InstancedMesh(geo, mat, walls.length);
  const m4 = new THREE.Matrix4(); const col = new THREE.Color();
  walls.forEach(([x, y], i) => {
    const crate = inner(x, y);
    const hgt = crate ? 1.3 : 2.6;
    m4.compose(new THREE.Vector3(wx(x + 0.5), hgt / 2, wz(y + 0.5)), new THREE.Quaternion(), new THREE.Vector3(1, hgt, 1));
    im.setMatrixAt(i, m4);
    im.setColorAt(i, col.set(crate ? 0x8a6a3c : ((x * 7 + y * 3) % 5 ? 0x4b5185 : 0x565d98)));
  });
  scene.add(im);
  // Repères de sites
  for (const [k, letter] of [['site_a', 'A'], ['site_b', 'B']]) {
    const s = labelSprite('SITE ' + letter, '#ffd166', 1.4); s.position.set(wx(points[k].x), 4.2, wz(points[k].y)); scene.add(s);
  }
}

// ---------- Joueurs ----------
let agents = [];
const tracers = [];
const smokeMeshes = [];
let beaconMesh = null, beaconRing = null;

function buildAgents(rep, rec) {
  for (const a of agents) scene.remove(a.group);
  agents = [];
  const atkTeam = rec.camps.attaque;
  rep.joueurs.forEach((j) => {
    const team = j.camp === 'attaque' ? atkTeam : 1 - atkTeam;
    const color = COLORS[team];
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.7, 4, 10), new THREE.MeshLambertMaterial({ color }));
    body.position.y = 0.75; group.add(body);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.42), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    visor.position.set(0.25, 1.2, 0); group.add(visor);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.12), new THREE.MeshLambertMaterial({ color: 0x15172a }));
    gun.position.set(0.5, 0.85, 0.18); group.add(gun);
    const cone = new THREE.Mesh(new THREE.CircleGeometry(3.2, 16, -0.57, 1.14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false }));
    cone.rotation.x = -Math.PI / 2; cone.position.y = 0.03; group.add(cone);
    const label = labelSprite(j.nom, team === 0 ? '#46e3c8' : '#ff5c8a', 0.7); label.position.y = 2.5; group.add(label);
    const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), new THREE.MeshBasicMaterial({ color: 0x9cff9c, depthTest: false }));
    hpBar.position.y = 1.95; hpBar.renderOrder = 11; group.add(hpBar);
    const carrier = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    carrier.position.y = 2.7; carrier.visible = false; group.add(carrier);
    group.scale.setScalar(1.6);
    scene.add(group);
    agents.push({ group, body, cone, label, hpBar, carrier, visor, gun, team, dead: false });
  });
  if (!beaconMesh) {
    beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
    beaconRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32, 1, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    beaconRing.rotation.x = -Math.PI / 2;
    scene.add(beaconMesh, beaconRing);
  }
}

function frameAt(t) {
  const fr = replay.frames;
  let i = Math.min(fr.length - 1, Math.max(0, Math.floor(t / 0.2)));
  while (i > 0 && fr[i].t > t) i--;
  while (i < fr.length - 1 && fr[i + 1].t <= t) i++;
  const a = fr[i], b = fr[Math.min(fr.length - 1, i + 1)];
  const k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 0;
  return { a, b, k };
}

function lerpAngle(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }

function drawAt(t) {
  if (!replay) return;
  const { a, b, k } = frameAt(t);
  a.a.forEach((pa, i) => {
    const pb = b.a[i]; const ag = agents[i];
    const x = (pa[0] + (pb[0] - pa[0]) * k) / 10, y = (pa[1] + (pb[1] - pa[1]) * k) / 10;
    const ang = lerpAngle(pa[2] / 100, pb[2] / 100, k);
    const alive = pa[4] & 1;
    ag.group.position.set(wx(x), 0, wz(y));
    ag.body.rotation.set(0, 0, 0); ag.body.position.y = 0.75;
    ag.group.rotation.y = -ang;
    ag.label.material.rotation = 0;
    ag.carrier.visible = !!(pa[4] & 2);
    ag.cone.visible = !!alive; ag.hpBar.visible = !!alive; ag.label.visible = !!alive;
    if (alive) {
      ag.hpBar.scale.x = Math.max(0.01, pa[3] / 100); ag.hpBar.position.x = 0;
      ag.hpBar.material.color.setHex(pa[3] > 60 ? 0x9cff9c : pa[3] > 30 ? 0xffd166 : 0xff6b6b);
      ag.hpBar.quaternion.copy(camera.quaternion).premultiply(ag.group.quaternion.clone().invert());
      ag.body.material.opacity = 1; ag.body.material.transparent = false;
      ag.visor.visible = true; ag.gun.visible = true;
    } else {
      ag.body.rotation.z = Math.PI / 2; ag.body.position.y = 0.4;
      ag.body.material.transparent = true; ag.body.material.opacity = 0.35;
      ag.visor.visible = false; ag.gun.visible = false;
    }
    if (pa[4] & 12) ag.body.position.y = 0.6; // accroupi pendant la pose / le désamorçage
  });
  // balise
  const bc = a.b;
  beaconMesh.visible = !!bc && bc[2] !== 'desamorcee'; beaconRing.visible = !!bc && bc[2] === 'posee';
  if (bc) {
    beaconMesh.position.set(wx(bc[0] / 10), 0.5 + (bc[2] === 'posee' ? Math.abs(Math.sin(t * 4)) * 0.3 : 0), wz(bc[1] / 10));
    beaconMesh.rotation.y = t * 2;
    beaconRing.position.set(wx(bc[0] / 10), 0.05, wz(bc[1] / 10));
    beaconRing.scale.setScalar(bc[2] === 'posee' ? 1 + (1 - bc[4] / 30) * 1.5 : 1);
    beaconMesh.material.color.setHex(bc[2] === 'explosee' ? 0xff4040 : 0xffd166);
  }
  // fumigènes
  smokeMeshes.forEach((m) => (m.visible = false));
  a.s.forEach(([x, y], i) => {
    if (!smokeMeshes[i]) { const m = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 12), new THREE.MeshLambertMaterial({ color: 0xc9cde0, transparent: true, opacity: 0.55, depthWrite: false })); scene.add(m); smokeMeshes.push(m); }
    smokeMeshes[i].visible = true; smokeMeshes[i].position.set(wx(x), 1.2, wz(y));
  });
  // traçantes : tirs dans les 0,12 dernières secondes
  tracers.forEach((l) => (l.visible = false));
  let ti = 0;
  for (const e of replay.tirs) {
    if (e.t > t) break;
    if (e.t < t - 0.12) continue;
    const pf = a.a[e.from], pt = a.a[e.to];
    if (!tracers[ti]) { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 })); scene.add(l); tracers.push(l); }
    const l = tracers[ti++]; l.visible = true;
    l.material.color.setHex(e.touche ? 0xfff3b0 : 0x8890b8);
    const arr = l.geometry.attributes.position.array;
    arr.set([wx(pf[0] / 10), 1, wz(pf[1] / 10), wx(pt[0] / 10), 1, wz(pt[1] / 10)]);
    l.geometry.attributes.position.needsUpdate = true;
  }
  // HUD
  const remain = Math.max(0, Math.ceil(90 - t));
  const planted = replay.evenements.find((e) => e.type === 'pose' && e.t <= t);
  $('#clock').textContent = planted ? `◆ ${Math.max(0, Math.ceil(30 - (t - planted.t)))} s` : `${Math.floor(remain / 60)}:${String(remain % 60).padStart(2, '0')}`;
  $('#clock').style.color = planted ? 'var(--gold)' : '';
  const feed = $('#feed'); feed.textContent = '';
  const names = replay.joueurs;
  const teamOfId = (id) => agents[id].team;
  for (const e of replay.evenements.filter((e) => e.t <= t && ['elimination', 'pose', 'desamorcage', 'explosion', 'fumigene'].includes(e.type)).slice(-6)) {
    const d = el('div');
    if (e.type === 'elimination') { d.append(el('span', 'k' + teamOfId(e.killer), names[e.killer].nom), ` ⟶ `, el('span', 'k' + teamOfId(e.victim), names[e.victim].nom), ` · ${match.armes[e.arme]?.nom || e.arme}`); }
    else if (e.type === 'pose') d.append(el('span', 'k' + teamOfId(e.by), names[e.by].nom), ` pose la balise sur ${e.site}`);
    else if (e.type === 'desamorcage') d.append(el('span', 'k' + teamOfId(e.by), names[e.by].nom), ' désamorce la balise');
    else if (e.type === 'explosion') d.textContent = 'La balise a émis jusqu\'au bout';
    else if (e.type === 'fumigene') d.append(el('span', 'k' + teamOfId(e.by), names[e.by].nom), ` fumigène sur ${e.point}`);
    feed.append(d);
  }
  $('#scrub').value = String(Math.round((t / replay.duree) * 1000));
  const done = t >= replay.duree;
  const ban = $('#banner');
  if (done) {
    const rec = match.cartes[sel.c].manches[sel.n];
    ban.textContent = ''; ban.append(el('span', CSS[rec.vainqueur], match.equipes[rec.vainqueur].nom + ' gagne la manche'), el('small', '', rec.raison));
    ban.classList.remove('hidden');
  } else ban.classList.add('hidden');
}

// ---------- Panneau et données ----------
function renderHeader() {
  $('#n0').textContent = match.equipes[0].nom + (match.equipes[0].modele ? ` · ${match.equipes[0].modele}` : '');
  $('#n1').textContent = match.equipes[1].nom + (match.equipes[1].modele ? ` · ${match.equipes[1].modele}` : '');
  $('#sc').textContent = `${match.score_cartes[0]} – ${match.score_cartes[1]}`;
  $('#statut').textContent = match.statut === 'termine' ? `Victoire de ${match.equipes[match.vainqueur].nom}` : match.statut === 'en_cours' ? 'En cours' : 'En attente d\'un adversaire';
}

function renderMaps() {
  const box = $('#maps'); box.textContent = '';
  match.cartes.forEach((c, ci) => {
    const b = el('div', 'mapblock');
    b.append(el('h3', '', `Carte ${ci + 1} · Fonderie · ${c.score[0]}-${c.score[1]}`));
    const r = el('div', 'rounds');
    c.manches.forEach((m, ni) => {
      const btn = el('button', `rbtn w${m.vainqueur}` + (sel && sel.c === ci && sel.n === ni ? ' on' : ''), String(ni + 1));
      btn.title = `${match.equipes[m.vainqueur].nom} · ${m.raison}`;
      btn.onclick = () => { $('#live').checked = false; select(ci, ni); };
      r.append(btn);
    });
    if (match.statut === 'en_cours' && ci === match.cartes.length - 1) {
      const w = el('button', 'rbtn wait', '…'); w.title = 'Manche en préparation : ' + match.attente.map((x, i) => `${match.equipes[i].nom} ${x ? 'prêt' : 'réfléchit'}`).join(', ');
      r.append(w);
    }
    b.append(r); box.append(b);
  });
}

function renderPlans(rec) {
  const box = $('#plans'); box.textContent = '';
  for (const t of [rec.camps.attaque, rec.camps.defense]) {
    const p = rec.plans[t]; const lo = rec.loadouts[t];
    const d = el('div', 'plan');
    const side = t === rec.camps.attaque ? `attaque ${p.site} · ${p.tempo}` : `défense · rotation ${p.rotation}`;
    d.append(el('h4', CSS[t], `${match.equipes[t].nom} — ${side}`));
    if (p.replique) d.append(el('div', 'quote ' + CSS[t], `« ${p.replique} »`));
    if (p.strategie) d.append(el('div', 'strat', p.strategie));
    const tb = el('table');
    p.joueurs.forEach((j, i) => {
      const tr = el('tr');
      tr.append(el('td', 'n', match.equipes[t].roster[i] + (t === rec.camps.attaque && p.porteur === i ? ' ◆' : '')));
      tr.append(el('td', '', `${match.armes[lo[i].arme]?.nom}${lo[i].armure ? ' + armure' : ''}${lo[i].fumigene ? ' + fumi' : ''}`));
      tr.append(el('td', '', `${j.posture} · ${j.trajet.join(' → ')}`));
      tb.append(tr);
    });
    d.append(tb); box.append(d);
  }
}

async function select(c, n) {
  sel = { c, n };
  renderMaps();
  const rec = match.cartes[c].manches[n];
  renderPlans(rec);
  $('#round-title').textContent = `Carte ${c + 1} · Manche ${n + 1} · ${match.equipes[rec.camps.attaque].nom} attaque`;
  replay = await fetch(`/api/m/${ID}/replay/${c}/${n}`).then((r) => r.json());
  replay.tirs = replay.evenements.filter((e) => e.type === 'tir');
  replay.evenements = replay.evenements.filter((e) => e.type !== 'tir');
  buildAgents(replay, rec);
  tNow = 0; drawAt(0);
  showIntermission(rec, c, n);
  playing = true; $('#play').textContent = '❚❚';
}

function showIntermission(rec, c, n) {
  const box = $('#intermission'); box.textContent = '';
  const inner = el('div', 'box');
  const sc = match.cartes[c].manches.slice(0, n).reduce((s, m) => { s[m.vainqueur]++; return s; }, [0, 0]);
  inner.append(el('h3', '', `Carte ${c + 1} · Manche ${n + 1} · ${sc[0]}-${sc[1]}`));
  for (const t of [rec.camps.attaque, rec.camps.defense]) {
    const q = el('div', 'quote ' + CSS[t]);
    q.append(el('small', '', `${match.equipes[t].nom} · ${t === rec.camps.attaque ? 'attaque' : 'défense'}`), rec.plans[t].replique || '…');
    inner.append(q);
  }
  box.append(inner); box.classList.remove('hidden');
  interUntil = performance.now() + (reduced ? 1500 : 3500);
  box.onclick = () => { interUntil = 0; };
}

// ---------- Contrôles ----------
$('#play').onclick = () => {
  if (!replay) return;
  if (tNow >= replay.duree) tNow = 0;
  playing = !playing; $('#play').textContent = playing ? '❚❚' : '▶';
};
$('#speed').onchange = (e) => (speed = Number(e.target.value));
$('#scrub').oninput = (e) => { if (!replay) return; tNow = (Number(e.target.value) / 1000) * replay.duree; interUntil = 0; drawAt(tNow); };
addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); $('#play').click(); } });

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (now >= interUntil) $('#intermission').classList.add('hidden');
  if (replay && playing && now >= interUntil) {
    tNow = Math.min(replay.duree, tNow + dt * speed);
    if (tNow >= replay.duree) {
      playing = false; $('#play').textContent = '▶';
      setTimeout(nextIfLive, 2500);
    }
  }
  if (replay) drawAt(tNow);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

function nextIfLive() {
  if (!$('#live').checked || playing) return;
  const all = match.cartes.flatMap((c, ci) => c.manches.map((_, ni) => [ci, ni]));
  const idx = all.findIndex(([c, n]) => c === sel.c && n === sel.n);
  if (idx >= 0 && idx < all.length - 1) select(...all[idx + 1]);
}

async function refresh() {
  const m = await fetch('/api/m/' + ID).then((r) => r.json());
  const before = match ? match.cartes.reduce((s, c) => s + c.manches.length, 0) : -1;
  m.armes = carte.armes;
  match = m;
  renderHeader(); renderMaps();
  const now = match.cartes.reduce((s, c) => s + c.manches.length, 0);
  if (now > before && before >= 0 && $('#live').checked && !playing && replay && tNow >= replay.duree) nextIfLive();
}

async function init() {
  carte = await fetch('/api/carte').then((r) => r.json());
  buildMap(); resize(); setCam(0);
  await refresh();
  const first = match.cartes[0].manches.length ? [0, 0] : null;
  if (first) select(...first);
  else { $('#round-title').textContent = 'En attente des plans de la première manche…'; }
  requestAnimationFrame(loop);
  setInterval(() => { if (match.statut !== 'termine') refresh().then(() => { if (!replay && match.cartes[0].manches.length) select(0, 0); }); }, 4000);
}
init();
