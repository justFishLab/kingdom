"use client";
import { NpcFace } from "@/components/portrait";

import Link from "@/components/glink";
import { ActBtn, SelAct } from "@/components/client";
import { Icon } from "@/components/icon";
import { InteractionPanel, RelMeters } from "@/components/interact";
import { Badge, Card, Empty, Meter, Note, PageHeader } from "@/components/ui";
import { OFFICE_KEYS, clamp, getNpc, getPlayer, officeHolder, plotStartChance } from "@/game/calc";
import { FACTIONS, OFFICES, TRAITS } from "@/game/data";
import { SKILL_LABEL } from "@/game/interactions";
import { fmt } from "@/lib/fmt";
import { useGameState } from "@/lib/game-store";
import { npcStatusLabel, npcTitle } from "@/lib/npc";

const TIE_LABEL = { sahabat: "Sahabat", saingan: "Saingan", pelindung: "Pelindung" } as const;
const TIE_TONE = { sahabat: "green", saingan: "red", pelindung: "blue" } as const;

export function NpcDetailPage({ id }: { id: string }) {
  const s = useGameState();
  const P = getPlayer(s);
  const n = getNpc(s, Number(id));
  if (!n || n.kingdomId !== P.id) return <Empty>Tokoh tidak ditemukan. <Link href="/npc" className="text-amber-300 underline">Kembali ke daftar</Link></Empty>;
  const f = FACTIONS[n.faction];
  const spouse = getNpc(s, n.spouseId);
  const parent = getNpc(s, n.parentId);
  const coParent = getNpc(s, n.coParentId);
  const kids = s.npcs.filter((x) => x.alive && (x.parentId === n.id || x.coParentId === n.id));
  const ties = s.ties.filter((t) => t.a === n.id || t.b === n.id).map((t) => ({ t, other: getNpc(s, t.a === n.id ? t.b : t.a) })).filter((x) => x.other?.alive);
  const active = n.alive && n.status === "aktif";
  const isRuler = P.rulerId === n.id;
  const intel = officeHolder(s, P, "intel");
  const pBribe = clamp(0.35 + n.greed / 200 - n.honor / 300, 0.1, 0.85);
  const pInvest = clamp(0.45 + (intel ? intel.intrigue / 200 : 0) + P.buildings.intel * 0.08, 0.1, 0.95);
  const risk = plotStartChance(P, n);
  const child = n.age < 16;

  return (
    <>
      <PageHeader title={n.name} subtitle={`${n.epithet ? `${n.epithet}. ` : ""}${npcTitle(n, P)} · ${n.age} tahun · ${n.gender === "L" ? "Pria" : "Wanita"} · ${npcStatusLabel(n)}`} img="/images/court.jpg" alt="Para tokoh istana" pos="center 25%" aside={<NpcFace n={n} size={140} heir={P.heirId === n.id} />}>
        <div className="flex flex-wrap gap-1.5">
          <span className="chip" style={{ borderColor: f.color, color: f.color }}><Icon name={f.icon} size={13} /> {f.name}</span>
          {P.heirId === n.id && <Badge tone="gold"><Icon name="crown" size={12} /> Pewaris takhta</Badge>}
          {n.office && <Badge tone="blue"><Icon name={OFFICES[n.office].icon} size={12} /> {OFFICES[n.office].name}</Badge>}
          {n.consort && <Badge tone="purple"><Icon name="heart" size={12} /> {n.consort}</Badge>}
          {n.hamilSampai != null && <Badge tone="purple">Mengandung, lahir bulan {n.hamilSampai}</Badge>}
          {n.born === "selir" && n.kin === "anak" && <Badge tone="gray">anak selir</Badge>}
          {n.eduFocus && <Badge tone="purple">dididik: {SKILL_LABEL[n.eduFocus]}</Badge>}
          {n.traits.map((t) => <Badge key={t} tone="gray">{TRAITS[t].name}: {TRAITS[t].desc}</Badge>)}
        </div>
      </PageHeader>

      <div className="mb-3"><Link href="/npc" className="text-sm text-amber-300 hover:underline">Semua tokoh</Link></div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Card title="Kemampuan" icon="chart">
            <div className="space-y-2">
              <Meter value={n.admin} label="Administrasi (pajak, korupsi)" color="#60a5fa" right={child ? `${n.admin} / bakat ${n.pot.admin}` : n.admin} />
              <Meter value={n.martial} label="Militer (komando, kudeta)" color="#f87171" right={child ? `${n.martial} / bakat ${n.pot.martial}` : n.martial} />
              <Meter value={n.intrigue} label="Intrik (komplot, intelijen)" color="#a78bfa" right={child ? `${n.intrigue} / bakat ${n.pot.intrigue}` : n.intrigue} />
              <Meter value={n.charisma} label="Karisma (diplomasi, suksesi)" color="#fbbf24" right={child ? `${n.charisma} / bakat ${n.pot.charisma}` : n.charisma} />
            </div>
            {child && <Note>Kemampuan anak tumbuh tiap tahun menuju bakat bawaan (rata-rata orang tua). Pendidikan khusus menambah hingga +18 pada satu bidang.</Note>}
          </Card>

          <Card title="Hubungan dengan Penguasa" icon="heart">
            {isRuler ? <p className="text-sm text-amber-100/60">Ini adalah Anda.</p> : (
              <>
                <RelMeters n={n} />
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Meter value={n.loyalty} label="Loyalitas" />
                  <Meter value={n.clout} label="Pengaruh sosial" color="#e8b84a" />
                  {n.consort === "selir" && <Meter value={n.jealousy} label="Cemburu" invert color="#f59e0b" />}
                </div>
                <Note>Kasih menambah loyalitas (0,12 per poin di atas 40), percaya (0,05), gentar (0,06). Gentar tinggi menahan komplot, tetapi bila kasih di bawah 25 justru menumbuhkan dendam. {risk > 0 ? `Risiko mulai berkomplot saat ini sekitar ${(risk * 100).toFixed(1)}% per bulan.` : "Saat ini ia tidak berisiko berkomplot."}</Note>
              </>
            )}
          </Card>

          <Card title="Watak" icon="heart">
            <div className="space-y-2">
              <Meter value={n.ambition} label="Ambisi" invert color="#a78bfa" />
              <Meter value={n.greed} label="Keserakahan (mudah disuap)" invert color="#f59e0b" />
              <Meter value={n.honor} label="Kehormatan" color="#34d399" />
            </div>
            <Note>Kekayaan pribadi: {fmt(n.wealth)} emas.</Note>
          </Card>

          <Card title="Keluarga dan Ikatan" icon="users">
            <ul className="space-y-1 text-sm">
              {spouse && <li>Pasangan: <Link className="text-amber-200 hover:underline" href={`/npc/${spouse.id}`}>{spouse.name}</Link></li>}
              {parent && <li>Orang tua: <Link className="text-amber-200 hover:underline" href={`/npc/${parent.id}`}>{parent.name}</Link>{coParent ? <> dan <Link className="text-amber-200 hover:underline" href={`/npc/${coParent.id}`}>{coParent.name}</Link></> : null}</li>}
              {kids.map((c) => <li key={c.id}>Anak: <Link className="text-amber-200 hover:underline" href={`/npc/${c.id}`}>{c.name}</Link> ({c.age} th)</li>)}
              {ties.map(({ t, other }) => (
                <li key={`${t.a}-${t.b}`} className="flex items-center gap-2">
                  <Badge tone={TIE_TONE[t.kind]}>{TIE_LABEL[t.kind]}</Badge>
                  <Link className="text-amber-200 hover:underline" href={`/npc/${other!.id}`}>{other!.name}</Link>
                  <span className="text-xs text-amber-100/40">{Math.round(Math.abs(t.v))}</span>
                </li>
              ))}
              {!spouse && !parent && kids.length === 0 && ties.length === 0 && <li className="text-amber-100/50">Belum ada ikatan tercatat.</li>}
            </ul>
          </Card>

          {n.plot?.revealed && (
            <Card title="Komplot Terbongkar" icon="alert" className="!border-red-800/60">
              <p className="text-sm">Jenis: <b>{n.plot.kind}</b> · tahap <b>{n.plot.stage}</b> · progres <b>{Math.round(n.plot.progress)}%</b> · pendukung: {n.plot.supporters.map((i) => getNpc(s, i)?.name).filter(Boolean).join(", ") || "belum ada"}</p>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          {!isRuler && n.alive && (
            <Card title="Interaksi" icon="heart">
              <InteractionPanel n={n} />
            </Card>
          )}

          <Card title="Tindakan Penguasa" icon="scale">
            {!n.alive ? <p className="text-sm text-amber-100/60">Tokoh ini telah wafat: {n.deathCause}.</p> : (
              <div className="space-y-3">
                {active && !isRuler && n.age >= 16 && (
                  <div className="rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                    <div className="text-sm font-semibold text-amber-100">Jabatan</div>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <SelAct action={{ type: "npc", id: n.id, act: "jabatan" }} field="arg" options={OFFICE_KEYS.map((o) => ({ value: o, label: `${OFFICES[o].name}${officeHolder(s, P, o) ? " (ganti)" : ""}` }))} label="Angkat" />
                      {n.office && <ActBtn action={{ type: "npc", id: n.id, act: "copot" }} className="btn btn-sm btn-red">Copot</ActBtn>}
                    </div>
                  </div>
                )}
                {active && !isRuler && (
                  <div className="rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                    <div className="text-sm font-semibold text-amber-100">Intelijen</div>
                    <div className="text-xs text-amber-100/60">Selidiki (60 emas): peluang membongkar komplot {Math.round(pInvest * 100)}%. Suap (150 emas): peluang berhasil {Math.round(pBribe * 100)}%.</div>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <ActBtn action={{ type: "npc", id: n.id, act: "selidiki" }} className="btn btn-sm"><Icon name="search" size={13} /> Selidiki</ActBtn>
                      {n.plot && <ActBtn action={{ type: "npc", id: n.id, act: "suap" }} className="btn btn-sm">Suap</ActBtn>}
                      {n.plot?.revealed && <ActBtn action={{ type: "npc", id: n.id, act: "ampuni" }} className="btn btn-sm">Ampuni</ActBtn>}
                    </div>
                  </div>
                )}
                {!isRuler && (
                  <div className="rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                    <div className="text-sm font-semibold text-amber-100">Hukum dan Takdir</div>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {active && <ActBtn action={{ type: "npc", id: n.id, act: "tangkap" }} className="btn btn-sm" confirmText={`Penjarakan ${n.name}?`}>Penjarakan</ActBtn>}
                      {n.status !== "aktif" && <ActBtn action={{ type: "npc", id: n.id, act: "bebaskan" }} className="btn btn-sm btn-green">Bebaskan</ActBtn>}
                      {n.status !== "diasingkan" && <ActBtn action={{ type: "npc", id: n.id, act: "asingkan" }} className="btn btn-sm" confirmText={`Asingkan ${n.name}?`}>Asingkan</ActBtn>}
                      <ActBtn action={{ type: "npc", id: n.id, act: "eksekusi" }} className="btn btn-sm btn-red" confirmText={`Eksekusi ${n.name}? Faksinya akan marah, kerabatnya bisa membenci Anda.`}>Eksekusi</ActBtn>
                    </div>
                    <div className="mt-1 text-xs text-amber-100/50">Eksekusi tanpa bukti komplot: faksinya -8, kerabat -15 loyalitas; legitimasi turun bila ia terhormat.</div>
                  </div>
                )}
                {active && !isRuler && ["anak", "saudara", "sepupu", "keluarga"].includes(n.kin) && (
                  <div className="rounded-lg border border-amber-900/40 bg-black/25 p-2.5">
                    <div className="text-sm font-semibold text-amber-100">Suksesi</div>
                    <div className="mt-1.5"><ActBtn action={{ type: "npc", id: n.id, act: "pewaris" }} className="btn btn-sm btn-gold" disabled={P.heirId === n.id}><Icon name="crown" size={13} /> Tetapkan sebagai pewaris</ActBtn></div>
                  </div>
                )}
                {isRuler && <p className="text-sm text-amber-100/60">Penguasa tidak dapat dihukum atau diberi jabatan.</p>}
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
