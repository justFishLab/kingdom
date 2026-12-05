import { createAvatar } from "@dicebear/core";
import * as lorelei from "@dicebear/lorelei";
import { PALETTES, type FaceGene } from "@/game/faces";
import type { CrownKind, CultureKey, Emotion, FactionKey } from "@/game/types";

// Generator potret: ilustrasi Lorelei (CC0, Lisa Wischofsky, lewat DiceBear) sebagai dasar wajah dan rambut,
// lalu diperkaya: shading kulit, gradien dan kilau rambut, iris berwarna, pakaian per faksi, mahkota, telinga elf, latar bertekstur.
export const PORTRAIT_VIEWBOX = "100 40 800 960";
export interface PortraitSpec {
  face: FaceGene;
  gender: "L" | "P";
  age: number;
  culture: CultureKey;
  faction: FactionKey;
  emotion: Emotion;
  crown: CrownKind | null;
}

/* ---------- warna ---------- */
const rgb = (h: string): [number, number, number] => {
  const n = parseInt(h.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
};
const shade = (c: string, t: number) => (t < 0 ? mix(c, "#000000", -t) : mix(c, "#ffffff", t));

/* ---------- pemetaan varian ---------- */
const HAIR_M = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 20, 22, 28, 36, 38, 39, 43, 44, 47];
const HAIR_F = [10, 13, 14, 15, 16, 17, 18, 19, 21, 23, 24, 26, 29, 30, 31, 32, 33, 35, 37, 40, 41, 42, 45, 46];
const HAIR_KM = [1, 2, 7, 12, 43, 47];
const HAIR_KF = [15, 19, 14, 23, 40, 26];
const HEAD_M = [3, 1];
const HEAD_F = [1, 4, 2];
const v2 = (n: number) => `variant${String(n).padStart(2, "0")}`;
const pick = <T,>(arr: T[], i: number) => arr[Math.abs(Math.floor(i)) % arr.length];

interface Look {
  eyesF: number[];
  eyesM: number[];
  brows: number[];
  mouth: string[];
  blush: number;
  tear?: boolean;
  sweat?: boolean;
  pale?: boolean;
}
const LOOK: Record<Emotion, Look> = {
  netral: { eyesF: [12, 14, 20, 6], eyesM: [6, 4, 12, 20], brows: [2, 9, 5], mouth: ["happy04", "happy10", "sad09"], blush: 0.18 },
  senang: { eyesF: [19, 17, 18], eyesM: [19, 17, 18], brows: [5, 2], mouth: ["happy06", "happy05", "happy01"], blush: 0.55 },
  marah: { eyesF: [23, 3], eyesM: [23, 3], brows: [13, 11], mouth: ["sad06", "sad05", "sad07"], blush: 0 },
  sedih: { eyesF: [14, 12, 24], eyesM: [14, 12, 24], brows: [12, 8], mouth: ["sad04", "sad01", "sad03"], blush: 0.1, tear: true },
  malu: { eyesF: [4, 12, 20], eyesM: [4, 12, 20], brows: [8, 5], mouth: ["happy13", "happy08", "happy14"], blush: 1 },
  tersipu: { eyesF: [18, 12, 14], eyesM: [18, 12, 14], brows: [5, 2], mouth: ["happy02", "happy01", "happy03"], blush: 0.95 },
  curiga: { eyesF: [3, 15, 23], eyesM: [3, 15, 23], brows: [10, 12], mouth: ["happy15", "happy10", "sad09"], blush: 0 },
  terkejut: { eyesF: [9, 21, 5], eyesM: [9, 21, 5], brows: [1], mouth: ["happy08", "happy17"], blush: 0.1 },
  takut: { eyesF: [9, 21], eyesM: [9, 21], brows: [12, 1], mouth: ["sad07", "sad06"], blush: 0, sweat: true, pale: true },
  tenang: { eyesF: [7, 11, 18], eyesM: [7, 11, 6], brows: [2, 9], mouth: ["happy01", "happy03", "happy04"], blush: 0.12 },
};

