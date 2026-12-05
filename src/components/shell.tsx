"use client";

import NextLink from "next/link";
import { Component, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { EndTurnBar, Sidebar, ToastHost, type NavItem } from "@/components/client";
import { Icon } from "@/components/icon";
import { useRoute, type Route } from "@/components/router";
import { dateLabel, economy, getPlayer, seasonOf } from "@/game/calc";
import { RES_META } from "@/game/data";
import { nextSteps, objectives } from "@/game/objectives";
import type { ResKey } from "@/game/types";
import { fmt, sign } from "@/lib/fmt";
import { useGame, useGameState } from "@/lib/game-store";
import { AturanPage } from "@/views/aturan";
import { BayaranPage } from "@/views/bayaran";
import { DiplomasiPage } from "@/views/diplomasi";
import { DinastiPage } from "@/views/dinasti";
import { FaksiPage } from "@/views/faksi";
import { GuildPage } from "@/views/guild";
import { IstanaPage } from "@/views/istana";
import { KekuasaanPage } from "@/views/kekuasaan";
import { KeputusanPage } from "@/views/keputusan";
import { KronikPage } from "@/views/kronik";
import { AdeganPage } from "@/views/adegan";
import { IntelijenPage } from "@/views/intelijen";
import { RumahPage } from "@/views/rumah";
import { KotaPage } from "@/views/kota";
import { PetaPage } from "@/views/peta";
import { SceneViewer } from "@/components/scene-viewer";
import { MatematikaPage } from "@/views/matematika";
import { MiliterPage } from "@/views/militer";
import { MonsterPage } from "@/views/monster";
import { NpcDetailPage } from "@/views/npc-detail";
import { NpcListPage } from "@/views/npc-list";
import { PasarPage } from "@/views/pasar";
import { PembangunanPage } from "@/views/pembangunan";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NAV: NavItem[] = [
  { view: "istana", label: "Istana", icon: "castle", group: "Kerajaan" },
  { view: "keputusan", label: "Meja Keputusan", icon: "scroll", group: "Kerajaan" },
  { view: "kota", label: "Kota Kerajaan", icon: "b-rumah", group: "Kerajaan" },
  { view: "adegan", label: "Arsip Adegan", icon: "theater", group: "Kerajaan" },
  { view: "kekuasaan", label: "Kekuasaan", icon: "crown", group: "Takhta" },
  { view: "dinasti", label: "Dinasti dan Hubungan", icon: "heart", group: "Takhta" },
  { view: "npc", label: "NPC dan Istana", icon: "users", group: "Takhta" },
  { view: "faksi", label: "Faksi", icon: "scale", group: "Takhta" },
  { view: "rumah", label: "Rumah Tangga Istana", icon: "bell", group: "Takhta" },
  { view: "intelijen", label: "Intelijen", icon: "telescope", group: "Takhta" },
  { view: "pembangunan", label: "Pembangunan", icon: "hammer", group: "Ekonomi" },
  { view: "pasar", label: "Pasar dan Dagang", icon: "res-emas", group: "Ekonomi" },
  { view: "militer", label: "Tentara", icon: "swords", group: "Perang" },
  { view: "bayaran", label: "Tentara Bayaran", icon: "wallet", group: "Perang" },
  { view: "guild", label: "Guild Petualang", icon: "beer", group: "Perang" },
  { view: "monster", label: "Monster", icon: "m-naga", group: "Perang" },
  { view: "diplomasi", label: "Diplomasi dan Perang", icon: "globe", group: "Dunia" },
  { view: "peta", label: "Peta Wilayah", icon: "map", group: "Dunia" },
  { view: "aturan", label: "Aturan Jika-Maka", icon: "network", group: "Sistem" },
  { view: "matematika", label: "Matematika", icon: "calculator", group: "Sistem" },
  { view: "kronik", label: "Kronik", icon: "book", group: "Sistem" },
];

class Boundary extends Component<{ children: ReactNode; gid: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (this.state.err) {
      return (
        <div className="panel p-5">
          <h2 className="h-title text-xl font-bold text-amber-200">Halaman ini gagal ditampilkan</h2>
          <p className="mt-1 text-sm text-amber-100/70">{this.state.err.message}</p>
          <a href={`#/${this.props.gid}/istana`} className="btn btn-gold mt-3 inline-flex">Kembali ke Istana</a>
        </div>
      );
    }
    return this.props.children;
  }
}

