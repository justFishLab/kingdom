import type { CultureKey } from "./types";
import type { Rng } from "./util";

// Gen wajah: bilangan bulat yang dipetakan ke palet warna dan varian ilustrasi Lorelei (CC0, Lisa Wischofsky) oleh components/face-art.ts.
export interface FaceGene {
  skin: number;
  hair: number;
  eye: number;
  style: number;
  eyeShape: number;
  brow: number;
  mouth: number;
  mark: number; // 0 tidak ada, 1 tahi lalat, 2 bintik, 3 bekas luka
  acc: number; // 0 tidak ada, 1 kacamata, 2 anting
  hv?: number; // varian rambut mentah
  ey?: number; // varian mata
  nose?: number;
  head?: number;
  beard?: number; // 0 tidak ada, 1-2 jenis janggut
  tilt?: number; // kemiringan kepala (derajat)
  pin?: number; // 0 tidak ada, 1-2 ornamen rambut
}

export interface Palette {
  skin: string[];
  hair: string[];
  eye: string[];
  elf: boolean;
}

export const PALETTES: Record<CultureKey, Palette> = {
  aurelian: {
    elf: false,
    skin: ["#fbe3d0", "#f6d3b8", "#efc2a1", "#e6b48f", "#f9dcc6"],
    hair: ["#e3b85c", "#c8923c", "#7a4a2a", "#e7dfc8", "#9a3f22", "#2e2118"],
    eye: ["#4f86d6", "#3f9d6b", "#d79b2d", "#8b62d4", "#7b93b0"],
  },
  ravenholt: {
    elf: false,
    skin: ["#f5e6e0", "#f0d9d0", "#ead0c4", "#e5c6b6", "#f8ece6"],
    hair: ["#1c1a22", "#8d8f99", "#5c6270", "#6a1f2b", "#c9ccd6", "#2a2a34"],
    eye: ["#5b7fa6", "#b8323f", "#8c93a0", "#9fd3e6", "#4a6078"],
  },
  silvermere: {
    elf: true,
    skin: ["#f4efe8", "#ece6e2", "#e8ddd8", "#f7f0ee", "#e4dad8"],
    hair: ["#dfe6f2", "#9ad9c1", "#b9a4e8", "#f3f4fb", "#a7d98a", "#7fb8e0"],
    eye: ["#3fc28a", "#46c2d6", "#9a6be8", "#e0c14a", "#7bd8b4"],
  },
  emberfall: {
    elf: false,
    skin: ["#d9a67a", "#c98f63", "#b97a50", "#a8683f", "#e0b58e"],
    hair: ["#14110f", "#b3202a", "#b8561e", "#e8742a", "#3a2417", "#6b1a14"],
    eye: ["#e8b020", "#d98324", "#d03a2a", "#6a3b20", "#c9962b"],
  },
  tidehaven: {
    elf: false,
    skin: ["#f1d5c0", "#e6c3a8", "#dbb496", "#cfa488", "#f5dfcc"],
    hair: ["#1f4f9a", "#1fa8a6", "#86d6c9", "#172b52", "#e2eef2", "#3b8fd0"],
    eye: ["#29c4d8", "#2e63c9", "#1fa88f", "#a9bdc9", "#4aa3e0"],
  },
  thornwood: {
    elf: false,
    skin: ["#efe2dc", "#e6d4cc", "#dcc5ba", "#d3b9ae", "#f2e8e3"],
    hair: ["#231a33", "#5b2a78", "#3a2a5c", "#a8487a", "#bfb2d9", "#12101a"],
    eye: ["#8b4fe0", "#c2409a", "#4fc28a", "#e5b940", "#6a5acd"],
  },
  dawnbringer: {
    elf: false,
    skin: ["#fbe9dc", "#f7dfcf", "#f2d3c0", "#eccab6", "#fdf0e6"],
    hair: ["#f4f1e6", "#f0d98a", "#e9c55e", "#e6b5a0", "#b88a5a", "#fff8e0"],
    eye: ["#5aa4e6", "#e8c04c", "#e07c9a", "#9fb0c4", "#7ac8c0"],
  },
};

const STYLE_M = [0, 3, 4, 5];
const STYLE_F = [1, 2, 3, 6, 7];

export function rollFace(rng: Rng, culture: CultureKey, gender: "L" | "P", parents: (FaceGene | undefined)[] = []): FaceGene {
  const P = PALETTES[culture];
  const par = parents.filter((x): x is FaceGene => !!x);
  const inh = (key: "skin" | "hair" | "eye", len: number) => (par.length && rng.chance(0.7) ? par[rng.int(0, par.length - 1)][key] % len : rng.int(0, len - 1));
  return {
    skin: inh("skin", P.skin.length),
    hair: inh("hair", P.hair.length),
    eye: inh("eye", P.eye.length),
    style: rng.pick(gender === "L" ? STYLE_M : STYLE_F),
    eyeShape: par.length && rng.chance(0.5) ? par[rng.int(0, par.length - 1)].eyeShape : rng.int(0, 3),
    brow: rng.int(0, 2),
    mouth: rng.int(0, 2),
    mark: rng.chance(0.2) ? rng.int(1, 3) : 0,
    acc: rng.chance(0.14) ? rng.int(1, 2) : 0,
    hv: rng.int(0, 999),
    ey: rng.int(0, 999),
    nose: rng.int(0, 5),
    head: rng.int(0, 999),
    beard: gender === "L" && rng.chance(0.42) ? rng.int(1, 2) : 0,
    tilt: rng.int(-5, 5),
    pin: rng.chance(0.32) ? rng.int(1, 2) : 0,
  };
}
