// Membuat tekstur prosedural + modul sprite + gambar pratinjau sprite.
import fs from "node:fs";
import sharp from "sharp";

const W = 512;
function hash(x, y, seed) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed + 1, 2147483629)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, Px, Py, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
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
const clamp = (v) => Math.max(0, Math.min(255, v));
async function save(name, buf) {
  fs.mkdirSync("public/textures", { recursive: true });
  await sharp(buf, { raw: { width: W, height: W, channels: 3 } }).jpeg({ quality: 80 }).toFile(`public/textures/${name}.jpg`);
}

// --- perkamen ---
{
  const buf = Buffer.alloc(W * W * 3);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x, y, 3, 6, 11), b = fbm(x, y, 2, 3, 91), f = fbm(x, y, 64, 2, 5, 1, 1);
    let k = 0.72 + 0.4 * n;
    if (b > 0.58) k *= 1 - (b - 0.58) * 0.9;
    k -= (f - 0.5) * 0.12;
    const i = (y * W + x) * 3;
    buf[i] = clamp(226 * k); buf[i + 1] = clamp(201 * k); buf[i + 2] = clamp(152 * k);
  }
  await save("parchment", buf);
}
// --- kayu ek gelap ---
{
  const buf = Buffer.alloc(W * W * 3);
  const planks = 4, ph = W / planks;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const pi = Math.floor(y / ph), v = (y % ph) / ph;
    const warp = fbm(x, y, 5, 4, 21 + pi * 3);
    const ring = 0.5 + 0.5 * Math.sin(((y / W) * 36 + warp * 11 + pi * 5) * Math.PI);
    const fine = fbm(x, y, 8, 3, 33 + pi, 1, 40);
    const tone = 0.55 + 0.25 * ring + 0.3 * (fine - 0.5) + 0.08 * (hash(pi, 7, 3) - 0.5);
    let k = tone;
    if (v < 0.025 || v > 0.985) k *= 0.3;
    const nx = (x + pi * 97) % 256;
    if (v > 0.45 && v < 0.55 && (nx < 5 || nx > 251)) k *= 0.35;
    const i = (y * W + x) * 3;
    buf[i] = clamp(112 * k); buf[i + 1] = clamp(72 * k); buf[i + 2] = clamp(42 * k);
  }
  await save("wood", buf);
}
// --- kulit berpola emas ---
{
  const G = 26;
  const pts = [];
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) pts.push([gx + hash(gx, gy, 1), gy + hash(gx, gy, 2)]);
  const hgt = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const fx = (x / W) * G, fy = (y / W) * G;
    const cx = Math.floor(fx), cy = Math.floor(fy);
    let d1 = 9;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = (((cx + ox) % G) + G) % G, gy = (((cy + oy) % G) + G) % G;
      const px = gx + hash(gx, gy, 1), py = gy + hash(gx, gy, 2);
      let ddx = px + (cx + ox - gx) - fx, ddy = py + (cy + oy - gy) - fy;
      d1 = Math.min(d1, Math.hypot(ddx, ddy));
    }
    hgt[y * W + x] = 1 - Math.min(1, d1 * 1.25);
  }
  const buf = Buffer.alloc(W * W * 3);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const h = hgt[y * W + x], hx = hgt[y * W + ((x + 1) % W)], hy = hgt[((y + 1) % W) * W + x];
    const light = 1 + (h - hx) * 2.2 + (h - hy) * 2.2;
    let k = (0.55 + 0.45 * h) * light;
    let r = 54 * k, g = 35 * k, b = 23 * k;
    const dm = Math.abs(((x + y) % 128) - 64), dn = Math.abs((((x - y) % 128) + 128) % 128 - 64);
    const line = Math.max(0, 1 - Math.min(dm, dn) / 1.6);
    r += 150 * line * 0.32; g += 112 * line * 0.32; b += 40 * line * 0.32;
    const i = (y * W + x) * 3;
    buf[i] = clamp(r); buf[i + 1] = clamp(g); buf[i + 2] = clamp(b);
  }
  await save("leather", buf);
}

// --- modul sprite + pratinjau ---
const svg = fs.readFileSync("scripts/sprites.svg", "utf8");
const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").trim();
const ids = [...inner.matchAll(/<symbol id="s-([^"]+)"/g)].map((m) => m[1]);
fs.writeFileSync(
  "src/components/sprite-data.ts",
  `// Dihasilkan oleh scripts/build-assets.mjs dari scripts/sprites.svg. Jangan diedit manual.\nexport const SPRITE_NAMES = ${JSON.stringify(ids)};\nexport const SPRITE_SVG = ${JSON.stringify(inner)};\n`,
);
const cols = 8, cell = 110;
const rows = Math.ceil(ids.length / cols);
const uses = ids.map((id, i) => `<rect x="${(i % cols) * cell + 6}" y="${Math.floor(i / cols) * cell + 6}" width="${cell - 12}" height="${cell - 12}" rx="14" fill="#1b150d" stroke="#6b4a1a"/><use href="#s-${id}" x="${(i % cols) * cell + 15}" y="${Math.floor(i / cols) * cell + 15}" width="${cell - 30}" height="${cell - 30}"/>`).join("");
const preview = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cell}" height="${rows * cell}"><rect width="100%" height="100%" fill="#0d0b08"/>${inner}${uses}</svg>`;
await sharp(Buffer.from(preview), { density: 192 }).png().toFile("/tmp/sprite-preview.png");
console.log("sprites:", ids.length, ids.join(","));
