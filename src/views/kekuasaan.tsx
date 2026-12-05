"use client";
import { NpcFace } from "@/components/portrait";

import { useGameState } from "@/lib/game-store";
import { Icon } from "@/components/icon";
import Link from "@/components/glink";
import { ActBtn, NumAct, SelAct } from "@/components/client";
import { PartsList } from "@/components/parts";
import { Badge, Card, Empty, Meter, Note, PageHeader } from "@/components/ui";
import {
  OFFICE_KEYS, authorityTarget, getNpc, getPlayer, legitimacyTarget, officeHolder, plotRisk, plotStartChance, rulerOf, stabilityTarget, support,
} from "@/game/calc";
import { FACTIONS, OFFICES, TRAITS } from "@/game/data";
import type { Npc } from "@/game/types";
import { fmt, fmt1 } from "@/lib/fmt";
import { npcTitle } from "@/lib/npc";

const POLICIES = [
  { key: "penjatahan", name: "Penjatahan pangan", desc: "Konsumsi pangan −20%, kebahagiaan −6, rakyat sedikit murung." },
  { key: "wajibMiliter", name: "Wajib militer", desc: "Upkeep pasukan −20%, biaya emas rekrut −25%, kapasitas barak +80, kebahagiaan −5, rakyat −1,5/bln." },
  { key: "daruratMiliter", name: "Darurat militer", desc: "Stabilitas +12 (target), kebahagiaan −12, bangsawan & gereja marah, kekuasaan raja naik." },
  { key: "perdaganganBebas", name: "Perdagangan bebas", desc: "Pajak +8%, pendapatan dagang ×1,3, kebahagiaan +2, saudagar +1,5/bln." },
] as const;

function NpcLine({ n, extra }: { n: Npc; extra?: string }) {
  return (
    <Link href={`/npc/${n.id}`} className="flex items-center justify-between gap-2 rounded-lg bg-black/20 px-2.5 py-1.5 text-sm hover:bg-white/5">
      <span>{n.name} <span className="text-xs text-amber-100/50">· {FACTIONS[n.faction].name} · {n.age}th</span></span>
      <span className="text-xs text-amber-100/60">{extra ?? `setia ${fmt(n.loyalty)} · ambisi ${fmt(n.ambition)}`}</span>
    </Link>
  );
}

