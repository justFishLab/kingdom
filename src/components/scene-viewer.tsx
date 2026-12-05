"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Portrait } from "@/components/portrait";
import type { Emotion, Scene, SceneSetting, Tempo } from "@/game/types";
import { useGame } from "@/lib/game-store";

const TEMPO_MS: Record<Tempo, number> = { pelan: 38, tenang: 27, hangat: 25, tegang: 19, dingin: 31, cepat: 12 };
const TEMPO_COLOR: Record<Tempo, string> = { pelan: "#a78bfa", tenang: "#9ca3af", hangat: "#f0b43a", tegang: "#f87171", dingin: "#60a5fa", cepat: "#fb923c" };
const PUNCT: Record<string, number> = { ",": 150, ";": 220, ":": 200, ".": 340, "?": 380, "!": 300, "…": 520, "—": 240 };
const MOOD_LABEL: Record<Scene["mood"], string> = { hangat: "hangat", tegang: "tegang", gelap: "gelap", khidmat: "khidmat", lembut: "lembut" };

function Garden() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "linear-gradient(180deg,#f9b46a 0%,#e0707a 24%,#7a3f86 52%,#241438 78%,#0b0716 100%)" }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <radialGradient id="gsun"><stop offset="0" stopColor="#fff1c9" /><stop offset="1" stopColor="#ffb86b" stopOpacity="0" /></radialGradient>
          <radialGradient id="glan"><stop offset="0" stopColor="#ffd98a" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx="880" cy="250" r="210" fill="url(#gsun)" />
        <circle cx="880" cy="250" r="52" fill="#fff0c8" />
        <path d="M0 360 Q200 300 400 350 T800 340 T1200 330 L1200 600 L0 600Z" fill="#3a2150" />
        <path d="M0 420 Q250 370 500 410 T1000 400 T1200 390 L1200 600 L0 600Z" fill="#241438" />
        {[[120, 390], [270, 410], [960, 395], [1100, 410]].map(([x, y]) => (
          <g key={x}><rect x={x - 5} y={y} width="10" height="60" fill="#150b24" /><ellipse cx={x} cy={y - 10} rx="46" ry="52" fill="#1a0f2c" /></g>
        ))}
        <ellipse cx="600" cy="515" rx="360" ry="44" fill="#6a4a9a" opacity="0.5" />
        <path d="M300 510 H900 M360 524 H840" stroke="#ffd98a" strokeWidth="1.5" opacity="0.35" />
        <rect y="560" width="1200" height="40" fill="#120a1e" />
        {Array.from({ length: 21 }).map((_, i) => <rect key={i} x={i * 60 + 10} y="528" width="14" height="36" rx="3" fill="#1b1030" />)}
        <rect y="524" width="1200" height="8" fill="#1f1236" />
        {[[300, 470], [900, 470], [600, 430]].map(([x, y]) => (
          <g key={x}><circle cx={x} cy={y} r="44" fill="url(#glan)" /><circle cx={x} cy={y} r="6" fill="#fff0c0" /></g>
        ))}
      </svg>
    </div>
  );
}

