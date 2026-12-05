"use client";

import { Icon } from "@/components/icon";
import { useMemo, useState } from "react";
import { act, ActBtn } from "@/components/client";
import { useGame } from "@/lib/game-store";
import { UNIT_KEYS, forceStrength, partyPower, resolveStrengths, successProb } from "@/game/calc";
import { CLASS_NAME, UNITS } from "@/game/data";
import type { Comp, UnitKey } from "@/game/types";
import { makeRng } from "@/game/util";

type Opt = { key: string; label: string };

/* ---------- pembuat aturan jika-maka ---------- */
interface RB { metrics: Opt[]; units: Opt[]; buildings: Opt[]; resources: Opt[]; factions: Opt[]; policies: Opt[] }
type CondState = { metric: string; op: string; value: number; expr: string };
const PRESETS: { name: string; c: CondState; a: { type: string; arg: string; amount: number } }[] = [
  { name: "Cegah kelaparan", c: { metric: "sisa_bulan_pangan", op: "<", value: 4, expr: "" }, a: { type: "beli", arg: "pangan", amount: 150 } },
  { name: "Tambal kas", c: { metric: "emas", op: "<", value: 150, expr: "" }, a: { type: "pajak", arg: "", amount: 20 } },
  { name: "Pajak ramah", c: { metric: "emas", op: ">", value: 1500, expr: "" }, a: { type: "pajak", arg: "", amount: 12 } },
  { name: "Siaga monster", c: { metric: "ancaman_monster", op: ">", value: 100, expr: "" }, a: { type: "latih", arg: "tombak", amount: 15 } },
  { name: "Redam kerusuhan", c: { metric: "stabilitas", op: "<", value: 35, expr: "" }, a: { type: "kebijakan", arg: "daruratMiliter", amount: 1 } },
  { name: "Bangun saat kaya", c: { metric: "emas", op: ">", value: 800, expr: "" }, a: { type: "bangun", arg: "pasar", amount: 0 } },
  { name: "Rumus: kas tipis per prajurit", c: { metric: "rumus", op: ">", value: 0, expr: "emas / max(1, tentara) < 6 and stabilitas > 30" }, a: { type: "pajak", arg: "", amount: 22 } },
];

function FormulaField({ c, set, names }: { c: CondState; set: (v: CondState) => void; names: string }) {
  const check = useGame((s) => s.checkFormula);
  const [res, setRes] = useState("");
  async function test() {
    const r = await check(c.expr);
    setRes(r.ok ? `Hasil saat ini: ${typeof r.value === "boolean" ? (r.value ? "benar" : "salah") : Math.round((r.value as number) * 100) / 100}` : `Galat: ${r.error}`);
  }
  return (
    <div className="w-full space-y-1.5">
      <input className="input w-full font-mono" placeholder="contoh: emas / max(1, tentara) < 6 and stabilitas > 30" value={c.expr} maxLength={160} onChange={(e) => set({ ...c, expr: e.target.value })} />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button type="button" className="btn btn-sm" onClick={test}>Uji rumus</button>
        <span className={res.startsWith("Galat") ? "text-red-300" : "text-emerald-300"}>{res}</span>
      </div>
      <details className="text-[11px] text-amber-100/55">
        <summary className="cursor-pointer text-amber-300/80">Variabel dan fungsi yang tersedia</summary>
        <p className="mt-1 font-mono">{names}</p>
        <p className="mt-1">Mendukung + - * / ^, perbandingan, and, or, not, serta fungsi mathjs seperti max, min, abs, sqrt, round, log, mean. Hasil harus benar/salah atau angka.</p>
      </details>
    </div>
  );
}