export function KekuasaanPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const R = rulerOf(s, P);
  const heir = getNpc(s, P.heirId);
  const npcs = s.npcs.filter((n) => n.kingdomId === P.id && n.alive);
  const adults = npcs.filter((n) => n.status === "aktif" && n.age >= 16 && n.id !== P.rulerId);
  const claimants = adults
    .filter((n) => n.kin !== "abdi" && !n.consort && n.consortSince < 0)
    .map((n) => {
      const f = P.factions.find((x) => x.key === n.faction)!;
      return { n, sc: f.influence * 0.6 + f.loyalty * 0.1 + n.charisma * 0.3 + n.martial * 0.2 + n.ambition * 0.2 + (n.kin === "saudara" ? 10 : 0) };
    })
    .sort((a, b) => b.sc - a.sc);
  const revealed = npcs.filter((n) => n.plot?.revealed);
  const suspects = adults
    .filter((n) => !n.plot?.revealed)
    .map((n) => ({ n, p: plotStartChance(P, n) }))
    .sort((a, b) => b.p - a.p || a.n.loyalty - b.n.loyalty)
    .slice(0, 6);
  const sup = support(P);
  const st = stabilityTarget(s, P);
  const lg = legitimacyTarget(s, P);
  const au = authorityTarget(s, P);

  return (
    <>
      <PageHeader title="Kekuasaan & Takhta" subtitle="Kelola penguasa, pewaris, jabatan istana, komplot, dan dekrit. Kekuasaan hanya bertahan selama dukungan faksi, loyalitas pejabat, dan legitimasi mencukupi." img="/images/throne-room.jpg" alt="Raja di singgasana, para bangsawan berbisik di balik pilar" pos="center 40%" />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Penguasa" icon="crown" className="lg:col-span-1">
          <div className="mb-2"><NpcFace n={R} size={96} /></div><Link href={`/npc/${R.id}`} className="h-title text-xl font-bold text-amber-100 hover:underline">{R.name}</Link>
          <div className="text-xs text-amber-100/60">{npcTitle(R, P)} · {R.age} tahun · {R.traits.map((t) => TRAITS[t].name).join(", ")}</div>
          <div className="mt-3 space-y-2">
            <Meter value={P.legitimacy} label="Legitimasi" />
            <Meter value={P.authority} label="Kekuasaan raja" color="#a78bfa" />
            <Meter value={P.stability} label="Stabilitas" />
            <Meter value={sup} label="Dukungan faksi (tertimbang pengaruh)" />
            <Meter value={plotRisk(s, P.id)} max={300} label="Total progres komplot" invert right={fmt(plotRisk(s, P.id))} />
          </div>
          <div className="mt-3 text-sm">
            <span className="text-amber-100/60">Pewaris: </span>
            {heir ? <Link href={`/npc/${heir.id}`} className="text-amber-200 hover:underline">{heir.name} ({heir.age} th)</Link> : <b className="text-red-300">belum ada!</b>}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <ActBtn action={{ type: "centralize" }} className="btn btn-sm" title="Kekuasaan +8, bangsawan −8">Sentralisasi (150 emas)</ActBtn>
            <ActBtn action={{ type: "decentralize" }} className="btn btn-sm" title="Kekuasaan −8, bangsawan +8, stabilitas +2">Bagi kekuasaan</ActBtn>
          </div>
        </Card>

        <Card title="Prakiraan Suksesi" icon="skull" className="lg:col-span-2" right={<Badge tone="gray">JIKA penguasa wafat</Badge>}>
          {heir && heir.status === "aktif" ? (
            <p className="mb-2 text-sm text-amber-50/85">
              <b>{heir.name}</b> naik takhta. {heir.age >= 16 ? "Pewaris dewasa: legitimasi −3, stabilitas −3." : `Pewaris belia (${heir.age} th): perwalian, legitimasi −10, stabilitas −8.`}
            </p>
          ) : <p className="mb-2 text-sm text-red-300">Tanpa pewaris: terjadi perebutan takhta, legitimasi −10 dan stabilitas −10.</p>}
          <div className="text-xs text-amber-100/60">Peringkat klaim (skor = 0,6×pengaruh faksi + 0,1×loyalitas faksi + 0,3×karisma + 0,2×militer + 0,2×ambisi + bonus saudara + acak 0–25):</div>
          <div className="mt-2 space-y-1">
            {claimants.length === 0 ? <Empty>Tidak ada pewaris dewasa.</Empty> : claimants.slice(0, 5).map(({ n, sc }) => <NpcLine key={n.id} n={n} extra={`skor ${fmt1(sc)}`} />)}
          </div>
          <Note>Anda bermain sebagai penguasa. Bila penguasa meninggal (usia, racun, kudeta), permainan berlanjut sebagai penggantinya. Bila kudeta berhasil menjatuhkan Anda, permainan berakhir.</Note>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Jabatan Istana" icon="medal">
          <div className="space-y-3">
            {OFFICE_KEYS.map((o) => {
              const h = officeHolder(s, P, o);
              const sk = OFFICES[o].skill;
              const opts = adults.filter((n) => !h || n.id !== h.id).sort((a, b) => b[sk] - a[sk]).map((n) => ({ value: n.id, label: `${n.name} (${sk} ${n[sk]}, setia ${Math.round(n.loyalty)})` }));
              return (
                <div key={o} className="rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                  <div className="flex items-center justify-between">
                    <b className="text-amber-200"><Icon name={OFFICES[o].icon} /> {OFFICES[o].name}</b>
                    {h ? <Link href={`/npc/${h.id}`} className="text-sm text-amber-100 hover:underline">{h.name} · {sk} {h[sk]}</Link> : <Badge tone="red">kosong</Badge>}
                  </div>
                  <div className="text-xs text-amber-100/50">{OFFICES[o].desc}</div>
                  <div className="mt-1.5"><SelAct action={{ type: "npc", act: "jabatan", arg: o }} field="id" options={opts} label={h ? "Ganti" : "Angkat"} /></div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Komplot Terbongkar" icon="eye">
            {revealed.length === 0 ? <Empty>Tidak ada komplot yang diketahui. Intelijen yang kuat meningkatkan peluang deteksi.</Empty> : (
              <div className="space-y-3">
                {revealed.map((n) => (
                  <div key={n.id} className="rounded-lg border border-red-800/60 bg-red-950/30 p-3">
                    <div className="flex justify-between"><Link href={`/npc/${n.id}`} className="font-semibold text-red-100 hover:underline">{n.name}</Link><Badge tone="red">{n.plot!.kind}</Badge></div>
                    <Meter value={n.plot!.progress} label={`Progres rencana (${n.plot!.supporters.length} pendukung)`} invert />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {([["tangkap", "Tangkap"], ["eksekusi", "Eksekusi"], ["asingkan", "Asingkan"], ["ampuni", "Ampuni"], ["suap", "Suap 150 emas"]] as const).map(([a, l]) => (
                        <ActBtn key={a} action={{ type: "npc", id: n.id, act: a }} className="btn btn-sm">{l}</ActBtn>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card title="Tersangka Potensial" icon="eye">
            <p className="mb-2 text-xs text-amber-100/60">JIKA loyalitas &lt; 48 DAN ambisi &gt; 50 MAKA peluang mulai komplot/bulan = ((55−loyalitas)/100) × (ambisi/100) × (1,15−legitimasi/100) × 0,6 × faktor kasih (1,25−kasih/120) × faktor gentar</p>
            <div className="space-y-1">
              {suspects.map(({ n, p }) => <NpcLine key={n.id} n={n} extra={`risiko ${(p * 100).toFixed(1)}%/bln · setia ${fmt(n.loyalty)} · ambisi ${fmt(n.ambition)}`} />)}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Dekrit & Kebijakan" icon="scroll">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span>Tarif pajak ({Math.round(P.taxRate * 100)}%):</span>
            <NumAct action={{ type: "setTax" }} field="pct" defaultValue={Math.round(P.taxRate * 100)} min={3} max={45} label="Tetapkan %" />
          </div>
          <div className="space-y-2">
            {POLICIES.map((p) => (
              <div key={p.key} className="flex items-start justify-between gap-3 rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                <div><b className="text-amber-100">{p.name}</b> {P.policies[p.key] && <Badge tone="green">aktif</Badge>}<div className="text-xs text-amber-100/60">{p.desc}</div></div>
                <ActBtn action={{ type: "policy", key: p.key }} className={`btn btn-sm ${P.policies[p.key] ? "btn-red" : ""}`}>{P.policies[p.key] ? "Cabut" : "Berlakukan"}</ActBtn>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Mengapa Kekuasaan Anda Begini?" icon="search">
          <div className="grid gap-3 sm:grid-cols-1">
            <PartsList title="Target stabilitas" parts={st.parts} total={st.target} />
            <PartsList title="Target legitimasi" parts={lg.parts} total={lg.target} />
            <PartsList title="Target kekuasaan raja" parts={au.parts} total={au.target} />
          </div>
        </Card>
      </div>
    </>
  );
}
