"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { ZoomBar, usePanZoom } from "@/components/panzoom";
import { Badge, Card, Empty, Note, PageHeader, Stat } from "@/components/ui";
import { getPlayer } from "@/game/calc";
import { CULTURES } from "@/game/names";
import { useGameState } from "@/lib/game-store";

const VB = { w: 1100, h: 740 };

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/** Posisi stabil sebuah lokasi di peta (di dalam daratan). */
function sitePos(name: string): { x: number; y: number } {
  const h = hashStr(name);
  return { x: 235 + (h % 760), y: 165 + ((h >>> 9) % 470) };
}

const CAPITALS: Record<number, { x: number; y: number }> = {
  1: { x: 470, y: 430 }, 2: { x: 790, y: 245 }, 3: { x: 900, y: 545 }, 4: { x: 300, y: 215 }, 5: { x: 635, y: 640 }, 6: { x: 965, y: 375 },
};

type Mark = { id: string; x: number; y: number; kind: "monster" | "quest" | "agent" | "guild"; label: string; detail: string; color: string };

export function PetaPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const [pz, attachMap] = usePanZoom(VB.w, VB.h, 0.55, 3.2);
  const [sel, setSel] = useState<Mark | null>(null);
  const [showLabels, setShowLabels] = useState(true);

  const marks = useMemo<Mark[]>(() => {
    const out: Mark[] = [];
    for (const m of s.monsters.filter((x) => x.kingdomId === P.id && x.status !== "tewas")) {
      const p = sitePos(m.location);
      out.push({ id: `m${m.id}`, x: p.x, y: p.y, kind: "monster", label: m.name, detail: `${m.status} di ${m.location} · kekuatan ${Math.round(m.power)}`, color: "#ef4444" });
    }
    for (const q of s.quests.filter((x) => x.kingdomId === P.id && (x.status === "berjalan" || x.status === "terbuka"))) {
      const p = sitePos(q.location);
      out.push({ id: `q${q.id}`, x: p.x + 16, y: p.y + 12, kind: "quest", label: q.title, detail: `${q.location} · ${q.status} · ${q.difficulty > 0 ? `tingkat ${q.difficulty}` : ""}`, color: "#f0b43a" });
    }
    for (const a of s.missions) {
      const ag = s.agents.find((x) => x.id === a.agentId);
      if (!ag || ag.kingdomId !== P.id) continue;
      const t = a.targetId ? s.npcs.find((n) => n.id === a.targetId) ?? s.kingdoms.find((k) => k.id === a.targetId) : null;
      const nm = t && "name" in t ? (t as { name: string }).name : "wilayah rahasia";
      const p = sitePos(String(a.targetId) + a.kind);
      out.push({ id: `a${a.id}`, x: p.x - 30, y: p.y - 24, kind: "agent", label: `${ag.name} · ${a.kind}`, detail: `Mengawasi ${nm} · ${a.left} bulan lagi`, color: "#38bdf8" });
    }
    for (const g of s.guilds.filter((x) => x.kingdomId === P.id)) {
      const p = sitePos(g.name);
      out.push({ id: `g${g.id}`, x: p.x, y: p.y - 40, kind: "guild", label: g.name, detail: `${g.kind === "petualang" ? "Guild petualang" : "Guild pedagang"} level ${g.level} · pemimpin ${s.npcs.find((n) => n.id === g.leaderId)?.name ?? "-"}`, color: "#34d399" });
    }
    return out;
  }, [s, P]);

  const roads: [number, number][] = [[1, 2], [1, 3], [1, 5], [1, 4], [2, 6], [3, 6], [4, 5], [2, 3]];
  const terrain = useMemo(() => {
    const rng = { v: 13 } as { v: number };
    const rnd = () => {
      rng.v = (rng.v * 1103515245 + 12345) % 2147483648;
      return rng.v / 2147483648;
    };
    const trees: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < 46; i++) trees.push({ x: 210 + rnd() * 800, y: 150 + rnd() * 500, r: 7 + rnd() * 7 });
    const hills: { x: number; y: number; s: number }[] = [];
    for (let i = 0; i < 16; i++) hills.push({ x: 200 + rnd() * 820, y: 140 + rnd() * 520, s: 0.7 + rnd() * 0.8 });
    return { trees, hills };
  }, []);

  return (
    <>
      <PageHeader title="Peta Wilayah" subtitle="Enam kerajaan, jalur dagang, hutan, dan pegunungan. Penanda emas adalah misi guild, merah monster, biru agen rahasia, hijau guild. Klik penanda untuk rinciannya." img="/images/diplomacy.jpg" alt="Meja peta perang" pos="center 45%" aside={<ZoomBar pz={pz} extra={<button type="button" className={`btn btn-sm ${showLabels ? "btn-gold" : ""}`} onClick={() => setShowLabels((v) => !v)}><Icon name="map" size={13} /> Nama</button>} />} />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon="pin" label="Misi di peta" value={marks.filter((m) => m.kind === "quest").length} />
        <Stat icon="m-naga" label="Monster aktif" value={marks.filter((m) => m.kind === "monster").length} />
        <Stat icon="eye" label="Agen bertugas" value={marks.filter((m) => m.kind === "agent").length} />
        <Stat icon="b-guild" label="Guild" value={s.guilds.filter((g) => g.kingdomId === P.id).length} />
      </div>

      <Card title="Peta Benua" icon="map" right={<Badge tone="gold">geser dan zoom</Badge>}>
        <div className="overflow-hidden rounded-lg border border-amber-900/50">
          <svg ref={attachMap} viewBox={`0 0 ${VB.w} ${VB.h}`} className="w-full cursor-grab active:cursor-grabbing select-none" style={{ touchAction: "none" }} {...pz.handlers}>
            <defs>
              <linearGradient id="land" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#3f5a33" /><stop offset="0.55" stopColor="#55713c" /><stop offset="1" stopColor="#6a5f38" />
              </linearGradient>
              <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#1f4a7a" /><stop offset="1" stopColor="#12314f" />
              </linearGradient>
              <pattern id="wave" width="46" height="30" patternUnits="userSpaceOnUse">
                <path d="M0 15 q11 -9 22 0 q11 9 22 0" fill="none" stroke="#7fb6e0" strokeWidth="1.6" opacity=".35" />
              </pattern>
              <filter id="mk"><feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity=".6" /></filter>
            </defs>
            <g transform={`translate(${pz.pan.x} ${pz.pan.y}) scale(${pz.zoom})`}>
              <rect x="-200" y="-200" width={VB.w + 400} height={VB.h + 400} fill="url(#sea)" />
              <rect x="-200" y="-200" width={VB.w + 400} height={VB.h + 400} fill="url(#wave)" />
              {/* daratan */}
              <path d="M150 120 C260 60 520 70 700 96 C880 122 1030 180 1058 320 C1086 460 1020 640 840 692 C660 744 380 736 236 664 C92 592 70 430 96 300 C112 220 110 156 150 120 Z" fill="url(#land)" stroke="#c9b078" strokeWidth="5" />
              <path d="M150 120 C260 60 520 70 700 96 C880 122 1030 180 1058 320 C1086 460 1020 640 840 692 C660 744 380 736 236 664 C92 592 70 430 96 300 C112 220 110 156 150 120 Z" fill="none" stroke="#e8d3a0" strokeWidth="2" strokeDasharray="10 8" opacity=".5" />
              {/* pegunungan */}
              {terrain.hills.slice(0, 12).map((h, i) => (
                <g key={`h${i}`} transform={`translate(${h.x} ${h.y}) scale(${h.s})`}>
                  <path d="M0 26 L16 0 L32 26 Z" fill="#6f6a5c" stroke="#4d4941" strokeWidth="2" />
                  <path d="M10 10 L16 0 L22 10 L16 7 Z" fill="#e6e2d6" />
                </g>
              ))}
              {/* hutan */}
              {terrain.trees.map((t, i) => (
                <g key={`t${i}`} opacity=".9">
                  <ellipse cx={t.x} cy={t.y} rx={t.r} ry={t.r * 1.2} fill="#2f6a2c" />
                  <ellipse cx={t.x - t.r * 0.5} cy={t.y + 3} rx={t.r * 0.6} ry={t.r * 0.7} fill="#3f8038" />
                  <rect x={t.x - 1.6} y={t.y + t.r} width="3.2" height="6" fill="#5a3d22" />
                </g>
              ))}
              {/* sungai */}
              <path d="M420 110 C440 240 380 330 430 430 C470 520 420 620 470 700" fill="none" stroke="#2f6fa8" strokeWidth="9" opacity=".85" />
              <path d="M420 110 C440 240 380 330 430 430 C470 520 420 620 470 700" fill="none" stroke="#8fd0f5" strokeWidth="3" strokeDasharray="12 16" className="water-flow" />
              {/* jalur dagang */}
              {roads.map(([a, b], i) => {
                const pa = CAPITALS[a];
                const pb = CAPITALS[b];
                if (!pa || !pb) return null;
                return <path key={`r${i}`} d={`M${pa.x} ${pa.y} Q${(pa.x + pb.x) / 2 + 40} ${(pa.y + pb.y) / 2 - 46} ${pb.x} ${pb.y}`} fill="none" stroke="#e0c78a" strokeWidth="3.4" strokeDasharray="12 10" opacity=".8" />;
              })}
              {/* kerajaan */}
              {s.kingdoms.filter((k) => k.alive).map((k) => {
                const c = CAPITALS[k.id] ?? { x: 550, y: 380 };
                const r = k.isPlayer ? null : s.relations.find((q) => (q.a === P.id && q.b === k.id) || (q.b === P.id && q.a === k.id));
                const rel = k.isPlayer ? "sendiri" : r?.status === "perang" ? "PERANG" : r?.status === "aliansi" ? "aliansi" : r?.status === "dagang" ? "dagang" : `hubungan ${Math.round(r?.score ?? 0)}`;
                return (
                  <g key={k.id} filter="url(#mk)">
                    <circle cx={c.x} cy={c.y} r={k.isPlayer ? 26 : 21} fill={k.color} stroke={k.isPlayer ? "#fff" : "#1b140a"} strokeWidth={k.isPlayer ? 4 : 2.5} />
                    <path d={`M${c.x} ${c.y - 9} l2.6 5.6 6.1 .9 -4.4 4.3 1 6.1 -5.3 -2.8 -5.3 2.8 1 -6.1 -4.4 -4.3 6.1 -.9 z`} fill="#1b140a" opacity=".75" />
                    {showLabels && (
                      <>
                        <rect x={c.x - 66} y={c.y + 30} width="132" height="21" rx="9" fill="#000000b8" />
                        <text x={c.x} y={c.y + 45} textAnchor="middle" fontSize="13" fill="#ffe9a8" fontWeight="700">{k.name}</text>
                        <rect x={c.x - 66} y={c.y + 53} width="132" height="18" rx="8" fill="#00000090" />
                        <text x={c.x} y={c.y + 66} textAnchor="middle" fontSize="11" fill={r?.status === "perang" ? "#ff8a8a" : "#cfe4f2"}>{rel}</text>
                      </>
                    )}
                    <title>{k.name} — {rel}</title>
                  </g>
                );
              })}
              {/* penanda misi */}
              {marks.map((m) => (
                <g key={m.id} style={{ cursor: "pointer" }} onClick={() => setSel(m)} filter="url(#mk)">
                  {m.kind === "monster" && (
                    <>
                      <circle cx={m.x} cy={m.y} r="13" fill="#7f1d1d" stroke="#ef4444" strokeWidth="3" />
                      <circle cx={m.x - 4.5} cy={m.y - 2} r="2.4" fill="#fff" /><circle cx={m.x + 4.5} cy={m.y - 2} r="2.4" fill="#fff" />
                      <path d={`M${m.x - 5} ${m.y + 6} q5 4 10 0`} stroke="#fff" strokeWidth="2" fill="none" />
                    </>
                  )}
                  {m.kind === "quest" && (
                    <>
                      <path d={`M${m.x} ${m.y + 14} l-8 -12 h16 z`} fill="#f0b43a" stroke="#7a5a14" strokeWidth="2" />
                      <circle cx={m.x} cy={m.y} r="9" fill="#f0b43a" stroke="#7a5a14" strokeWidth="2.5" />
                      <circle cx={m.x} cy={m.y} r="3.4" fill="#5a3e0a" />
                    </>
                  )}
                  {m.kind === "agent" && <rect x={m.x - 8} y={m.y - 8} width="16" height="16" rx="3" transform={`rotate(45 ${m.x} ${m.y})`} fill="#0e7490" stroke="#38bdf8" strokeWidth="2.5" />}
                  {m.kind === "guild" && (
                    <>
                      <rect x={m.x - 9} y={m.y - 9} width="18" height="18" rx="4" fill="#065f46" stroke="#34d399" strokeWidth="2.5" />
                      <path d={`M${m.x - 4} ${m.y + 4} l8 -8 M${m.x - 4} ${m.y - 4} l8 8`} stroke="#a7f3d0" strokeWidth="2.4" />
                    </>
                  )}
                  <title>{m.label}</title>
                </g>
              ))}
            </g>
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-start gap-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="chip"><span className="h-2.5 w-2.5 rounded-full bg-[#f0b43a]" /> misi guild</span>
            <span className="chip"><span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" /> monster</span>
            <span className="chip"><span className="h-2.5 w-2.5 rounded-full bg-[#38bdf8]" /> agen</span>
            <span className="chip"><span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" /> guild</span>
          </div>
          {sel ? (
            <div className="flex-1 rounded-lg border border-amber-700/50 bg-black/35 p-3 text-sm">
              <b className="h-title text-lg text-amber-100">{sel.label}</b>
              <p className="text-amber-100/70">{sel.detail}</p>
              <button type="button" className="btn btn-sm mt-1.5" onClick={() => setSel(null)}>Tutup</button>
            </div>
          ) : (
            <div className="flex-1 text-sm text-amber-100/55">Klik penanda untuk detail. Semua lokasi misi berasal dari nama tempat di peta ini.</div>
          )}
        </div>
        <Note>Situs berasal dari budaya kerajaan Anda: {CULTURES[P.culture].places.slice(0, 3).join(", ")}, dan sebagainya. Jika satu lokasi punya dua penanda, mereka sedikit bergeser agar tetap terlihat.</Note>
      </Card>
    </>
  );
}
