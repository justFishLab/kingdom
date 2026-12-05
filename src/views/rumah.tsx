"use client";

import { ActBtn } from "@/components/client";
import { Emblem, Icon } from "@/components/icon";
import { NpcFace, Portrait } from "@/components/portrait";
import { Badge, Card, Empty, Meter, Note, PageHeader, Stat } from "@/components/ui";
import { deptPower, getPlayer, headOf, householdWage, rulerOf } from "@/game/calc";
import { buildingCost, costText } from "@/game/cost";
import { BUILDINGS, DEPTS } from "@/game/data";
import { DEPT_KEYS, deptCost } from "@/game/staff";
import type { BuildingKey, DeptKey } from "@/game/types";
import { useGameState } from "@/lib/game-store";

const BUILDS: BuildingKey[] = ["sekolah", "balaiObat", "perpustakaan"];

function Pips({ lv, max }: { lv: number; max: number }) {
  return <div className="flex gap-1">{Array.from({ length: max }).map((_, i) => <span key={i} className={`h-2 w-5 rounded ${i < lv ? "bg-amber-400" : "border border-amber-900 bg-black/60"}`} />)}</div>;
}

export function RumahPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const R = rulerOf(s, P);
  const totalLv = DEPT_KEYS.reduce((a, d) => a + P.household[d], 0);
  const chamberlain = headOf(s, P.id, "kepala");
  const mine = s.servants.filter((x) => x.kingdomId === P.id);
  const avgLoy = mine.length ? Math.round(mine.reduce((a, x) => a + x.loyalty, 0) / mine.length) : 0;
  return (
    <>
      <PageHeader title="Rumah Tangga Istana" subtitle="Struktur pelayan di balik tembok: siapa yang menjaga pintu, mencicipi hidangan, mendidik anak, dan mendengar gosip. Setiap bagian punya kepala, gaji, dan manfaat." img="/images/construction.jpg" alt="Pembangunan kota" pos="center 60%" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon="bell" label="Total tingkat" value={totalLv} sub={`maks ${DEPT_KEYS.length * 4}`} />
        <Stat icon="res-emas" label="Gaji pelayan" value={`${householdWage(P)} / bln`} sub="3 emas per tingkat" />
        <Stat icon="users" label="Pelayan" value={s.servants.filter((x) => x.kingdomId === P.id).length} sub="kepala bagian" />
        <Stat icon="heart" label="Kesetiaan rata-rata" value={avgLoy} sub="penyusup hanya bisa diburu lewat Intelijen" tone={avgLoy < 40 ? "bad" : avgLoy < 55 ? "warn" : "good"} />
      </div>

      <Card title="Bagan Struktur" icon="network">
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3 rounded-xl border border-amber-600/50 bg-black/40 px-3 py-2">
            <NpcFace n={R} size={52} />
            <div><div className="h-title text-lg text-amber-200">{R.name}</div><div className="text-xs text-amber-100/60">Penguasa</div></div>
          </div>
          <div className="h-5 w-px bg-amber-500/50" />
          <div className="flex items-center gap-3 rounded-xl border border-amber-700/50 bg-black/30 px-3 py-2">
            {chamberlain ? <Portrait face={chamberlain.face} gender={chamberlain.gender} age={chamberlain.age} culture={chamberlain.culture} faction="bangsawan" size={46} title={chamberlain.name} /> : <Emblem name="d-kepala" size={46} />}
            <div><div className="font-bold text-amber-100">{chamberlain ? chamberlain.name : "Kursi kosong"}</div><div className="text-xs text-amber-100/60">Kepala Rumah Tangga · level {P.household.kepala}</div></div>
          </div>
          <div className="h-5 w-px bg-amber-500/50" />
          <div className="grid w-full gap-2 md:grid-cols-3 lg:grid-cols-6">
            {DEPT_KEYS.filter((d) => d !== "kepala").map((d) => {
              const h = headOf(s, P.id, d);
              return (
                <div key={d} className={`rounded-xl border p-2 text-center ${P.household[d] ? "border-amber-700/50 bg-black/30" : "border-zinc-800 bg-black/20 opacity-60"}`}>
                  <div className="flex justify-center">{h ? <Portrait face={h.face} gender={h.gender} age={h.age} culture={h.culture} faction="rakyat" size={52} title={h.name} /> : <Emblem name={DEPTS[d].icon} size={52} />}</div>
                  <div className="mt-1 text-xs font-bold text-amber-100">{DEPTS[d].name}</div>
                  <div className="mt-1 flex justify-center"><Pips lv={P.household[d]} max={DEPTS[d].max} /></div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {DEPT_KEYS.map((d: DeptKey) => {
          const def = DEPTS[d];
          const lv = P.household[d];
          const h = headOf(s, P.id, d);
          const cost = deptCost(lv);
          const pow = deptPower(s, P, d);
          return (
            <Card key={d} title={def.name} icon={def.icon} right={<Pips lv={lv} max={def.max} />}>
              <p className="text-sm text-amber-100/70">{def.desc}</p>
              <p className="mt-1 text-sm text-emerald-300">Manfaat per tingkat: {def.per}</p>
              <div className="mt-2 text-xs text-amber-100/55">Daya efektif saat ini: <b className="text-amber-200">{pow.toFixed(2)}</b> = tingkat × (0,75 + kemampuan kepala/200){h && h.loyalty < 25 ? " × 0,6 (kepala tidak setia)" : ""}</div>
              {h ? (
                <div className="mt-3 flex gap-3 rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                  <Portrait face={h.face} gender={h.gender} age={h.age} culture={h.culture} faction="rakyat" size={60} title={h.name} />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-amber-100">{h.name} <span className="text-xs font-normal text-amber-100/55">{def.head}, {h.age} th</span></div>
                    <div className="mt-1 grid grid-cols-2 gap-2"><Meter value={h.skill} label="Kemampuan" color="#60a5fa" /><Meter value={h.loyalty} label="Kesetiaan" /></div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <ActBtn action={{ type: "servantGift", id: h.id }} className="btn btn-sm" disabled={P.res.emas < 50}>Hadiah (50 emas)</ActBtn>
                      <ActBtn action={{ type: "servantFire", id: h.id }} className="btn btn-sm btn-red" confirmText={`Pecat ${h.name}?`}>Pecat</ActBtn>
                    </div>
                  </div>
                </div>
              ) : <div className="mt-3"><Empty>Bagian ini belum dibuka.</Empty></div>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ActBtn action={{ type: "deptUp", dept: d }} className="btn btn-sm btn-gold" disabled={lv >= def.max || P.res.emas < cost}>{lv >= def.max ? "Tingkat maksimum" : `Naikkan (${cost} emas)`}</ActBtn>
                <ActBtn action={{ type: "deptDown", dept: d }} className="btn btn-sm" disabled={lv <= 0}>Turunkan</ActBtn>
                <span className="text-xs text-amber-100/50">Gaji +3 emas per bulan per tingkat</span>
              </div>
            </Card>
          );
        })}
      </div>

      <Card title="Bangunan Pendidikan dan Kesehatan" icon="b-sekolah" className="mt-5">
        <div className="grid gap-3 md:grid-cols-3">
          {BUILDS.map((b) => {
            const def = BUILDINGS[b];
            const cost = buildingCost(P, b);
            const queued = P.queue.filter((q) => q.key === b).length;
            const reqOk = !def.req || P.buildings[def.req.b] >= def.req.lvl;
            return (
              <div key={b} className="rounded-lg border border-amber-900/40 bg-black/25 p-3">
                <div className="flex items-center gap-2"><Emblem name={def.icon} size={40} /><div><div className="font-bold text-amber-100">{def.name}</div><Badge tone={P.buildings[b] ? "green" : "gray"}>Lv {P.buildings[b]}{queued ? ` (+${queued})` : ""}/{def.max}</Badge></div></div>
                <p className="mt-1 text-xs text-amber-100/60">{def.desc}</p>
                <p className="mt-1 text-xs text-emerald-300">{def.effect}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <ActBtn action={{ type: "build", key: b }} className="btn btn-sm" disabled={P.buildings[b] + queued >= def.max || !reqOk}><Icon name="hammer" size={13} /> Bangun</ActBtn>
                  <span className="text-[11px] text-amber-100/50">{costText(cost)}</span>
                </div>
                {!reqOk && def.req && <p className="mt-1 text-[11px] text-red-300">Butuh {BUILDINGS[def.req.b].name} Lv{def.req.lvl}</p>}
              </div>
            );
          })}
        </div>
        <Note>Sekolah mempercepat pendidikan anak (+20% per level) dan menaikkan pajak 1,5% per level. Balai Pengobatan menambah pertumbuhan penduduk dan menekan risiko sakit. Perpustakaan menambah mana dan akurasi laporan.</Note>
      </Card>
    </>
  );
}
