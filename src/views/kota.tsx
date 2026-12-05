"use client";

import { useMemo, useState } from "react";
import Link from "@/components/glink";
import { ActBtn } from "@/components/client";
import { Icon } from "@/components/icon";
import { ZoomBar, usePanZoom } from "@/components/panzoom";
import { Badge, Card, Empty, Note, PageHeader, Stat } from "@/components/ui";
import { fortMax, getPlayer, headcount, militaryPower } from "@/game/calc";
import { BUILDINGS, SEASONS } from "@/game/data";
import type { BuildingKey } from "@/game/types";
import { makeRng } from "@/game/util";
import { useGameState } from "@/lib/game-store";

const VB = { w: 1200, h: 760 };
const hourOf = (turn: number) => (turn * 2) % 24;
const phase = (h: number): "malam" | "subuh" | "siang" | "senja" => (h >= 19 || h < 5 ? "malam" : h < 7 ? "subuh" : h < 17 ? "siang" : "senja");
const SKY: Record<string, [string, string, string]> = {
  malam: ["#060a1c", "#0d1734", "#1a2547"],
  subuh: ["#2c2350", "#a45a66", "#f0b878"],
  siang: ["#3f7fc4", "#8bbde6", "#cfe4f2"],
  senja: ["#3a2450", "#c25f43", "#f2a45a"],
};

interface Spot {
  key: string;
  label: string;
  icon: string;
  x: number;
  y: number;
  w: number;
  h: number;
  level: number;
  effect: string;
  href: string;
}

function useSpots(s: ReturnType<typeof useGameState>): Spot[] {
  const P = getPlayer(s);
  const b = P.buildings;
  const lvl = (k: BuildingKey) => b[k];
  const houseSpots = [[390, 470], [455, 545], [520, 645], [585, 665], [660, 640], [745, 585], [790, 500], [350, 640], [880, 545], [475, 620]];
  const houses = Math.min(10, 3 + lvl("rumah") * 2);
  const spots: Spot[] = [
    { key: "istana", label: "Istana & Benteng", icon: "f-bangsawan", x: 210, y: 315, w: 190, h: 165, level: lvl("istana"), effect: BUILDINGS.istana.effect, href: "/pembangunan" },
    { key: "kuil", label: "Kuil", icon: "b-kuil", x: 575, y: 335, w: 90, h: 80, level: lvl("kuil"), effect: BUILDINGS.kuil.effect, href: "/pembangunan" },
    { key: "sekolah", label: "Sekolah Istana", icon: "b-sekolah", x: 700, y: 340, w: 85, h: 70, level: lvl("sekolah"), effect: BUILDINGS.sekolah.effect, href: "/pembangunan" },
    { key: "perpustakaan", label: "Perpustakaan", icon: "b-perpus", x: 810, y: 345, w: 85, h: 65, level: lvl("perpustakaan"), effect: BUILDINGS.perpustakaan.effect, href: "/pembangunan" },
    { key: "guildHall", label: "Aula Guild", icon: "b-guild", x: 430, y: 445, w: 95, h: 80, level: lvl("guildHall"), effect: BUILDINGS.guildHall.effect, href: "/guild" },
    { key: "pasar", label: "Pasar", icon: "b-pasar", x: 545, y: 495, w: 130, h: 90, level: lvl("pasar"), effect: BUILDINGS.pasar.effect, href: "/pasar" },
    { key: "barak", label: "Barak", icon: "b-barak", x: 300, y: 560, w: 110, h: 80, level: lvl("barak"), effect: BUILDINGS.barak.effect, href: "/militer" },
    { key: "istal", label: "Istal", icon: "u-kavaleri", x: 855, y: 420, w: 100, h: 75, level: lvl("istal"), effect: BUILDINGS.istal.effect, href: "/pembangunan" },
    { key: "bengkel", label: "Bengkel Pengepungan", icon: "u-pengepung", x: 860, y: 565, w: 105, h: 80, level: lvl("bengkel"), effect: BUILDINGS.bengkel.effect, href: "/pembangunan" },
    { key: "menara", label: "Menara Sihir", icon: "f-penyihir", x: 205, y: 545, w: 70, h: 110, level: lvl("menara"), effect: BUILDINGS.menara.effect, href: "/pembangunan" },
    { key: "intel", label: "Menara Pengawas", icon: "b-intel", x: 960, y: 335, w: 55, h: 90, level: lvl("intel"), effect: BUILDINGS.intel.effect, href: "/intelijen" },
    { key: "monumen", label: "Monumen Agung", icon: "b-monumen", x: 700, y: 615, w: 75, h: 90, level: lvl("monumen"), effect: BUILDINGS.monumen.effect, href: "/pembangunan" },
    { key: "balaiObat", label: "Balai Pengobatan", icon: "b-obat", x: 480, y: 345, w: 80, h: 65, level: lvl("balaiObat"), effect: BUILDINGS.balaiObat.effect, href: "/rumah" },
  ];
  houseSpots.slice(0, houses).forEach(([x, y], i) => {
    spots.push({ key: `rumah${i}`, label: `Kampung ${i + 1}`, icon: "b-rumah", x, y, w: 62, h: 55, level: 1, effect: BUILDINGS.rumah.effect, href: "/pembangunan" });
  });
  for (let i = 0; i < Math.min(6, 2 + lvl("ladang")); i++) {
    spots.push({ key: `ladang${i}`, label: `Ladang ${i + 1}`, icon: "res-pangan", x: 330 + i * 112, y: 712, w: 104, h: 42, level: 1, effect: BUILDINGS.ladang.effect, href: "/pembangunan" });
  }
  for (let i = 0; i < Math.min(5, 2 + lvl("hutan")); i++) {
    spots.push({ key: `hutan${i}`, label: "Hutan Kerajaan", icon: "trees", x: 1055 + (i % 2) * 62, y: 300 + Math.floor(i / 2) * 74, w: 58, h: 66, level: 1, effect: BUILDINGS.hutan.effect, href: "/pembangunan" });
  }
  if (lvl("tambangBatu") > 0) spots.push({ key: "tambangBatu", label: "Tambang Batu", icon: "res-batu", x: 1075, y: 530, w: 95, h: 80, level: lvl("tambangBatu"), effect: BUILDINGS.tambangBatu.effect, href: "/pembangunan" });
  if (lvl("tambangBesi") > 0) spots.push({ key: "tambangBesi", label: "Tambang Besi", icon: "res-besi", x: 1075, y: 630, w: 95, h: 80, level: lvl("tambangBesi"), effect: BUILDINGS.tambangBesi.effect, href: "/pembangunan" });
  return spots;
}

