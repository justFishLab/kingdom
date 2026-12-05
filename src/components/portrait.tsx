import { useId, useMemo } from "react";
import { portraitMarkup } from "@/components/face-art";
import type { FaceGene } from "@/game/faces";
import type { CrownKind, CultureKey, Emotion, FactionKey, Npc } from "@/game/types";

export type { CrownKind } from "@/game/types";

export interface PortraitProps {
  face: FaceGene;
  gender: "L" | "P";
  age: number;
  culture: CultureKey;
  faction?: FactionKey;
  emotion?: Emotion;
  crown?: CrownKind | null;
  size?: number;
  dim?: boolean;
  ring?: string;
  flip?: boolean;
  className?: string;
  title?: string;
}

export function Portrait({ face, gender, age, culture, faction = "bangsawan", emotion = "netral", crown = null, size = 96, dim = false, ring, flip = false, className = "", title }: PortraitProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const markup = useMemo(
    () => portraitMarkup({ face, gender, age, culture, faction, emotion, crown }).replace(/__P__/g, `p${uid}`),
    [face, gender, age, culture, faction, emotion, crown, uid],
  );
  return (
    <span
      className={`portrait relative inline-block overflow-hidden ${className}`}
      title={title}
      role="img"
      aria-label={title ?? "potret"}
      style={{
        width: size,
        height: Math.round(size * 1.2),
        borderRadius: Math.max(8, size * 0.09),
        boxShadow: `${ring ? `0 0 0 3px ${ring}, ` : "0 0 0 1px rgba(232,184,74,.55), "}inset 0 0 0 1px rgba(0,0,0,.6), 0 6px 16px rgba(0,0,0,.5)`,
        filter: dim ? "brightness(.55) saturate(.7)" : undefined,
        transition: "filter .25s",
      }}
    >
      <span className="block h-full w-full" style={flip ? { transform: "scaleX(-1)" } : undefined} dangerouslySetInnerHTML={{ __html: markup }} />
      <span className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ boxShadow: "inset 0 0 0 2px rgba(232,184,74,.35), inset 0 0 14px rgba(0,0,0,.45)" }} />
    </span>
  );
}

export function defaultEmotion(n: Pick<Npc, "kasih" | "jealousy" | "loyalty" | "gentar">): Emotion {
  if (n.jealousy > 60 || n.loyalty < 28) return "curiga";
  if (n.gentar > 70) return "takut";
  if (n.kasih > 72) return "tenang";
  return "netral";
}

export function NpcFace({ n, size = 64, emotion, heir = false, dim, ring, flip }: { n: Npc; size?: number; emotion?: Emotion; heir?: boolean; dim?: boolean; ring?: string; flip?: boolean }) {
  const crown: CrownKind | null =
    n.kin === "penguasa" ? (n.gender === "L" ? "raja" : "ratu")
    : n.consort === "permaisuri" ? (n.gender === "P" ? "tiara" : "lingkar")
    : n.consort === "selir" ? (n.gender === "P" ? "kuntum" : "lingkar")
    : heir ? "lingkar" : null;
  return <Portrait face={n.face} gender={n.gender} age={n.age} culture={n.culture} faction={n.faction} emotion={emotion ?? defaultEmotion(n)} crown={crown} size={size} dim={dim} ring={ring} flip={flip} title={n.name} />;
}
