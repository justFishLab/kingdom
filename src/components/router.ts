"use client";

import { useMemo, useSyncExternalStore } from "react";

// Router hash: berpindah halaman tidak memicu permintaan jaringan maupun muat ulang, sehingga posisi gulir sidebar dan konten tetap terjaga.
export interface Route {
  gid: string;
  view: string;
  arg: string;
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function parseHash(h: string): Route {
  const parts = h.replace(/^#\/?/, "").split("/").filter(Boolean);
  return { gid: parts[0] ?? "", view: parts[1] ?? "istana", arg: parts[2] ?? "" };
}

export function useRoute(): Route {
  const h = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return useMemo(() => parseHash(h), [h]);
}

export const hrefFor = (gid: string, view: string, arg = "") => `#/${gid}/${view}${arg ? `/${arg}` : ""}`;