/* ---------- figur warga berjalan ---------- */
function Fig({ robe, hair, skin, crown, still }: { robe: string; hair: string; skin: string; crown?: boolean; still?: boolean }) {
  return (
    <g>
      <ellipse cx="0" cy="0" rx="9" ry="3" fill="#000" opacity=".32" />
      <g className="fig-bob">
        <rect className={still ? "" : "fig-legA"} x="-4.4" y="-15" width="3.8" height="15" rx="1.8" fill="#2c241c" />
        <rect className={still ? "" : "fig-legB"} x="0.6" y="-15" width="3.8" height="15" rx="1.8" fill="#3a312a" />
        <rect className={still ? "" : "fig-armA"} x="-9.6" y="-30.5" width="3.2" height="12.5" rx="1.6" fill={robe} />
        <rect className={still ? "" : "fig-armB"} x="6.4" y="-30.5" width="3.2" height="12.5" rx="1.6" fill={robe} />
        <path d="M-8.4 -31 Q0 -35.5 8.4 -31 L6.2 -13 Q0 -9.5 -6.2 -13 Z" fill={robe} stroke="#00000055" strokeWidth="1" />
        <circle cx="0" cy="-38" r="7.6" fill={skin} stroke="#00000044" strokeWidth="1" />
        <path d="M-7.9 -37 C-8.2 -46 -4.4 -50.5 0 -50.5 C4.4 -50.5 8.2 -46 7.9 -37 C6.2 -42.5 3.2 -44.4 0 -44.4 C-3.2 -44.4 -6.2 -42.5 -7.9 -37 Z" fill={hair} />
        {crown && <path d="M-6.4 -45 L-6.4 -51 L-3 -48 L0 -53.5 L3 -48 L6.4 -51 L6.4 -45 Z" fill="#f0c050" stroke="#7a5a14" strokeWidth="1" />}
      </g>
    </g>
  );
}

const ROUTES = [
  "M180 640 C320 672 460 664 600 640 C740 616 860 640 980 660",
  "M600 745 L600 566",
  "M600 566 C520 545 430 505 335 462",
  "M600 566 C700 548 800 520 900 496",
  "M262 452 C238 540 286 622 388 668",
  "M908 496 C938 576 866 656 762 682",
  "M470 470 C560 452 660 462 760 486",
  "M240 560 C320 545 400 520 460 492",
];

