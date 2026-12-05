// Tekstur tambahan untuk panel: beludru berkancing, baja gosok, linen, dan butiran halus (grain).
import fs from "node:fs";
import sharp from "sharp";
const W = 512;
function hash(x, y, seed) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed + 1, 2147483629)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, Px, Py, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % Px) + Px) % Px, x1 = (x0 + 1) % Px, y0 = ((yi % Py) + Py) % Py, y1 = (y0 + 1) % Py;
  const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(px, py, base, oct, seed, ax = 1, ay = 1) {
  let s = 0, amp = 0.5, f = base, tot = 0;
  for (let o = 0; o < oct; o++) {
    const Px = Math.max(1, Math.round(f * ax)), Py = Math.max(1, Math.round(f * ay));
    s += amp * noise((px / W) * Px, (py / W) * Py, Px, Py, seed + o * 7);
    tot += amp; amp *= 0.5; f *= 2;
  }
  return s / tot;
}
const cl = (v) => Math.max(0, Math.min(255, v));
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
async function save(name, buf, ch = 3) {
  fs.mkdirSync("public/textures", { recursive: true });
  const img = sharp(buf, { raw: { width: W, height: W, channels: ch } });
  if (ch === 4) await img.png({ compressionLevel: 9 }).toFile(`public/textures/${name}.png`);
  else await img.jpeg({ quality: 82 }).toFile(`public/textures/${name}.jpg`);
}

// --- beludru berkancing (chesterfield) ---
{
  const S = 128, buf = Buffer.alloc(W * W * 3);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const a = (((x + y) / S) % 1 + 1) % 1, b = (((x - y) / S) % 1 + 1) % 1;
    const da = Math.min(a, 1 - a), db = Math.min(b, 1 - b), sd = Math.min(da, db);
    const cell = sm(0, 0.3, sd);
    const fine = fbm(x, y, 90, 2, 5);
    let k = 0.42 + 0.62 * cell + 0.22 * Math.pow(cell, 4) + (fine - 0.5) * 0.18;
    const nd = Math.hypot(da, db) * S / Math.SQRT2 * 1.0;
    let r = 98 * k, g = 24 * k, bl = 52 * k;
    if (nd < 9) { const t = 1 - nd / 9; r = r * (1 - t) + 226 * t * (0.7 + 0.3 * (1 - nd / 9)); g = g * (1 - t) + 170 * t * 0.8; bl = bl * (1 - t) + 70 * t * 0.7; }
    else if (nd < 13) { const t = (nd - 9) / 4; r *= 0.55 + 0.45 * t; g *= 0.55 + 0.45 * t; bl *= 0.55 + 0.45 * t; }
    const i = (y * W + x) * 3; buf[i] = cl(r); buf[i + 1] = cl(g); buf[i + 2] = cl(bl);
  }
  await save("velvet", buf);
}
// --- baja gosok dengan pelat dan paku keling ---
{
  const buf = Buffer.alloc(W * W * 3), P = 256;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x, y, 3, 5, 41, 1, 60), m = fbm(x, y, 4, 3, 77, 2, 2);
    const py = y % P, px = x % P;
    let k = 0.55 + 0.5 * n + (m - 0.5) * 0.25 + 0.12 * (1 - py / P);
    if (px < 3 || py < 3) k *= 0.35; else if (px < 5 || py < 5) k *= 1.22;
    for (const [cx, cy] of [[24, 24], [P - 24, 24], [24, P - 24], [P - 24, P - 24]]) {
      const d = Math.hypot(px - cx, py - cy);
      if (d < 8) { const l = 1.1 - ((px - cx) + (py - cy)) / 28; k = 0.62 + 0.5 * Math.max(0, l) * (1 - d / 14); }
      else if (d < 10) k *= 0.45;
    }
    const i = (y * W + x) * 3; buf[i] = cl(142 * k); buf[i + 1] = cl(150 * k); buf[i + 2] = cl(164 * k);
  }
  await save("steel", buf);
}
// --- linen / kanvas tenun ---
{
  const buf = Buffer.alloc(W * W * 3);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const h = 0.5 + 0.5 * Math.sin((y / 4) * Math.PI * 2), v = 0.5 + 0.5 * Math.sin((x / 4) * Math.PI * 2);
    const over = (Math.floor(x / 4) + Math.floor(y / 4)) & 1;
    const t = over ? h : v;
    const n = fbm(x, y, 6, 4, 19), slub = fbm(x, y, 40, 1, 8, 1, 14);
    const k = 0.52 + 0.28 * t + 0.28 * (n - 0.5) + 0.14 * (slub - 0.5);
    const i = (y * W + x) * 3; buf[i] = cl(150 * k); buf[i + 1] = cl(134 * k); buf[i + 2] = cl(104 * k);
  }
  await save("linen", buf);
}
// --- butiran halus (RGBA, ubin sempurna) ---
{
  const G = 256, buf = Buffer.alloc(G * G * 4);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const v = hash(x, y, 3), w = hash(x, y, 9);
    const i = (y * G + x) * 4;
    if (v > 0.5) { buf[i] = 255; buf[i + 1] = 240; buf[i + 2] = 215; buf[i + 3] = Math.round((v - 0.5) * 2 * 46 * w); }
    else { buf[i] = 0; buf[i + 1] = 0; buf[i + 2] = 0; buf[i + 3] = Math.round((0.5 - v) * 2 * 70 * w); }
  }
  await sharp(buf, { raw: { width: G, height: G, channels: 4 } }).png({ compressionLevel: 9 }).toFile("public/textures/grain.png");
}
// Dinding batu untuk panel dan latar; aset asli tidak disertakan dalam arsip.
{
  const buf = Buffer.alloc(W * W * 3);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor(y / 64), xx = (x + (row % 2) * 64) % W;
    const mortar = y % 64 < 3 || xx % 128 < 3;
    const n = fbm(x, y, 8, 4, 128) + (hash(Math.floor(xx / 128), row, 32) - 0.5) * .18;
    const k = mortar ? .35 : .7 + n * .45;
    const i = (y * W + x) * 3;
    buf[i] = cl(92 * k); buf[i + 1] = cl(82 * k); buf[i + 2] = cl(70 * k);
  }
  await save("stone", buf);
}

console.log("textures ok");
