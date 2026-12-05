"use client";

import { useGameState } from "@/lib/game-store";
import { Emblem, Icon } from "@/components/icon";
import { SelAct } from "@/components/client";
import { Badge, Card, Empty, Meter, Note, PageHeader } from "@/components/ui";
import {
  commanderOf, compOf, forceStrength, getPlayer, militaryPower, monsterThreat, moraleOf, resolveStrengths, scaleComp,
} from "@/game/calc";
import { MONSTERS } from "@/game/data";
import { costText } from "@/game/cost";
import { fmt } from "@/lib/fmt";
import { makeRng } from "@/game/util";

export function MonsterPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const act = s.monsters.filter((m) => m.kingdomId === P.id && m.status !== "tewas").sort((a, b) => b.power - a.power);
  const dead = s.monsters.filter((m) => m.kingdomId === P.id && m.status === "tewas").slice(-5).reverse();
  const comp = compOf(s, P);
  const cmd = commanderOf(s, P);
  const morale = moraleOf(s, P);
  const strengthAt = (share: number) => forceStrength(scaleComp(comp, share), {}, { commander: cmd, morale, fortMult: 1 }).strength;
  const winChance = (share: number, power: number) => {
    const r = makeRng({ seed: 99 });
    const S = strengthAt(share);
    let w = 0;
    for (let i = 0; i < 300; i++) if (resolveStrengths(r.next, S, power).attWins) w++;
    return w / 300;
  };
  const threat = monsterThreat(s, P);
  return (
    <>
      <PageHeader title="Monster & Ancaman" subtitle="Sarang monster muncul, tumbuh 1,5–2,5% per bulan, mulai mengamuk setelah 3 bulan, lalu menjarah. Kalahkan dengan pasukan atau utus guild petualang." img="/images/monster.jpg" alt="Naga dan gerombolan goblin dan orc menyerang desa" pos="center 40%">
        <div className="max-w-md"><Meter value={Math.min(300, threat * 100)} max={300} label="Ancaman total terhadap pertahanan" right={`${Math.round(threat * 100)}%`} invert /></div>
      </PageHeader>

      <Card title={`Monster Aktif (${act.length})`} icon="m-naga" right={<Badge tone="gray">kekuatan pasukan Anda: {fmt(militaryPower(s, P))}</Badge>}>
        {act.length === 0 ? <Empty>Tidak ada monster. Kerajaan aman... untuk sekarang.</Empty> : (
          <div className="grid gap-4 md:grid-cols-2">
            {act.map((m) => {
              const d = MONSTERS[m.kind];
              const w70 = winChance(0.7, m.power);
              const w100 = winChance(1, m.power);
              const q = s.quests.find((x) => x.monsterId === m.id && (x.status === "terbuka" || x.status === "berjalan"));
              return (
                <div key={m.id} className={`rounded-lg border p-3 ${m.status === "mengamuk" ? "border-red-700/70 bg-red-950/25" : "border-amber-900/50 bg-black/25"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3"><Emblem name={d.icon} size={52} tone="red" /><div><div className="h-title text-lg font-bold text-amber-100">{m.name}</div><div className="text-xs text-amber-100/60"><Icon name="pin" /> {m.location} · umur {m.age} bln</div></div></div>
                    <Badge tone={m.status === "mengamuk" ? "red" : "gold"}>{m.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-amber-100/60">{d.desc}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <div>Kekuatan <b>{fmt(m.power)}</b> <span className="text-xs text-amber-100/50">(dasar {fmt(m.basePower)})</span></div>
                    <div className="text-xs text-amber-100/60">Rampasan: {costText(d.loot)}</div>
                  </div>
                  <div className="mt-1 text-xs text-amber-100/70">Peluang menang: kirim 70% pasukan <b className={w70 > 0.6 ? "text-emerald-300" : "text-red-300"}>{Math.round(w70 * 100)}%</b> · seluruh pasukan <b className={w100 > 0.6 ? "text-emerald-300" : "text-red-300"}>{Math.round(w100 * 100)}%</b></div>
                  {q && <div className="mt-1 text-xs text-sky-300"><Icon name="beer" /> Misi guild: &quot;{q.title}&quot; ({q.status})</div>}
                  <div className="mt-2">
                    <SelAct action={{ type: "attackMonster", id: m.id }} field="pct" options={[{ value: 30, label: "30% pasukan" }, { value: 50, label: "50% pasukan" }, { value: 70, label: "70% pasukan" }, { value: 100, label: "100% pasukan" }]} label="Serbu sarang" className="btn btn-sm btn-red" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <Note>Saat mengamuk (65%/bulan per monster): JIKA penjaga (40% pasukan × benteng) menang MAKA monster melemah 25% dan bisa mati; JIKA kalah MAKA kerusakan = dasar × (kekuatan/dasar monster). Monster mengurangi panen (8% per monster, maks 40%) dan kebahagiaan (−5 per monster).</Note>
      </Card>

      <Card title="Katalog Monster" icon="book" className="mt-5">
        <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(MONSTERS).map(([k, d]) => (
            <div key={k} className="rounded-lg bg-black/25 p-2.5"><b><Icon name={d.icon} /> {d.name}</b><div className="text-xs text-amber-100/60">Kekuatan dasar {d.power} · muncul mulai bulan {d.minTurn} · tumbuh {(d.growth * 100).toFixed(1)}%/bln</div></div>
          ))}
        </div>
      </Card>

      {dead.length > 0 && (
        <Card title="Telah Ditaklukkan" icon="trophy" className="mt-5">
          <ul className="space-y-1 text-sm text-amber-100/70">{dead.map((m) => <li key={m.id}><Icon name={MONSTERS[m.kind].icon} /> {m.name} di {m.location} — tewas bulan {m.diedTurn}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
