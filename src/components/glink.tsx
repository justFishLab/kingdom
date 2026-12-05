"use client";

import type { AnchorHTMLAttributes } from "react";
import { useGame } from "@/lib/game-store";

// Tautan internal game: "/npc/12" menjadi "#/<id-game>/npc/12" (router hash, tanpa muat ulang).
export default function Link({ href, ...rest }: { href: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const gid = useGame((s) => s.gid);
  const to = gid && href.startsWith("/") && href !== "/" ? `#/${gid}${href}` : href;
  return <a href={to} {...rest} />;
}