const FC: Record<FactionKey, { main: string; trim: string; alt: string }> = {
  bangsawan: { main: "#5a2a8a", trim: "#e2b24a", alt: "#f3ecd8" },
  militer: { main: "#4b5666", trim: "#cfd6e3", alt: "#a52c2c" },
  gereja: { main: "#efe6cf", trim: "#d9a93b", alt: "#7b3d8e" },
  saudagar: { main: "#2e7855", trim: "#e2b24a", alt: "#d9792b" },
  rakyat: { main: "#8c6c46", trim: "#cdb98f", alt: "#5b4630" },
  penyihir: { main: "#2c4a9b", trim: "#a5d3ff", alt: "#1b2c66" },
};

/* ---------- bagian pakaian (koordinat ruang akhir 980) ---------- */
const BUST = "M110 1010 L110 965 C140 895 250 846 372 820 C430 850 480 862 540 862 C605 862 655 846 708 816 C830 842 935 896 965 965 L965 1010 Z";

function ruff(n: number, r: number, fill: string, stroke: string) {
  let s = "";
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = 378 + (702 - 378) * t;
    const y = 826 + 56 * Math.sin(Math.PI * t) - 2;
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>`;
  }
  return s;
}

function clothes(f: FactionKey, gender: "L" | "P", crown: CrownKind | null): string {
  const c = FC[f];
  const base = `<path d="${BUST}" fill="url(#__P__cl)"/><path d="${BUST}" fill="url(#__P__wv)" opacity=".5"/><path d="${BUST}" fill="url(#__P__cs)"/>`;
  let d = "";
  switch (f) {
    case "bangsawan":
      d += `<path d="M372 822 L452 982 L338 1010 L236 1010 Z M708 818 L630 982 L744 1010 L846 1010 Z" fill="${shade(c.main, 0.14)}" stroke="${c.trim}" stroke-width="5" stroke-linejoin="round"/>`;
      d += `<path d="M372 822 L452 982 M708 818 L630 982" stroke="${shade(c.trim, 0.3)}" stroke-width="2" fill="none"/>`;
      d += `<path d="M395 892 Q540 1010 685 886" fill="none" stroke="url(#__P__gd)" stroke-width="9" stroke-linecap="round"/>`;
      d += `<circle cx="540" cy="984" r="22" fill="url(#__P__gm)" stroke="url(#__P__gd)" stroke-width="6"/><circle cx="532" cy="976" r="6" fill="#fff" opacity=".7"/>`;
      d += ruff(13, 17, c.alt, shade(c.alt, -0.35));
      d += `<path d="M520 884 q20 12 40 0" fill="none" stroke="${shade(c.alt, -0.3)}" stroke-width="2"/>`;
      break;
    case "militer":
      d += `<ellipse cx="236" cy="936" rx="112" ry="60" fill="url(#__P__st)" stroke="#2b3240" stroke-width="5" transform="rotate(-14 236 936)"/><ellipse cx="846" cy="934" rx="112" ry="60" fill="url(#__P__st)" stroke="#2b3240" stroke-width="5" transform="rotate(14 846 934)"/>`;
      d += `<path d="M150 925 Q236 880 330 912 M750 912 Q846 880 930 925" fill="none" stroke="#fff" stroke-width="5" opacity=".35"/>`;
      for (const [x, y] of [[170, 950], [236, 975], [302, 950], [780, 950], [846, 975], [912, 950]]) d += `<circle cx="${x}" cy="${y}" r="7" fill="#e8ecf4" stroke="#2b3240" stroke-width="2"/>`;
      d += `<path d="M380 812 Q540 884 700 808 L716 860 Q540 944 364 858 Z" fill="url(#__P__st)" stroke="#2b3240" stroke-width="5" stroke-linejoin="round"/><path d="M400 828 Q540 896 684 824" fill="none" stroke="#fff" stroke-width="4" opacity=".45"/>`;
      d += `<path d="M540 880 L510 1010 L570 1010 Z" fill="${c.alt}" stroke="${shade(c.alt, -0.4)}" stroke-width="3"/>`;
      break;
    case "gereja":
      d += `<path d="M372 822 Q540 902 708 818 L708 850 Q540 934 372 852 Z" fill="${shade(c.main, 0.12)}" stroke="${shade(c.main, -0.3)}" stroke-width="3"/>`;
      d += `<path d="M498 862 L470 1010 L534 1010 L538 872 Z M582 862 L610 1010 L546 1010 L542 872 Z" fill="${c.alt}" stroke="${c.trim}" stroke-width="5"/>`;
      d += `<path d="M476 990 H528 M552 990 H604" stroke="${c.trim}" stroke-width="8" stroke-dasharray="3 5"/><path d="M486 940 q12 -10 24 0 q-12 10 -24 0 M570 940 q12 -10 24 0 q-12 10 -24 0" fill="none" stroke="${c.trim}" stroke-width="3"/>`;
      d += `<path d="M528 902 h24 v52 h-24z M510 918 h60 v22 h-60z" fill="url(#__P__gd)" stroke="#7a5a14" stroke-width="3" transform="translate(0 6)"/>`;
      break;
    case "saudagar":
      d += `<path d="M372 822 L540 1000 L708 818 L708 852 L540 1010 L372 852 Z" fill="#f2ead6"/><path d="M372 822 L520 1000 L420 1010 L250 1010 Z M708 818 L560 1000 L660 1010 L830 1010 Z" fill="${shade(c.main, 0.08)}" stroke="${shade(c.main, -0.4)}" stroke-width="4"/>`;
      d += `<path d="M390 842 Q540 928 692 836 Q700 872 690 884 Q540 972 392 880 Q382 862 390 842 Z" fill="${c.alt}" stroke="${shade(c.alt, -0.4)}" stroke-width="3"/>`;
      d += `<path d="M258 900 Q420 990 650 1010" stroke="#5a3a1c" stroke-width="22" fill="none" stroke-linecap="round" opacity=".9"/><circle cx="640" cy="990" r="26" fill="url(#__P__gd)" stroke="#7a5a14" stroke-width="4"/>`;
      for (const y of [930, 970]) d += `<circle cx="470" cy="${y}" r="7" fill="url(#__P__gd)"/>`;
      break;
    case "rakyat":
      d += `<path d="M386 826 Q540 912 696 822 L690 876 Q540 950 392 872 Z" fill="${shade(c.main, 0.22)}" stroke="${shade(c.main, -0.35)}" stroke-width="3"/>`;
      d += `<path d="M470 872 L610 908 M610 872 L470 908 M470 908 L610 944 M610 908 L470 944" stroke="#4a3622" stroke-width="3" fill="none"/>`;
      d += `<path d="M300 940 q24 -10 48 0 v34 h-48z" fill="${shade(c.main, -0.15)}" stroke="#4a3622" stroke-width="2.4" stroke-dasharray="6 4"/>`;
      break;
    case "penyihir":
      d += `<path d="M372 818 Q540 878 708 812 L736 870 Q540 940 346 876 Z" fill="${shade(c.alt, 0.08)}" stroke="${c.trim}" stroke-width="3.5"/>`;
      for (const [x, y, s] of [[260, 940, 20], [420, 972, 16], [650, 978, 18], [810, 944, 16], [540, 940, 14]]) d += `<path d="M${x} ${y - s} l${s * 0.3} ${s * 0.7} ${s * 0.7} 0 -${s * 0.55} ${s * 0.45} ${s * 0.22} ${s * 0.75} -${s * 0.67} -${s * 0.45} -${s * 0.67} ${s * 0.45} ${s * 0.22} -${s * 0.75} -${s * 0.55} -${s * 0.45} ${s * 0.7} 0z" fill="${c.trim}" opacity=".85"/>`;
      d += `<path d="M372 826 Q300 890 280 1010 M708 818 Q780 890 800 1010" stroke="${c.trim}" stroke-width="3" fill="none" opacity=".6"/>`;
      break;
  }
  if (crown === "raja" || crown === "ratu") {
    let ermine = `<path d="M140 976 C170 904 272 858 380 834 C432 866 484 880 540 880 C600 880 650 864 702 832 C812 858 912 908 944 976 L944 1010 L140 1010 Z" fill="#f6f1e6" stroke="#cdc3ad" stroke-width="3"/>`;
    ermine += `<path d="M380 834 Q540 922 702 832" fill="none" stroke="#fff" stroke-width="12" opacity=".7"/>`;
    for (const [x, y] of [[190, 962], [250, 920], [320, 888], [420, 900], [660, 900], [760, 888], [830, 922], [890, 962], [300, 990], [780, 990], [220, 996]]) ermine += `<path d="M${x} ${y} l7 20 l7 -20 z" fill="#1b1612"/>`;
    d += ermine;
  }
  return `<g>${base}${d}</g>`;
}

function crownArt(kind: CrownKind): string {
  const G = "url(#__P__gd)";
  switch (kind) {
    case "raja":
      return `<g transform="rotate(-5 510 230)"><path d="M338 300 L330 206 L404 262 L432 168 L482 246 L514 150 L552 240 L598 170 L628 258 L694 202 L692 290 Q514 232 338 300 Z" fill="${G}" stroke="#6b4a10" stroke-width="5" stroke-linejoin="round"/><path d="M338 296 Q514 228 692 286 L690 330 Q514 274 340 338 Z" fill="${G}" stroke="#6b4a10" stroke-width="5" stroke-linejoin="round"/><circle cx="514" cy="150" r="13" fill="#d8404a" stroke="#fff" stroke-width="2"/><circle cx="432" cy="168" r="10" fill="#4fa6ff" stroke="#fff" stroke-width="2"/><circle cx="598" cy="170" r="10" fill="#4fa6ff" stroke="#fff" stroke-width="2"/><circle cx="330" cy="206" r="9" fill="#fff"/><circle cx="694" cy="202" r="9" fill="#fff"/><circle cx="440" cy="296" r="9" fill="#d8404a"/><circle cx="514" cy="282" r="11" fill="#4fa6ff"/><circle cx="590" cy="290" r="9" fill="#d8404a"/><path d="M360 318 Q514 260 670 312" fill="none" stroke="#fff" stroke-width="4" opacity=".5"/></g>`;
    case "ratu":
      return `<g transform="rotate(-5 510 230)"><path d="M340 306 Q336 214 392 236 Q412 168 454 222 Q482 140 514 214 Q548 140 574 222 Q620 168 636 236 Q692 214 692 296 Q514 238 340 306 Z" fill="${G}" stroke="#6b4a10" stroke-width="5" stroke-linejoin="round"/><path d="M340 302 Q514 234 692 292 L690 332 Q514 278 342 340 Z" fill="${G}" stroke="#6b4a10" stroke-width="5" stroke-linejoin="round"/><circle cx="514" cy="206" r="14" fill="#c04aff" stroke="#fff" stroke-width="2"/><circle cx="454" cy="214" r="10" fill="#fff"/><circle cx="574" cy="214" r="10" fill="#fff"/><circle cx="392" cy="236" r="9" fill="#ff7a9a"/><circle cx="636" cy="236" r="9" fill="#ff7a9a"/><circle cx="514" cy="286" r="12" fill="#ff7a9a"/><path d="M366 318 Q514 262 668 312" fill="none" stroke="#fff" stroke-width="4" opacity=".5"/></g>`;
    case "tiara":
      return `<g transform="rotate(-5 510 230)"><path d="M356 316 Q514 190 676 304" fill="none" stroke="#6b4a10" stroke-width="22" stroke-linecap="round"/><path d="M356 316 Q514 190 676 304" fill="none" stroke="${G}" stroke-width="14" stroke-linecap="round"/><path d="M470 232 L514 168 L556 232 Q514 214 470 232 Z" fill="${G}" stroke="#6b4a10" stroke-width="4"/><circle cx="514" cy="200" r="13" fill="#4fa6ff" stroke="#fff" stroke-width="3"/>${[404, 452, 580, 628].map((x) => `<circle cx="${x}" cy="${x < 500 ? 262 - (x - 404) * 0.3 : 238 + (x - 580) * 0.5}" r="6" fill="#fff" stroke="#bda6a6" stroke-width="1.5"/>`).join("")}</g>`;
    case "lingkar":
      return `<g transform="rotate(-5 510 230)"><path d="M352 318 Q514 214 680 306" fill="none" stroke="#6b4a10" stroke-width="13" stroke-linecap="round"/><path d="M352 318 Q514 214 680 306" fill="none" stroke="${G}" stroke-width="7" stroke-linecap="round"/><circle cx="514" cy="240" r="11" fill="#ff5a6a" stroke="#fff" stroke-width="2.5"/></g>`;
    default:
      return "";
  }
}

const cache = new Map<string, string>();

/** Mengembalikan markup <svg> dengan penanda __P__ pada setiap id (diganti dengan awalan unik saat dirender). */
export function portraitMarkup(spec: PortraitSpec): string {
  const key = JSON.stringify(spec);
  const hit = cache.get(key);
  if (hit) return hit;
  const out = build(spec);
  if (cache.size > 400) cache.clear();
  cache.set(key, out);
  return out;
}

function build(spec: PortraitSpec): string {
  const { face, gender, age, culture, faction, emotion, crown } = spec;
  const P = PALETTES[culture];
  const female = gender === "P";
  const child = age < 13;
  const look = LOOK[emotion];
  const skin = P.skin[face.skin % P.skin.length];
  let hair = P.hair[face.hair % P.hair.length];
  if (age >= 46) hair = mix(hair, "#d9d9e0", Math.min(0.85, (age - 44) / 28));
  const eyeC = P.eye[face.eye % P.eye.length];

  const used = new Set<string>(["000000", "ffffff"]);
  const take = (c: string) => {
    let n = parseInt(c.replace("#", ""), 16);
    while (used.has(n.toString(16).padStart(6, "0"))) n = (n + 1) & 0xffffff;
    const h = n.toString(16).padStart(6, "0");
    used.add(h);
    return h;
  };
  const cSkin = take(skin);
  const cHair = take(hair);
  const cBrow = take(shade(hair, -0.18));
  const cEyes = take(shade(eyeC, -0.5));
  const cNose = take(shade(skin, -0.26));
  const cMouth = take(female ? "#c2475f" : mix(skin, "#b0505a", 0.6));
  const cFreck = take(shade(skin, -0.3));
  const cEar = take("#d4a73a");
  const cGlass = take("#6b4a2a");
  const cFlower = take("#ee7a9a");

  const hv = face.hv ?? face.style * 37;
  const hairV = child ? pick(female ? HAIR_KF : HAIR_KM, hv) : pick(female ? HAIR_F : HAIR_M, hv);
  const headV = pick(female ? HEAD_F : HEAD_M, face.head ?? face.style);
  const eyeV = child ? pick([9, 18, 21, 4], face.ey ?? 0) : pick(female ? look.eyesF : look.eyesM, face.ey ?? face.eyeShape);
  const browV = pick(look.brows, face.brow);
  const mouthV = pick(look.mouth, face.mouth);
  const beard = !female && !child && age >= 22 ? (face.beard ?? 0) : 0;
  const tilt = face.tilt ?? 0;
  const pin = face.pin ?? 0;
  const opts = {
    seed: "r",
    skinColor: [cSkin],
    hairColor: [cHair],
    eyebrowsColor: [cBrow],
    eyesColor: [cEyes],
    noseColor: [cNose],
    mouthColor: [cMouth],
    frecklesColor: [cFreck],
    earringsColor: [cEar],
    glassesColor: [cGlass],
    hairAccessoriesColor: [cFlower],
    head: [v2(headV)],
    hair: [v2(hairV)],
    eyes: [v2(eyeV)],
    eyebrows: [v2(browV)],
    mouth: [mouthV],
    nose: [v2((face.nose ?? 0) + 1)],
    beard: [v2(beard || 1)],
    beardProbability: beard ? 100 : 0,
    glasses: [v2(((face.eyeShape ?? 0) % 5) + 1)],
    glassesProbability: face.acc === 1 && !child ? 100 : 0,
    earrings: [v2(((face.brow ?? 0) % 3) + 1)],
    earringsProbability: face.acc === 2 && !child ? 100 : 0,
    freckles: ["variant01"],
    frecklesProbability: face.mark === 2 || child ? 100 : 0,
    hairAccessories: ["flowers"],
    hairAccessoriesProbability: crown === "kuntum" && female ? 100 : 0,
  };
  const raw = createAvatar(lorelei, opts as never).toString();
  const groups = [...raw.matchAll(/<g transform="translate\(10 -60\)">([\s\S]*?)<\/g>/g)].map((m) => m[1]);
  const main = groups[0] ?? "";
  const extra = groups[1] ?? "";
  const els = [...main.matchAll(/<(path|circle|ellipse|rect)\b([^>]*?)\/>/g)].map((m) => ({
    tag: m[1],
    attrs: m[2],
    fill: (m[2].match(/fill="(#[0-9a-fA-F]+)"/)?.[1] ?? "").toLowerCase(),
    d: m[2].match(/\bd="([^"]*)"/)?.[1] ?? "",
  }));
  const skinIdx = els.findIndex((e) => e.fill === `#${cSkin}`);
  const skinD = els[skinIdx]?.d ?? "";
  const lastHair = els.map((e, i) => (e.fill === `#${cHair}` ? i : -1)).filter((i) => i >= 0).pop() ?? -1;
  const detailIdx = els.findIndex((e, i) => i > skinIdx && e.fill === "#000");

  const sk = (t: number) => shade(skin, t);
  const ov = (s: string) => `<g transform="translate(-10 60)">${s}</g>`;
  const fcol = FC[faction];

  const defs = `<defs>
<radialGradient id="__P__aura" cx=".5" cy=".5" r=".5"><stop offset=".45" stop-color="#ffd97a" stop-opacity=".38"/><stop offset="1" stop-color="#ffd97a" stop-opacity="0"/></radialGradient><radialGradient id="__P__bg" cx=".42" cy=".34" r=".9"><stop offset="0" stop-color="${shade(fcol.main, 0.1)}"/><stop offset=".55" stop-color="${shade(fcol.main, -0.55)}"/><stop offset="1" stop-color="${shade(fcol.main, -0.88)}"/></radialGradient>
<radialGradient id="__P__bl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
<radialGradient id="__P__sk" gradientUnits="userSpaceOnUse" cx="470" cy="420" r="430"><stop offset="0" stop-color="${sk(0.1)}"/><stop offset=".6" stop-color="${skin}"/><stop offset="1" stop-color="${sk(-0.16)}"/></radialGradient>
<linearGradient id="__P__hr" gradientUnits="userSpaceOnUse" x1="260" y1="140" x2="720" y2="900"><stop offset="0" stop-color="${shade(hair, 0.3)}"/><stop offset=".5" stop-color="${hair}"/><stop offset="1" stop-color="${shade(hair, -0.4)}"/></linearGradient>
<radialGradient id="__P__ey" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="${shade(eyeC, 0.25)}"/><stop offset=".55" stop-color="${shade(eyeC, -0.28)}"/><stop offset="1" stop-color="${shade(eyeC, -0.7)}"/></radialGradient>
<radialGradient id="__P__sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2a0f10" stop-opacity=".42"/><stop offset="1" stop-color="#2a0f10" stop-opacity="0"/></radialGradient>
<radialGradient id="__P__bs" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff6f8f" stop-opacity=".85"/><stop offset="1" stop-color="#ff6f8f" stop-opacity="0"/></radialGradient>
<radialGradient id="__P__hl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="__P__cl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(fcol.main, 0.2)}"/><stop offset=".5" stop-color="${fcol.main}"/><stop offset="1" stop-color="${shade(fcol.main, -0.42)}"/></linearGradient>
<linearGradient id="__P__cs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
<linearGradient id="__P__gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset=".5" stop-color="#e2a93c"/><stop offset="1" stop-color="#8d5b14"/></linearGradient>
<radialGradient id="__P__gm" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d8"/><stop offset=".5" stop-color="#d8404a"/><stop offset="1" stop-color="#6e1020"/></radialGradient>
<linearGradient id="__P__st" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f7fb"/><stop offset=".45" stop-color="#9aa6b8"/><stop offset="1" stop-color="#4a5565"/></linearGradient>
<pattern id="__P__wv" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0L7 7M7 0L0 7" stroke="#000" stroke-width="1" opacity=".22"/></pattern>
<pattern id="__P__dm" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M32 6 L58 32 L32 58 L6 32Z M32 22 L42 32 L32 42 L22 32Z" fill="none" stroke="${fcol.trim}" stroke-width="1.4" opacity=".1"/></pattern>
<pattern id="__P__sd" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(68)"><path d="M0 4H16" stroke="${shade(hair, 0.4)}" stroke-width="2.4" opacity=".24"/><path d="M0 11H16" stroke="${shade(hair, -0.4)}" stroke-width="2" opacity=".22"/></pattern>
<filter id="__P__gr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0"/></filter>
<clipPath id="__P__sc"><path d="${skinD}"/></clipPath>
${els.map((e, i) => (e.fill === `#${cHair}` ? `<clipPath id="__P__hc${i}"><path d="${e.d}"/></clipPath>` : "")).join("")}
</defs>`;

  /* ---- latar ---- */
  const bokeh = [[250, 250, 56], [760, 210, 40], [220, 560, 34], [790, 520, 62], [680, 800, 30]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? fcol.trim : "#ffe2a8"}" opacity=".07"/>`).join("");
  const bg = `${crown ? `<ellipse cx="540" cy="430" rx="330" ry="330" fill="url(#__P__aura)"/>` : ""}<rect x="100" y="40" width="800" height="980" fill="url(#__P__bg)"/><rect x="100" y="40" width="800" height="980" fill="url(#__P__dm)"/><ellipse cx="470" cy="420" rx="360" ry="340" fill="url(#__P__bl)"/>${bokeh}`;
  const hood = faction === "penyihir" ? `<path d="M170 1010 C140 700 230 150 500 140 C770 150 860 700 830 1010 Z" fill="${shade(fcol.main, -0.35)}" stroke="${fcol.trim}" stroke-width="4" opacity=".95"/>` : "";

  /* ---- kilau rambut ---- */
  const arc = (r: number, a0: number, a1: number) => {
    const p = (a: number): [number, number] => [500 + r * Math.cos((a * Math.PI) / 180), 470 + r * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M${x0.toFixed(0)} ${y0.toFixed(0)} A${r} ${r} 0 0 1 ${x1.toFixed(0)} ${y1.toFixed(0)}`;
  };
  const hl = shade(hair, 0.5);
  const sheenShapes = `<rect x="100" y="40" width="800" height="900" fill="url(#__P__sd)"/><path d="${arc(285, -168, -62)}" fill="none" stroke="${hl}" stroke-width="46" stroke-linecap="round" opacity=".12"/><path d="${arc(298, -160, -78)}" fill="none" stroke="${hl}" stroke-width="16" stroke-linecap="round" opacity=".34"/><path d="${arc(250, -150, -92)}" fill="none" stroke="${hl}" stroke-width="9" stroke-linecap="round" opacity=".26"/><path d="${arc(330, -150, -100)}" fill="none" stroke="${hl}" stroke-width="7" stroke-linecap="round" opacity=".22"/>`;

  /* ---- elemen wajah (urutan asli Lorelei) ---- */
  const skinHead = `${child ? "" : ""}`;
  void skinHead;
  let face_ = "";
  els.forEach((e, i) => {
    let a = e.attrs;
    if (e.fill === `#${cSkin}`) a = a.replace(/fill="[^"]*"/, 'fill="url(#__P__sk)"');
    else if (e.fill === `#${cHair}`) a = a.replace(/fill="[^"]*"/, 'fill="url(#__P__hr)"');
    else if (e.fill === `#${cEyes}`) a = a.replace(/fill="[^"]*"/, 'fill="url(#__P__ey)"');
    if (i === lastHair && P.elf) {
      face_ += `<g transform="translate(-10 60)"><path d="M292 520 C250 520 214 470 150 372 C206 396 262 440 308 486 Z" fill="url(#__P__sk)" stroke="#000" stroke-width="9" stroke-linejoin="round"/><path d="M262 494 C230 458 206 424 184 396 C222 412 250 440 280 478Z" fill="${sk(-0.12)}" opacity=".55"/></g>`;
    }
    face_ += `<${e.tag}${a}/>`;
    if (e.fill === `#${cHair}`) face_ += `<g clip-path="url(#__P__hc${i})">${ov(sheenShapes)}</g>`;
    if (i === skinIdx) {
      const shadowChin = `<ellipse cx="560" cy="790" rx="200" ry="70" fill="url(#__P__sh)"/><ellipse cx="520" cy="360" rx="150" ry="70" fill="url(#__P__hl)"/><ellipse cx="640" cy="560" rx="90" ry="190" fill="url(#__P__sh)" opacity=".35"/>`;
      const blushes = look.blush > 0 ? `<ellipse cx="440" cy="598" rx="74" ry="40" fill="url(#__P__bs)" opacity="${(0.65 * look.blush + (child ? 0.25 : 0)).toFixed(2)}"/><ellipse cx="690" cy="592" rx="46" ry="30" fill="url(#__P__bs)" opacity="${(0.55 * look.blush + (child ? 0.2 : 0)).toFixed(2)}"/>` : child ? `<ellipse cx="440" cy="598" rx="74" ry="40" fill="url(#__P__bs)" opacity=".28"/>` : "";
      const pale = look.pale ? `<rect x="250" y="200" width="560" height="760" fill="#fff" opacity=".28"/>` : "";
      const age50 = age >= 50 ? `<path d="M588 556 Q606 600 594 648 M462 566 Q450 604 462 636 M540 346 Q600 336 650 350" fill="none" stroke="${sk(-0.34)}" stroke-width="5" stroke-linecap="round" opacity=".42"/>` : "";
      const marks = face.mark === 1 ? `<circle cx="640" cy="632" r="7" fill="${sk(-0.55)}"/>` : face.mark === 3 ? `<path d="M690 400 L660 548 M668 440 L704 456 M662 490 L698 504" stroke="#a84a4a" stroke-width="7" stroke-linecap="round" opacity=".85"/>` : "";
      const gloss = !child && female && mouthV.startsWith("happy") ? `<ellipse cx="642" cy="646" rx="11" ry="4" fill="#fff" opacity=".26"/><ellipse cx="638" cy="644" rx="4" ry="1.6" fill="#fff" opacity=".5"/>` : "";
      const rim = `<path d="${skinD}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="7"/>`;
      face_ += `<g clip-path="url(#__P__sc)">${ov(shadowChin + blushes + pale + age50 + gloss + rim)}</g>${ov(marks)}`;
    }
    if (i === detailIdx) face_ += ov(clothes(faction, gender, crown));
  });
  face_ = face_.replace(/__P__ey/g, "__P__ey");

  /* ---- emosi: air mata dan keringat ---- */
  const tears = look.tear ? ov(`<path d="M492 532 q-18 40 0 58 q18 -18 0 -58z" fill="#bfe6ff" stroke="#6fb4e8" stroke-width="2.5" opacity=".92"/><path d="M486 556 q-3 14 3 20" stroke="#fff" stroke-width="3" fill="none" opacity=".8"/>`) : "";
  const sweat = look.sweat ? ov(`<path d="M706 330 q-20 38 0 54 q20 -16 0 -54z" fill="#bfe6ff" stroke="#6fb4e8" stroke-width="2.5" opacity=".92"/>`) : "";

  const post = `<rect x="100" y="40" width="800" height="980" filter="url(#__P__gr)" opacity=".1"/>`;
  const vignette = `<rect x="100" y="40" width="800" height="980" fill="url(#__P__vg)"/>`;
  const vg = `<radialGradient id="__P__vg" cx=".48" cy=".42" r=".78"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>`;

  const headScale = child ? `transform="translate(540 800) scale(1.08) translate(-540 -800)"` : "";
  const ornament = pin && !crown ? ov(pin === 1
    ? `<path d="M352 322 Q470 232 640 262" fill="none" stroke="#e8b84a" stroke-width="3.4" opacity=".9"/>${[0, 1, 2, 3, 4].map((i) => `<circle cx="${372 + i * 62}" cy="${312 - i * 12 + (i > 2 ? (i - 2) * 10 : 0)}" r="6" fill="#fff6e0" stroke="#c9a94f" stroke-width="1.6"/>`).join("")}`
    : `<g><circle cx="420" cy="268" r="9" fill="#f2c6d6" stroke="#c98aa6" stroke-width="2"/><circle cx="446" cy="252" r="7" fill="#ffe6ee" stroke="#c98aa6" stroke-width="1.6"/><circle cx="404" cy="244" r="6" fill="#f7d9a8" stroke="#c9a94f" stroke-width="1.6"/><path d="M410 286 q16 -14 34 -6" stroke="#e8b84a" strokeWidth="3" fill="none"/></g>`) : "";
  const body = `<g ${headScale}><g transform="translate(10 -60) rotate(${tilt} 540 560)">${face_}${ornament}${tears}${sweat}${extra}</g></g>`;
  const crownEl = crown ? `<g ${headScale}><g transform="rotate(${tilt} 540 560)">${crownArt(crown === "kuntum" && !female ? "lingkar" : crown)}</g></g>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${PORTRAIT_VIEWBOX}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">${defs.replace("</defs>", `${vg}</defs>`)}${bg}${hood}${body}${crownEl}${post}${vignette}</svg>`;
}
