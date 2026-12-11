// Formats vidéo verticaux façon TikTok / Reels, dessinés image par image sur un canvas 2D.
// Chaque style : (ctx, t, p) où t ∈ [0,1) est l'avancement de la vidéo et p les paramètres du post.

export const W = 540;
export const H = 960;
const TAU = Math.PI * 2;
const FONT = '"Segoe UI", "Inter", "DejaVu Sans", Arial, sans-serif';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function font(ctx, size, weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
}

function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Texte centré avec ombre, retour à la ligne automatique. */
function bigText(ctx, text, y, size, color = '#fff', maxW = W - 80) {
  font(ctx, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrap(ctx, text, maxW);
  const lh = size * 1.15;
  const y0 = y - ((lines.length - 1) * lh) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y0 + i * lh));
  ctx.restore();
}

/** Bandeau de sous-titre façon TikTok : texte noir sur fond blanc arrondi. */
function captionPill(ctx, text, y, size = 30, bg = '#fff', fg = '#111') {
  font(ctx, size, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrap(ctx, text, W - 110);
  const lh = size * 1.3;
  lines.forEach((l, i) => {
    const w = ctx.measureText(l).width + 28;
    const yy = y + i * lh;
    ctx.fillStyle = bg;
    roundRect(ctx, (W - w) / 2, yy - lh / 2, w, lh, 10);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(l, W / 2, yy + 1);
  });
}

/** Filigrane du bot en bas à gauche, comme sur les vidéos exportées de TikTok. */
export function watermark(ctx, handle, t) {
  const y = t < 0.5 ? 50 : H - 150;
  const label = `xencelab · @${handle}`;
  ctx.save();
  font(ctx, 19, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(label).width + 20;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(ctx, 16, y - 16, w, 32, 16);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.fillText(label, 26, y + 1);
  ctx.restore();
}

function progressBar(ctx, t, color = '#fff') {
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = color;
  ctx.fillRect(0, H - 6, W * t, 6);
}

// ---------------------------------------------------------------------------

/** 1. Dégradé vivant + texte « POV » mot par mot. */
function povGradient(ctx, t, p) {
  const [a, b, c] = p.palette;
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.filter = 'blur(60px)';
  for (let i = 0; i < 4; i++) {
    const ang = t * TAU + (i * TAU) / 4;
    ctx.fillStyle = i % 2 ? b : c;
    ctx.beginPath();
    ctx.arc(W / 2 + Math.cos(ang * (1 + i * 0.2)) * 180, H / 2 + Math.sin(ang) * 320, 220, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  const words = p.text.split(' ');
  const shown = Math.min(words.length, Math.floor(clamp01(t / 0.7) * words.length) + 1);
  captionPill(ctx, 'POV :', 300, 34, '#111', '#fff');
  bigText(ctx, words.slice(0, shown).join(' '), H / 2, 52);
}

/** 2. Synthwave : soleil rayé, grille en perspective qui défile. */
function synthwave(ctx, t, p) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.55);
  g.addColorStop(0, '#120024');
  g.addColorStop(1, p.palette[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const hz = H * 0.55;
  // Soleil
  const sg = ctx.createLinearGradient(0, hz - 260, 0, hz);
  sg.addColorStop(0, p.palette[1]);
  sg.addColorStop(1, p.palette[2]);
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, hz - 40, 170, Math.PI, 0);
  ctx.clip();
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#120024';
  for (let i = 0; i < 7; i++) {
    const y = hz - 40 - i * 22 + ((t * 22 * 4) % 22);
    ctx.fillRect(0, y, W, 3 + i * 1.2);
  }
  ctx.restore();
  // Sol
  ctx.fillStyle = '#0a0014';
  ctx.fillRect(0, hz, W, H - hz);
  ctx.strokeStyle = p.palette[1];
  ctx.lineWidth = 2;
  ctx.shadowColor = p.palette[1];
  ctx.shadowBlur = 10;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 12, hz);
    ctx.lineTo(W / 2 + i * 140, H);
    ctx.stroke();
  }
  for (let k = 0; k < 14; k++) {
    const z = ((k + t * 4) % 14) / 14;
    const y = hz + Math.pow(z, 2.2) * (H - hz);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  bigText(ctx, p.text, 170, 50, '#fff');
}

/** 3. Nuée de particules qui se transforme (cercle → cœur → spirale). */
function particles(ctx, t, p) {
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, W, H);
  const n = 420;
  const shapes = [
    (i) => { const a = (i / n) * TAU; return [Math.cos(a) * 170, Math.sin(a) * 170]; },
    (i) => { const a = (i / n) * TAU; return [160 * Math.pow(Math.sin(a), 3) * 1.2, -(130 * Math.cos(a) - 50 * Math.cos(2 * a) - 20 * Math.cos(3 * a) - 10 * Math.cos(4 * a)) * 1.2]; },
    (i) => { const a = (i / n) * TAU * 4; const r = (i / n) * 220; return [Math.cos(a) * r, Math.sin(a) * r]; },
  ];
  const phase = t * 3;
  const k = Math.floor(phase) % 3;
  const m = ease((phase % 1) * 1.6);
  const r = rng(p.seed);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const [x0, y0] = shapes[k](i);
    const [x1, y1] = shapes[(k + 1) % 3](i);
    const j = r() * TAU;
    const x = W / 2 + x0 + (x1 - x0) * m + Math.cos(j + t * 20) * 4;
    const y = H / 2 + y0 + (y1 - y0) * m + Math.sin(j + t * 20) * 4;
    ctx.fillStyle = p.palette[i % 3];
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  captionPill(ctx, p.text, H - 260, 30);
}

/** 4. « Le savais-tu ? » : texte tapé, barre de progression. */
function didYouKnow(ctx, t, p) {
  ctx.fillStyle = p.palette[0];
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 12; i++) ctx.fillRect(0, ((i * 90 + t * 300) % (H + 90)) - 90, W, 40);
  captionPill(ctx, 'LE SAVAIS-TU ?', 230, 40, p.palette[1], '#111');
  const n = Math.floor(clamp01(t / 0.75) * p.text.length);
  bigText(ctx, p.text.slice(0, n) + (t < 0.75 && Math.floor(t * 40) % 2 ? '|' : ''), H / 2 + 40, 40);
  progressBar(ctx, t, p.palette[1]);
}

