"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { useRoute } from "@/components/router";
import { CULTURES, CULTURE_KEYS, rollRoyal } from "@/game/names";
import { STATE_VERSION, type CultureKey, type Decision } from "@/game/types";
import { makeRng } from "@/game/util";
import { STORAGE_KEY, useGame } from "@/lib/game-store";

export function act(action: Record<string, unknown>) {
  return useGame.getState().dispatch(action);
}

function useRun() {
  const dispatch = useGame((s) => s.dispatch);
  const [loading, setLoading] = useState(false);
  const run = async (action: Record<string, unknown>) => {
    setLoading(true);
    await dispatch(action);
    setLoading(false);
  };
  return { run, loading };
}

export function ActBtn({ action, children, className = "btn", disabled, confirmText, title }: { action: Record<string, unknown>; children: ReactNode; className?: string; disabled?: boolean; confirmText?: string; title?: string }) {
  const { run, loading } = useRun();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  // konfirmasi dua klik di dalam halaman (dialog bawaan browser bisa diblokir di iframe)
  const click = () => {
    if (confirmText && !armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    void run(action);
  };
  return (
    <button type="button" className={`${className} ${armed ? "!border-red-400 !bg-red-800/70" : ""}`} disabled={disabled || loading} title={armed ? confirmText : title} aria-busy={loading} onClick={click}>
      {armed ? "Yakin? Klik lagi" : children}
    </button>
  );
}

export function NumAct({ action, field, defaultValue = 10, min = 1, max, label, step = 1, className = "btn btn-sm", disabled, title }: { action: Record<string, unknown>; field: string; defaultValue?: number; min?: number; max?: number; label: ReactNode; step?: number; className?: string; disabled?: boolean; title?: string }) {
  const [v, setV] = useState(defaultValue);
  const { run, loading } = useRun();
  return (
    <span className="inline-flex items-center gap-1">
      <input type="number" className="input w-20 !py-1" value={v} min={min} max={max} step={step} onChange={(e) => setV(Number(e.target.value))} />
      <button type="button" className={className} disabled={disabled || loading} title={title} onClick={() => run({ ...action, [field]: v })}>
        {label}
      </button>
    </span>
  );
}

export function SelAct({ action, field, options, label, className = "btn btn-sm", placeholder, disabled }: { action: Record<string, unknown>; field: string; options: { value: string | number; label: string }[]; label: ReactNode; className?: string; placeholder?: string; disabled?: boolean }) {
  const [v, setV] = useState<string>(options[0] ? String(options[0].value) : "");
  const { run, loading } = useRun();
  const val = options.some((o) => String(o.value) === v) ? v : options[0] ? String(options[0].value) : "";
  const parse = (x: string) => (x !== "" && !Number.isNaN(Number(x)) ? Number(x) : x);
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <select className="input !py-1 max-w-[12rem]" value={val} onChange={(e) => setV(e.target.value)}>
        {placeholder && options.length === 0 && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <button type="button" className={className} disabled={disabled || loading || options.length === 0} onClick={() => run({ ...action, [field]: parse(val) })}>
        {label}
      </button>
    </span>
  );
}

export function ToastHost() {
  const [items, setItems] = useState<{ id: number; ok: boolean; msg: string }[]>([]);
  useEffect(() => {
    let n = 0;
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ ok: boolean; msg: string }>).detail;
      const id = ++n + Date.now();
      setItems((x) => [...x.slice(-3), { id, ok: d.ok, msg: d.msg }]);
      setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 6500);
    };
    window.addEventListener("toast", h);
    return () => window.removeEventListener("toast", h);
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,26rem)] flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} className={`pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-2xl ${t.ok ? "border-emerald-500/70 bg-emerald-950/95 text-emerald-100" : "border-red-500/70 bg-red-950/95 text-red-100"}`}>
          <Icon name={t.ok ? "check" : "x"} size={16} className="mt-0.5" />
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

export interface NavItem { view: string; label: string; icon: string; group: string }