export function RuleBuilder(p: RB) {
  const [name, setName] = useState("Aturan baru");
  const [c1, setC1] = useState<CondState>({ metric: "emas", op: "<", value: 150, expr: "" });
  const [c2, setC2] = useState<CondState>({ metric: "stabilitas", op: "<", value: 40, expr: "" });
  const [two, setTwo] = useState(false);
  const [logic, setLogic] = useState("dan");
  const [at, setAt] = useState("pajak");
  const [arg, setArg] = useState("");
  const [amount, setAmount] = useState(20);
  const [cooldown, setCooldown] = useState(3);
  const [busy, setBusy] = useState(false);
  const names = p.metrics.map((m) => m.key).join(", ");

  const argOpts: Opt[] = at === "latih" ? p.units : at === "bangun" ? p.buildings : at === "beli" || at === "jual" ? p.resources : at === "hadiah" ? p.factions : at === "kebijakan" ? p.policies : [];
  const argVal = argOpts.some((o) => o.key === arg) ? arg : argOpts[0]?.key ?? arg;
  const needsAmount = at !== "bangun" && at !== "hadiah" && at !== "peringatan";

  // fungsi biasa (bukan komponen) agar input tidak kehilangan fokus saat mengetik
  const condRow = (c: CondState, set: (v: CondState) => void) => (
    <div className="flex flex-wrap items-center gap-2">
      <select className="input" value={c.metric} onChange={(e) => set({ ...c, metric: e.target.value })}>
        <option value="rumus">Rumus kustom (mathjs)</option>
        {p.metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
      </select>
      {c.metric === "rumus" ? (
        <FormulaField c={c} set={set} names={names} />
      ) : (
        <>
          <select className="input" value={c.op} onChange={(e) => set({ ...c, op: e.target.value })}>
            {["<", "<=", ">", ">=", "=="].map((o) => <option key={o}>{o}</option>)}
          </select>
          <input type="number" className="input w-28" value={c.value} onChange={(e) => set({ ...c, value: Number(e.target.value) })} />
        </>
      )}
    </div>
  );

  async function submit() {
    setBusy(true);
    await act({ type: "ruleAdd", name, logic, conds: two ? [c1, c2] : [c1], action: { type: at, arg: at === "peringatan" ? arg : argVal, amount }, cooldown });
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <span className="text-xs text-amber-100/60">Contoh cepat:</span>
        {PRESETS.map((pr) => (
          <button key={pr.name} type="button" className="chip hover:bg-amber-700/40" onClick={() => {
            setName(pr.name); setC1(pr.c); setTwo(false); setAt(pr.a.type); setArg(pr.a.arg); setAmount(pr.a.amount);
          }}>{pr.name}</button>
        ))}
      </div>
      <input className="input w-full" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Nama aturan" />
      <div className="rounded-lg border border-amber-900/50 bg-black/30 p-3">
        <div className="label-caps mb-2 text-xs tracking-widest text-amber-300">JIKA</div>
        {condRow(c1, setC1)}
        {two ? (
          <>
            <div className="my-2 flex items-center gap-2">
              <select className="input" value={logic} onChange={(e) => setLogic(e.target.value)}>
                <option value="dan">DAN</option>
                <option value="atau">ATAU</option>
              </select>
              <button type="button" className="btn btn-sm" onClick={() => setTwo(false)}>Hapus syarat ke-2</button>
            </div>
            {condRow(c2, setC2)}
          </>
        ) : (
          <button type="button" className="btn btn-sm mt-2" onClick={() => setTwo(true)}>+ Tambah syarat (DAN/ATAU)</button>
        )}
      </div>
      <div className="rounded-lg border border-amber-900/50 bg-black/30 p-3">
        <div className="label-caps mb-2 text-xs tracking-widest text-emerald-300">MAKA</div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input" value={at} onChange={(e) => { setAt(e.target.value); setArg(""); }}>
            <option value="pajak">Atur pajak (%)</option>
            <option value="latih">Latih pasukan</option>
            <option value="bangun">Bangun bangunan</option>
            <option value="beli">Beli sumber daya</option>
            <option value="jual">Jual sumber daya</option>
            <option value="hadiah">Hadiahi faksi</option>
            <option value="kebijakan">Ubah kebijakan</option>
            <option value="peringatan">Catat peringatan</option>
          </select>
          {at === "peringatan" ? (
            <input className="input w-64" value={arg} onChange={(e) => setArg(e.target.value)} placeholder="Teks peringatan" maxLength={60} />
          ) : argOpts.length > 0 ? (
            <select className="input" value={argVal} onChange={(e) => setArg(e.target.value)}>
              {argOpts.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          ) : null}
          {at === "kebijakan" ? (
            <select className="input" value={amount > 0 ? 1 : 0} onChange={(e) => setAmount(Number(e.target.value))}>
              <option value={1}>aktifkan</option>
              <option value={0}>cabut</option>
            </select>
          ) : needsAmount ? (
            <input type="number" className="input w-24" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-xs text-amber-200/80">Jeda antar pemicu (bulan)
          <input type="number" min={0} max={24} className="input ml-2 w-20" value={cooldown} onChange={(e) => setCooldown(Number(e.target.value))} />
        </label>
        <button type="button" className="btn btn-gold" disabled={busy} onClick={submit}>{busy ? "..." : "Pasang Aturan"}</button>
      </div>
    </div>
  );
}

/* ---------- pemilih regu misi ---------- */
export interface AdvLite { id: number; name: string; icon: string; clsName: string; cls: string; level: number; power: number }
export function QuestPicker({ questId, req, advs }: { questId: number; req: number; advs: AdvLite[] }) {
  const [sel, setSel] = useState<number[]>([]);
  const party = advs.filter((a) => sel.includes(a.id));
  const power = partyPower(party.map((a) => ({ power: a.power, cls: a.cls as never })));
  const pr = party.length ? successProb(power, req) : 0;
  return (
    <div className="mt-2 rounded-lg border border-amber-900/40 bg-black/30 p-2.5">
      {advs.length === 0 ? (
        <div className="text-xs text-amber-100/50">Tidak ada petualang siaga.</div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {advs.map((a) => (
              <button key={a.id} type="button" onClick={() => setSel((s) => (s.includes(a.id) ? s.filter((x) => x !== a.id) : s.length < 5 ? [...s, a.id] : s))} className={`chip ${sel.includes(a.id) ? "!border-amber-300 !bg-amber-500/30" : ""}`}>
                <Icon name={a.icon} /> {a.name} Lv{a.level} · {a.power}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            <span>Kekuatan regu <b className="text-amber-200">{Math.round(power)}</b> / butuh <b>{Math.round(req)}</b></span>
            <span>Peluang <b className={pr > 0.6 ? "text-emerald-300" : pr > 0.35 ? "text-amber-300" : "text-red-300"}>{Math.round(pr * 100)}%</b></span>
            <ActBtn action={{ type: "questAccept", id: questId, party: sel }} className="btn btn-sm btn-gold" disabled={sel.length === 0}>Kirim regu</ActBtn>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- simulator pertempuran ---------- */
const zero = () => Object.fromEntries(UNIT_KEYS.map((u) => [u, 0])) as Record<UnitKey, number>;
const BattleColumn = ({ title, v, set, cmd, setCmd }: { title: string; v: Record<UnitKey, number>; set: (x: Record<UnitKey, number>) => void; cmd: number; setCmd: (n: number) => void }) => (
    <div className="rounded-lg border border-amber-900/40 bg-black/30 p-3">
      <div className="h-title mb-2 font-semibold text-amber-200">{title}</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {UNIT_KEYS.map((u) => (
          <label key={u} className="flex items-center justify-between gap-2 text-xs">
            <span><Icon name={UNITS[u].icon} /> {UNITS[u].name} <span className="text-amber-100/40">({CLASS_NAME[UNITS[u].cls]})</span></span>
            <input type="number" min={0} className="input w-16 !py-0.5" value={v[u]} onChange={(e) => set({ ...v, [u]: Math.max(0, Number(e.target.value)) })} />
          </label>
        ))}
      </div>
      <label className="mt-2 flex items-center justify-between text-xs">Skill militer panglima
        <input type="number" min={0} max={100} className="input w-16 !py-0.5" value={cmd} onChange={(e) => setCmd(Number(e.target.value))} />
      </label>
    </div>
  );

export function BattleSim() {
  const [att, setAtt] = useState<Record<UnitKey, number>>({ ...zero(), milisi: 40, tombak: 20, pemanah: 20 });
  const [def, setDef] = useState<Record<UnitKey, number>>({ ...zero(), milisi: 30, pemanah: 10, kavaleri: 20 });
  const [attCmd, setAttCmd] = useState(40);
  const [defCmd, setDefCmd] = useState(40);
  const [fort, setFort] = useState(0.12);

  const r = useMemo(() => {
    const ac: Comp = att;
    const dc: Comp = def;
    const a = forceStrength(ac, dc, { commander: attCmd, morale: 1, fortMult: 1 });
    const d = forceStrength(dc, ac, { commander: defCmd, morale: 1, fortMult: 1 + fort });
    const h = { seed: 4242 };
    const rng = makeRng(h);
    let wins = 0;
    let al = 0;
    let dl = 0;
    const N = 800;
    for (let i = 0; i < N; i++) {
      const o = resolveStrengths(rng.next, a.strength, d.strength);
      if (o.attWins) wins++;
      al += o.attLoss;
      dl += o.defLoss;
    }
    return { a, d, p: wins / N, al: al / N, dl: dl / N };
  }, [att, def, attCmd, defCmd, fort]);



  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <BattleColumn title="Penyerang" v={att} set={setAtt} cmd={attCmd} setCmd={setAttCmd} />
        <div>
          <BattleColumn title="Bertahan" v={def} set={setDef} cmd={defCmd} setCmd={setDefCmd} />
          <label className="mt-2 flex items-center justify-between rounded-lg border border-amber-900/40 bg-black/30 p-2 text-xs">Bonus benteng bertahan (0,12 = 1 tembok)
            <input type="number" step={0.12} min={0} max={1} className="input w-20 !py-0.5" value={fort} onChange={(e) => setFort(Number(e.target.value))} />
          </label>
        </div>
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-4">
        <div className="panel p-2.5"><div className="text-xs text-amber-300/60">Kekuatan penyerang</div><b className="text-lg text-amber-100">{Math.round(r.a.strength)}</b><div className="text-[11px] text-amber-100/50">√({Math.round(r.a.attack)} × {Math.round(r.a.tough)})</div></div>
        <div className="panel p-2.5"><div className="text-xs text-amber-300/60">Kekuatan bertahan</div><b className="text-lg text-amber-100">{Math.round(r.d.strength)}</b><div className="text-[11px] text-amber-100/50">√({Math.round(r.d.attack)} × {Math.round(r.d.tough)})</div></div>
        <div className="panel p-2.5"><div className="text-xs text-amber-300/60">Peluang penyerang menang</div><b className={`text-lg ${r.p > 0.5 ? "text-emerald-300" : "text-red-300"}`}>{Math.round(r.p * 100)}%</b><div className="text-[11px] text-amber-100/50">800 simulasi acak ±15%</div></div>
        <div className="panel p-2.5"><div className="text-xs text-amber-300/60">Kerugian rata-rata</div><b className="text-lg text-amber-100">{Math.round(r.al * 100)}% / {Math.round(r.dl * 100)}%</b><div className="text-[11px] text-amber-100/50">penyerang / bertahan</div></div>
      </div>
    </div>
  );
}
