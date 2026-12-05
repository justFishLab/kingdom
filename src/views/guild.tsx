"use client";

import { useState } from "react";
import Link from "@/components/glink";
import { ActBtn, SelAct } from "@/components/client";
import { Icon } from "@/components/icon";
import { NpcFace } from "@/components/portrait";
import { Badge, Card, Empty, Meter, Note, PageHeader, Stat } from "@/components/ui";
import { getPlayer } from "@/game/calc";
import { ADV_CLASSES } from "@/game/data";
import { FOUNDED_COST, RECRUIT_COST, guildSlots, guildsOf, leaderOf, memberCap, memberCount, sponsorCost, upgradeCost } from "@/game/staff-guild";
import type { Guild, QuestKind } from "@/game/types";
import { useGameState } from "@/lib/game-store";

const FOCUS: { value: string; label: string }[] = [
  { value: "apapun", label: "Misi apa saja" }, { value: "ekspedisi", label: "Ekspedisi" }, { value: "kawal", label: "Pengawalan" },
  { value: "herbal", label: "Herbal dan berburu" }, { value: "selidik", label: "Penyelidikan" }, { value: "selamatkan", label: "Penyelamatan" },
];
const KINDS = { petualang: "Guild Petualang", pedagang: "Guild Pedagang" } as const;