export function Sidebar({ items, badges, kingdom }: { items: NavItem[]; badges: Record<string, number>; kingdom: string }) {
  const route = useRoute();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="Menu" className="btn fixed left-2 top-2 z-[60] !px-2.5 md:hidden" onClick={() => setOpen((o) => !o)}>
        <Icon name="menu" size={18} />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/70 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`sidebar fixed inset-y-0 left-0 z-50 w-64 shrink-0 overflow-y-auto p-3 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <NextLink href="/" className="panel panel-stone mb-2 flex items-center gap-3 p-3">
          <Icon name="crest" size={42} />
          <div className="min-w-0">
            <div className="label-caps text-[9px] tracking-[0.22em] text-amber-300/70">Regnant</div>
            <div className="h-title gold-text truncate text-xl font-bold leading-tight">{kingdom}</div>
          </div>
        </NextLink>
        <nav>
          {items.map((it, index) => {
            const active = route.view === it.view;
            const head = index === 0 || it.group !== items[index - 1].group;
            return (
              <div key={it.view}>
                {head && <div className="nav-group">{it.group}</div>}
                <a href={`#/${route.gid}/${it.view}`} onClick={() => setOpen(false)} className={`nav-item ${active ? "active" : ""}`}>
                  <Icon name={it.icon} size={19} />
                  <span className="flex-1">{it.label}</span>
                  {(badges[it.view] ?? 0) > 0 && <span className="rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{badges[it.view]}</span>}
                </a>
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

export function EndTurnBar({ over }: { over: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <ActBtn action={{ type: "endTurn", n: 1 }} className="btn btn-gold btn-sm" disabled={over}><Icon name="play" size={13} /> 1 bulan</ActBtn>
      <ActBtn action={{ type: "endTurn", n: 3 }} className="btn btn-sm" disabled={over}><Icon name="fast" size={13} /> 3</ActBtn>
      <ActBtn action={{ type: "endTurn", n: 6 }} className="btn btn-sm" disabled={over}><Icon name="skip" size={13} /> 6</ActBtn>
    </div>
  );
}

type Saved = { id: string; name: string };
function readSaved(): Saved | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

export function ResumeCard() {
  const [info, setInfo] = useState<{ id: string; name: string; turn: number; status: string } | null>(null);
  useEffect(() => {
    const s = readSaved();
    if (!s?.id) return;
    fetch(`/api/game/info?id=${encodeURIComponent(s.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && d.version === STATE_VERSION) setInfo({ id: s.id, name: d.name, turn: d.turn, status: d.status });
        else {
          try {
            window.localStorage.removeItem(STORAGE_KEY);
          } catch {
            /* abaikan */
          }
        }
      })
      .catch(() => undefined);
  }, []);
  if (!info) return null;
  const status = info.status === "berjalan" ? "sedang berjalan" : info.status === "menang" ? "MENANG" : "KALAH";
  return (
    <div className="panel mt-6 max-w-xl p-4">
      <div className="label-caps text-[10px] tracking-[0.2em] text-amber-300/70">Permainan tersimpan</div>
      <div className="h-title gold-text text-3xl font-bold">{info.name}</div>
      <div className="text-sm text-amber-100/70">Tahun {Math.floor(info.turn / 12) + 1}, bulan {(info.turn % 12) + 1} · {status}</div>
      <a href={`/play#/${info.id}/istana`} className="btn btn-gold mt-3 inline-flex"><Icon name="play" size={14} /> Lanjutkan Pemerintahan</a>
    </div>
  );
}

const subscribeSaved = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

export function NewGameForm() {
  const router = useRouter();
  const [kingdomName, setK] = useState("Valcourt");
  const [rulerName, setR] = useState("Cassian Valerius");
  const [gender, setG] = useState("L");
  const [culture, setC] = useState<CultureKey>("aurelian");
  const [difficulty, setD] = useState("normal");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const hasGame = useSyncExternalStore(subscribeSaved, () => !!readSaved(), () => false);
  const [armed, setArmed] = useState(false);

  const roll = (c: CultureKey = culture) => {
    const r = rollRoyal(makeRng({ seed: Math.floor(Math.random() * 2147483647) }), c);
    setK(r.kingdom);
    setR(r.ruler);
    setG(r.gender);
  };
  const pickCulture = (c: CultureKey) => {
    setC(c);
    roll(c);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const old = readSaved();
    if (old && !armed) {
      setArmed(true);
      setErr("Permainan lama akan dihapus. Tekan tombol sekali lagi untuk melanjutkan.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/game/new", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kingdomName, rulerName, gender, difficulty, culture, oldId: old?.id }) });
      const d = (await r.json()) as { ok: boolean; id?: string; name?: string; msg?: string };
      if (!r.ok || !d.ok || !d.id) throw new Error(d.msg ?? "gagal");
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: d.id, name: d.name ?? kingdomName }));
      } catch {
        /* penyimpanan lokal diblokir: permainan tetap berjalan lewat URL */
      }
      router.push(`/play#/${d.id}/istana`);
    } catch (e2) {
      setErr(e2 instanceof Error && e2.message !== "gagal" ? e2.message : "Gagal membuat dunia baru. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="label-caps text-[11px] text-amber-200/80 sm:col-span-2">Budaya Kerajaan
        <select className="input mt-1 w-full normal-case" value={culture} onChange={(e) => pickCulture(e.target.value as CultureKey)}>
          {CULTURE_KEYS.map((c) => <option key={c} value={c}>{CULTURES[c].label}</option>)}
        </select>
        <span className="mt-1 block text-[11px] normal-case tracking-normal text-amber-100/50">{CULTURES[culture].blurb} Nama keluarga dan tokoh istana mengikuti budaya ini.</span>
      </label>
      <label className="label-caps text-[11px] text-amber-200/80">Nama Kerajaan
        <input className="input mt-1 w-full normal-case" value={kingdomName} maxLength={30} onChange={(e) => setK(e.target.value)} required />
      </label>
      <label className="label-caps text-[11px] text-amber-200/80">Nama Penguasa
        <input className="input mt-1 w-full normal-case" value={rulerName} maxLength={30} onChange={(e) => setR(e.target.value)} required />
      </label>
      <label className="label-caps text-[11px] text-amber-200/80">Gelar
        <select className="input mt-1 w-full normal-case" value={gender} onChange={(e) => setG(e.target.value)}>
          <option value="L">Raja</option>
          <option value="P">Ratu</option>
        </select>
      </label>
      <label className="label-caps text-[11px] text-amber-200/80">Kesulitan
        <select className="input mt-1 w-full normal-case" value={difficulty} onChange={(e) => setD(e.target.value)}>
          <option value="mudah">Mudah: monster dan AI lebih lemah</option>
          <option value="normal">Normal</option>
          <option value="sulit">Sulit: monster 1,4x, AI 1,2x</option>
        </select>
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <button type="button" className="btn" onClick={() => roll()}><Icon name="dice" size={16} /> Acak nama</button>
        <button className="btn btn-gold flex-1 !py-2.5 text-base" disabled={busy}>
          <Icon name="crown" size={18} /> {busy ? "Membentuk dunia..." : armed ? "Hapus game lama dan mulai baru" : hasGame ? "Mulai Game Baru" : "Naik Takhta"}
        </button>
      </div>
      {err && <p className="text-sm text-red-300 sm:col-span-2">{err}</p>}
    </form>
  );
}

