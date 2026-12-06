import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NodeLoad, PresetId } from './types';
import { TRUSS_PRESETS } from './utils/presets';
import { EA_DEFAULT, YIELD_LIMIT_DEFAULT, computeTruckLoads, solveTruss } from './utils/trussSolver';
import { RibbonToolbar } from './components/RibbonToolbar';
import { Truss3DViewport } from './components/Truss3DViewport';
import { JointXRayPanel } from './components/JointXRayPanel';
import { StatusBar } from './components/StatusBar';

const TRUCK_WEIGHT = 90; // kN

export default function App() {
  const [presetId, setPresetId] = useState<PresetId>('warren');
  const preset = useMemo(() => TRUSS_PRESETS.find((p) => p.id === presetId)!, [presetId]);

  const [loads, setLoads] = useState<Record<number, NodeLoad>>(() => ({
    ...TRUSS_PRESETS[0].defaultLoads,
  }));
  const [selectedJoint, setSelectedJoint] = useState<number>(() => TRUSS_PRESETS[0].defaultJoint);
  const [yieldLimit, setYieldLimit] = useState<number>(YIELD_LIMIT_DEFAULT);
  const [deflectionScale, setDeflectionScale] = useState<number>(15);
  const [truckActive, setTruckActive] = useState<boolean>(false);
  const [truckX, setTruckX] = useState<number>(TRUSS_PRESETS[0].span * 0.25);

  const presetForEffect = useRef(preset);
  presetForEffect.current = preset;

  // Reset analysis state whenever the preset changes.
  useEffect(() => {
    setLoads({ ...presetForEffect.current.defaultLoads });
    setSelectedJoint(presetForEffect.current.defaultJoint);
    setTruckX(presetForEffect.current.span * 0.25);
    setTruckActive(false);
  }, [presetId]);

  // Truck drive animation (ping-pong across the deck).
  const truckDirRef = useRef(1);
  useEffect(() => {
    if (!truckActive) return;
    let raf = 0;
    let last = performance.now();
    const span = presetForEffect.current.span;
    const speed = span * 0.22; // m/s, proportional to span
    const step = (now: number): void => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTruckX((prev) => {
        let nx = prev + truckDirRef.current * speed * dt;
        if (nx >= span) {
          nx = span;
          truckDirRef.current = -1;
        } else if (nx <= 0) {
          nx = 0;
          truckDirRef.current = 1;
        }
        return nx;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [truckActive, presetId]);

  // Effective loads = user loads + live truck load (interpolated on the two
  // nearest bottom-chord joints) when the truck is driving.
  const effectiveLoads = useMemo<Record<number, NodeLoad>>(() => {
    const base: Record<number, NodeLoad> = {};
    for (const n of preset.nodes) {
      const l = loads[n.id];
      base[n.id] = { fx: l?.fx ?? 0, fy: l?.fy ?? 0 };
    }
    if (!truckActive) return base;
    const truck = computeTruckLoads(preset.nodes, truckX, TRUCK_WEIGHT);
    for (const n of preset.nodes) {
      base[n.id].fx += truck[n.id]?.fx ?? 0;
      base[n.id].fy += truck[n.id]?.fy ?? 0;
    }
    return base;
  }, [loads, truckActive, truckX, preset]);

  const analysisNodes = useMemo(
    () =>
      preset.nodes.map((n) => ({
        ...n,
        fx: effectiveLoads[n.id]?.fx ?? 0,
        fy: effectiveLoads[n.id]?.fy ?? 0,
      })),
    [preset, effectiveLoads],
  );

  const result = useMemo(
    () => solveTruss(analysisNodes, preset.members, { EA: EA_DEFAULT, yieldLimit }),
    [analysisNodes, preset.members, yieldLimit],
  );

  const handleSelectJoint = useCallback((id: number) => setSelectedJoint(id), []);
  const handlePresetChange = useCallback((id: PresetId) => setPresetId(id), []);
  const handleToggleTruck = useCallback(() => setTruckActive((v) => !v), []);
  const handleResetLoads = useCallback(() => {
    setLoads({ ...presetForEffect.current.defaultLoads });
  }, []);
  const handleZeroLoads = useCallback(() => {
    const zero: Record<number, NodeLoad> = {};
    for (const n of presetForEffect.current.nodes) zero[n.id] = { fx: 0, fy: 0 };
    setLoads(zero);
  }, []);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-slate-800">
      <RibbonToolbar
        preset={preset}
        result={result}
        truckActive={truckActive}
        onPresetChange={handlePresetChange}
        onToggleTruck={handleToggleTruck}
        onResetLoads={handleResetLoads}
        onZeroLoads={handleZeroLoads}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-0 min-w-0 flex-1">
          <Truss3DViewport
            preset={preset}
            result={result}
            deflectionScale={deflectionScale}
            selectedJoint={selectedJoint}
            onSelectJoint={handleSelectJoint}
            truckActive={truckActive}
            truckX={truckX}
            truckDir={truckDirRef.current}
          />
        </div>
        <JointXRayPanel
          preset={preset}
          result={result}
          selectedJoint={selectedJoint}
          onSelectJoint={handleSelectJoint}
          loads={loads}
          onLoadsChange={setLoads}
          yieldLimit={yieldLimit}
          onYieldLimitChange={setYieldLimit}
          deflectionScale={deflectionScale}
          onDeflectionScaleChange={setDeflectionScale}
          truckActive={truckActive}
        />
      </div>

      <StatusBar result={result} />
    </div>
  );
}
