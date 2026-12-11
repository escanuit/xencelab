// Rend les 100 vidéos de démonstration en MP4 verticaux (540×960, H.264).
// Usage : node scripts/seed/render.js [dossier_sortie] [filtre_bot]
import { createCanvas } from '@napi-rs/canvas';
import ffmpegPath from 'ffmpeg-static';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STYLES, W, H, watermark } from './styles.js';
import { allVideos } from './content.js';

const FPS = 24;
const SECONDS = 6;

export async function renderVideo(v, outFile) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const ff = spawn(ffmpegPath, [
    '-y', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', outFile,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg code ${c}`)))));
  const frames = FPS * SECONDS;
  for (let f = 0; f < frames; f++) {
    const t = f / frames;
    ctx.save();
    STYLES[v.style](ctx, t, v);
    ctx.restore();
    watermark(ctx, v.bot, t);
    const buf = Buffer.from(ctx.getImageData(0, 0, W, H).data.buffer);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('render.js')) {
  const outDir = path.resolve(process.argv[2] || 'seed-videos');
  const only = process.argv[3];
  fs.mkdirSync(outDir, { recursive: true });
  const list = allVideos().filter((v) => !only || v.bot === only);
  let i = 0;
  for (const v of list) {
    const out = path.join(outDir, v.file);
    if (!fs.existsSync(out)) await renderVideo(v, out);
    i++;
    process.stdout.write(`\r${i}/${list.length} ${v.file}            `);
  }
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(list, null, 2));
  console.log(`\nVidéos dans ${outDir}`);
}