const KIND_LABEL: Record<Decision["kind"], string> = { tuntutan: "Tuntutan Faksi", peristiwa: "Peristiwa", komplot: "Komplot", diplomasi: "Diplomasi", keluarga: "Urusan Keluarga" };
const KIND_ICON: Record<Decision["kind"], string> = { tuntutan: "scale", peristiwa: "scroll", komplot: "eye", diplomasi: "globe", keluarga: "heart" };

export function DecisionCard({ d, turn }: { d: Decision; turn: number }) {
  const left = Math.max(0, d.expires - turn);
  return (
    <div className="panel panel-velvet p-4 md:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className={`chip ${d.kind === "komplot" ? "!border-red-600 !text-red-200" : ""}`}><Icon name={KIND_ICON[d.kind]} size={13} /> {KIND_LABEL[d.kind]}</span>
        <span className="text-xs text-amber-100/50">kedaluwarsa dalam {left} bulan, otomatis memilih &quot;{d.options[d.defaultIdx]?.label}&quot;</span>
      </div>
      <h3 className="h-title text-xl font-bold text-amber-200">{d.title}</h3>
      <p className="mb-3 mt-1 text-sm text-amber-50/80">{d.text}</p>
      <div className="grid gap-2 md:grid-cols-2">
        {d.options.map((o, i) => (
          <div key={i} className="rounded-lg border border-amber-800/40 bg-black/35 p-2.5">
            <ActBtn action={{ type: "decide", id: d.id, opt: i }} className="btn btn-sm w-full">{o.label}</ActBtn>
            <div className="mt-1.5 text-xs text-amber-100/60">JIKA dipilih MAKA {o.hint}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