export function KotaPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const spots = useSpots(s);
  const [pz, attachMap] = usePanZoom(VB.w, VB.h, 0.55, 3.4);
  const [sel, setSel] = useState<Spot | null>(null);
  const [hover, setHover] = useState<Spot | null>(null);
  const [showNames, setShowNames] = useState(true);
  const hour = hourOf(s.turn);
  const ph = phase(hour);
  const night = ph === "malam";
  const season = SEASONS[Math.floor((s.turn % 12) / 3)];
  const sky = SKY[ph];
  const fieldTint = season === "Musim Dingin" ? "#dfe6ef" : season === "Musim Gugur" ? "#c9a24a" : "#7fae52";

  const walkers = useMemo(() => {
    const rng = makeRng({ seed: P.id * 977 + 5 });
    const court = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.status === "aktif" && n.age >= 16).slice(0, 7);
    const robes = ["#7a2f4a", "#2f5a7a", "#5a6a2f", "#7a5a2f", "#4a3a7a", "#7a3a2f", "#2f6a5a"];
    const skins = ["#f3d3b8", "#e6b48f", "#c98f63", "#f9dcc6"];
    const hairs = ["#2e2118", "#7a4a2a", "#e3b85c", "#1c1a22", "#c9ccd6", "#9a3f22"];
    const out: { name: string; robe: string; hair: string; skin: string; crown: boolean; route: number; dur: number; delay: number }[] = [];
    court.forEach((n, i) => {
      const isRuler = n.id === P.rulerId;
      out.push({
        name: `${n.name}${isRuler ? (n.gender === "L" ? " (Raja)" : " (Ratu)") : n.office ? " pejabat" : ""}`,
        robe: isRuler ? "#6b1f3d" : robes[i % robes.length],
        hair: hairs[i % hairs.length], skin: skins[i % skins.length], crown: isRuler || !!n.consort,
        route: i % ROUTES.length, dur: rng.range(22, 44), delay: rng.range(0, 40),
      });
    });
    const names = ["Tukang roti", "Pedagang rempah", "Petani", "Pengrajin", "Pendeta", "Penjaga gerbang", "Anak kecil", "Tukang kayu", "Penjual ikan", "Saudagar kain", "Prajurit", "Biduan"];
    for (let i = 0; i < names.length; i++) {
      out.push({
        name: names[i], robe: robes[(i + 3) % robes.length], hair: hairs[(i + 2) % hairs.length], skin: skins[i % skins.length],
        crown: false, route: (i + 2) % ROUTES.length, dur: rng.range(18, 40), delay: rng.range(0, 40),
      });
    }
    return out;
  }, [s, P.id, P.rulerId]);

  const nightGlow = night ? 1 : ph === "senja" || ph === "subuh" ? 0.55 : 0;

  return (
    <>
      <PageHeader
        title={`Kota ${P.name}`}
        subtitle={`Suasana kota mengikuti bulan permainan: kini ${ph === "malam" ? "malam" : ph === "subuh" ? "subuh" : ph === "senja" ? "senja" : "siang"} hari, ${season}. Seret untuk menggeser, gulir untuk zoom, dan klik bangunan untuk rinciannya.`}
        img="/images/construction.jpg"
        alt="Kota berkembang dengan tembok dan ladang"
        pos="center 60%"
        aside={<ZoomBar pz={pz} extra={<button type="button" className={`btn btn-sm ${showNames ? "btn-gold" : ""}`} onClick={() => setShowNames((v) => !v)}><Icon name="map" size={13} /> Nama</button>} />}
      >
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="chip">Penduduk {P.pop.toLocaleString("id-ID")}</span>
          <span className="chip">Pasukan {headcount(s, P)}</span>
          <span className="chip">Kekuatan {militaryPower(s, P).toLocaleString("id-ID")}</span>
          <span className="chip">Benteng {P.fortHp}/{fortMax(P)}</span>
        </div>
      </PageHeader>

      <Card title="Peta Kota" icon="b-rumah" right={<Badge tone={night ? "blue" : "gold"}>{ph === "malam" ? "Malam" : ph === "subuh" ? "Subuh" : ph === "senja" ? "Senja" : "Siang"}</Badge>}>
        <div className="overflow-hidden rounded-lg border border-amber-900/50">
          <svg
            ref={attachMap}
            viewBox={`0 0 ${VB.w} ${VB.h}`}
            className="w-full cursor-grab active:cursor-grabbing select-none"
            style={{ touchAction: "none" }}
            {...pz.handlers}
          >
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={sky[0]} /><stop offset="0.6" stopColor={sky[1]} /><stop offset="1" stopColor={sky[2]} />
              </linearGradient>
              <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={season === "Musim Dingin" ? "#b9c7d6" : "#5d8a3f"} /><stop offset="1" stopColor={season === "Musim Dingin" ? "#dbe4ec" : "#3f6a2c"} />
              </linearGradient>
              <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#3f7fb8" /><stop offset="1" stopColor="#1f4a7a" />
              </linearGradient>
              <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#a4552f" /><stop offset="1" stopColor="#6d3018" />
              </linearGradient>
              <linearGradient id="stone" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#cfc6b2" /><stop offset="1" stopColor="#8d8474" />
              </linearGradient>
              <linearGradient id="gold2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff0b0" /><stop offset="1" stopColor="#b9801f" />
              </linearGradient>
              <radialGradient id="lamp"><stop offset="0" stopColor="#ffdf9a" stopOpacity=".95" /><stop offset="1" stopColor="#ffdf9a" stopOpacity="0" /></radialGradient>
              <filter id="soft"><feGaussianBlur stdDeviation="3" /></filter>
            </defs>

            <g transform={`translate(${pz.pan.x} ${pz.pan.y}) scale(${pz.zoom})`}>
              {/* langit */}
              <rect x="-200" y="-100" width={VB.w + 400} height="420" fill="url(#sky)" />
              {night && Array.from({ length: 26 }).map((_, i) => <circle key={i} cx={40 + ((i * 137) % 1160)} cy={20 + ((i * 71) % 200)} r={i % 5 === 0 ? 1.8 : 1} fill="#fff" opacity={0.5 + ((i * 13) % 5) / 8} className="star" />)}
              <circle cx={ph === "senja" ? 240 : 960} cy={ph === "malam" ? 90 : 130} r={ph === "malam" ? 26 : 34} fill={ph === "malam" ? "#e8ecf5" : "#fff3c4"} opacity={ph === "malam" ? 0.9 : 1} filter="url(#soft)" />
              {ph !== "malam" && <circle cx={ph === "senja" ? 240 : 960} cy="130" r="60" fill="#ffe9a8" opacity=".25" />}
              {/* awan berjalan */}
              {[0, 1, 2].map((i) => (
                <g key={i} className="cloud" style={{ animationDuration: `${70 + i * 30}s`, animationDelay: `${-i * 40}s` }} opacity={night ? 0.25 : 0.75}>
                  <ellipse cx="0" cy={70 + i * 46} rx="86" ry="24" fill="#ffffff" opacity=".55" />
                  <ellipse cx="44" cy={64 + i * 46} rx="52" ry="20" fill="#ffffff" opacity=".5" />
                </g>
              ))}
              {/* burung */}
              {[0, 1].map((i) => (
                <g key={i}>
                  <path d="M0 0 q6 -5 12 0 q6 -5 12 0" fill="none" stroke={night ? "#0c1220" : "#2a2a33"} strokeWidth="2.4" strokeLinecap="round">
                    <animateMotion dur={`${26 + i * 9}s`} begin={`${-i * 12}s`} repeatCount="indefinite" path="M-60 120 C300 60 700 190 1260 90" />
                  </path>
                </g>
              ))}
              {/* pegunungan */}
              <path d="M-60 300 L120 168 L250 258 L370 190 L470 268 L610 150 L740 262 L860 196 L1000 272 L1120 190 L1260 300 Z" fill="#3d4a63" />
              <path d="M-60 300 L160 214 L300 286 L430 226 L560 296 L700 210 L840 292 L980 232 L1130 296 L1260 300 Z" fill="#55617a" opacity=".85" />
              <path d="M470 268 L610 150 L660 208 L610 200 Z" fill="#dfe7f2" opacity=".8" />

              {/* tanah */}
              <rect x="-200" y="298" width={VB.w + 400} height="560" fill="url(#grass)" />
              {/* teluk kiri bawah + sungai */}
              <path d="M-200 760 C-40 700 60 640 120 560 C170 494 96 430 130 350 L60 298 L-200 298 Z" fill="url(#water)" />
              <path d="M-140 700 C-20 660 60 610 120 540" fill="none" stroke="#9fd0f5" strokeWidth="3" strokeDasharray="16 22" className="water-flow" opacity=".6" />
              <path d="M120 350 C150 430 96 494 140 552" fill="none" stroke="#9fd0f5" strokeWidth="3" strokeDasharray="16 22" className="water-flow" opacity=".5" />

              {/* jalan */}
              <g stroke="#a08a62" strokeWidth="34" fill="none" strokeLinecap="round" opacity=".95">
                <path d="M600 760 L600 566 C520 545 430 505 335 462" />
                <path d="M600 566 C700 548 800 520 900 496" />
                <path d="M600 640 C740 616 860 640 980 660" />
                <path d="M600 640 C460 664 320 672 180 640" />
                <path d="M900 496 C938 576 866 656 762 682" />
                <path d="M335 462 C238 540 286 622 388 668" />
              </g>
              <g stroke="#7d6a4a" strokeWidth="36" fill="none" strokeLinecap="round" opacity=".25" strokeDasharray="2 26">
                <path d="M600 760 L600 566" />
              </g>
              {/* jembatan sungai */}
              <g>
                <rect x="76" y="524" width="92" height="26" rx="6" fill="#8a6a44" stroke="#4d3620" strokeWidth="3" transform="rotate(-8 122 537)" />
                <path d="M84 520 v34 M112 516 v34 M140 512 v34" stroke="#4d3620" strokeWidth="4" transform="rotate(-8 122 537)" />
              </g>

              {/* tembok kota */}
              <g>
                <path d="M150 366 h860 a26 26 0 0 1 26 26 v308 a26 26 0 0 1 -26 26 h-306 M444 726 h-268 a26 26 0 0 1 -26 -26 v-308 a26 26 0 0 1 26 -26" fill="none" stroke="url(#stone)" strokeWidth="30" strokeLinecap="round" />
                <path d="M150 366 h860 a26 26 0 0 1 26 26 v308 a26 26 0 0 1 -26 26 h-306 M444 726 h-268 a26 26 0 0 1 -26 -26 v-308 a26 26 0 0 1 26 -26" fill="none" stroke="#00000033" strokeWidth="30" strokeDasharray="10 16" strokeLinecap="round" />
                {/* menara tembok sesuai level */}
                {Array.from({ length: Math.min(6, 2 + P.buildings.tembok) }).map((_, i) => {
                  const pts = [[150, 366], [1010, 366], [1036, 700], [150, 726], [594, 366], [594, 726]];
                  const [tx, ty] = pts[i];
                  return (
                    <g key={i}>
                      <rect x={tx - 24} y={ty - 46} width="48" height="66" rx="7" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                      <path d={`M${tx - 28} ${ty - 46} h56 v-12 h-8 v8 h-10 v-8 h-10 v8 h-10 v-8 h-8 z`} fill="#b9b0a0" stroke="#5f584b" strokeWidth="3" />
                      {night && <circle cx={tx} cy={ty - 20} r="7" fill="url(#lamp)" />}
                    </g>
                  );
                })}
                {/* gerbang */}
                <g>
                  <rect x="544" y="686" width="112" height="46" rx="8" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                  <path d="M566 732 v-22 a34 34 0 0 1 68 0 v22 z" fill="#3a2a18" />
                  <path d="M566 710 h68" stroke="#7d5c30" strokeWidth="4" />
                  <path d="M600 686 v-26" stroke="#5f584b" strokeWidth="5" />
                  <path className="flag" d="M602 662 h34 l-8 9 8 9 h-34 z" fill="#b3343c" stroke="#6d1218" strokeWidth="2" />
                </g>
              </g>

              {/* ladang di luar tembok */}
              {spots.filter((x) => x.key.startsWith("ladang")).map((f) => (
                <g key={f.key} onClick={() => setSel(f)} onMouseEnter={() => setHover(f)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
                  <rect x={f.x} y={f.y} width={f.w} height={f.h} rx="5" fill={fieldTint} stroke="#4f7a34" strokeWidth="3" />
                  {Array.from({ length: 4 }).map((_, r) => <path key={r} d={`M${f.x + 6} ${f.y + 8 + r * 9} h${f.w - 12}`} stroke="#3f6a24" strokeWidth="3" opacity=".7" />)}
                  <title>{f.label}</title>
                </g>
              ))}
              {/* hutan */}
              {spots.filter((x) => x.key.startsWith("hutan")).map((t) => (
                <g key={t.key} onClick={() => setSel(t)} onMouseEnter={() => setHover(t)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
                  <rect x={t.x + 22} y={t.y + 34} width="10" height="24" fill="#5a3d22" />
                  <ellipse cx={t.x + 27} cy={t.y + 26} rx="26" ry="30" fill="#2f6a2c" />
                  <ellipse cx={t.x + 16} cy={t.y + 36} rx="16" ry="18" fill="#3f8038" />
                  <title>{t.label}</title>
                </g>
              ))}
              {/* tambang */}
              {spots.filter((x) => x.key.startsWith("tambang")).map((m) => (
                <g key={m.key} onClick={() => setSel(m)} onMouseEnter={() => setHover(m)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
                  <ellipse cx={m.x + 46} cy={m.y + 72} rx="52" ry="16" fill="#6b5a3f" />
                  <path d={`M${m.x + 8} ${m.y + 70} q10 -46 40 -46 q30 0 40 46 z`} fill="#7d7466" stroke="#4d4941" strokeWidth="3" />
                  <path d={`M${m.x + 30} ${m.y + 70} q0 -22 16 -22 q16 0 16 22 z`} fill="#241a12" />
                  <rect x={m.x + 2} y={m.y + 56} width="34" height="8" rx="3" fill="#6a4a2a" transform={`rotate(-14 ${m.x + 18} ${m.y + 60})`} />
                  <title>{m.label}</title>
                </g>
              ))}
              {/* pelabuhan & kapal */}
              <g>
                <rect x="120" y="672" width="150" height="16" rx="4" fill="#7a5a34" stroke="#4d3620" strokeWidth="3" />
                <rect x="132" y="688" width="10" height="46" fill="#5f4526" /><rect x="244" y="688" width="10" height="46" fill="#5f4526" />
                <g className="boat">
                  <path d="M40 706 h96 l-14 26 h-66 z" fill="#6b4326" stroke="#3a2413" strokeWidth="3" />
                  <path d="M86 706 v-56" stroke="#3a2413" strokeWidth="5" />
                  <path d="M86 654 h40 l-12 14 12 14 h-40 z" fill="#efe6d0" stroke="#a89a76" strokeWidth="2" />
                </g>
                <g className="boat" style={{ animationDelay: "-3s" }}>
                  <path d="M-30 736 h70 l-10 20 h-48 z" fill="#7a4f2c" stroke="#3a2413" strokeWidth="3" />
                  <path d="M4 736 v-40" stroke="#3a2413" strokeWidth="4" />
                  <path d="M4 700 h28 l-8 10 8 10 h-28 z" fill="#e9dcc0" stroke="#a89a76" strokeWidth="2" />
                </g>
              </g>

              {/* alun-alun pasar */}
              <g>
                <rect x="536" y="492" width="150" height="96" rx="10" fill="#b9a887" stroke="#8a7a5c" strokeWidth="3" />
                {Array.from({ length: Math.max(2, Math.min(5, P.buildings.pasar)) }).map((_, i) => (
                  <g key={i} transform={`translate(${552 + (i % 3) * 46} ${508 + Math.floor(i / 3) * 40})`}>
                    <rect x="0" y="14" width="36" height="20" rx="3" fill="#7a5a34" />
                    <path d="M-3 14 h42 l-6 -12 h-30 z" fill={i % 2 ? "#b3343c" : "#2f6a8a"} stroke="#3a2413" strokeWidth="2" />
                    <rect x="6" y="8" width="8" height="7" rx="2" fill="#e0a94a" /><rect x="18" y="8" width="8" height="7" rx="2" fill="#c94f3a" />
                  </g>
                ))}
                {night && [556, 640].map((x) => <circle key={x} cx={x} cy={548} r="22" fill="url(#lamp)" />)}
              </g>

              {/* bangunan */}
              {spots.filter((x) => !x.key.startsWith("ladang") && !x.key.startsWith("hutan") && !x.key.startsWith("tambang")).map((sp) => {
                const on = sel?.key === sp.key || hover?.key === sp.key;
                const L = night ? "#ffd98a" : "#fff2c0";
                const house = sp.key.startsWith("rumah");
                const g = (children: React.ReactNode) => (
                  <g key={sp.key} onClick={() => setSel(sp)} onMouseEnter={() => setHover(sp)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
                    {on && <rect x={sp.x - 8} y={sp.y - 8} width={sp.w + 16} height={sp.h + 16} rx="10" fill="none" stroke="#ffd766" strokeWidth="3" strokeDasharray="7 6" />}
                    {children}
                    <title>{sp.label} (level {sp.level})</title>
                  </g>
                );
                if (house) {
                  return g(
                    <>
                      <rect x={sp.x} y={sp.y + 18} width={sp.w} height={sp.h - 18} rx="4" fill="#d9c7a4" stroke="#6b5b3f" strokeWidth="2.5" />
                      <path d={`M${sp.x - 5} ${sp.y + 20} L${sp.x + sp.w / 2} ${sp.y - 6} L${sp.x + sp.w + 5} ${sp.y + 20} Z`} fill="url(#roof)" stroke="#4d2010" strokeWidth="2.5" />
                      <rect x={sp.x + sp.w - 18} y={sp.y - 4} width="9" height="18" fill="#8a6a4a" stroke="#4d3620" strokeWidth="2" />
                      <rect x={sp.x + 9} y={sp.y + 30} width="13" height="14" rx="2" fill={L} stroke="#6b5b3f" strokeWidth="2" opacity={0.35 + nightGlow * 0.65} />
                      <rect x={sp.x + sp.w - 26} y={sp.y + 30} width="13" height="14" rx="2" fill={L} stroke="#6b5b3f" strokeWidth="2" opacity={0.35 + nightGlow * 0.65} />
                      <rect x={sp.x + sp.w / 2 - 7} y={sp.y + sp.h - 18} width="14" height="18" rx="2" fill="#5f4526" />
                      {sp.x % 3 < 1 && <g className="smoke" style={{ animationDelay: `${sp.x % 5}s` }}><circle cx={sp.x + sp.w - 13} cy={sp.y - 12} r="5" fill="#dcd8d0" opacity=".5" /></g>}
                    </>,
                  );
                }
                switch (sp.key) {
                  case "istana":
                    return g(
                      <>
                        <ellipse cx={sp.x + 95} cy={sp.y + 128} rx="105" ry="42" fill="#4f7a3f" stroke="#3f6a2c" strokeWidth="3" />
                        <rect x={sp.x + 40} y={sp.y + 44} width="110" height="86" rx="6" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                        <rect x={sp.x + 74} y={sp.y + 12} width="42" height="46" rx="5" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                        {[0, 1, 2, 3].slice(0, Math.min(4, 1 + sp.level)).map((i) => (
                          <g key={i}>
                            <rect x={sp.x + 8 + i * 62} y={sp.y + 40 - (i % 2) * 14} width="30" height="90" rx="5" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                            <path d={`M${sp.x + 2 + i * 62} ${sp.y + 40 - (i % 2) * 14} l21 -26 l21 26 z`} fill="#8f3b34" stroke="#4d1a16" strokeWidth="2.5" />
                          </g>
                        ))}
                        <path d={`M${sp.x + 95} ${sp.y + 12} v-30`} stroke="#5f584b" strokeWidth="4" />
                        <path className="flag" d={`M${sp.x + 97} ${sp.y - 18} h38 l-9 10 9 10 h-38 z`} fill="#f0c050" stroke="#7a5a14" strokeWidth="2" />
                        {night && <rect x={sp.x + 78} y={sp.y + 60} width="14" height="18" rx="2" fill={L} opacity=".9" />}
                      </>,
                    );
                  case "kuil":
                    return g(
                      <>
                        <rect x={sp.x + 14} y={sp.y + 30} width="62" height="50" rx="4" fill="#efe6d0" stroke="#a89a76" strokeWidth="3" />
                        <path d={`M${sp.x + 8} ${sp.y + 32} q37 -34 74 0 z`} fill="#c9a94f" stroke="#7a5f1c" strokeWidth="3" />
                        <path d={`M${sp.x + 45} ${sp.y - 4} v-16 M${sp.x + 38} ${sp.y - 12} h14`} stroke="#f0c050" strokeWidth="4" />
                        <rect x={sp.x + 24} y={sp.y + 46} width="12" height="34" rx="3" fill="#c9bfa4" />
                        <rect x={sp.x + 54} y={sp.y + 46} width="12" height="34" rx="3" fill="#c9bfa4" />
                        {night && <circle cx={sp.x + 45} cy={sp.y + 60} r="18" fill="url(#lamp)" />}
                      </>,
                    );
                  case "menara":
                    return g(
                      <>
                        <rect x={sp.x + 18} y={sp.y + 24} width="36" height="86" rx="6" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                        <path d={`M${sp.x + 12} ${sp.y + 26} l24 -30 l24 30 z`} fill="#4a3a7a" stroke="#241a44" strokeWidth="3" />
                        <circle cx={sp.x + 36} cy={sp.y + 8} r="14" fill="url(#lamp)" className="orb" />
                        <rect x={sp.x + 30} y={sp.y + 44} width="12" height="16" rx="3" fill="#8fd8ff" opacity={0.6 + nightGlow * 0.4} />
                      </>,
                    );
                  case "intel":
                    return g(
                      <>
                        <rect x={sp.x + 14} y={sp.y + 26} width="28" height="64" rx="4" fill="url(#stone)" stroke="#5f584b" strokeWidth="3" />
                        <path d={`M${sp.x + 8} ${sp.y + 28} h40 l-6 -14 h-28 z`} fill="#b9b0a0" stroke="#5f584b" strokeWidth="3" />
                        <circle cx={sp.x + 28} cy={sp.y + 12} r="7" fill="#ffd98a" className={night ? "orb" : ""} />
                      </>,
                    );
                  case "monumen":
                    return g(
                      <>
                        <rect x={sp.x + 14} y={sp.y + 74} width="48" height="16" rx="3" fill="#8d8474" stroke="#5f584b" strokeWidth="3" />
                        <path d={`M${sp.x + 24} ${sp.y + 74} l6 -66 h10 l6 66 z`} fill="url(#gold2)" stroke="#7a5a14" strokeWidth="3" />
                        <circle cx={sp.x + 37} cy={sp.y + 16} r="7" fill="#fff0b0" className="orb" />
                      </>,
                    );
                  case "barak":
                    return g(
                      <>
                        <rect x={sp.x} y={sp.y + 22} width={sp.w} height={sp.h - 22} rx="5" fill="#b9a887" stroke="#6b5b3f" strokeWidth="3" />
                        <path d={`M${sp.x - 5} ${sp.y + 24} h${sp.w + 10} l-12 -18 h-${sp.w - 14} z`} fill="#5f6b4f" stroke="#33391f" strokeWidth="2.5" />
                        <rect x={sp.x + 12} y={sp.y + 44} width="16" height="36" rx="3" fill="#5f4526" />
                        <path d={`M${sp.x + 74} ${sp.y + 34} l14 44 M${sp.x + 96} ${sp.y + 34} l-14 44`} stroke="#c9c2b0" strokeWidth="4" />
                        <g transform={`translate(${sp.x + 74} ${sp.y + 78})`}><circle cx="0" cy="-16" r="7" fill="#c9bfa4" /><rect x="-6" y="-9" width="12" height="22" rx="4" fill="#7a5a34" /></g>
                      </>,
                    );
                  case "istal":
                    return g(
                      <>
                        <rect x={sp.x} y={sp.y + 26} width={sp.w} height={sp.h - 26} rx="5" fill="#c9a97a" stroke="#6b4a2a" strokeWidth="3" />
                        <path d={`M${sp.x - 5} ${sp.y + 28} h${sp.w + 10} l-14 -20 h-${sp.w - 18} z`} fill="#8a5a2f" stroke="#4d2a12" strokeWidth="2.5" />
                        <path d={`M${sp.x + 22} ${sp.y + 76} v-26 a16 16 0 0 1 32 0 v26 z`} fill="#3a2413" />
                        <g transform={`translate(${sp.x + 72} ${sp.y + 74})`}>
                          <ellipse cx="0" cy="-8" rx="16" ry="9" fill="#7a4a2a" /><rect x="-14" y="-2" width="4" height="12" fill="#5f3a1f" /><rect x="8" y="-2" width="4" height="12" fill="#5f3a1f" />
                          <ellipse cx="15" cy="-16" rx="8" ry="6" fill="#8a5a34" /><rect x="12" y="-12" width="3" height="10" fill="#5f3a1f" />
                        </g>
                      </>,
                    );
                  case "bengkel":
                    return g(
                      <>
                        <rect x={sp.x} y={sp.y + 26} width={sp.w} height={sp.h - 26} rx="5" fill="#a89a84" stroke="#5f584b" strokeWidth="3" />
                        <path d={`M${sp.x - 4} ${sp.y + 28} h${sp.w + 8} l-10 -16 h-${sp.w - 12} z`} fill="#6b5b3f" stroke="#3a3226" strokeWidth="2.5" />
                        <g className="wheel"><circle cx={sp.x + 76} cy={sp.y + 62} r="20" fill="none" stroke="#5f4526" strokeWidth="5" /><path d={`M${sp.x + 76} ${sp.y + 42} v40 M${sp.x + 56} ${sp.y + 62} h40 M${sp.x + 62} ${sp.y + 48} l28 28 M${sp.x + 90} ${sp.y + 48} l-28 28`} stroke="#5f4526" strokeWidth="4" /></g>
                        <circle cx={sp.x + 30} cy={sp.y + 62} r="10" fill="#ff9a4a" className="orb" />
                      </>,
                    );
                  default: {
                    const icon = sp.icon;
                    return g(
                      <>
                        <rect x={sp.x} y={sp.y + 24} width={sp.w} height={sp.h - 24} rx="6" fill="#d9c7a4" stroke="#6b5b3f" strokeWidth="3" />
                        <path d={`M${sp.x - 6} ${sp.y + 26} h${sp.w + 12} l-16 -22 h-${sp.w - 20} z`} fill={icon === "b-sekolah" || icon === "b-perpus" ? "#5f6b7f" : "url(#roof)"} stroke="#4d2010" strokeWidth="2.5" />
                        <rect x={sp.x + sp.w / 2 - 16} y={sp.y + 38} width="32" height="30" rx="4" fill="#efe6d0" stroke="#6b5b3f" strokeWidth="2.5" />
                        <rect x={sp.x + sp.w / 2 - 6} y={sp.y + sp.h - 30} width="12" height="30" rx="2" fill="#5f4526" />
                        <text x={sp.x + sp.w / 2} y={sp.y + 58} textAnchor="middle" fontSize="17" fill="#7a4a14">{icon === "b-sekolah" ? "A" : icon === "b-perpus" ? "B" : "G"}</text>
                        {night && <rect x={sp.x + 10} y={sp.y + 40} width="12" height="13" rx="2" fill={L} stroke="#6b5b3f" strokeWidth="2" opacity={0.35 + nightGlow * 0.65} />}
                      </>,
                    );
                  }
                }
              })}

              {/* warga berjalan */}
              {walkers.map((w, i) => (
                <g key={i}>
                  <title>{w.name}</title>
                  <animateMotion dur={`${w.dur}s`} begin={`${-w.delay}s`} repeatCount="indefinite" path={ROUTES[w.route]} />
                  <Fig robe={w.robe} hair={w.hair} skin={w.skin} crown={w.crown} />
                </g>
              ))}
              {/* statis: pedagang pasar, penjaga gerbang, petani */}
              {([[566, 566, "#7a3a2f", "#2e2118"], [616, 570, "#2f5a7a", "#e3b85c"], [664, 562, "#5a6a2f", "#1c1a22"], [560, 528, "#4a3a7a", "#9a3f22"]] as [number, number, string, string][]).map(([x, y, robe, hair], i) => (
                <g key={`v${i}`} transform={`translate(${x} ${y})`}><title>{["Penjual sayur", "Penjual kain", "Tukang limun", "Pedagang rempah"][i]}</title><Fig robe={robe} hair={hair} skin="#e6b48f" still /></g>
              ))}
              {[[574, 716], [628, 716]].map(([x, y], i) => <g key={`g${i}`} transform={`translate(${x} ${y})`}><title>Penjaga gerbang</title><Fig robe="#4b5666" hair="#2e2118" skin="#f3d3b8" still /></g>)}
              {[[380, 726], [500, 730], [700, 728]].map(([x, y], i) => <g key={`f${i}`} transform={`translate(${x} ${y})`}><title>Petani di ladang</title><Fig robe="#8c6c46" hair="#5a3d22" skin="#e6b48f" still /></g>)}
              <g transform="translate(660 470)"><title>Pendeta di kuil</title><Fig robe="#efe6cf" hair="#c9ccd6" skin="#f9dcc6" still /></g>

              {/* gerbong barang */}
              <g>
                <g>
                  <animateMotion dur="34s" begin="-8s" repeatCount="indefinite" path="M180 640 C320 672 460 664 600 640 C740 616 860 640 980 660" />
                  <rect x="-20" y="-16" width="40" height="18" rx="4" fill="#7a4f2c" stroke="#3a2413" strokeWidth="2.5" />
                  <circle cx="-12" cy="4" r="6" fill="#4d3620" /><circle cx="12" cy="4" r="6" fill="#4d3620" />
                  <rect x="-14" y="-24" width="12" height="9" rx="2" fill="#c9a94f" /><rect x="2" y="-24" width="14" height="9" rx="2" fill="#9a5a3a" />
                </g>
                <g>
                  <animateMotion dur="46s" begin="-24s" repeatCount="indefinite" path="M600 745 L600 566 C700 548 800 520 900 496" />
                  <rect x="-16" y="-13" width="34" height="15" rx="4" fill="#6b4326" stroke="#3a2413" strokeWidth="2.5" />
                  <circle cx="-9" cy="3" r="5" fill="#4d3620" /><circle cx="10" cy="3" r="5" fill="#4d3620" />
                </g>
              </g>

              {/* label nama tempat */}
              {showNames && (
                <g pointerEvents="none">
                  {spots.filter((sp) => !sp.key.startsWith("rumah") && !sp.key.startsWith("ladang") && !sp.key.startsWith("hutan")).map((sp) => (
                    <g key={`l${sp.key}`}>
                      <rect x={sp.x + sp.w / 2 - 54} y={sp.y - 26} width="108" height="19" rx="9" fill="#000000aa" />
                      <text x={sp.x + sp.w / 2} y={sp.y - 12} textAnchor="middle" fontSize="12.5" fill="#ffe9a8" fontWeight="600">{sp.label}</text>
                    </g>
                  ))}
                  <text x="600" y="752" textAnchor="middle" fontSize="13" fill="#00000088">Gerbang Selatan</text>
                  <text x="205" y="612" textAnchor="middle" fontSize="12.5" fill="#eaf4ff">Pelabuhan</text>
                </g>
              )}
              {hover && (
                <g pointerEvents="none">
                  <rect x={hover.x + hover.w / 2 - 70} y={hover.y - 52} width="140" height="22" rx="8" fill="#1b140a" stroke="#e8b84a" />
                  <text x={hover.x + hover.w / 2} y={hover.y - 36} textAnchor="middle" fontSize="13" fill="#ffe9a8">{hover.label}</text>
                </g>
              )}
            </g>
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-start gap-3">
          {sel ? (
            <div className="flex-1 rounded-lg border border-amber-700/50 bg-black/35 p-3">
              <div className="flex items-center gap-2">
                <Icon name={sel.icon} size={20} className="text-amber-300" />
                <b className="h-title text-lg text-amber-100">{sel.label}</b>
                {sel.key.startsWith("rumah") || sel.key.startsWith("ladang") || sel.key.startsWith("hutan") ? null : <Badge tone="gold">level {sel.level}</Badge>}
              </div>
              <p className="mt-1 text-sm text-amber-100/75">{sel.effect}</p>
              <div className="mt-2 flex gap-2">
                <Link href={sel.href} className="btn btn-sm">Buka halaman terkait</Link>
                <button type="button" className="btn btn-sm" onClick={() => setSel(null)}>Tutup</button>
              </div>
            </div>
          ) : (
            <div className="flex-1 rounded-lg border border-dashed border-amber-800/50 bg-black/25 p-3 text-sm text-amber-100/60">
              Klik bangunan, ladang, hutan, atau tambang untuk melihat level dan pengaruhnya. Warga berjalan mengikuti bulan permainan — {walkers.length} orang termasuk penguasa, pejabat, dan pedagang.
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon="pop" label="Penduduk" value={P.pop.toLocaleString("id-ID")} />
            <Stat icon="res-emas" label="Pajak" value={`${Math.round(P.taxRate * 100)}%`} />
            <Stat icon="swords" label="Pasukan" value={headcount(s, P)} />
            <Stat icon="clock" label="Bulan" value={(s.turn % 12) + 1} sub={`Tahun ${Math.floor(s.turn / 12) + 1}`} />
          </div>
        </div>
        <Note>Suasana kota mengikuti giliran: tiap bulan = 2 jam. Warga berjalan sendiri di jalan, gerbong barang mengangkut dagangan, kapal berlabuh di teluk, dan lampu menyala saat malam. Bangunan berubah bentuk seiring levelnya.</Note>
      </Card>
    </>
  );
}
