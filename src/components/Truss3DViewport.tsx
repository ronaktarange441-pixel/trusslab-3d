import { memo, useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Focus, MousePointerClick } from 'lucide-react';
import type { SolveResult, TrussPreset } from '../types';
import { TrussScene } from '../three/TrussScene';
import { fmt } from '../utils/format';

interface Truss3DViewportProps {
  preset: TrussPreset;
  result: SolveResult;
  deflectionScale: number;
  selectedJoint: number;
  onSelectJoint: (nodeId: number) => void;
  truckActive: boolean;
  truckX: number;
  truckDir: number;
}

export const Truss3DViewport = memo(function Truss3DViewport({
  preset,
  result,
  deflectionScale,
  selectedJoint,
  onSelectJoint,
  truckActive,
  truckX,
  truckDir,
}: Truss3DViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<TrussScene | null>(null);
  const onSelectJointRef = useRef(onSelectJoint);
  onSelectJointRef.current = onSelectJoint;
  const downRef = useRef({ x: 0, y: 0, t: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const scene = new TrussScene({ container, preset });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [preset]);

  useEffect(() => {
    sceneRef.current?.update(result, deflectionScale, selectedJoint);
  }, [result, deflectionScale, selectedJoint]);

  useEffect(() => {
    sceneRef.current?.setTruck(truckActive && preset.kind === 'bridge', truckX, truckDir);
  }, [truckActive, truckX, truckDir, preset.kind]);

  const handlePointerDown = useCallback((e: ReactPointerEvent) => {
    downRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  }, []);

  const handlePointerUp = useCallback(
    (e: ReactPointerEvent) => {
      const d = downRef.current;
      const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
      const held = performance.now() - d.t;
      if (held < 450 && moved < 8) {
        const id = sceneRef.current?.selectJointAt(e.clientX, e.clientY);
        if (id !== undefined && id !== null) onSelectJointRef.current(id);
      }
    },
    [],
  );

  const handleResetCamera = useCallback(() => {
    sceneRef.current?.resetCamera();
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className="relative h-full w-full min-h-0 overflow-hidden bg-[#E2E8F0]"
    >
      {/* Top-left: preset info */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 rounded border border-slate-300 bg-white px-3 py-2 shadow-sm">
        <div className="text-[13px] font-bold leading-tight text-slate-900">{preset.name}</div>
        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
          {preset.subtitle} · span L = {fmt(preset.span, 1)} m
        </div>
        <div className="mt-1 flex items-center gap-3 font-mono text-[10px] font-semibold tabular-nums">
          <span className="text-[#0284C7]">
            T: {result.members.filter((m) => m.sign === 'T').length}
          </span>
          <span className="text-[#DC2626]">
            C: {result.members.filter((m) => m.sign === 'C').length}
          </span>
          <span className="text-[#D97706]">Z: {result.zeroForceCount}</span>
        </div>
      </div>

      {/* Top-right: live telemetry */}
      <div className="pointer-events-none absolute right-3 top-3 z-10 rounded border border-slate-300 bg-white px-3 py-2 text-right shadow-sm">
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
          100% Off-line · Procedural Geometry
        </div>
        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-700">
          max δ = {(result.maxDeflection * 1000).toFixed(1)} mm
          <span className="mx-1 text-slate-300">|</span> scale {fmt(deflectionScale, 1)}×
        </div>
        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
          EA = 18 000 kN · Yield = {result.members.some((m) => m.isBuckled) ? 'EXCEEDED' : 'OK'}
        </div>
      </div>

      {/* Buckling alert banner */}
      {result.buckledCount > 0 && (
        <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded border-2 border-red-800 bg-[#DC2626] px-4 py-1.5 shadow-md">
          <span className="whitespace-nowrap text-[11px] font-extrabold tracking-wide text-white">
            ⚠ MEMBER BUCKLED — CAPACITY EXCEEDED ({result.buckledCount} member
            {result.buckledCount > 1 ? 's' : ''})
          </span>
        </div>
      )}

      {/* Truck telemetry chip while driving */}
      {truckActive && preset.kind === 'bridge' && (
        <div className="pointer-events-none absolute bottom-9 left-1/2 z-10 -translate-x-1/2 rounded border border-slate-300 bg-white px-3 py-1 shadow-sm">
          <span className="whitespace-nowrap font-mono text-[10px] font-semibold tabular-nums text-slate-600">
            90 kN dump truck @ x = {fmt(truckX, 2)} m / {fmt(preset.span, 1)} m
          </span>
        </div>
      )}

      {/* Engineering status legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-col gap-1 rounded border border-slate-300 bg-white px-3 py-2 text-[10px] font-semibold text-slate-700 shadow-sm">
        <span className="flex items-center gap-2">
          <i className="inline-block h-2 w-6 rounded-sm bg-[#0284C7]" /> Tension &gt; +0.05 kN
        </span>
        <span className="flex items-center gap-2">
          <i className="inline-block h-2 w-6 rounded-sm bg-[#DC2626]" /> Compression &lt; −0.05 kN
        </span>
        <span className="flex items-center gap-2">
          <i className="inline-block h-2 w-6 border border-dashed border-[#D97706] bg-white" />{' '}
          Zero-Force · |N| ≤ 0.05 kN
        </span>
        <span className="flex items-center gap-2">
          <i className="inline-block h-2 w-6 rounded-sm bg-[#059669]" /> Support Reactions RAx, RAy,
          RBy
        </span>
      </div>

      {/* Interaction hints */}
      <div className="pointer-events-none absolute bottom-3 right-3 z-10 flex items-center gap-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[9.5px] font-semibold text-slate-500 shadow-sm">
        <MousePointerClick size={12} className="text-sky-600" />
        Click a joint sphere to open Method of Joints · Drag to orbit · Scroll to zoom
      </div>

      {/* Reset camera */}
      <button
        onClick={handleResetCamera}
        className="absolute right-3 top-16 z-10 flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 shadow-sm transition-colors hover:border-sky-400 hover:text-sky-700"
        title="Reset camera framing"
      >
        <Focus size={12} /> Frame
      </button>
    </div>
  );
});
