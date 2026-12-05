"use client";

import { useGameState } from "@/lib/game-store";
import { Emblem, Icon } from "@/components/icon";
import { NumAct } from "@/components/client";
import { Badge, Card, Meter, Note, PageHeader, Stat } from "@/components/ui";
import {
  UNIT_KEYS, barracksCap, commanderOf, compOf, economy, forceStrength, getPlayer, headcount, mercsOf, moraleOf, officeHolder, regularCount,
} from "@/game/calc";
import { BUILDINGS, CLASS_NAME, COUNTER, RES_META, UNITS } from "@/game/data";
import { costText, reqMet, unitCost } from "@/game/cost";
import type { UnitClass } from "@/game/types";
import { fmt, fmt1 } from "@/lib/fmt";

const CLASSES: UnitClass[] = ["infanteri", "tombak", "pemanah", "kavaleri", "sihir", "siege"];

export function MiliterPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const e = economy(s, P);
  const comp = compOf(s, P);
  const cmd = commanderOf(s, P);
  const morale = moraleOf(s, P);
  const f = forceStrength(comp, {}, { commander: cmd, morale, fortMult: 1 });
  const cap = barracksCap(P);
  const reg = regularCount(P);
  const mercs = mercsOf(s, P.id);
  const pang = officeHolder(s, P, "panglima");
  return (
    <>
      <PageHeader title="Tentara Kerajaan" subtitle="Rekrut tujuh jenis pasukan dengan sistem saling-kalah. Moral, panglima, dan benteng mengubah hasil pertempuran." img="/images/army.jpg" alt="Barisan tentara kerajaan dengan panji biru dan kavaleri lapis baja" pos="center 55%" />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon="swords" label="Kekuatan Tempur" value={fmt(f.strength)} />
        <Stat icon="u-tombak" label="Pasukan Reguler" value={`${fmt(reg)} / ${fmt(cap)}`} sub={`+ ${fmt(headcount(s, P) - reg)} bayaran`} />
        <Stat icon="res-emas" label="Upkeep / bulan" value={`${fmt1(e.upkeepUnits + e.upkeepMercs)} emas`} sub={`unit ${fmt1(e.upkeepUnits)} · bayaran ${fmt1(e.upkeepMercs)}`} tone={P.debtTurns > 0 ? "bad" : undefined} />
        <Stat icon="shield" label="Moral" value={`${Math.round(morale * 100)}%`} sub={pang ? `panglima ${pang.name} (mil. ${cmd})` : "tanpa panglima (30)"} tone={morale < 0.85 ? "warn" : "good"} />
      </div>

      <Card title="Rekrut & Kelola Pasukan" icon="swords">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Pasukan</th><th className="th">Kelas</th><th className="th">Atk/Def</th><th className="th">Biaya (1)</th><th className="th">Upkeep</th><th className="th">Jumlah</th><th className="th">Rekrut</th><th className="th">Bubarkan</th></tr></thead>
            <tbody>
              {UNIT_KEYS.map((u) => {
                const d = UNITS[u];
                const ok = reqMet(P, d.req);
                return (
                  <tr key={u} className="border-t border-amber-900/30 align-top">
                    <td className="td"><div className="flex items-center gap-2.5"><Emblem name={d.icon} size={40} /><div><b>{d.name}</b><div className="text-xs text-amber-100/50">{d.desc}</div></div></div></td>
                    <td className="td">{CLASS_NAME[d.cls]}</td>
                    <td className="td">{d.atk}/{d.def}</td>
                    <td className="td text-xs">{costText(unitCost(P, u, 1))}</td>
                    <td className="td">{d.upkeep} emas</td>
                    <td className="td font-bold">{fmt(P.units[u])}</td>
                    <td className="td">{ok ? <NumAct action={{ type: "recruit", unit: u }} field="n" defaultValue={10} label="Rekrut" /> : <Badge tone="red">Butuh {BUILDINGS[d.req!.b].name} Lv{d.req!.lvl}</Badge>}</td>
                    <td className="td">{P.units[u] > 0 && <NumAct action={{ type: "disband", unit: u }} field="n" defaultValue={5} label="Bubar" className="btn btn-sm btn-red" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 max-w-sm"><Meter value={reg} max={cap} label="Kapasitas barak" right={`${reg}/${cap}`} /></div>
        <Note>Merekrut mengurangi populasi 1 jiwa per prajurit. {P.policies.wajibMiliter ? "Wajib militer aktif: biaya emas ×0,75, upkeep ×0,8." : "Aktifkan wajib militer di halaman Kekuasaan untuk rekrutmen murah."} Tentara bayaran tidak memakan kapasitas barak.</Note>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Rincian Kekuatan" icon="chart">
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between"><span>Serangan total A = Σ n × atk</span><b>{fmt(f.attack)}</b></li>
            <li className="flex justify-between"><span>Ketahanan total T = Σ n × def</span><b>{fmt(f.tough)}</b></li>
            <li className="flex justify-between"><span>Dasar = √(A × T)</span><b>{fmt(f.base)}</b></li>
            <li className="flex justify-between"><span>× Moral</span><b>{morale.toFixed(2)}</b></li>
            <li className="flex justify-between"><span>× (1 + militer panglima / 250)</span><b>{(1 + cmd / 250).toFixed(2)}</b></li>
            <li className="flex justify-between border-t border-amber-900/40 pt-1 text-base text-amber-200"><span>Kekuatan</span><b>{fmt(f.strength)}</b></li>
          </ul>
          <p className="mt-2 text-xs text-amber-100/60">Tentara bayaran dihitung dengan jumlah efektif = ukuran × (0,5 + 0,1 × kualitas): {mercs.length ? mercs.map((m) => `${m.name} ${Math.round(m.size * (0.5 + 0.1 * m.quality))}`).join(", ") : "tidak ada"}.</p>
          <p className="mt-1 text-xs text-amber-100/60">Pertahanan ibu kota juga dikalikan faktor benteng: 1 + 0,12 × level tembok × (HP/HP maks), dikurangi 0,012 per mesin pengepung dan 0,004 per penyihir lawan.</p>
        </Card>
        <Card title="Tabel Saling-Kalah" icon="triangle">
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead><tr><th className="th">Penyerang ↓ / Sasaran →</th>{CLASSES.map((c) => <th key={c} className="th text-center">{CLASS_NAME[c]}</th>)}</tr></thead>
              <tbody>
                {CLASSES.map((a) => (
                  <tr key={a} className="border-t border-amber-900/30">
                    <td className="td text-left">{CLASS_NAME[a]}</td>
                    {CLASSES.map((b) => {
                      const v = COUNTER[a][b] ?? 0;
                      return <td key={b} className={`td ${v > 0 ? "text-emerald-300" : v < 0 ? "text-red-300" : "text-amber-100/40"}`}>{v === 0 ? "·" : `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-amber-100/60">Bonus rata-rata dihitung terhadap komposisi musuh. Contoh: tombak vs pasukan musuh yang 50% kavaleri → +30% serangan. Biaya <Icon name={RES_META.emas.icon} /> dan sumber daya lain tertera di tabel rekrutmen.</p>
        </Card>
      </div>
    </>
  );
}
