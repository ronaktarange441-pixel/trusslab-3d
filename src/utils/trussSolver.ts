/**
 * Exact 2D Direct Stiffness Method solver for statically determinate trusses.
 *
 * - Assembles the global stiffness matrix with member stiffness ke = (EA/L) * T.
 * - Applies boundary conditions: 'pin' fixes ux = 0 and uy = 0;
 *   'roller' fixes only uy = 0 (horizontal translation allowed).
 * - Solves Kff * uf = Ff via Gaussian elimination with partial pivoting.
 * - Recovers support reactions from the unconstrained rows, computes exact
 *   member axial forces N, and verifies global equilibrium (Fx / Fy / MA).
 */
import type {
  DeterminacyReport,
  JointResult,
  MemberResult,
  NodeLoad,
  SolveResult,
  TrussMember,
  TrussNode,
} from '../types.js';

/** Axial rigidity EA [kN] (consistent units m, kN). */
export const EA_DEFAULT = 18000;
/** Default member yield/capacity limit for the buckling alert [kN]. */
export const YIELD_LIMIT_DEFAULT = 110;
/** Zero-force tolerance [kN]. */
export const ZERO_TOL = 0.05;

export interface SolveOptions {
  EA?: number;
  yieldLimit?: number;
}

/** Gaussian elimination with partial pivoting. Returns null when singular. */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = A.length;
  if (n === 0) return [];
  const M: number[][] = A.map((row, r) => [...row, b[r]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxAbs) {
        maxAbs = v;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-9) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const piv = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / piv;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) M[r][k] -= factor * M[col][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

export function solveTruss(
  nodes: TrussNode[],
  members: TrussMember[],
  opts: SolveOptions = {},
): SolveResult {
  const EA = opts.EA ?? EA_DEFAULT;
  const yieldLimit = opts.yieldLimit ?? YIELD_LIMIT_DEFAULT;
  const n = nodes.length;
  const dim = 2 * n;

  // ---- Global stiffness assembly -------------------------------------------
  const K: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const F: number[] = new Array<number>(dim).fill(0);

  for (const m of members) {
    const a = nodes[m.i];
    const b = nodes[m.j];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy);
    if (L < 1e-9) continue;
    const c = dx / L;
    const s = dy / L;
    const k0 = EA / L;
    const ke: number[][] = [
      [c * c, c * s, -c * c, -c * s],
      [c * s, s * s, -c * s, -s * s],
      [-c * c, -c * s, c * c, c * s],
      [-c * s, -s * s, c * s, s * s],
    ];
    const idx = [2 * m.i, 2 * m.i + 1, 2 * m.j, 2 * m.j + 1];
    for (let r = 0; r < 4; r++) {
      const row = idx[r];
      const kr = ke[r];
      for (let col = 0; col < 4; col++) K[row][idx[col]] += k0 * kr[col];
    }
  }

  for (const node of nodes) {
    F[2 * node.id] += node.fx;
    F[2 * node.id + 1] += node.fy;
  }

  // ---- Boundary conditions --------------------------------------------------
  const fixedDofs = new Set<number>();
  for (const node of nodes) {
    if (node.support === 'pin') {
      fixedDofs.add(2 * node.id);
      fixedDofs.add(2 * node.id + 1);
    } else if (node.support === 'roller') {
      fixedDofs.add(2 * node.id + 1);
    }
  }

  const freeDofs: number[] = [];
  for (let i = 0; i < dim; i++) if (!fixedDofs.has(i)) freeDofs.push(i);

  // ---- Solve reduced system Kff * uf = Ff -----------------------------------
  const fN = freeDofs.length;
  const Kff: number[][] = Array.from({ length: fN }, (_, r) =>
    Array.from({ length: fN }, (_, col) => K[freeDofs[r]][freeDofs[col]]),
  );
  const Ff = freeDofs.map((dof) => F[dof]);
  const uFree = solveLinearSystem(Kff, Ff);

  const u = new Array<number>(dim).fill(0);
  if (uFree) freeDofs.forEach((dof, i) => (u[dof] = uFree[i]));

  // ---- Support reactions: R = sum_j K[dof][j]*u[j] - F[dof] ------------------
  const supportRx = new Map<number, number>();
  const supportRy = new Map<number, number>();
  let RAx = 0;
  let RAy = 0;
  let RBy = 0;
  for (const node of nodes) {
    if (node.support === 'pin') {
      let sx = -F[2 * node.id];
      let sy = -F[2 * node.id + 1];
      for (let j = 0; j < dim; j++) {
        sx += K[2 * node.id][j] * u[j];
        sy += K[2 * node.id + 1][j] * u[j];
      }
      supportRx.set(node.id, sx);
      supportRy.set(node.id, sy);
      if (node.id === 0) {
        RAx = sx;
        RAy = sy;
      }
    } else if (node.support === 'roller') {
      let sy = -F[2 * node.id + 1];
      for (let j = 0; j < dim; j++) sy += K[2 * node.id + 1][j] * u[j];
      supportRy.set(node.id, sy);
      if (node.id !== 0) RBy = sy;
    }
  }

  // ---- Member axial forces ---------------------------------------------------
  const memberResults: MemberResult[] = members.map((m) => {
    const a = nodes[m.i];
    const b = nodes[m.j];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy);
    const c = dx / L;
    const s = dy / L;
    const dux = u[2 * m.j] - u[2 * m.i];
    const duy = u[2 * m.j + 1] - u[2 * m.i + 1];
    const N = (EA / L) * (dux * c + duy * s);
    const absN = Math.abs(N);
    const sign = absN <= ZERO_TOL ? 'Z' : N > 0 ? 'T' : 'C';
    return {
      id: m.id,
      i: m.i,
      j: m.j,
      L,
      thetaDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
      N,
      sign,
      isBuckled: absN > yieldLimit,
    };
  });

  const nodeResults: JointResult[] = nodes.map((node) => ({
    id: node.id,
    label: node.label,
    x: node.x,
    y: node.y,
    support: node.support,
    fx: node.fx,
    fy: node.fy,
    ux: u[2 * node.id],
    uy: u[2 * node.id + 1],
    rx: supportRx.get(node.id) ?? 0,
    ry: supportRy.get(node.id) ?? 0,
  }));

  // ---- Global equilibrium verification --------------------------------------
  let appliedFx = 0;
  let appliedFy = 0;
  for (const node of nodes) {
    appliedFx += node.fx;
    appliedFy += node.fy;
  }
  let reactionFx = 0;
  let reactionFy = 0;
  for (const v of supportRx.values()) reactionFx += v;
  for (const v of supportRy.values()) reactionFy += v;
  const sumFx = appliedFx + reactionFx;
  const sumFy = appliedFy + reactionFy;

  // Moment about support A (node 0). Pin reaction at A creates zero lever arm.
  const pivot = nodes[0];
  let appliedMa = 0;
  for (const node of nodes) {
    appliedMa += (node.x - pivot.x) * node.fy - (node.y - pivot.y) * node.fx;
  }
  let reactionMa = 0;
  for (const node of nodes) {
    if (node.support === 'roller') {
      const yr = supportRy.get(node.id) ?? 0;
      reactionMa += (node.x - pivot.x) * yr;
    }
  }
  const sumMa = appliedMa + reactionMa;

  const jCount = nodes.length;
  const mCount = members.length;
  const expected = 2 * jCount - 3;
  const determinacy: DeterminacyReport = {
    m: mCount,
    j: jCount,
    expected,
    ok: mCount === expected,
  };

  let maxDeflection = 0;
  for (const node of nodeResults) {
    maxDeflection = Math.max(maxDeflection, Math.hypot(node.ux, node.uy));
  }

  return {
    nodes: nodeResults,
    members: memberResults,
    reactions: { RAx, RAy, RBy },
    maxDeflection,
    zeroForceCount: memberResults.filter((m) => m.sign === 'Z').length,
    buckledCount: memberResults.filter((m) => m.isBuckled).length,
    determinacy,
    equilibrium: {
      appliedFx,
      appliedFy,
      reactionFx,
      reactionFy,
      sumFx,
      sumFy,
      appliedMa,
      reactionMa,
      sumMa,
      verified:
        Math.abs(sumFx) < 0.05 && Math.abs(sumFy) < 0.05 && Math.abs(sumMa) < 0.15,
    },
  };
}

/**
 * Distribute the moving dump-truck weight (default 90 kN) onto the two nearest
 * bottom-chord joints via linearly interpolated weights, so stress patterns
 * shift smoothly as the truck drives across the deck.
 */
export function computeTruckLoads(
  nodes: TrussNode[],
  truckX: number,
  weight = 90,
): Record<number, NodeLoad> {
  const out: Record<number, NodeLoad> = {};
  const bottom = nodes
    .filter((node) => Math.abs(node.y) < 1e-6)
    .sort((a, b) => a.x - b.x);
  if (bottom.length === 0) return out;
  if (bottom.length === 1) {
    out[bottom[0].id] = { fx: 0, fy: -weight };
    return out;
  }
  const ordered = [...bottom].sort(
    (a, b) => Math.abs(a.x - truckX) - Math.abs(b.x - truckX),
  );
  const p = ordered[0];
  const q = ordered[1];
  const dp = Math.abs(p.x - truckX);
  const dq = Math.abs(q.x - truckX);
  const total = dp + dq;
  const wp = total < 1e-9 ? 0.5 : dq / total;
  const wq = 1 - wp;
  out[p.id] = { fx: 0, fy: -weight * wp };
  out[q.id] = { fx: 0, fy: -weight * wq };
  return out;
}