function Chamber() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "radial-gradient(70% 55% at 50% 62%, rgba(255,160,70,.3), transparent 70%), linear-gradient(180deg,#2a0c14,#120509)" }}>
      <div className="absolute left-1/2 top-[7%] h-[46%] w-[20%] -translate-x-1/2 overflow-hidden rounded-t-full border-4 border-[#3a2418]" style={{ background: "linear-gradient(180deg,#27406a,#0e1630)" }}>
        <div className="absolute right-[18%] top-[14%] h-7 w-7 rounded-full" style={{ background: "#e8f0ff", boxShadow: "0 0 24px 8px rgba(190,210,255,.5)" }} />
        <div className="absolute inset-0 opacity-70" style={{ backgroundImage: "repeating-linear-gradient(100deg, rgba(180,200,255,.28) 0 1px, transparent 1px 9px)" }} />
      </div>
      <div className="absolute inset-y-0 left-0 w-[26%]" style={{ background: "repeating-linear-gradient(90deg,#6a1a2a 0 16px,#4a0f1c 16px 32px)", boxShadow: "inset -40px 0 50px rgba(0,0,0,.6)" }} />
      <div className="absolute inset-y-0 right-0 w-[26%]" style={{ background: "repeating-linear-gradient(90deg,#4a0f1c 0 16px,#6a1a2a 16px 32px)", boxShadow: "inset 40px 0 50px rgba(0,0,0,.6)" }} />
      <div className="absolute inset-x-0 top-0 h-[7%]" style={{ background: "linear-gradient(180deg,#2a0810,#5a1424)" }} />
      <div className="absolute inset-x-[24%] bottom-0 h-[30%] rounded-t-[40px]" style={{ background: "linear-gradient(180deg,#4a1626,#1a0810)", boxShadow: "inset 0 14px 30px rgba(255,150,80,.18)" }} />
      <div className="absolute bottom-[26%] left-[34%] h-8 w-24 rounded-full bg-[#e9dcc8]/80" />
      {[22, 74].map((x) => (
        <div key={x} className="flicker absolute bottom-[34%] h-24 w-24 rounded-full" style={{ left: `${x}%`, background: "radial-gradient(circle, rgba(255,190,100,.55), transparent 65%)" }}>
          <div className="absolute bottom-[24%] left-1/2 h-9 w-2 -translate-x-1/2 rounded bg-[#f1e4c3]" />
          <div className="absolute bottom-[56%] left-1/2 h-3 w-1.5 -translate-x-1/2 rounded-full bg-[#ffd27a]" />
        </div>
      ))}
    </div>
  );
}

function Backdrop({ setting }: { setting: SceneSetting }) {
  if (setting === "taman") return <Garden />;
  if (setting === "kamar") return <Chamber />;
  const tint = setting === "rahasia" ? "rgba(18,32,66,.7)" : setting === "penjara" ? "rgba(6,6,8,.78)" : setting === "tabib" ? "rgba(40,50,30,.6)" : "rgba(60,35,10,.55)";
  return (
    <div className="absolute inset-0">
      <div className="scene-bg absolute inset-0" style={{ backgroundImage: `linear-gradient(${tint},${tint}), url(/textures/stone.jpg)`, backgroundSize: "auto, 520px" }} />
      {setting !== "penjara" && [18, 82].map((x) => <div key={x} className="flicker absolute top-[22%] h-40 w-40 -translate-x-1/2 rounded-full" style={{ left: `${x}%`, background: "radial-gradient(circle, rgba(255,170,80,.45), transparent 66%)" }} />)}
    </div>
  );
}

