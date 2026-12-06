/**
 * Headless correctness check for the Direct Stiffness solver.
 * Compiled to ESM (module nodenext) by scripts/verify-tsconfig.json and run with node.
 */
import { TRUSS_PRESETS } from '../src/utils/presets.js';
import { solveTruss } from '../src/utils/trussSolver.js';

/** Minimal Node global for the headless script (compiled without @types/node). */
declare const process: {
  exit(code?: number): never;
};

function fmt(v: number, d = 2): string {
  return v.toFixed(d);
}

let failures = 0;
function check(name: string, ok: boolean, detail: string): void {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
}

for (const preset of TRUSS_PRESETS) {
  const nodes = preset.nodes.map((n) => ({
    ...n,
    fx: preset.defaultLoads[n.id]?.fx ?? 0,
    fy: preset.defaultLoads[n.id]?.fy ?? 0,
  }));
  const res = solveTruss(nodes, preset.members, { EA: 18000, yieldLimit: 110 });

  console.log(`\n===== ${preset.name} =====`);
  check('determinacy', res.determinacy.ok, `m=${res.determinacy.m} j=${res.determinacy.j} expected=2j-3=${res.determinacy.expected}`);
  check(
    'equilibrium verified',
    res.equilibrium.verified,
    `sumFx=${fmt(res.equilibrium.sumFx)} sumFy=${fmt(res.equilibrium.sumFy)} sumMa=${fmt(res.equilibrium.sumMa)} kN·m`,
  );
  console.log(
    `  Reactions -> RAx=${fmt(res.reactions.RAx)} RAy=${fmt(res.reactions.RAy)} RBy=${fmt(res.reactions.RBy)} kN`,
  );
  console.log(`  maxDeflection=${fmt(res.maxDeflection * 1000, 2)} mm, zero-force=${res.zeroForceCount}, buckled=${res.buckledCount}`);
  console.log('  Member forces:');
  for (const m of res.members) {
    const tag = m.sign === 'Z' ? '  (ZERO)' : m.sign === 'T' ? '  (T)' : '  (C)';
    console.log(
      `    M[${m.i}-${m.j}]  theta=${fmt(m.thetaDeg, 1)}°  N=${fmt(m.N)} kN${tag}${m.isBuckled ? '  *BUCKLED*' : ''}`,
    );
  }
  if (failures > 0) process.exit(1);
}

// Pratt: vertical members [1,5] and [3,7] must be zero-force under the centre load.
{
  const preset = TRUSS_PRESETS.find((p) => p.id === 'pratt')!;
  const nodes = preset.nodes.map((n) => ({
    ...n,
    fx: preset.defaultLoads[n.id]?.fx ?? 0,
    fy: preset.defaultLoads[n.id]?.fy ?? 0,
  }));
  const res = solveTruss(nodes, preset.members, {});
  const z15 = res.members.find((m) => (m.i === 1 && m.j === 5) || (m.i === 5 && m.j === 1));
  const z37 = res.members.find((m) => (m.i === 3 && m.j === 7) || (m.i === 7 && m.j === 3));
  check('pratt ZFM [1,5]', z15?.sign === 'Z', `N=${fmt(z15?.N ?? NaN)} kN`);
  check('pratt ZFM [3,7]', z37?.sign === 'Z', `N=${fmt(z37?.N ?? NaN)} kN`);
}

// King-post: verify the horizontal wind is equilibrated in X.
{
  const preset = TRUSS_PRESETS.find((p) => p.id === 'kingpost')!;
  const nodes = preset.nodes.map((n) => ({
    ...n,
    fx: preset.defaultLoads[n.id]?.fx ?? 0,
    fy: preset.defaultLoads[n.id]?.fy ?? 0,
  }));
  const res = solveTruss(nodes, preset.members, {});
  check('kingpost sumFx ~ 0', Math.abs(res.equilibrium.sumFx) < 1e-9, `sumFx=${fmt(res.equilibrium.sumFx, 8)}`);
  console.log(`  kingpost RAx=${fmt(res.reactions.RAx)} kN (wind reaction)`);
}

console.log(`\n${failures === 0 ? 'ALL SOLVER CHECKS PASSED' : failures + ' CHECKS FAILED'}`);
process.exit(failures === 0 ? 0 : 1);