function GuildCard({ g }: { g: Guild }) {
  const s = useGameState();
  const P = getPlayer(s);
  const leader = leaderOf(s, g);
  const isPet = g.kind === "petualang";
  const cap = memberCap(g);
  const members = g.members.map((id) => s.adventurers.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => !!a && a.status !== "tewas");
  const running = s.quests.filter((q) => q.guildId === g.id && q.status === "berjalan");
  const court = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.status === "aktif" && n.age >= 18 && !n.consort && n.id !== P.rulerId);
  const up = upgradeCost(g);
  return (
    <Card
      title={g.name}
      icon={isPet ? "u-pemanah" : "b-pasar"}
      right={<div className="flex gap-1.5"><Badge tone={isPet ? "purple" : "green"}>{KINDS[g.kind]}</Badge><Badge tone="gold">Lv {g.level}</Badge></div>}
    >
      <div className="flex flex-wrap items-start gap-3">
        {leader && <NpcFace n={leader} size={78} />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-amber-100/70">Pemimpin:</span>
            <b className="text-amber-100">{leader?.name ?? "kursi kosong"}</b>
            {leader && <span className="text-xs text-amber-100/50">({leader.age} th, kemampuan {isPet ? Math.round((leader.martial + leader.charisma) / 2) : Math.round((leader.admin + leader.charisma) / 2)})</span>}
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Meter value={g.rep} label="Reputasi" color="#34d399" />
            {isPet ? <Meter value={members.length} max={cap} label="Anggota" color="#a78bfa" right={`${members.length}/${cap}`} /> : <Meter value={g.merchants} max={20} label="Saudagar" color="#60a5fa" />}
            <Meter value={(g.questsDone % 10) * 10} label={`Misi selesai: ${g.questsDone}`} color="#e8b84a" />
          </div>
          {!isPet && (
            <div className="mt-1.5 rounded-lg border border-emerald-800/50 bg-emerald-950/30 px-2.5 py-1.5 text-sm">
              <b className="text-emerald-300">{g.income} emas</b> masuk kas kerajaan bulan lalu (setoran otomatis).
            </div>
          )}
        </div>
      </div>

      {isPet && (
        <div className="mt-3">
          <div className="label-caps mb-1.5 text-[11px] text-amber-300/80">Anggota ({members.length})</div>
          {members.length === 0 ? <Empty>Belum ada anggota. Rekrut petualang untuk mulai otomatis berburu misi.</Empty> : (
            <div className="flex flex-wrap gap-1.5">
              {members.map((a) => (
                <span key={a.id} className="chip" title={`${a.name} · ${ADV_CLASSES[a.cls].name} Lv${a.level} · kekuatan ${a.power}${a.status === "misi" ? " · sedang bertugas" : ""}`}>
                  {ADV_CLASSES[a.cls].icon} {a.name.split(" ")[0]} <span className={a.status === "misi" ? "text-sky-300" : "text-emerald-300"}>{a.status === "misi" ? "bertugas" : "siaga"}</span>
                </span>
              ))}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs text-amber-100/60">Fokus pemimpin:</span>
            <SelAct action={{ type: "guildFocus", id: g.id }} field="focus" options={FOCUS} label="Terapkan" />
          </div>
        </div>
      )}

      {running.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-800/40 bg-black/30 p-2.5 text-sm">
          <div className="label-caps mb-1 text-[11px] text-amber-300/80">Sedang berjalan</div>
          {running.map((q) => (
            <div key={q.id} className="flex flex-wrap items-center justify-between gap-1">
              <span><b>{q.title}</b> <span className="text-amber-100/55">· {q.location}</span></span>
              <span className="text-amber-100/60">{q.left} bulan lagi · regu {q.party.length}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <ActBtn action={{ type: "guildUpgrade", id: g.id }} className="btn btn-sm btn-gold" disabled={g.level >= 5 || P.res.emas < up}>
          {g.level >= 5 ? "Level maksimum" : `Naikkan level (${up} emas)`}
        </ActBtn>
        <ActBtn action={{ type: "guildRecruit", id: g.id }} className="btn btn-sm" disabled={P.res.emas < (isPet ? RECRUIT_COST.petualang : RECRUIT_COST.pedagang) || (isPet && members.length >= cap)}>
          {isPet ? `Rekrut petualang (${RECRUIT_COST.petualang} emas)` : `Rekrut saudagar (${RECRUIT_COST.pedagang} emas)`}
        </ActBtn>
        {isPet && running.length > 0 && (
          <ActBtn action={{ type: "guildSponsor", id: g.id }} className="btn btn-sm" disabled={P.res.emas < sponsorCost} title={`Bayar ${sponsorCost} emas untuk mempercepat semua misi 1 bulan`}>
            <Icon name="res-emas" size={13} /> Sponsor ({sponsorCost} emas)
          </ActBtn>
        )}
        {court.length > 0 && (
          <SelAct action={{ type: "guildAppoint", id: g.id }} field="npc" options={court.map((n) => ({ value: n.id, label: `${n.name} (${n.age})` }))} label="Ganti pemimpin" />
        )}
      </div>
    </Card>
  );
}

export function GuildPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const list = guildsOf(s, P.id);
  const slots = guildSlots(P);
  const quests = s.quests.filter((q) => q.kingdomId === P.id && (q.status === "berjalan" || q.status === "terbuka"));
  const done = s.quests.filter((q) => q.kingdomId === P.id && (q.status === "selesai" || q.status === "gagal")).slice(-6).reverse();
  const income = list.filter((g) => g.kind === "pedagang").reduce((a, g) => a + g.income, 0);
  const members = s.adventurers.filter((a) => a.kingdomId === P.id && a.status !== "tewas").length;
  const canPet = P.buildings.guildHall >= 1;
  const canTrade = P.buildings.pasar >= 1;
  return (
    <>
      <PageHeader
        title="Guild dan Pedagang"
        subtitle="Beberapa guild berdiri bersamaan, masing-masing punya pemimpin sendiri. Pemimpin memilih misi dan mengirim anggota yang menganggur; hasilnya masuk kas kerajaan otomatis."
        img="/images/guild.jpg"
        alt="Papan misi guild petualang"
        pos="center 60%"
      >
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="chip">Guild {list.length}/{slots}</span>
          <span className="chip">Petualang {members}</span>
          <span className="chip">Misi berjalan {quests.length}</span>
          <span className="chip">Pemasukan pedagang {income}/bulan</span>
        </div>
      </PageHeader>

      <Card title="Dirikan Guild Baru" icon="b-guild" right={<Badge tone={list.length >= slots ? "red" : "green"}>{list.length >= slots ? "slot penuh" : "slot tersedia"}</Badge>}>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-amber-900/40 bg-black/30 p-3">
            <div className="flex items-center gap-2"><Icon name="u-pemanah" size={22} className="text-purple-300" /><b className="text-amber-100">Guild Petualang</b><Badge tone="gold">{FOUNDED_COST.petualang} emas</Badge></div>
            <p className="mt-1 text-xs text-amber-100/60">Anggota berburu misi otomatis dengan pemimpinnya. Membutuhkan Aula Guild (sekarang level {P.buildings.guildHall}).</p>
            <div className="mt-2"><ActBtn action={{ type: "guildFound", kind: "petualang" }} className="btn btn-sm btn-gold" disabled={!canPet || list.length >= slots || P.res.emas < FOUNDED_COST.petualang}>Dirikan</ActBtn></div>
          </div>
          <div className="rounded-lg border border-amber-900/40 bg-black/30 p-3">
            <div className="flex items-center gap-2"><Icon name="b-pasar" size={22} className="text-emerald-300" /><b className="text-amber-100">Guild Pedagang</b><Badge tone="gold">{FOUNDED_COST.pedagang} emas</Badge></div>
            <p className="mt-1 text-xs text-amber-100/60">Mengirim karavan dan menyetor keuntungan langsung ke kas tiap bulan. Membutuhkan Pasar (sekarang level {P.buildings.pasar}).</p>
            <div className="mt-2"><ActBtn action={{ type: "guildFound", kind: "pedagang" }} className="btn btn-sm btn-gold" disabled={!canTrade || list.length >= slots || P.res.emas < FOUNDED_COST.pedagang}>Dirikan</ActBtn></div>
          </div>
        </div>
        <Note>Slot guild = 2 + (Aula Guild + Pasar)/2, maksimal 6. Naikkan level guild untuk menambah anggota, mempercepat misi, dan menaikkan pemasukan.</Note>
      </Card>

      {list.length === 0 ? (
        <div className="mt-5"><Empty>Belum ada guild. Dirikan guild petualang terlebih dahulu.</Empty></div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">{list.map((g) => <GuildCard key={g.id} g={g} />)}</div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title={`Misi Berjalan (${quests.length})`} icon="compass">
          {quests.length === 0 ? <Empty>Tidak ada misi berjalan. Pemimpin akan mengirim anggota begitu ada yang siaga.</Empty> : (
            <ul className="space-y-2">
              {quests.map((q) => {
                const g = s.guilds.find((x) => x.id === q.guildId);
                return (
                  <li key={q.id} className="rounded-lg bg-black/30 p-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <b className="text-amber-100">{q.title}</b>
                      <span className="text-amber-100/60">{q.location}</span>
                    </div>
                    <div className="text-xs text-amber-100/60">{g?.name ?? "-"} · {q.status === "berjalan" ? `${q.left} bulan lagi` : "menunggu anggota"} · regu: {q.party.map((id) => s.adventurers.find((a) => a.id === id)?.name.split(" ")[0]).join(", ") || "-"}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Riwayat Misi" icon="scroll">
          {done.length === 0 ? <Empty>Belum ada misi selesai.</Empty> : (
            <ul className="space-y-1 text-sm">
              {done.map((q) => <li key={q.id} className={q.status === "selesai" ? "text-emerald-300" : "text-red-300"}><Icon name={q.status === "selesai" ? "check" : "x"} size={13} /> {q.location}: {q.title} — {q.result}</li>)}
            </ul>
          )}
          <Note>Setiap misi selesai menyetor hadiah langsung ke kas, ditambah royalti guild (12 × level × bonus pemimpin) dan reputasi naik. Gagal menurunkan reputasi.</Note>
        </Card>
      </div>
    </>
  );
}
