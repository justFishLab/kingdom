"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Icon } from "@/components/icon";

export interface PanZoom {
  zoom: number;
  pan: { x: number; y: number };
  handlers: {
    onPointerDown: (e: RPointerEvent<SVGSVGElement>) => void;
    onPointerMove: (e: RPointerEvent<SVGSVGElement>) => void;
    onPointerUp: (e: RPointerEvent<SVGSVGElement>) => void;
  };
  zoomBy: (f: number) => void;
  reset: () => void;
  dragging: boolean;
}

/** Geser dan zoom SVG: gulir untuk zoom di kursor, seret untuk menggeser, tombol untuk kontrol. */
export function usePanZoom(vw: number, vh: number, min = 0.5, max = 3.2): readonly [PanZoom, (node: SVGSVGElement | null) => void] {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const ref = useRef<SVGSVGElement | null>(null);
  const attach = useCallback((node: SVGSVGElement | null) => { ref.current = node; }, []);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const toLocal = useCallback((cx: number, cy: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return { x: vw / 2, y: vh / 2 };
    return { x: ((cx - r.left) / r.width) * vw, y: ((cy - r.top) / r.height) * vh };
  }, [vw, vh]);

  const onWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.14 : 1 / 1.14;
      setZoom((z) => {
        const nz = Math.max(min, Math.min(max, z * f));
        const m = toLocal(e.clientX, e.clientY);
        setPan((p) => ({ x: m.x - ((m.x - p.x) * nz) / z, y: m.y - ((m.y - p.y) * nz) / z }));
        return nz;
      });
    },
    [min, max, toLocal],
  );
  // React mendaftarkan wheel secara pasif; listener native diperlukan agar halaman
  // tidak ikut bergulir ketika roda mouse dipakai untuk memperbesar peta.
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [onWheel]);
  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    ref.current = e.currentTarget;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    setDragging(true);
  };
  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (!drag.current || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const dx = ((e.clientX - drag.current.x) / r.width) * vw;
    const dy = ((e.clientY - drag.current.y) / r.height) * vh;
    setPan({ x: drag.current.px + dx, y: drag.current.py + dy });
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };
  const zoomBy = (f: number) => setZoom((z) => Math.max(min, Math.min(max, z * f)));
  const reset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  return [{ zoom, pan, handlers: { onPointerDown, onPointerMove, onPointerUp }, zoomBy, reset, dragging }, attach] as const;
}

export function ZoomBar({ pz, extra }: { pz: PanZoom; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" className="btn btn-sm" onClick={() => pz.zoomBy(1.25)} aria-label="Zoom masuk"><Icon name="plus" size={14} /></button>
      <button type="button" className="btn btn-sm" onClick={() => pz.zoomBy(1 / 1.25)} aria-label="Zoom keluar"><Icon name="minus" size={14} /></button>
      <button type="button" className="btn btn-sm" onClick={pz.reset}>Reset</button>
      <span className="chip">zoom {Math.round(pz.zoom * 100)}%</span>
      {extra}
    </div>
  );
}