function renderView(route: Route): ReactNode {
  switch (route.view) {
    case "istana": return <IstanaPage />;
    case "keputusan": return <KeputusanPage />;
    case "kekuasaan": return <KekuasaanPage />;
    case "dinasti": return <DinastiPage />;
    case "npc": return route.arg ? <NpcDetailPage id={route.arg} /> : <NpcListPage />;
    case "faksi": return <FaksiPage />;
    case "pembangunan": return <PembangunanPage />;
    case "pasar": return <PasarPage />;
    case "militer": return <MiliterPage />;
    case "bayaran": return <BayaranPage />;
    case "guild": return <GuildPage />;
    case "monster": return <MonsterPage />;
    case "diplomasi": return <DiplomasiPage />;
    case "aturan": return <AturanPage />;
    case "matematika": return <MatematikaPage />;
    case "adegan": return <AdeganPage />;
    case "kota": return <KotaPage />;
    case "peta": return <PetaPage />;
    case "rumah": return <RumahPage />;
    case "intelijen": return <IntelijenPage />;
    case "kronik": return <KronikPage cat={route.arg || "semua"} />;
    default: return <IstanaPage />;
  }
}

function Splash({ title, text, loading }: { title: string; text?: string; loading?: boolean }) {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="panel max-w-md p-6 text-center">
        <Icon name="crest" size={56} className="mx-auto" />
        <h1 className="h-title gold-text mt-3 text-3xl font-bold">{title}</h1>
        {loading ? <p className="mt-2 animate-pulse text-sm text-amber-100/70">Memuat dunia dan menyalakan mesin simulasi...</p> : <p className="mt-2 text-sm text-amber-100/70">{text}</p>}
        {!loading && <NextLink href="/" className="btn btn-gold mt-4 inline-flex">Ke halaman utama</NextLink>}
      </div>
    </div>
  );
}

function ReportModal() {
  const report = useGame((s) => s.report);
  const close = useGame((s) => s.closeReport);
  const openScene = useGame((s) => s.openScene);
  useEffect(() => {
    if (!report) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [report, close]);
  if (!report) return null;
  const span = report.toTurn - report.fromTurn;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4" onClick={close}>
      <div className="panel panel-velvet max-h-[86vh] w-full max-w-2xl overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="label-caps text-[10px] tracking-[0.2em] text-amber-300/70">Laporan {span} bulan</div>
            <h2 className="h-title gold-text text-3xl font-bold">{dateLabel(report.toTurn)}</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={close} aria-label="Tutup"><Icon name="x" size={14} /></button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {report.deltas.map((d) => {
            const diff = d.after - d.before;
            return (
              <div key={d.label} className="rounded-lg border border-amber-800/40 bg-black/35 p-2">
                <div className="label-caps text-[10px] text-amber-300/60">{d.label}</div>
                <div className="text-base font-bold text-amber-50">{fmt(d.after)}</div>
                <div className={`text-xs ${diff >= 0 ? "text-emerald-400" : "text-red-400"}`}>{sign(diff)}</div>
              </div>
            );
          })}
        </div>
        <h3 className="label-caps mt-4 text-[11px] text-amber-300/80">Kejadian penting</h3>
        {report.entries.length === 0 ? (
          <p className="mt-1 text-sm text-amber-100/55">Bulan-bulan ini berlalu tanpa kejadian besar.</p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {report.entries.map((l) => (
              <li key={l.id} className={`rounded-md border-l-4 bg-black/30 px-2.5 py-1.5 text-sm ${l.sev === 2 ? "border-red-500" : l.sev === 1 ? "border-amber-500" : "border-zinc-600"}`}>
                <span className="mr-2 text-xs text-amber-100/40">B{l.turn}</span>{l.text}
              </li>
            ))}
          </ul>
        )}
        {report.scenes.length > 0 && (
          <>
            <h3 className="label-caps mt-4 text-[11px] text-amber-300/80">Adegan bulan ini</h3>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {report.scenes.map((sc) => <button key={sc.id} type="button" className="btn btn-sm" onClick={() => openScene(sc.id)}><Icon name="theater" size={13} /> {sc.title}</button>)}
            </div>
          </>
        )}
        <button type="button" className="btn btn-gold mt-4 w-full" onClick={close}>Lanjutkan memerintah</button>
      </div>
    </div>
  );
}

