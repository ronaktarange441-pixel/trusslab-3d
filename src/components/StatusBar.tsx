import { memo } from 'react';
import type { SolveResult } from '../types';
import { fmtSigned } from '../utils/format';

interface StatusBarProps {
  result: SolveResult;
}

export const StatusBar = memo(function StatusBar({ result }: StatusBarProps) {
  const eq = result.equilibrium;
  const verified = eq.verified;
  return (
    <footer className="flex h-7 shrink-0 items-center gap-5 overflow-hidden border-t border-slate-300 bg-white px-3 font-mono text-[11px] tabular-nums text-slate-600">
      <span className="whitespace-nowrap">
        ΣFx = <b className="text-slate-900">{fmtSigned(eq.sumFx, 2)}</b> kN
      </span>
      <span className="whitespace-nowrap">
        ΣFy = <b className="text-slate-900">{fmtSigned(eq.sumFy, 2)}</b> kN
      </span>
      <span className="whitespace-nowrap">
        ΣMA = <b className="text-slate-900">{fmtSigned(eq.sumMa, 2)}</b> kN·m
      </span>
      <span
        className={`flex items-center gap-1 whitespace-nowrap font-bold ${
          verified ? 'text-emerald-700' : 'text-red-600'
        }`}
      >
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${
            verified ? 'bg-emerald-600' : 'bg-red-600'
          }`}
        />
        {verified ? 'EQUILIBRIUM VERIFIED' : 'EQUILIBRIUM VIOLATED'}
      </span>
      <span className="ml-auto hidden whitespace-nowrap text-slate-400 md:inline">
        m = {result.determinacy.m} · j = {result.determinacy.j} · 2j−3 ={' '}
        {result.determinacy.expected}
      </span>
      <span className="whitespace-nowrap text-slate-400">
        Max deflection {(result.maxDeflection * 1000).toFixed(1)} mm
        {result.zeroForceCount > 0 ? ` · ${result.zeroForceCount} zero-force` : ''}
      </span>
    </footer>
  );
});
