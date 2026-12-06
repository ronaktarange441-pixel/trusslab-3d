import { memo } from 'react';
import type { ReactNode } from 'react';
import { Crosshair, Loader, Sigma, ShieldCheck } from 'lucide-react';
import type { MemberResult, NodeLoad, SolveResult, TrussPreset } from '../types';
import { fmt, fmtSigned } from '../utils/format';

function colorFor(m: MemberResult): string {
  return m.sign === 'T'
    ? 'text-[#0284C7]'
    : m.sign === 'C'
      ? 'text-[#DC2626]'
      : 'text-[#D97706]';
}

interface FBDProps {
  preset: TrussPreset;
  result: SolveResult;
  jointId: number;
}

function clampLen(mag: number, k: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, mag * k));
}

/** Crisp SVG Free-Body-Diagram of the isolated joint with cut members. */
function JointFBD({ result, jointId }: FBDProps) {
  const node = result.nodes[jointId];
  const members = result.members.filter((m) => m.i === jointId || m.j === jointId);

  type Ray = {
    m: MemberResult;
    thetaDeg: number;
    svgX: number;
    svgY: number;
    perpX: number;
    perpY: number;
    color: string;
    dashed: boolean;
    label: string;
  };

  const rays: Ray[] = members.map((m) => {
    const otherId = m.i === jointId ? m.j : m.i;
    const other = result.nodes[otherId];
    const thetaDeg = (Math.atan2(other.y - node.y, other.x - node.x) * 180) / Math.PI;
    const rad = (thetaDeg * Math.PI) / 180;
    const svgX = Math.cos(rad);
    const svgY = -Math.sin(rad);
    const color = m.sign === 'T' ? '#0284C7' : m.sign === 'C' ? '#DC2626' : '#D97706';
    const signText = m.sign === 'T' ? 'T' : m.sign === 'C' ? 'C' : 'Z';
    return {
      m,
      thetaDeg,
      svgX,
      svgY,
      perpX: -svgY,
      perpY: svgX,
      color,
      dashed: m.sign === 'Z',
      label: `${Math.abs(m.N).toFixed(1)} kN (${signText})`,
    };
  });

  const applied = Math.hypot(node.fx, node.fy);
  const loadRay =
    applied > 0.05 ? { mag: applied, sx: node.fx / applied, sy: -node.fy / applied } : null;

  return (
    <svg className="h-auto w-full" viewBox="-175 -175 350 350">
      <defs>
        <pattern id="fbdDots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="#CBD5E1" />
        </pattern>
      </defs>

      <rect x="-175" y="-175" width="350" height="350" fill="url(#fbdDots)" />
      <circle r="40" fill="none" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="3 4" />

      {/* Member cut stubs */}
      {rays.map((ray) => (
        <line
          key={'stub' + ray.m.id}
          x1={ray.svgX * 6}
          y1={ray.svgY * 6}
          x2={ray.svgX * 36}
          y2={ray.svgY * 36}
          stroke="#94A3B8"
          strokeWidth="1.2"
          strokeDasharray={ray.dashed ? '4 3' : undefined}
        />
      ))}

      {/* External load arrow at the pin */}
      {loadRay && (
        <g key="load">
          <line
            x1={loadRay.sx * 8}
            y1={loadRay.sy * 8}
            x2={loadRay.sx * 46}
            y2={loadRay.sy * 46}
            stroke="#DC2626"
            strokeWidth="2.2"
          />
          <polygon
            points={`${loadRay.sx * 46},${loadRay.sy * 46} ${loadRay.sx * 39 + loadRay.sy * 3.4},${loadRay.sy * 39 - loadRay.sx * 3.4} ${loadRay.sx * 39 - loadRay.sy * 3.4},${loadRay.sy * 39 + loadRay.sx * 3.4}`}
            fill="#DC2626"
          />
          <text
            x={loadRay.sx * 56}
            y={loadRay.sy * 56}
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="#B91C1C"
            fontFamily="Consolas, monospace"
          >
            {node.fy !== 0 ? `Fy=${fmt(node.fy)}` : `Fx=${fmt(node.fx)}`}
          </text>
        </g>
      )}

      {/* Force vectors — tension points away, compression points toward the pin */}
      {rays.map((ray) => {
        const factor = ray.m.N >= 0 ? 1 : -1;
        const dirX = ray.svgX * factor;
        const dirY = ray.svgY * factor;
        const len = clampLen(Math.abs(ray.m.N), 0.36, 10, 60);
        const sx2 = dirX * 10;
        const sy2 = dirY * 10;
        const ex = dirX * (10 + len);
        const ey = dirY * (10 + len);
        const bx = ex - dirX * 7 - dirY * 3.4;
        const by = ey - dirY * 7 + dirX * 3.4;
        const cx2 = ex - dirX * 7 + dirY * 3.4;
        const cy2 = ey - dirY * 7 - dirX * 3.4;
        return (
          <g key={'vec' + ray.m.id}>
            <line x1={sx2} y1={sy2} x2={ex} y2={ey} stroke={ray.color} strokeWidth="2" />
            <polygon points={`${ex},${ey} ${bx},${by} ${cx2},${cy2}`} fill={ray.color} />
            <text
              x={dirX * 42}
              y={dirY * 42 - 5}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill={ray.color}
              fontFamily="Consolas, monospace"
            >
              {ray.label}
            </text>
            <text
              x={ray.perpX * 16}
              y={ray.perpY * 16}
              textAnchor="middle"
              fontSize="8.5"
              fill="#64748B"
              fontFamily="Consolas, monospace"
            >
              {`θ=${ray.thetaDeg.toFixed(1)}°`}
            </text>
          </g>
        );
      })}

      {/* Joint pin + support symbol */}
      <circle r="7.5" fill="#334155" stroke="#0F172A" strokeWidth="1.4" />
      {node.support !== 'none' && (
        <g transform="translate(0 16)">
          <polygon points="-11,0 11,0 0,9" fill="#64748B" stroke="#334155" strokeWidth="1.2" />
          {node.support === 'roller' ? (
            <>
              <circle cx="-6" cy="12.5" r="2.2" fill="#fff" stroke="#334155" />
              <circle cx="6" cy="12.5" r="2.2" fill="#fff" stroke="#334155" />
              <line x1="-16" y1="17" x2="16" y2="17" stroke="#334155" strokeWidth="1.4" />
            </>
          ) : (
            <line x1="-14" y1="12" x2="14" y2="12" stroke="#334155" strokeWidth="1.4" />
          )}
        </g>
      )}
      <text y="-16" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0F172A" fontFamily="Consolas, monospace">
        J{jointId}
      </text>
    </svg>
  );
}
interface SliderRowProps {
  label: ReactNode;
  display: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accentClass?: string;
  onChange: (v: number) => void;
  disabled?: boolean;
  hint?: string;
}