function Shell({ route }: { route: Route }) {
  const s = useGameState();
  const saving = useGame((x) => x.saving);
  const engine = useGame((x) => x.engine);
  const autoScene = useGame((x) => x.autoScene);
  const toggleAuto = useGame((x) => x.toggleAutoScene);
  const P = getPlayer(s);
  const e = economy(s, P);
  const pending = s.decisions.filter((d) => d.kingdomId === P.id).length;
  const over = s.status !== "berjalan";
  const flows: Record<ResKey, number> = { emas: e.goldNet, pangan: e.foodNet, kayu: e.kayu, batu: e.batu, besi: e.besi, mana: e.mana };
  const step = nextSteps(objectives(s, P), 1)[0];

  const key = `${route.view}/${route.arg}`;
  const scrollMap = useRef(new Map<string, number>());
  const keyRef = useRef("");
  useEffect(() => {
    const onScroll = () => scrollMap.current.set(keyRef.current, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useLayoutEffect(() => {
    keyRef.current = key;
    window.scrollTo(0, scrollMap.current.get(key) ?? 0);
  }, [key]);
  useEffect(() => {
    document.title = `${P.name} | Regnant`;
  }, [P.name]);

  return (
    <div className="min-h-screen md:flex">
      <Sidebar items={NAV} badges={{ keputusan: pending, intelijen: s.reports.filter((r) => !r.read).length }} kingdom={P.name} />
      <div className="min-w-0 flex-1">
        <header className="hud sticky top-0 z-30 px-3 py-2 pl-14 md:px-5 md:pl-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap gap-1.5 text-sm">
              {(Object.keys(flows) as ResKey[]).map((r) => (
                <span key={r} className="plaque" title={`${RES_META[r].name}: ${fmt(P.res[r])} (${sign(flows[r])} per bulan)`}>
                  <Icon name={RES_META[r].icon} size={22} />
                  <b className="text-amber-50">{fmt(P.res[r])}</b>
                  <span className={`text-[11px] ${flows[r] >= 0 ? "text-emerald-400" : "text-red-400"}`}>{sign(flows[r])}</span>
                </span>
              ))}
              <span className="plaque" title="Populasi"><Icon name="pop" size={22} /><b className="text-amber-50">{fmt(P.pop)}</b></span>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-3">
              <span className="plaque text-xs text-amber-100/90"><Icon name={`season-${seasonOf(s.turn)}`} size={16} className="text-amber-300" /> {dateLabel(s.turn)}</span>
              {pending > 0 && (
                <a href={`#/${route.gid}/keputusan`} className="chip !border-red-500 !bg-red-900/50 !text-red-100"><Icon name="scroll" size={13} /> {pending} keputusan</a>
              )}
              <EndTurnBar over={over} />
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100/60">
            {step ? (
              <a href={`#/${route.gid}${step.href}`} className="hover:text-amber-200"><Icon name="compass" size={13} className="mr-1 text-amber-300" />Langkah berikutnya: <b className="text-amber-100">{step.title}</b>. {step.desc}</a>
            ) : <span>Semua tujuan terpenuhi. Kejar prestise untuk keabadian.</span>}
            <span className="flex flex-wrap items-center gap-3">
              <button type="button" className="chip hover:bg-white/5" onClick={toggleAuto} title="Putar adegan otomatis setiap kali Anda berinteraksi"><Icon name="theater" size={12} /> Adegan otomatis: {autoScene ? "ya" : "tidak"}</button>
              <span title={engine === "worker" ? "Logika game berjalan di Web Worker" : "Logika game berjalan di thread utama"}>
                {engine === "worker" ? "Worker" : "Utama"} · {saving === "ok" ? "tersimpan" : saving === "pending" ? "menyimpan..." : "gagal simpan ke server (data aman di perangkat)"}
              </span>
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-3 md:p-6">
          {over && (
            <div className={`panel mb-5 p-5 ${s.status === "menang" ? "!border-emerald-500" : "!border-red-600"}`}>
              <h2 className="h-title flex items-center gap-2 text-3xl font-bold text-amber-100"><Icon name={s.status === "menang" ? "trophy" : "skull"} size={26} /> {s.status === "menang" ? "Kemenangan!" : "Kerajaan Runtuh"}</h2>
              <p className="mt-1 text-amber-50/90">{s.endReason}</p>
              <p className="mt-1 text-sm text-amber-100/70">Anda memerintah selama {s.turn} bulan ({Math.floor(s.turn / 12)} tahun). Halaman masih dapat dijelajahi, tetapi aksi tidak lagi dapat dilakukan.</p>
              <NextLink href="/" className="btn btn-gold mt-3 inline-flex">Mulai Dunia Baru</NextLink>
            </div>
          )}
          <Boundary key={key} gid={route.gid}>{renderView(route)}</Boundary>
        </main>
      </div>
      <ReportModal />
      <SceneViewer />
      <ToastHost />
    </div>
  );
}

export function GameApp() {
  const route = useRoute();
  const phase = useGame((s) => s.phase);
  const error = useGame((s) => s.error);
  const init = useGame((s) => s.init);
  const valid = UUID_RE.test(route.gid);
  useEffect(() => {
    if (valid) void init(route.gid);
  }, [valid, route.gid, init]);
  if (!valid) return <Splash title="Belum ada permainan" text="Buka halaman utama untuk membentuk kerajaan baru." />;
  if (phase === "error") return <Splash title="Gagal memuat" text={error} />;
  if (phase !== "ready") return <Splash title="Regnant" loading />;
  return <Shell route={route} />;
}
