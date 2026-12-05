import { KIN_LABEL, OFFICES } from "@/game/data";
import type { Kingdom, Npc } from "@/game/types";

export function npcTitle(n: Npc, k: Kingdom) {
  if (n.kin === "penguasa") return n.gender === "L" ? "Raja" : "Ratu";
  if (n.consort === "permaisuri") return n.gender === "P" ? "Permaisuri" : "Pangeran Konsort";
  if (n.consort === "selir") return n.gender === "P" ? "Selir" : "Pendamping";
  if (n.office) return OFFICES[n.office].name;
  if (n.kin === "abdi") return "Tokoh Faksi";
  return KIN_LABEL[n.kin] ?? (k ? "Kerabat" : "");
}

export function npcStatusLabel(n: Npc) {
  if (!n.alive) return `Wafat: ${n.deathCause ?? "tak diketahui"}`;
  if (n.status === "dipenjara") return "Dipenjara";
  if (n.status === "diasingkan") return n.note ?? "Diasingkan";
  return "Aktif";
}
