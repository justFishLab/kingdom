import * as Comlink from "comlink";
import type { EngineApi } from "./api";

let cached: Promise<EngineApi> | null = null;

export type EngineKind = "worker" | "main";
export let engineKind: EngineKind = "main";

/** Memuat mesin game di Web Worker. Bila worker gagal berjalan dalam 5 detik, jatuh kembali ke thread utama. */
export function getEngine(): Promise<EngineApi> {
  cached ??= (async () => {
    if (typeof Worker !== "undefined") {
      try {
        const worker = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module" });
        const remote = Comlink.wrap<EngineApi>(worker) as unknown as EngineApi;
        await Promise.race([
          Promise.resolve(remote.ping()),
          new Promise((_, reject) => setTimeout(() => reject(new Error("worker tidak merespons")), 5000)),
        ]);
        engineKind = "worker";
        return remote;
      } catch (e) {
        console.warn("Web Worker gagal, memakai thread utama:", e);
      }
    }
    const { createEngineApi } = await import("./api");
    engineKind = "main";
    return createEngineApi();
  })();
  return cached;
}

export const getEngineKind = () => engineKind;
