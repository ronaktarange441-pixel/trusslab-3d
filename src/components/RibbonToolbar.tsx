import { memo } from 'react';
import { Box, Pause, Play, RotateCcw, Trash2, Truck, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { PresetId, SolveResult, TrussPreset } from '../types';

interface RibbonToolbarProps {
  preset: TrussPreset;
  result: SolveResult;
  truckActive: boolean;
  onPresetChange: (id: PresetId) => void;
  onToggleTruck: () => void;
  onResetLoads: () => void;
  onZeroLoads: () => void;
}

const PRESET_TABS: { id: PresetId; name: string }[] = [
  { id: 'warren', name: 'Warren Bridge' },
  { id: 'pratt', name: 'Pratt Bridge' },
  { id: 'kingpost', name: 'King-Post Roof' },
];

export const RibbonToolbar = memo(function RibbonToolbar({
  preset,
  result,
  truckActive,
  onPresetChange,
  onToggleTruck,
  onResetLoads,
  onZeroLoads,
}: RibbonToolbarProps) {
  return (
    <header className="flex h-[50px] shrink-0 items-center gap-3 border-b border-slate-700 bg-[#1E293B] px-3 text-slate-300">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded bg-sky-500 text-white">
          <Box size={17} strokeWidth={2.2} />
        </div>
        <div className="leading-tight">
          <div className="text-[14px] font-bold tracking-tight text-white">
            TrussLab <span className="text-sky-400">3D</span>
          </div>
          <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Structural Truss &amp; Method of Joints Simulator
          </div>
        </div>
      </div>

      <div className="mx-1 h-6 w-px bg-slate-700" />

      <nav className="flex items-center gap-1">
        <span className="mr-1 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">
          Preset
        </span>
        {PRESET_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onPresetChange(tab.id)}
            className={`rounded border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              preset.id === tab.id
                ? 'border-sky-400 bg-sky-500 text-white shadow-sm'
                : 'border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-500 hover:bg-slate-700'
            }`}
          >
            {tab.name}
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-1.5">
        <button
          onClick={onToggleTruck}
          className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
            truckActive
              ? 'border-sky-400 bg-sky-500 text-white'
              : 'border-slate-600 bg-slate-800 text-slate-300 hover:border-slate-500 hover:bg-slate-700'
          }`}
          title="Distribute the 90 kN dump-truck weight across the deck"
        >
          {truckActive ? <Pause size={13} /> : <Play size={13} />}
          {truckActive ? (
            <><Truck size={13} /> Truck Running</>
          ) : (
            <><Truck size={13} /> Drive Load Truck</>
          )}
        </button>

        <button
          onClick={onResetLoads}
          className="flex items-center gap-1.5 rounded border border-slate-600 bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:bg-slate-700"
          title="Restore the preset's default loads"
        >
          <RotateCcw size={13} /> Reset
        </button>

        <button
          onClick={onZeroLoads}
          className="flex items-center gap-1.5 rounded border border-slate-600 bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-red-500 hover:text-red-300"
          title="Set every joint load to zero"
        >
          <Trash2 size={13} /> Clear Loads
        </button>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {result.buckledCount > 0 ? (
          <span className="flex items-center gap-1.5 rounded border border-red-700 bg-[#DC2626] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            <ShieldAlert size={13} /> {result.buckledCount} Buckled
          </span>
        ) : null}
        {result.equilibrium.verified ? (
          <span className="flex items-center gap-1.5 rounded border border-emerald-700 bg-[#059669] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            <ShieldCheck size={13} /> Equilibrium Verified
          </span>
        ) : (
          <span className="flex items-center gap-1.5 rounded border border-red-700 bg-[#DC2626] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            <ShieldAlert size={13} /> Equilibrium Failed
          </span>
        )}
        <span className="rounded border border-slate-600 bg-slate-800 px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums text-slate-400">
          OFF-LINE
        </span>
      </div>
    </header>
  );
});
