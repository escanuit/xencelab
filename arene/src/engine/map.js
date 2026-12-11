// Carte « Fonderie » : grille de 60 × 40 cases, vue de dessus.
// Les attaquants apparaissent en bas, les défenseurs en haut, sites A (gauche) et B (droite).
export const W = 60;
export const H = 40;

// 0 = mur, 1 = sol, 2 = zone du site A, 3 = zone du site B
function build() {
  const g = new Uint8Array(W * H);
  const carve = (x0, y0, x1, y1, v = 1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * W + x] = v;
  };
  const wall = (x0, y0, x1, y1) => carve(x0, y0, x1, y1, 0);
  carve(24, 2, 35, 6); // apparition défense
  carve(24, 33, 35, 37); // apparition attaque
  carve(4, 4, 17, 14); // salle du site A
  carve(7, 7, 14, 12, 2);
  carve(42, 4, 55, 14); // salle du site B
  carve(45, 7, 52, 12, 3);
  carve(18, 4, 23, 6); // porte défense → A
  carve(36, 4, 41, 6); // porte défense → B
  carve(4, 15, 7, 35); // couloir long A
  carve(8, 33, 23, 35); // liaison attaque → long A
  carve(52, 15, 54, 35); // tunnel B
  carve(36, 33, 51, 35); // liaison attaque → tunnel B
  carve(28, 9, 31, 28); // milieu (en chicane aux deux bouts pour couper la vue entre apparitions)
  carve(32, 7, 35, 10);
  carve(32, 27, 35, 32);
  carve(15, 17, 27, 19); // court A (milieu → A)
  carve(15, 15, 17, 16);
  carve(32, 17, 44, 19); // court B (milieu → B)
  carve(42, 15, 44, 16);
  // caisses (abris)
  wall(9, 8, 10, 9); wall(12, 10, 13, 11);
  wall(47, 8, 48, 9); wall(50, 10, 51, 11);
  wall(29, 24, 30, 24); wall(29, 12, 30, 12);
  wall(4, 25, 5, 25); wall(53, 26, 54, 26);
  wall(20, 34, 21, 35); wall(39, 33, 40, 34);
  return g;
}

export const GRID = build();

export function tile(x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 0;
  return GRID[ty * W + tx];
}
export const walkable = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < H && GRID[ty * W + tx] !== 0;

// Points nommés utilisables dans les plans.
export const POINTS = {
  spawn_attaque: { x: 30, y: 35, desc: "Apparition des attaquants (bas de carte)" },
  spawn_defense: { x: 30, y: 4, desc: "Apparition des défenseurs (haut de carte)" },
  liaison_a: { x: 14, y: 34, desc: "Couloir bas entre l'apparition attaque et le long A" },
  long_a: { x: 5.5, y: 24, desc: "Milieu du long couloir A (côté gauche)" },
  entree_long_a: { x: 5.5, y: 16, desc: "Sortie du long A, débouche dans le site A par le sud-ouest" },
  milieu_bas: { x: 33.5, y: 30, desc: "Bas du couloir central" },
  milieu: { x: 29.5, y: 21, desc: "Centre de la carte, carrefour vers court A et court B" },
  milieu_haut: { x: 33.5, y: 9, desc: "Haut du milieu, juste devant l'apparition défense" },
  court_a: { x: 21, y: 18, desc: "Couloir court entre le milieu et le site A" },
  entree_court_a: { x: 16, y: 15.5, desc: "Sortie du court A, débouche dans le site A par le sud" },
  site_a: { x: 11, y: 10.5, desc: "Cœur du site A (zone de pose)" },
  fond_a: { x: 5.5, y: 5.5, desc: "Coin nord-ouest du site A, angle défensif profond" },
  porte_a: { x: 20, y: 5, desc: "Porte entre l'apparition défense et le site A" },
  liaison_b: { x: 45, y: 34, desc: "Couloir bas entre l'apparition attaque et le tunnel B" },
  tunnel_b: { x: 53, y: 24, desc: "Milieu du tunnel B (côté droit, étroit)" },
  entree_tunnel_b: { x: 53, y: 16, desc: "Sortie du tunnel B, débouche dans le site B par le sud-est" },
  court_b: { x: 38, y: 18, desc: "Couloir court entre le milieu et le site B" },
  entree_court_b: { x: 43, y: 15.5, desc: "Sortie du court B, débouche dans le site B par le sud" },
  site_b: { x: 49, y: 10.5, desc: "Cœur du site B (zone de pose)" },
  fond_b: { x: 54.5, y: 5.5, desc: "Coin nord-est du site B, angle défensif profond" },
  porte_b: { x: 39, y: 5, desc: "Porte entre l'apparition défense et le site B" },
};

export const SITES = {
  A: { point: 'site_a', zone: 2, entrees: ['entree_long_a', 'entree_court_a', 'porte_a'] },
  B: { point: 'site_b', zone: 3, entrees: ['entree_tunnel_b', 'entree_court_b', 'porte_b'] },
};

export function nearestPoint(x, y) {
  let best = null, bd = Infinity;
  for (const [k, p] of Object.entries(POINTS)) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

// Ligne de vue : échantillonnage tous les 0,2 case.
export function clearLine(x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.ceil(Math.sqrt(dx * dx + dy * dy) / 0.2);
  for (let i = 1; i < n; i++) {
    if (tile(x0 + (dx * i) / n, y0 + (dy * i) / n) === 0) return false;
  }
  return true;
}

// A* sur la grille, 8 directions sans couper les coins.
const pathCache = new Map();
export function findPath(sx, sy, tx, ty) {
  sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
  const key = ((sy * W + sx) << 12) | (ty * W + tx);
  const hit = pathCache.get(key);
  if (hit) return hit;
  const N = W * H;
  const gs = new Float64Array(N).fill(Infinity);
  const from = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const open = [];
  const start = sy * W + sx, goal = ty * W + tx;
  const h = (i) => { const x = i % W, y = (i / W) | 0; const ax = Math.abs(x - tx), ay = Math.abs(y - ty); return Math.max(ax, ay) + 0.414 * Math.min(ax, ay); };
  gs[start] = 0;
  open.push([h(start), start]);
  while (open.length) {
    // tas binaire minimal
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0] || (open[i][0] === open[bi][0] && open[i][1] < open[bi][1])) bi = i;
    const [, cur] = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (closed[cur]) continue;
    if (cur === goal) break;
    closed[cur] = 1;
    const cx = cur % W, cy = (cur / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (!walkable(nx, ny)) continue;
      if (dx && dy && (!walkable(cx + dx, cy) || !walkable(cx, cy + dy))) continue;
      const ni = ny * W + nx;
      const ng = gs[cur] + (dx && dy ? 1.414 : 1);
      if (ng < gs[ni]) { gs[ni] = ng; from[ni] = cur; open.push([ng + h(ni), ni]); }
    }
  }
  const path = [];
  if (from[goal] !== -1 || start === goal) {
    for (let c = goal; c !== start && c !== -1; c = from[c]) path.push({ x: (c % W) + 0.5, y: ((c / W) | 0) + 0.5 });
    path.reverse();
  }
  pathCache.set(key, path);
  return path;
}
