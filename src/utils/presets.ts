/**
 * Exactly statically determinate truss presets — each satisfies m = 2j - 3:
 *   - Warren Truss Bridge : j = 11, m = 19
 *   - Pratt Truss Bridge  : j =  8, m = 13
 *   - King-Post Roof      : j =  7, m = 11
 * Units: meters, kN.
 */
import type { TrussPreset } from '../types.js';

const warrenNodes: TrussPreset['nodes'] = [
  { id: 0, label: 'A', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
  { id: 1, label: 'J1', x: 2, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 2, label: 'J2', x: 4, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 3, label: 'J3', x: 6, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 4, label: 'J4', x: 8, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 5, label: 'B', x: 10, y: 0, support: 'roller', fx: 0, fy: 0 },
  // Top chord y = 1.732 m
  { id: 6, label: 'J6', x: 1, y: 1.732, support: 'none', fx: 0, fy: 0 },
  { id: 7, label: 'J7', x: 3, y: 1.732, support: 'none', fx: 0, fy: 0 },
  { id: 8, label: 'J8', x: 5, y: 1.732, support: 'none', fx: 0, fy: 0 },
  { id: 9, label: 'J9', x: 7, y: 1.732, support: 'none', fx: 0, fy: 0 },
  { id: 10, label: 'J10', x: 9, y: 1.732, support: 'none', fx: 0, fy: 0 },
];

const warrenMembers: TrussPreset['members'] = (
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 10],
    [0, 6],
    [6, 1],
    [1, 7],
    [7, 2],
    [2, 8],
    [8, 3],
    [3, 9],
    [9, 4],
    [4, 10],
    [10, 5],
  ] as const
).map((pair, id) => ({ id, i: pair[0], j: pair[1] }));

const prattNodes: TrussPreset['nodes'] = [
  { id: 0, label: 'A', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
  { id: 1, label: 'J1', x: 2.5, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 2, label: 'J2', x: 5, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 3, label: 'J3', x: 7.5, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 4, label: 'B', x: 10, y: 0, support: 'roller', fx: 0, fy: 0 },
  // Top chord y = 2.0 m
  { id: 5, label: 'J5', x: 2.5, y: 2.0, support: 'none', fx: 0, fy: 0 },
  { id: 6, label: 'J6', x: 5.0, y: 2.0, support: 'none', fx: 0, fy: 0 },
  { id: 7, label: 'J7', x: 7.5, y: 2.0, support: 'none', fx: 0, fy: 0 },
];

const prattMembers: TrussPreset['members'] = (
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [5, 6],
    [6, 7],
    [1, 5],
    [2, 6],
    [3, 7],
    [0, 5],
    [5, 2],
    [7, 2],
    [4, 7],
  ] as const
).map((pair, id) => ({ id, i: pair[0], j: pair[1] }));

const kingpostNodes: TrussPreset['nodes'] = [
  { id: 0, label: 'A', x: 0, y: 0, support: 'pin', fx: 0, fy: 0 },
  { id: 1, label: 'J1', x: 3, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 2, label: 'J2', x: 6, y: 0, support: 'none', fx: 0, fy: 0 },
  { id: 3, label: 'B', x: 9, y: 0, support: 'roller', fx: 0, fy: 0 },
  // Top rafters
  { id: 4, label: 'J4', x: 2.25, y: 1.5, support: 'none', fx: 0, fy: 0 },
  { id: 5, label: 'J5', x: 4.5, y: 3.0, support: 'none', fx: 0, fy: 0 },
  { id: 6, label: 'J6', x: 6.75, y: 1.5, support: 'none', fx: 0, fy: 0 },
];

const kingpostMembers: TrussPreset['members'] = (
  [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 4],
    [4, 5],
    [5, 6],
    [6, 3],
    [4, 1],
    [1, 5],
    [5, 2],
    [2, 6],
  ] as const
).map((pair, id) => ({ id, i: pair[0], j: pair[1] }));

export const TRUSS_PRESETS: TrussPreset[] = [
  {
    id: 'warren',
    name: 'Warren Truss Bridge',
    subtitle: 'j = 11 · m = 19 · statically determinate',
    kind: 'bridge',
    span: 10,
    nodes: warrenNodes,
    members: warrenMembers,
    defaultLoads: {
      2: { fx: 0, fy: -60 },
      3: { fx: 0, fy: -40 },
    },
    defaultJoint: 2,
  },
  {
    id: 'pratt',
    name: 'Pratt Truss Bridge',
    subtitle: 'j = 8 · m = 13 · statically determinate',
    kind: 'bridge',
    span: 10,
    nodes: prattNodes,
    members: prattMembers,
    defaultLoads: {
      2: { fx: 0, fy: -80 },
    },
    defaultJoint: 2,
  },
  {
    id: 'kingpost',
    name: 'King-Post Roof Truss',
    subtitle: 'j = 7 · m = 11 · statically determinate',
    kind: 'roof',
    span: 9,
    nodes: kingpostNodes,
    members: kingpostMembers,
    defaultLoads: {
      5: { fx: 0, fy: -50 },
      4: { fx: 20, fy: 0 },
    },
    defaultJoint: 5,
  },
];
