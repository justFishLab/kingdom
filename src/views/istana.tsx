"use client";

import { useGameState } from "@/lib/game-store";
import { ForecastCard } from "@/components/forecast-card";
import { ObjectivesCard } from "@/components/objectives-card";
import Link from "@/components/glink";
import { Icon } from "@/components/icon";
import { DecisionCard } from "@/components/client";
import { Badge, Card, Empty, Meter, PageHeader, Spark, Stat } from "@/components/ui";
import {
  OFFICE_KEYS, PRESTIGE_GOAL, dateLabel, economy, getPlayer, militaryPower, monsterThreat, officeHolder, popCap, rulerOf, scoreOf, warsOf,
} from "@/game/calc";
import { FACTIONS, OFFICES } from "@/game/data";
import { fmt, fmt1, sign } from "@/lib/fmt";

export function IstanaPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const e = economy(s, P);
  const R = rulerOf(s, P);
  const power = militaryPower(s, P);
  const threat = monsterThreat(s, P);
  const pend = s.decisions.filter((d) => d.kingdomId === P.id);
  const wars = warsOf(s, P.id);
  const revealed = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.plot?.revealed);
  const vacant = OFFICE_KEYS.filter((o) => !officeHolder(s, P, o));
  const lowF = P.factions.filter((f) => f.loyalty < 35);

  const alerts: { tone: "red" | "gold" | "blue"; text: string; href: string }[] = [];
  if (e.foodNet < 0 && P.res.pangan < -e.foodNet * 5) alerts.push({ tone: "red", text: `JIKA arus pangan ${fmt1(e.foodNet)}/bulan DAN stok < 5 bulan MAKA bangun ladang atau beli pangan.`, href: "/pembangunan" });
  if (e.goldNet < 0 && P.res.emas < -e.goldNet * 6) alerts.push({ tone: "red", text: `JIKA arus emas ${fmt1(e.goldNet)}/bulan DAN kas < 6 bulan MAKA naikkan pajak atau kurangi pasukan.`, href: "/matematika" });
  if (P.debtTurns > 0) alerts.push({ tone: "red", text: "Gaji tertunggak! Pasukan membelot dan stabilitas turun.", href: "/militer" });
  if (threat > 0.8) alerts.push({ tone: "red", text: `Ancaman monster ${Math.round(threat * 100)}% dari kekuatan pertahanan. Basmi sebelum menjarah.`, href: "/monster" });
  if (revealed.length) alerts.push({ tone: "red", text: `${revealed.length} komplot terbongkar menunggu tindakan Anda.`, href: "/kekuasaan" });
  if (wars.length) alerts.push({ tone: "red", text: `Sedang berperang dengan ${wars.length} kerajaan. Periksa pertahanan ibu kota.`, href: "/diplomasi" });
  if (P.stability < 35) alerts.push({ tone: "red", text: `Stabilitas ${Math.round(P.stability)}: di bawah 15 selama 6 bulan Anda digulingkan.`, href: "/kekuasaan" });
  if (!P.heirId) alerts.push({ tone: "gold", text: "Tidak ada pewaris. Legitimasi −6 dan suksesi akan berantakan.", href: "/kekuasaan" });
  if (vacant.length) alerts.push({ tone: "gold", text: `Jabatan kosong: ${vacant.map((o) => OFFICES[o].name).join(", ")}.`, href: "/kekuasaan" });
  if (lowF.length) alerts.push({ tone: "gold", text: `Faksi tidak puas: ${lowF.map((f) => FACTIONS[f.key].name).join(", ")}.`, href: "/faksi" });
  if (pend.length) alerts.push({ tone: "blue", text: `${pend.length} keputusan menunggu.`, href: "/keputusan" });
  if (!alerts.length) alerts.push({ tone: "blue", text: "Tidak ada ancaman mendesak. Kerajaan tenang.", href: "/istana" });

  const ranking = s.kingdoms.map((k) => ({ k, score: k.alive ? scoreOf(s, k) : 0 })).sort((a, b) => b.score - a.score);
  const news = s.log.filter((l) => l.kingdomId === P.id || l.kingdomId === 0).slice(-8).reverse();
  const hist = P.history;

  return (
    <>
      <PageHeader title={`Istana ${P.name}`} subtitle={`${R.gender === "L" ? "Raja" : "Ratu"} ${R.name}, usia ${R.age} tahun — ${dateLabel(s.turn)}`} img="/images/hero-castle.jpg" alt="Kastil kerajaan di tebing saat senja" pos="center 30%">
        <div className="max-w-md">
          <Meter value={P.prestige} max={PRESTIGE_GOAL} color="#e8b84a" label="Menuju kemenangan (prestise)" right={`${fmt(P.prestige)} / ${PRESTIGE_GOAL}`} />
        </div>
      </PageHeader>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon="pop" label="Populasi" value={fmt(P.pop)} sub={`kapasitas ${fmt(popCap(P))}`} />
        <Stat icon="scale" label="Stabilitas" value={fmt(P.stability)} tone={P.stability >= 55 ? "good" : P.stability >= 35 ? "warn" : "bad"} sub={`kebahagiaan ${fmt(P.happiness)}`} />
        <Stat icon="crown" label="Legitimasi" value={fmt(P.legitimacy)} tone={P.legitimacy >= 55 ? "good" : P.legitimacy >= 35 ? "warn" : "bad"} sub={`kekuasaan raja ${fmt(P.authority)}`} />
        <Stat icon="swords" label="Kekuatan Militer" value={fmt(power)} sub={`benteng ${fmt(P.fortHp)}`} />
        <Stat icon="res-emas" label="Arus Emas" value={`${sign(e.goldNet)}`} tone={e.goldNet >= 0 ? "good" : "bad"} sub={`pajak ${Math.round(P.taxRate * 100)}% · korupsi ${Math.round(e.corruption * 100)}%`} />
        <Stat icon="res-pangan" label="Arus Pangan" value={`${sign(e.foodNet)}`} tone={e.foodNet >= 0 ? "good" : "bad"} sub={`stok ${fmt(P.res.pangan)}`} />
        <Stat icon="m-naga" label="Monster Dibunuh" value={P.monstersKilled} sub={`ancaman ${Math.round(threat * 100)}%`} tone={threat > 0.8 ? "bad" : undefined} />
        <Stat icon="u-ksatria" label="Pertempuran" value={`${P.battlesWon}M / ${P.battlesLost}K`} sub={`perang aktif: ${wars.length}`} />
      </div>

      <ObjectivesCard className="mb-5" />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card title="Penasihat Istana" icon="brain" right={<Badge tone="gray">logika jika–maka</Badge>}>
            <ul className="space-y-1.5">
              {alerts.map((a, i) => (
                <li key={i}>
                  <Link href={a.href} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm transition hover:bg-white/5 ${a.tone === "red" ? "border-red-800/60 text-red-100" : a.tone === "gold" ? "border-amber-800/60 text-amber-100" : "border-sky-800/60 text-sky-100"}`}>
                    <Icon name={a.tone === "red" ? "dot-red" : a.tone === "gold" ? "dot-gold" : "dot-blue"} size={16} className="mt-0.5" />
                    <span>{a.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {pend.length > 0 && (
            <div className="space-y-3">
              {pend.slice(0, 2).map((d) => <DecisionCard key={d.id} d={d} turn={s.turn} />)}
              {pend.length > 2 && <Link href="/keputusan" className="btn">Lihat semua {pend.length} keputusan →</Link>}
            </div>
          )}

          <Card title="Kabar Terbaru" icon="book" right={<Link href="/kronik" className="text-xs text-amber-300 hover:underline">semua →</Link>}>
            {news.length === 0 ? <Empty>Belum ada kabar.</Empty> : (
              <ul className="space-y-1.5 text-sm">
                {news.map((l) => (
                  <li key={l.id} className={`rounded-md border-l-2 bg-black/20 px-2.5 py-1.5 ${l.sev === 2 ? "border-red-500" : l.sev === 1 ? "border-amber-500" : "border-zinc-600"}`}>
                    <span className="mr-2 text-xs text-amber-100/40">B{l.turn}</span>{l.text}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Peringkat Kerajaan" icon="trophy">
            <ol className="space-y-1.5">
              {ranking.map(({ k, score }, i) => (
                <li key={k.id} className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${k.isPlayer ? "bg-amber-500/15 ring-1 ring-amber-500/40" : "bg-black/20"} ${k.alive ? "" : "opacity-40 line-through"}`}>
                  <span className="w-5 text-amber-100/50">{i + 1}</span>
                  <span className="h-3 w-3 rounded-full" style={{ background: k.color }} />
                  <span className="flex-1">{k.name}</span>
                  <b>{k.alive ? fmt(score) : "runtuh"}</b>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[11px] text-amber-100/50">Skor = penduduk/10 + 0,5×kekuatan + emas/20 + prestise + 5×bangunan</p>
          </Card>
          <Card title="Tren Kerajaan" icon="chart">
            <div className="space-y-2">
              <div><div className="text-xs text-amber-100/60">Emas</div><Spark data={hist.map((h) => h.emas)} /></div>
              <div><div className="text-xs text-amber-100/60">Populasi</div><Spark data={hist.map((h) => h.pop)} color="#60a5fa" /></div>
              <div><div className="text-xs text-amber-100/60">Kekuatan militer</div><Spark data={hist.map((h) => h.power)} color="#f87171" /></div>
              <div><div className="text-xs text-amber-100/60">Stabilitas</div><Spark data={hist.map((h) => h.stab)} color="#34d399" /></div>
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-5"><ForecastCard /></div>

      <Card title="Panduan Singkat" icon="compass" className="mt-5">
        <details>
          <summary className="cursor-pointer text-sm text-amber-200">Bagaimana cara memerintah?</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-amber-100/75">
            <li><b>Tujuan:</b> capai prestise {PRESTIGE_GOAL} (monumen, kemenangan perang, monster dibasmi) atau satukan seluruh benua. Kalah bila ibu kota jatuh, rakyat menggulingkan Anda (stabilitas &lt; 15 selama 6 bulan), atau kudeta berhasil.</li>
            <li><b>Tiap bulan:</b> baca Penasihat → putuskan di Meja Keputusan → jaga pangan &amp; kas tetap positif → bangun &amp; rekrut → akhiri giliran.</li>
            <li><b>Dinasti:</b> bangun hubungan (berbincang, jamuan, rayu), pinang pendamping, lahirkan dan didik pewaris di halaman Dinasti.</li>
            <li><b>Kekuasaan:</b> isi jabatan istana, tetapkan pewaris, awasi NPC yang tidak setia. Intelijen yang kuat membongkar komplot lebih cepat.</li>
            <li><b>Faksi:</b> loyalitas &lt; 40 memicu tuntutan; kerusuhan &gt; 60 memicu krisis. Lihat alasan perubahan di halaman Faksi.</li>
            <li><b>Ancaman:</b> monster tumbuh tiap bulan (serbu sarangnya atau utus guild), tentara bayaran bisa membelot, kerajaan agresif akan menyerang yang lemah.</li>
            <li><b>Otomatisasi:</b> pasang aturan JIKA–MAKA di halaman Aturan. Periksa semua rumus di halaman Matematika.</li>
          </ul>
        </details>
      </Card>
    </>
  );
}
