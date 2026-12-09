/* WB-2 · U-shaped plan (drawings D–G: plan F, section G, specification E)
   225 brick walls, 675 × 225 strip foundation on 50 blinding, 150 slab on 200 hardcore.
   Spec E: excavate oversite 150 mm deep deposited 50 m away. Outline dimensions taken
   from plan F (2000 / 3000 / 2000 × 2000 / 6500 / 2000). */
import { edgeBoxes, sides } from './geo.js';
const TS = .15, RLD = .05, yRL = -(TS + RLD), DEP = 1.725, yTB = yRL - DEP;
const OUT = [[0, 0], [7, 0], [7, 2], [5, 2], [5, 8.5], [7, 8.5], [7, 10.5], [0, 10.5], [0, 6.25], [2, 6.25], [2, 4.25], [0, 4.25]];
const runs = edgeBoxes(OUT, .1125, .675, yTB, yRL);          // trench centred on the wall centre line
const wall = edgeBoxes(OUT, .1125, .225, -1.65, .15);
const names = ['North', 'East top', 'Recess top', 'Recess back', 'Recess bottom', 'East bottom', 'South', 'West low', 'Notch bottom', 'Notch back', 'Notch top', 'West high'];
const mix1 = '1:3:6-36mm agg', mix2 = '1:2:4-19mm agg';
const areaT = y => ({ A: { box: [-.225, 7.225, -.225, 10.725], ...y }, R: { box: [5.225, 7.225, 2.225, 8.275], ...y }, N: { box: [-.225, 1.775, 4.475, 6.025], ...y } });
const areaI = y => ({ A: { box: [.225, 6.775, .225, 10.275], ...y }, R: { box: [4.775, 6.775, 1.775, 8.725], ...y }, N: { box: [.225, 2.225, 4.025, 6.475], ...y } });
const at = areaT({ y0: -TS, y1: 0 }), ar = areaT({ y0: yRL, y1: -TS });
const three = (type, f, d, A, extra = []) => [
  { tag: 'Area A', type, f, dims: [d[0][0], d[0][1], ...extra], label: 'main area', geom: A && A.A },
  { tag: 'Recess', type, f, dims: [d[1][0], d[1][1], ...extra], ddt: true, label: 'east recess (deduct)', geom: A && A.R },
  { tag: 'Notch', type, f, dims: [d[2][0], d[2][1], ...extra], ddt: true, label: 'west notch (deduct)', geom: A && A.N },
];
const ext = [[7.45, 10.95], [6.05, 2.00], [1.55, 2.00]], int = [[6.55, 10.05], [6.95, 2.00], [2.45, 2.00]];
const girthParts = (y0, y1) => runs.map(r => ({ box: r.box, y0, y1 }));
const pieces = [
  ...three('topsoil', { depth: 150 }, ext, at),
  ...three('tsdep', { dist: 50 }, ext, null, [TS]),
  ...three('rl', { band: '0.25' }, ext, ar, [RLD]),
  ...runs.map((r, i) => ({ tag: 'Run ' + (i + 1), type: 'trench', f: { start: 'reduced level', band: '2.00', cop: false }, dims: [r.L, .675, DEP], girth: 'wb2', wnote: names[i] + ' wall, external length', label: names[i] + ' wall', geom: { box: r.box, y0: yTB, y1: yRL } })),
  { tag: 'Water', type: 'water', f: {}, dims: [], label: 'keep site free of surface water' },
  { tag: 'Girth', type: 'blinding', f: { mix: mix1 }, dims: [42.10, .675, .05], label: 'centre-line girth 42.10', geom: { parts: girthParts(yTB, yTB + .05) } },
  { tag: 'Girth', type: 'fdn', f: { mix: mix2 }, dims: [42.10, .675, .225], label: '675 × 225 footing', geom: { parts: girthParts(yTB + .05, yTB + .275) } },
  { tag: 'Girth', type: 'formwork', f: { h: .225 }, t: 2, dims: [42.10], label: 'both faces, 225 high', geom: { parts: runs.flatMap(r => sides(r.box, yTB + .05, yTB + .275)) } },
  { tag: 'Girth', type: 'bwk', f: { thk: 225, bond: 'English bond' }, dims: [42.10, 1.80], wnote: 'height 1650 below OGL + 150 to DPC = 1800', label: '225 wall to DPC', geom: { parts: wall.map(w => ({ box: w.box, y0: yTB + .275, y1: .15 })) } },
  { tag: 'Girth', type: 'dpc', f: { w: 225 }, dims: [42.10], label: 'on 225 wall', geom: { parts: wall.map(w => ({ box: w.box, y0: .15, y1: .17 })) } },
  ...three('hardcore', { thk: 200, mat: 'broken stones well cleaned, consolidated and rolled' }, int, areaI({ y0: yRL, y1: 0 })),
  ...three('dpm', { gauge: 1000 }, int, areaI({ y0: 0, y1: .01 })),
  ...three('bed', { mix: mix2, band: '100mm - 150mm' }, int, areaI({ y0: .01, y1: .15 }), [.15]),
];
export default {
  id: 'wb2', lab: 'wb', title: 'WB-2 U-shaped plan', difficulty: 'Standard', seed: 41,
  job: 'Single storey building, U-shaped plan', drawingNo: 'Drawings D–G', scale: '1:100', topsoilDepth: TS, sectionZ: 5.25,
  outline: [[-5, -5], [12, -5], [12, 15.5], [-5, 15.5]],
  lines: [{ pts: OUT.concat([OUT[0]]) }],
  heaps: { topsoil: { x: 10.5, z: 13.5, label: 'Topsoil heap (50 m away)' } },
  pieces,
  girth: { wb2: { adj: [['less corners 4/2/½/225 (4 more external than internal corners)', -0.90]], note: 'External girth 2/(7000 + 10500) = 35000, add returns 2/2000 + 2/2000 = 8000 → 43000; less 4/2/½/225 = 900 → 42100 centre line.' } },
  queryList: [
    { q: 'How far away is the topsoil deposited?', a: '50 m', options: ['50 m', '100 m', 'Removed from site'], why: 'Specification E: excavate oversite 150 mm deep, deposited 50 m away.' },
    { q: 'What is the hardcore?', a: 'Broken stones, well cleaned, consolidated and rolled', options: ['Broken stones, well cleaned, consolidated and rolled', 'Broken bricks', 'Laterite'], why: 'Specification E, item 2.' },
    { q: 'What is the blinding mix?', a: '1:3:6-36mm aggregate', options: ['1:3:6-36mm aggregate', '1:2:4-19mm aggregate', '1:1:2'], why: 'Specification E, item 3.' },
    { q: 'What bond is the 225 brickwork laid in?', a: 'English bond', options: ['English bond', 'Stretcher bond', 'Flemish bond'], why: 'Specification E, item 7.' },
  ],
  answerKey: [{ type: 'trench', qty: 49.53 }, { type: 'hardcore', qty: 47.03 }],
};