function useWidth() {
  const [w, setW] = useState(1200);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

function Player({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const gid = useGame((s) => s.gid);
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(0);
  const [done, setDone] = useState(false);
  const [ended, setEnded] = useState(false);
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showLog, setShowLog] = useState(false);
  const [showCore, setShowCore] = useState(false);
  const doneRef = useRef(false);
  const w = useWidth();
  const beats = scene.beats;
  const beat = beats[idx];

  const advance = useCallback(() => {
    if (idx + 1 >= beats.length) setEnded(true);
    else setIdx(idx + 1);
  }, [idx, beats.length]);

  useEffect(() => {
    if (ended || !beat) return;
    doneRef.current = false;
    // Reset asynchronously with the playback timers when a new beat begins.
    const reset = setTimeout(() => {
      if (doneRef.current) return;
      setShown(0);
      setDone(beat.k === "jeda");
    }, 0);
    if (beat.k === "jeda") {
      const t = setTimeout(advance, 950 / speed);
      return () => { clearTimeout(reset); clearTimeout(t); };
    }
    const text = beat.text;
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (doneRef.current) return;
      i++;
      setShown(i);
      if (i >= text.length) {
        doneRef.current = true;
        setDone(true);
        return;
      }
      const pause = text[i] === " " ? (PUNCT[text[i - 1]] ?? 0) : 0;
      timer = setTimeout(step, (TEMPO_MS[beat.tempo] + pause) / speed);
    };
    timer = setTimeout(step, 160 / speed);
    return () => { clearTimeout(reset); clearTimeout(timer); };
    // advance sengaja tidak menjadi dependensi: efek ini hanya dijalankan ulang saat beat/kecepatan berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, speed, ended, scene.id]);

  useEffect(() => {
    if (!auto || !done || ended || !beat || beat.k === "jeda") return;
    const t = setTimeout(advance, ((beat.fade ? 1900 : 650) + beat.text.length * 16) / speed);
    return () => clearTimeout(t);
  }, [auto, done, ended, beat, advance, speed]);

  const next = useCallback(() => {
    if (ended || !beat) return;
    if (beat.k !== "jeda" && !doneRef.current) {
      doneRef.current = true;
      setShown(beat.text.length);
      setDone(true);
      return;
    }
    advance();
  }, [ended, beat, advance]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "a" || e.key === "A") setAuto((x) => !x);
      else if (e.key === "l" || e.key === "L") setShowLog((x) => !x);
      else if (e.key === "p" || e.key === "P") setShowCore((x) => !x);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, next]);

  const emo = useMemo(() => {
    const m: Emotion[] = scene.cast.map(() => "netral");
    for (let i = 0; i <= idx; i++) {
      const b = beats[i];
      if (b && b.k !== "jeda" && m[b.who] !== undefined) m[b.who] = b.emo;
    }
    return m;
  }, [scene.cast, beats, idx]);

  const restart = () => {
    doneRef.current = false;
    setIdx(0);
    setShown(0);
    setDone(false);
    setEnded(false);
  };
  const speaker = beat && beat.k !== "narasi" ? beat.who : -1;
  const size = w < 700 ? 120 : w < 1100 ? 170 : 215;
  const who = beat ? scene.cast[beat.who] : undefined;
  const first = (n: string) => n.split(" ")[0];
  const typed = beat && beat.k !== "jeda" ? beat.text.slice(0, shown) : "";
  const history = beats.slice(0, idx + (done ? 1 : 0)).filter((b) => b.k !== "jeda");

  const textClass =
    beat?.k === "narasi" ? "italic text-amber-100/80" : beat?.k === "batin" ? "italic text-sky-200/90" : beat?.k === "aksi" ? "italic text-amber-200/80" : "text-amber-50";

  return (
    <div className="fixed inset-0 z-[120] select-none overflow-hidden bg-black text-amber-50" role="dialog" aria-modal="true" aria-label={scene.title} onClick={next}>
      <Backdrop setting={scene.setting} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/60" />
      {scene.mood === "gelap" && <div className="absolute inset-0 bg-[radial-gradient(circle,transparent_40%,rgba(0,0,0,.65))]" />}

      <div className="absolute inset-x-0 top-0 z-20 flex flex-wrap items-center gap-2 p-3" onClick={(e) => e.stopPropagation()}>
        <div className="mr-auto min-w-0">
          <div className="label-caps text-[10px] tracking-[0.2em] text-amber-300/80">{scene.place} · bulan {scene.turn}</div>
          <div className="h-title gold-text truncate text-2xl leading-tight">{scene.title}</div>
        </div>
        <span className="chip">Suasana: {MOOD_LABEL[scene.mood]}</span>
        <button type="button" className={`btn btn-sm ${auto ? "btn-gold" : ""}`} onClick={() => setAuto((x) => !x)} title="Pintasan: A"><Icon name="play" size={12} /> Otomatis</button>
        <select className="input !py-1 text-xs" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Kecepatan">
          <option value={0.6}>Lambat</option><option value={1}>Normal</option><option value={1.7}>Cepat</option>
        </select>
        <button type="button" className="btn btn-sm" onClick={() => setShowLog((x) => !x)} title="Pintasan: L"><Icon name="book" size={12} /> Riwayat</button>
        <button type="button" className="btn btn-sm" onClick={() => setShowCore((x) => !x)} title="Pintasan: P"><Icon name="calculator" size={12} /> Proses inti</button>
        <button type="button" className="btn btn-sm" onClick={() => setEnded(true)}><Icon name="skip" size={12} /> Lewati</button>
        <button type="button" className="btn btn-sm btn-red" onClick={onClose} aria-label="Tutup adegan"><Icon name="x" size={12} /> Tutup</button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-[33%] top-16 z-10 flex items-end justify-between px-[3%] md:bottom-[31%] md:px-[9%]">
        {scene.cast.slice(0, 3).map((c, i) => {
          const active = speaker === i;
          const dim = speaker >= 0 && !active;
          return (
            <div key={`${c.id}-${i}`} className="flex flex-col items-center transition-transform duration-300" style={{ transform: active ? "translateY(-10px) scale(1.04)" : "none", order: i === 0 ? 0 : i === 1 ? 2 : 1 }}>
              <Portrait face={c.face} gender={c.gender} age={c.age} culture={c.culture} faction={c.faction ?? "rakyat"} emotion={emo[i]} crown={c.crown} size={size} dim={dim} flip={i === 1} ring={active ? "#e8b84a" : undefined} />
              <div className="mt-1.5 rounded-full border border-amber-700/50 bg-black/65 px-3 py-0.5 text-center text-xs">
                <b className="text-amber-100">{first(c.name)}</b> <span className="text-amber-100/60">{c.role}</span>
              </div>
            </div>
          );
        })}
      </div>

      {beat?.fade && !ended && (
        <div className="absolute inset-0 z-[25] grid place-items-center bg-black px-8 text-center">
          <p className="lead max-w-xl text-2xl italic text-amber-100/90">{typed}<span className="caret">|</span></p>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 z-20 p-3 md:p-5">
        <div className="panel panel-velvet mx-auto max-w-4xl p-4 md:p-5">
          {beat && beat.k !== "jeda" && (
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              {(beat.k === "ucap" || beat.k === "batin") && who && <span className="h-title text-lg text-amber-300">{beat.k === "batin" ? `${first(who.name)} (dalam hati)` : first(who.name)}</span>}
              {beat.k === "narasi" && <span className="label-caps text-[10px] text-amber-300/70">Narasi</span>}
              {beat.k === "aksi" && <span className="label-caps text-[10px] text-amber-300/70">Gerak</span>}
              <span className="chip !py-0 text-[10px]" style={{ borderColor: TEMPO_COLOR[beat.tempo] }}>tempo {beat.tempo}</span>
              {beat.k !== "narasi" && <span className="chip !py-0 text-[10px]">nada {beat.emo}</span>}
            </div>
          )}
          <div className="relative min-h-[4.6rem]">
            {beat?.k === "jeda" ? (
              <p className="lead text-2xl tracking-[0.5em] text-amber-100/60">. . .</p>
            ) : (
              <>
                <p className={`lead invisible text-lg leading-relaxed md:text-xl ${textClass}`}>{beat?.k === "ucap" ? `"${beat.text}"` : beat?.k === "aksi" && who ? `${first(who.name)} ${beat.text}.` : beat?.text}</p>
                <p key={idx} className={`lead beat-in absolute inset-0 text-lg leading-relaxed md:text-xl ${textClass}`}>
                  {beat?.k === "ucap" && "\u201C"}
                  {beat?.k === "aksi" && who && <b className="not-italic text-amber-100">{first(who.name)} </b>}
                  {typed}
                  {!done && <span className="caret text-amber-300">|</span>}
                  {beat?.k === "ucap" && done && "\u201D"}
                  {beat?.k === "aksi" && done && "."}
                </p>
              </>
            )}
          </div>
          <div className="mt-3 flex items-end gap-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex h-8 flex-1 items-end gap-[2px]" title="Ritme percakapan: tinggi = panjang kalimat, warna = tempo">
              {beats.map((b, i) => (
                <button key={i} type="button" aria-label={`ketukan ${i + 1}`} onClick={() => { doneRef.current = false; setEnded(false); setIdx(i); }} className="flex-1 rounded-sm transition-opacity" style={{ height: `${b.k === "jeda" ? 8 : 12 + Math.min(70, b.text.length / 2.2)}%`, background: TEMPO_COLOR[b.tempo], opacity: i === idx ? 1 : i < idx ? 0.65 : 0.25, outline: i === idx ? "1px solid #fff" : "none" }} />
              ))}
            </div>
            <div className="shrink-0 text-right text-[11px] text-amber-100/50">
              {idx + 1}/{beats.length}<br />Spasi: lanjut
            </div>
          </div>
        </div>
      </div>

      {showLog && (
        <div className="absolute inset-y-14 right-3 z-30 w-[min(92vw,26rem)] overflow-y-auto rounded-xl border border-amber-700/50 bg-black/90 p-3" onClick={(e) => e.stopPropagation()}>
          <div className="label-caps mb-2 text-[11px] text-amber-300/80">Riwayat percakapan</div>
          <ul className="space-y-1.5 text-sm">
            {history.map((b, i) => (
              <li key={i} className={b.k === "narasi" ? "italic text-amber-100/60" : b.k === "batin" ? "italic text-sky-200/80" : "text-amber-50/90"}>
                {b.k === "ucap" && <b className="text-amber-300">{first(scene.cast[b.who]?.name ?? "")}: </b>}
                {b.k === "aksi" && <b className="text-amber-200/80">{first(scene.cast[b.who]?.name ?? "")} </b>}
                {b.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(showCore || ended) && (
        <div className={`absolute z-30 ${ended ? "inset-0 grid place-items-center bg-black/65 p-4" : "inset-y-14 left-3 w-[min(92vw,24rem)]"}`} onClick={(e) => e.stopPropagation()}>
          <div className={`panel panel-velvet w-full overflow-y-auto p-4 ${ended ? "max-h-[88vh] max-w-xl p-5" : "max-h-full"}`}>
            {ended && <div className="label-caps text-[10px] tracking-[0.2em] text-amber-300/80">Adegan selesai</div>}
            <h3 className="h-title gold-text text-2xl">{ended ? scene.title : "Proses inti"}</h3>
            {ended && <p className="lead mt-1 text-amber-50/90">{scene.outcome}</p>}
            <div className="label-caps mb-1 mt-3 text-[11px] text-amber-300/80">Yang terjadi di balik layar</div>
            <ul className="space-y-1.5 text-sm">
              {scene.core.map((r, i) => (
                <li key={i} className="rounded-lg border border-amber-900/40 bg-black/35 px-2.5 py-1.5">
                  <div className="flex justify-between gap-3"><span className="text-amber-100/75">{r.label}</span><b className={r.tone === "good" ? "text-emerald-300" : r.tone === "bad" ? "text-red-300" : "text-amber-100"}>{r.value}</b></div>
                  {r.note && <div className="text-[11px] text-amber-100/50">{r.note}</div>}
                </li>
              ))}
            </ul>
            {scene.intimate && <p className="mt-2 text-[11px] text-amber-100/45">Adegan ini sengaja ditutup tirai pada bagian terpenting.</p>}
            {ended && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn" onClick={restart}><Icon name="play" size={13} /> Ulangi adegan</button>
                <button type="button" className="btn" onClick={() => { if (gid) window.location.hash = `#/${gid}/adegan`; onClose(); }}><Icon name="theater" size={13} /> Arsip adegan</button>
                <button type="button" className="btn btn-gold ml-auto" onClick={onClose}>Lanjutkan memerintah</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SceneViewer() {
  const scene = useGame((s) => (s.sceneId == null ? null : s.state?.scenes.find((x) => x.id === s.sceneId) ?? null));
  const close = useGame((s) => s.closeScene);
  if (!scene) return null;
  return <Player key={scene.id} scene={scene} onClose={close} />;
}
