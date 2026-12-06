/** Shared domain model for the TrussLab 3D application. */

export type SupportType = 'none' | 'pin' | 'roller';
export type PresetId = 'warren' | 'pratt' | 'kingpost';
export type ForceSign = 'T' | 'C' | 'Z';
export type TrussKind = 'bridge' | 'roof';

/** A single joint of the truss with its geometry, boundary condition and applied load. */
export interface TrussNode {
  id: number;
  label: string;
  x: number;
  y: number;
  support: SupportType;
  fx: number;
  fy: number;
}

/** A two-node truss member (connected by index into the preset node list). */
export interface TrussMember {
  id: number;
  i: number;
  j: number;
}

/** Nodal load pair in kN. */
export interface NodeLoad {
  fx: number;
  fy: number;
}

/** A named, exactly statically determinate truss preset (m = 2j - 3). */
export interface TrussPreset {
  id: PresetId;
  name: string;
  subtitle: string;
  kind: TrussKind;
  span: number;
  nodes: TrussNode[];
  members: TrussMember[];
  defaultLoads: Record<number, NodeLoad>;
  defaultJoint: number;
}

/** Solved node state: deflections (m), applied loads and support reactions (kN). */
export interface JointResult {
  id: number;
  label: string;
  x: number;
  y: number;
  support: SupportType;
  fx: number;
  fy: number;
  ux: number;
  uy: number;
  rx: number;
  ry: number;
}

/** Solved member state. N > 0 tension, N < 0 compression, |N| <= 0.05 kN zero-force. */
export interface MemberResult {
  id: number;
  i: number;
  j: number;
  L: number;
  thetaDeg: number;
  N: number;
  sign: ForceSign;
  isBuckled: boolean;
}

export interface EquilibriumReport {
  appliedFx: number;
  appliedFy: number;
  reactionFx: number;
  reactionFy: number;
  sumFx: number;
  sumFy: number;
  appliedMa: number;
  reactionMa: number;
  sumMa: number;
  verified: boolean;
}

export interface DeterminacyReport {
  m: number;
  j: number;
  expected: number;
  ok: boolean;
}

export interface Reactions {
  RAx: number;
  RAy: number;
  RBy: number;
}

export interface SolveResult {
  nodes: JointResult[];
  members: MemberResult[];
  reactions: Reactions;
  maxDeflection: number;
  zeroForceCount: number;
  buckledCount: number;
  determinacy: DeterminacyReport;
  equilibrium: EquilibriumReport;
}