function SliderRow({
  label,
  display,
  value,
  min,
  max,
  step,
  accentClass,
  onChange,
  disabled,
  hint,
}: SliderRowProps) {
  return (
    <div className={disabled ? 'opacity-50' : undefined}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-600">{label}</span>
        <span
          className={`rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[12px] font-bold tabular-nums ${
            accentClass ?? 'text-slate-900'
          }`}
        >
          {display}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-0.5 w-full"
      />
      {hint ? <div className="mt-0.5 text-[9.5px] text-slate-400">{hint}</div> : null}
    </div>
  );
}

interface JointXRayPanelProps {
  preset: TrussPreset;
  result: SolveResult;
  selectedJoint: number;
  onSelectJoint: (id: number) => void;
  loads: Record<number, NodeLoad>;
  onLoadsChange: (next: Record<number, NodeLoad>) => void;
  yieldLimit: number;
  onYieldLimitChange: (v: number) => void;
  deflectionScale: number;
  onDeflectionScaleChange: (v: number) => void;
  truckActive: boolean;
}

export const JointXRayPanel = memo(function JointXRayPanel({
  preset,
  result,
  selectedJoint,
  onSelectJoint,
  loads,
  onLoadsChange,
  yieldLimit,
  onYieldLimitChange,
  deflectionScale,
  onDeflectionScaleChange,
  truckActive,
}: JointXRayPanelProps) {
  const node = result.nodes[selectedJoint];
  const jointLoad = loads[selectedJoint] ?? { fx: 0, fy: 0 };
  const connected = result.members.filter((m) => m.i === selectedJoint || m.j === selectedJoint);

  const setJointLoad = (field: 'fx' | 'fy', v: number): void => {
    const prev = loads[selectedJoint] ?? { fx: 0, fy: 0 };
    onLoadsChange({
      ...loads,
      [selectedJoint]: field === 'fx' ? { fx: v, fy: prev.fy } : { fx: prev.fx, fy: v },
    });
  };

  const { RAx, RAy, RBy } = result.reactions;
  const det = result.determinacy;

  // Joint equilibrium from the signed axial forces and geometry angles.
  const eqNodes = connected.map((m) => {
    const otherId = m.i === selectedJoint ? m.j : m.i;
    const other = result.nodes[otherId];
    const dx = other.x - node.x;
    const dy = other.y - node.y;
    const L = Math.hypot(dx, dy);
    return {
      m,
      ux: dx / L,
      uy: dy / L,
      thetaDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
    };
  });
  const sumFx = eqNodes.reduce((s, e) => s + e.m.N * e.ux, 0) + node.fx;
  const sumFy = eqNodes.reduce((s, e) => s + e.m.N * e.uy, 0) + node.fy;

  return (
    <aside className="flex w-full shrink-0 flex-col overflow-y-auto overscroll-contain border-t border-slate-300 bg-white lg:w-[440px] lg:border-l lg:border-t-0">
      {/* Panel header */}
      <div className="flex items-center justify-between border-b border-slate-300 bg-slate-50 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-white text-sky-600">
            <Crosshair size={14} />
          </span>
          <div className="leading-tight">
            <div className="text-[12px] font-bold text-slate-900">
              Method of Joints — X-Ray Inspector
            </div>
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
              SPPU FE · Unit III — Analysis of Trusses
            </div>
          </div>
        </div>
        <span className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] font-bold text-sky-700">
          Joint J{selectedJoint}
        </span>
      </div>

      {/* Live KPI strip */}
      <div className="border-b border-slate-200 px-3 py-2">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded border border-slate-300 bg-slate-300">
          <div className="bg-emerald-50 px-2 py-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wide text-emerald-700">
              Hinge RAx
            </div>
            <div className="font-mono text-[13px] font-bold tabular-nums text-emerald-900">
              {fmt(RAx)} kN
            </div>
          </div>
          <div className="bg-emerald-50 px-2 py-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wide text-emerald-700">
              Hinge RAy
            </div>
            <div className="font-mono text-[13px] font-bold tabular-nums text-emerald-900">
              {fmt(RAy)} kN
            </div>
          </div>
          <div className="bg-emerald-50 px-2 py-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wide text-emerald-700">
              Roller RBy
            </div>
            <div className="font-mono text-[13px] font-bold tabular-nums text-emerald-900">
              {fmt(RBy)} kN
            </div>
          </div>
        </div>
        <div className="mt-px grid grid-cols-2 gap-px overflow-hidden rounded border border-slate-300 bg-slate-300">
          <div className="bg-sky-50 px-2 py-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wide text-sky-700">
              Determinacy
            </div>
            <div className="font-mono text-[11px] font-bold tabular-nums text-sky-900">
              m = {det.m} = 2({det.j}) − 3{' '}
              {det.ok ? (
                <span className="rounded bg-sky-600 px-1 py-px text-[9px] text-white">OK</span>
              ) : (
                <span className="rounded bg-red-600 px-1 py-px text-[9px] text-white">FAIL</span>
              )}
            </div>
          </div>
          <div className="bg-amber-50 px-2 py-1.5">
            <div className="text-[9px] font-bold uppercase tracking-wide text-amber-700">
              Zero-Force Members
            </div>
            <div className="font-mono text-[11px] font-bold tabular-nums text-amber-900">
              {result.zeroForceCount} of {result.members.length}
            </div>
          </div>
        </div>
      </div>

      {/* Joint selector */}
      <div className="border-b border-slate-200 px-3 py-2">
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Select Joint (click a sphere in 3D)
        </div>
        <div className="flex flex-wrap gap-1">
          {preset.nodes.map((n) => {
            const active = selectedJoint === n.id;
            const hasLoad =
              Math.abs(loads[n.id]?.fx ?? 0) + Math.abs(loads[n.id]?.fy ?? 0) > 1e-9;
            const sup = n.support !== 'none';
            return (
              <button
                key={n.id}
                onClick={() => onSelectJoint(n.id)}
                className={`relative rounded border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                  active
                    ? 'border-sky-500 bg-sky-500 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-sky-400 hover:text-sky-700'
                }`}
              >
                J{n.id}
                {sup && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-2 w-2 items-center justify-center rounded-full bg-emerald-500" />
                )}
                {hasLoad && (
                  <span className="absolute -left-0.5 -top-0.5 flex h-2 w-2 items-center justify-center rounded-full bg-red-500" />
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-1 flex gap-3 text-[9px] text-slate-400">
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-full bg-emerald-500" /> support
          </span>
          <span className="flex items-center gap-1">
            <i className="h-2 w-2 rounded-full bg-red-500" /> loaded
          </span>
        </div>
      </div>

      {/* Load + analysis sliders */}
      <div className="border-b border-slate-200 px-3 py-2">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          <Loader size={11} /> Loads on Selected Joint J{selectedJoint}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SliderRow
            label="Vertical Fy (−150 … +50)"
            display={`${fmt(jointLoad.fy, 1)} kN`}
            value={jointLoad.fy}
            min={-150}
            max={50}
            step={1}
            accentClass="text-red-600"
            onChange={(v) => setJointLoad('fy', v)}
            disabled={truckActive}
            hint={truckActive ? 'Truck drives the live load' : undefined}
          />
          <SliderRow
            label="Horizontal Fx (−50 … +50)"
            display={`${fmt(jointLoad.fx, 1)} kN`}
            value={jointLoad.fx}
            min={-50}
            max={50}
            step={1}
            accentClass="text-red-600"
            onChange={(v) => setJointLoad('fx', v)}
            disabled={truckActive}
            hint={truckActive ? 'Truck drives the live load' : undefined}
          />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <SliderRow
            label="Yield Limit"
            display={`${fmt(yieldLimit, 0)} kN`}
            value={yieldLimit}
            min={20}
            max={300}
            step={1}
            accentClass="text-amber-600"
            onChange={onYieldLimitChange}
            hint="|N| > limit → buckles"
          />
          <SliderRow
            label="Deflection Scale"
            display={`${fmt(deflectionScale, 1)}×`}
            value={deflectionScale}
            min={1}
            max={40}
            step={0.5}
            accentClass="text-sky-700"
            onChange={onDeflectionScaleChange}
            hint="Visual exaggeration of u"
          />
        </div>
      </div>

      {/* FBD X-Ray */}
      <div className="border-b border-slate-200 px-3 py-2">
        <div className="mb-1 flex items-center justify-between">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Isolated Joint Free Body Diagram
          </div>
          <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-500">
            {connected.length} members cut
          </span>
        </div>
        <div className="border border-slate-300 bg-white">
          <JointFBD preset={preset} result={result} jointId={selectedJoint} />
        </div>
      </div>

      {/* Step-by-step SPPU equations */}
      <div className="border-b border-slate-200 px-3 py-2">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          <Sigma size={11} /> Step-by-step Equations at J{selectedJoint}
        </div>

        <div className="rounded bg-[#F8FAFC] border border-slate-200 px-2.5 py-2 font-mono text-[11px] leading-relaxed text-slate-800">
          <div className="font-bold text-slate-500">ΣFx = 0</div>
          <div>
            {eqNodes.map((e, idx) => (
              <span key={idx} className="tabular-nums">
                {idx > 0 && <span className="text-slate-400"> + </span>}
                <span className={colorFor(e.m)}>{fmtSigned(e.m.N)}</span>
                <span className="text-slate-400">·cos(</span>
                <span className="tabular-nums">{e.thetaDeg.toFixed(1)}°</span>
                <span className="text-slate-400">)</span>
              </span>
            ))}
            <span className="text-slate-400"> + </span>
            <span className="tabular-nums text-red-600">{fmt(node.fx)}</span>
            <span className="text-slate-400"> = </span>
            <b className="tabular-nums text-emerald-700">{fmt(sumFx)} kN</b>
          </div>

          <div className="mt-2 font-bold text-slate-500">ΣFy = 0</div>
          <div>
            {eqNodes.map((e, idx) => (
              <span key={idx} className="tabular-nums">
                {idx > 0 && <span className="text-slate-400"> + </span>}
                <span className={colorFor(e.m)}>{fmtSigned(e.m.N)}</span>
                <span className="text-slate-400">·sin(</span>
                <span className="tabular-nums">{e.thetaDeg.toFixed(1)}°</span>
                <span className="text-slate-400">)</span>
              </span>
            ))}
            <span className="text-slate-400"> + </span>
            <span className="tabular-nums text-red-600">{fmt(node.fy)}</span>
            <span className="text-slate-400"> = </span>
            <b className="tabular-nums text-emerald-700">{fmt(sumFy)} kN</b>
          </div>
        </div>

        {/* Per-member result rows */}
        <div className="mt-2 space-y-0.5">
          {connected.map((m) => {
            const thetaDeg = m.thetaDeg;
            const label =
              m.sign === 'T' ? 'TENSION' : m.sign === 'C' ? 'COMPRESSION' : 'ZERO-FORCE';
            const chip =
              m.sign === 'T'
                ? 'bg-sky-50 text-[#0284C7] border-sky-200'
                : m.sign === 'C'
                  ? 'bg-red-50 text-[#DC2626] border-red-200'
                  : 'bg-amber-50 text-[#D97706] border-amber-200';
            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1"
              >
                <span className="font-mono text-[10px] font-bold text-slate-700">
                  M[{m.i}–{m.j}]
                </span>
                <span className="font-mono text-[10px] tabular-nums text-slate-400">
                  θ = {thetaDeg.toFixed(1)}°
                </span>
                <span className={`font-mono text-[10.5px] font-bold tabular-nums ${colorFor(m)}`}>
                  N = {fmtSigned(m.N)}
                </span>
                <span
                  className={`rounded border px-1.5 py-px font-mono text-[8.5px] font-bold ${chip}`}
                >
                  {label}
                  {m.isBuckled ? ' · BUCKLED' : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Equilibrium verification footer */}
      <div className="mt-auto px-3 py-2">
        <div className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-800">
          <span>ΣFx = {fmtSigned(sumFx)}</span>
          <span>ΣFy = {fmtSigned(sumFy)}</span>
        </div>
        <div className="mt-1 flex items-center justify-center gap-1.5 rounded border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5">
          <ShieldCheck size={12} className={result.equilibrium.verified ? 'text-emerald-600' : 'text-red-600'} />
          <span
            className={`font-mono text-[10px] font-bold tracking-wide ${
              result.equilibrium.verified ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {result.equilibrium.verified
              ? `EQUILIBRIUM VERIFIED — ΣMA = ${fmtSigned(result.equilibrium.sumMa)} kN·m`
              : 'EQUILIBRIUM VIOLATED'}
          </span>
        </div>
      </div>
    </aside>
  );
});