/** 5. Glitch : texte décalé RGB, tranches, lignes de balayage. */
function glitch(ctx, t, p) {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const r = rng(p.seed + Math.floor(t * 30));
  const burst = r() < 0.35;
  const off = burst ? 10 + r() * 14 : 3;
  ctx.globalCompositeOperation = 'lighter';
  for (const [c, dx] of [['#ff0040', -off], ['#00ffd5', off], ['#ffffff', 0]]) {
    ctx.save();
    ctx.translate(dx, 0);
    bigText(ctx, p.text, H / 2, 64, c);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
  if (burst) {
    for (let i = 0; i < 6; i++) {
      const y = r() * H;
      const h = 8 + r() * 40;
      const img = ctx.getImageData(0, y, W, h);
      ctx.putImageData(img, (r() - 0.5) * 60, y);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
  captionPill(ctx, p.sub || 'signal perdu…', H - 220, 26, '#ff0040', '#fff');
}

/** 6. Cosmos : hyperespace + planète à anneaux. */
function cosmos(ctx, t, p) {
  ctx.fillStyle = '#02030a';
  ctx.fillRect(0, 0, W, H);
  const r = rng(p.seed);
  for (let i = 0; i < 260; i++) {
    const a = r() * TAU;
    const z = (r() + t * 1.5) % 1;
    const d = Math.pow(z, 3) * 700;
    const x = W / 2 + Math.cos(a) * d;
    const y = H / 2 + Math.sin(a) * d;
    ctx.strokeStyle = `rgba(255,255,255,${z})`;
    ctx.lineWidth = 1 + z * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(W / 2 + Math.cos(a) * d * 0.92, H / 2 + Math.sin(a) * d * 0.92);
    ctx.stroke();
  }
  const pg = ctx.createRadialGradient(-45, -45, 10, 0, 0, 135);
  pg.addColorStop(0, p.palette[2]);
  pg.addColorStop(0.5, p.palette[1]);
  pg.addColorStop(1, '#1a0b2e');
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.35 + Math.sin(t * TAU) * 0.08);
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, 230, 55, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, 230, 55, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
  bigText(ctx, p.text, 180, 44);
}

/** 7. Satisfaisant : vague de pendules. */
function pendulums(ctx, t, p) {
  ctx.fillStyle = '#0d0d12';
  ctx.fillRect(0, 0, W, H);
  const n = 15;
  for (let i = 0; i < n; i++) {
    const freq = 12 + i;
    const a = Math.sin(t * TAU * freq / 6) * 0.9;
    const len = 300 + i * 22;
    const x = W / 2 + Math.sin(a) * len * 0.55;
    const y = 120 + Math.cos(a) * len;
    ctx.strokeStyle = 'rgba(255,255,255,.08)';
    ctx.beginPath();
    ctx.moveTo(W / 2, 120);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = p.palette[i % 3];
    ctx.shadowColor = p.palette[i % 3];
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, TAU);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  captionPill(ctx, p.text, H - 140, 26);
}

/** 8. Typographie cinétique : un mot géant par temps, fond qui change. */
function kinetic(ctx, t, p) {
  const words = p.text.split(' ');
  const per = 1 / words.length;
  const i = Math.min(words.length - 1, Math.floor(t / per));
  const local = (t - i * per) / per;
  ctx.fillStyle = p.palette[i % p.palette.length];
  ctx.fillRect(0, 0, W, H);
  const s = 0.6 + ease(local * 2.5) * 0.4;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((i % 2 ? -1 : 1) * 0.06);
  ctx.scale(s, s);
  ctx.translate(-W / 2, -H / 2);
  bigText(ctx, words[i].toUpperCase(), H / 2, words[i].length > 8 ? 70 : 110, i % 2 ? '#111' : '#fff', W - 40);
  ctx.restore();
  progressBar(ctx, t, i % 2 ? '#111' : '#fff');
}

/** 9. Top 3 : cartes numérotées qui glissent. */
function top3(ctx, t, p) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, p.palette[0]);
  g.addColorStop(1, p.palette[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  captionPill(ctx, p.text, 150, 32, '#111', '#fff');
  p.items.forEach((item, k) => {
    const start = 0.12 + k * 0.22;
    const e = ease((t - start) * 5);
    if (e <= 0) return;
    const y = 300 + k * 190;
    const x = 40 + (1 - e) * W;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    roundRect(ctx, x, y, W - 80, 150, 22);
    ctx.fill();
    ctx.fillStyle = p.palette[2];
    font(ctx, 72);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(3 - k), x + 26, y + 78);
    ctx.fillStyle = '#111';
    font(ctx, 30, 700);
    wrap(ctx, item, W - 230).slice(0, 2).forEach((l, j, arr) => ctx.fillText(l, x + 110, y + 75 + (j - (arr.length - 1) / 2) * 36));
  });
}

/** 10. Mood du jour : nuancier qui défile. */
function mood(ctx, t, p) {
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, W, H);
  const n = p.palette.length;
  for (let i = 0; i < n; i++) {
    const e = ease((t - i * 0.08) * 3);
    const h = (H - 320) / n;
    const y = 220 + i * h;
    ctx.fillStyle = p.palette[i];
    ctx.fillRect(0, y, W * e, h + 1);
    if (e > 0.9) {
      font(ctx, 24, 700);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const hex = p.palette[i].replace('#', '');
      const lum = (parseInt(hex.slice(0, 2), 16) * 299 + parseInt(hex.slice(2, 4), 16) * 587 + parseInt(hex.slice(4, 6), 16) * 114) / 1000;
      ctx.fillStyle = lum > 150 ? 'rgba(0,0,0,.7)' : 'rgba(255,255,255,.9)';
      ctx.fillText(p.palette[i].toUpperCase(), W - 30, y + h / 2);
    }
  }
  font(ctx, 40, 900);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#111';
  ctx.fillText('mood du jour', W / 2, 110);
  font(ctx, 28, 600);
  ctx.fillText(p.text, W / 2, 165);
}

export const STYLES = { povGradient, synthwave, particles, didYouKnow, glitch, cosmos, pendulums, kinetic, top3, mood };
