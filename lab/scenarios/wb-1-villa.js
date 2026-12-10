/* WB-1 · Proposed One Unit Single Storey Villa (PUB/QSD131/2009, 1:100)
   From the DQS101 WBLFF notes: plan 14400 × 18000, 3200 radius corner, Sections A-A / B-B,
   taking-off list and query list. Numbers follow the worked dimension sheets.
   Plan coordinates: x right, z down the drawing (z = 0 is the top wall). OGL y = 0. */
import { sides, outlineBoards } from './geo.js?v=2';
const TS = .10, RL = .05;                         // topsoil 100 mm, reduce level 50 mm (150 hardcore − 100 topsoil)
const yRL = -(TS + RL);                          // reduced level −0.15
const yTB = yRL - 1.70, yTBh = yRL - 1.18;       // trench bottoms: 1B/1½B 1.70 deep, ½B 1.18 deep
const Q = Math.PI / 2, q = { v: Q, l: '¼/2π' };
const yb = (y0, h) => [y0, y0 + h];
// trench boxes (plan) -------------------------------------------------
const T15 = [-0.3375, 0.6755, 4.6625, 8.3375];                 // 1½B, 3675 long × 1013 wide
// Each run is drawn between the corners; the corner squares (CN) are dug only when both runs that meet
// there have been dug, so a single dug run ends clean and square, and the finished trench is one continuous dig.
// The booked lengths stay on the centre line (each corner counted once): that is the centre-line method.
const R1B = {
  W1: [[-0.3375, 0.5625, 0.5625, 4.6625], [-0.3375, 0.5625, 8.3375, 17.4375]],
  N1: [[0.5625, 11.2, -0.3375, 0.5625]], E1: [[13.8375, 14.7375, 3.2, 17.4375]],
  S1: [[0.5625, 4.1375, 17.4375, 18.3375]], S2: [[10.2625, 13.8375, 17.4375, 18.3375]],
  I1: [[4.1375, 5.0375, 13.1375, 17.4375]], I2: [[9.3625, 10.2625, 13.1375, 17.4375]], R1: [[5.0375, 9.3625, 12.2375, 13.1375]],
};
const CN = [                                        // corner square, and the two runs that meet in it
  [[-0.3375, 0.5625, -0.3375, 0.5625], 'W1', 'N1'], [[-0.3375, 0.5625, 17.4375, 18.3375], 'W1', 'S1'],
  [[13.8375, 14.7375, 17.4375, 18.3375], 'E1', 'S2'], [[4.1375, 5.0375, 17.4375, 18.3375], 'I1', 'S1'],
  [[4.1375, 5.0375, 12.2375, 13.1375], 'I1', 'R1'], [[9.3625, 10.2625, 12.2375, 13.1375], 'I2', 'R1'],
  [[9.3625, 10.2625, 17.4375, 18.3375], 'I2', 'S2'],
];
const runParts = (k, y0, y1) => R1B[k].map(b => ({ box: b, y0, y1 })).concat(CN.filter(c => c[1] === k || c[2] === k).map(c => ({ box: c[0], y0, y1, need: ['1B ' + (c[1] === k ? c[2] : c[1])] })));
const ALL1B = Object.values(R1B).flat().concat(CN.map(c => c[0]));
const HALF = [10.25, 14.05, 11.625, 12.375];
const PROJ = [[6.9375, 8.0625, 0.5625, 0.675], [0.5625, 0.675, 10.4375, 11.5625]];
const ARC = (y0, y1) => ({ arc: [11.2, 3.2, 2.6375, 3.5375, -Q, 0], y0, y1 });
const all1B = (y0, y1) => ALL1B.map(b => ({ box: b, y0, y1 }));
const area = (y0, y1) => ({
  A: { box: [-0.45, 14.85, -0.45, 18.45], y0, y1 }, B: { box: [5.15, 9.25, 13.25, 18.45], y0, y1 }, M: { bell: [11.2, 3.2, 3.65, 0, -Q], y0, y1 },
});
const a1 = area(-TS, 0), a2 = area(yRL, -TS);
const tf = { start: 'reduced level', band: '2.00', cop: false }, tc = { ...tf, cop: true };
const rf = { band: '2.00', cop: false }, rc = { band: '2.00', cop: true };
const mixB = '1:3:6-38mm agg', mixF = '1:2:4-19mm agg';
const pieces = [
  // ① excavate topsoil, average 100 mm deep (m²)
  { tag: 'Area A', type: 'topsoil', f: { depth: 100 }, dims: [15.30, 18.90], wnote: 'L 14400 + 2/½/225 + 2/337.5 = 15300; W 18000 + 900 = 18900', label: 'whole footprint + spread', geom: a1.A },
  { tag: 'Area B', type: 'topsoil', f: { depth: 100 }, dims: [4.10, 5.20], ddt: true, wnote: 'L 5000 − 225 − 675 = 4100; W 5200', label: 'open court (deduct)', geom: a1.B },
  { tag: 'Bellmouth', type: 'topsoil', f: { depth: 100 }, t: { v: 3 / 14, l: '3/14' }, dims: [3.65, 3.65], ddt: true, wnote: 'r 3200 + 112.5 + 337.5 = 3650; area 3/14 r²', label: 'curved corner (deduct)', geom: a1.M },
  // deposit preserved topsoil, 100 m away (m³)
  { tag: 'Area A', type: 'tsdep', f: { dist: 100 }, dims: [15.30, 18.90, TS], label: 'to temporary spoil heap' },
  { tag: 'Area B', type: 'tsdep', f: { dist: 100 }, dims: [4.10, 5.20, TS], ddt: true, label: 'deduct court' },
  { tag: 'Bellmouth', type: 'tsdep', f: { dist: 100 }, t: { v: 3 / 14, l: '3/14' }, dims: [3.65, 3.65, TS], ddt: true, label: 'deduct bellmouth' },
  // ② excavate to reduce level n.e 0.25 m & remove (m³)
  { tag: 'Area A', type: 'rl', f: { band: '0.25' }, dims: [15.30, 18.90, RL], wnote: 'depth: hardcore 150 − topsoil 100 = 50', label: 'to underside of hardcore', geom: a2.A },
  { tag: 'Area B', type: 'rl', f: { band: '0.25' }, dims: [4.10, 5.20, RL], ddt: true, label: 'deduct court', geom: a2.B },
  { tag: 'Bellmouth', type: 'rl', f: { band: '0.25' }, t: { v: 3 / 14, l: '3/14' }, dims: [3.65, 3.65, RL], ddt: true, label: 'deduct bellmouth', geom: a2.M },
  // ③ excavate trench from reduced level, max depth n.e 2.00 m (m³)
  { tag: '1½B', type: 'trench', f: tf, dims: [3.68, 1.01, 1.70], wnote: 'L 3000 + 2/337.5 = 3675; depth 1500+300+50 − 100 − 50 = 1700', label: '1½B wall (Section B-B)', geom: { box: T15, y0: yTB, y1: yRL } },
  ...Object.entries({ W1: [14.33, '18000 less 1½B 3675'], N1: [11.20, '14400 less c.o.p 3200'], E1: [14.80, '18000 less c.o.p 3200'], S1: [4.70, 'south, left of court'], S2: [4.70, 'south, right of court'], I1: [5.20, 'court return (inset)'], I2: [5.20, 'court return (inset)'], R1: [5.00, 'court back wall'] })
    .map(([k, [L, n]]) => ({ tag: '1B ' + k, type: 'trench', f: tf, dims: [L, 0.90, 1.70], girth: 'wb1-1B', wnote: n + ' · centre-line length: each corner is counted once, so the dig on site reaches into the corner', label: '1B wall run ' + k, geom: { parts: runParts(k, yTB, yRL) } })),
  { tag: '½B', type: 'trench', f: tf, dims: [3.80, 0.75, 1.18], wnote: 'L 4700 − 2/½/225 − 2/337.5 = 3800; depth 900+225+50 = 1175', label: '½B wall (Section A-A)', geom: { box: HALF, y0: yTBh, y1: yRL } },
  { tag: 'Projection', type: 'trench', f: tf, t: 2, dims: [1.13, 0.11, 1.70], wnote: '450 + 2/337.5 = 1125; 1013 − 900 = 113', label: '2 nr piers', geom: { parts: PROJ.map(b => ({ box: b, y0: yTB, y1: yRL })) } },
  { tag: 'C.O.P', type: 'trench', f: tc, t: q, dims: [3.20, 0.90, 1.70], wnote: 'quarter circle, radius 3200 as in the notes', label: 'curved corner trench', geom: ARC(yTB, yRL) },
  // E.O. excavation in rock, 10% provisional (m³)
  { tag: '1½B rock', type: 'rock', f: rf, t: { v: .1, l: '10/100' }, dims: [3.68, 1.01, 1.70], label: '10% of trench', geom: { box: T15, y0: yTB, y1: yTB + .17 } },
  { tag: '1B rock', type: 'rock', f: rf, t: { v: .1, l: '10/100' }, dims: [65.13, 0.90, 1.70], label: '10% of 1B girth', geom: { parts: all1B(yTB, yTB + .17) } },
  { tag: '½B rock', type: 'rock', f: rf, t: { v: .1, l: '10/100' }, dims: [3.80, 0.75, 1.18], label: '10% of ½B trench', geom: { box: HALF, y0: yTBh, y1: yTBh + .12 } },
  { tag: 'Proj. rock', type: 'rock', f: rf, t: { v: .2, l: '10/100·2' }, dims: [1.13, 0.11, 1.70], label: '10% of piers', geom: { parts: PROJ.map(b => ({ box: b, y0: yTB, y1: yTB + .17 })) } },
  { tag: 'C.O.P rock', type: 'rock', f: rc, t: { v: Q / 10, l: '10/100·¼/2π' }, dims: [3.20, 0.90, 1.70], label: '10% of curved trench', geom: ARC(yTB, yTB + .17) },
  // disposal of water (Item)
  { tag: 'Water', type: 'water', f: {}, dims: [], label: 'keep site free of surface water' },
  // concrete blinding n.e 100 mm (m³) & remove & ddt filling
  { tag: '1½B', type: 'blinding', f: { mix: mixB }, dims: [3.68, 1.01, 0.05], label: '50 mm blinding', geom: { box: T15, y0: yTB, y1: yTB + .05 } },
  { tag: '1B', type: 'blinding', f: { mix: mixB }, dims: [65.13, 0.90, 0.05], label: 'girth 65.13', geom: { parts: all1B(yTB, yTB + .05) } },
  { tag: '½B', type: 'blinding', f: { mix: mixB }, dims: [4.48, 0.75, 0.05], wnote: '4700 − 2/½/225 = 4475', label: '½B blinding', geom: { box: HALF, y0: yTBh, y1: yTBh + .05 } },
  { tag: 'Projection', type: 'blinding', f: { mix: mixB }, t: 2, dims: [1.13, 0.11, 0.05], label: 'piers', geom: { parts: PROJ.map(b => ({ box: b, y0: yTB, y1: yTB + .05 })) } },
  { tag: 'C.O.P', type: 'blinding', f: { mix: mixB }, t: q, dims: [3.20, 0.90, 0.05], label: 'curved', geom: ARC(yTB, yTB + .05) },
  // concrete in foundation (m³) & remove & ddt filling
  { tag: '1½B', type: 'fdn', f: { mix: mixF }, dims: [3.68, 1.01, 0.30], label: '1013 × 300 footing', geom: { box: T15, y0: yTB + .05, y1: yTB + .35 } },
  { tag: '1B', type: 'fdn', f: { mix: mixF }, dims: [65.13, 0.90, 0.30], label: '900 × 300 footing', geom: { parts: all1B(yTB + .05, yTB + .35) } },
  { tag: '½B', type: 'fdn', f: { mix: mixF }, dims: [4.48, 0.75, 0.23], label: '750 × 225 footing', geom: { box: HALF, y0: yTBh + .05, y1: yTBh + .275 } },
  { tag: 'Projection', type: 'fdn', f: { mix: mixF }, t: 2, dims: [1.13, 0.11, 0.30], label: 'piers', geom: { parts: PROJ.map(b => ({ box: b, y0: yTB + .05, y1: yTB + .35 })) } },
  { tag: 'C.O.P', type: 'fdn', f: { mix: mixF }, t: q, dims: [3.20, 0.90, 0.30], label: 'curved footing', geom: ARC(yTB + .05, yTB + .35) },
  // formwork to edges & faces of foundation (m)
  { tag: '1½B', type: 'formwork', f: { h: .3 }, t: 2, dims: [3.68], label: 'both faces, 300 high', geom: { parts: sides(T15, yTB + .05, yTB + .35) } },
  { tag: '1B', type: 'formwork', f: { h: .3 }, t: 2, dims: [65.13], label: 'both faces, girth', geom: { parts: outlineBoards(ALL1B, [T15, HALF, [11.2, 11.4, -0.3375, 0.5625], [13.8375, 14.7375, 3.0, 3.2]], yTB + .05, yTB + .35) } },
  { tag: 'Proj. edges', type: 'formwork', f: { h: .3 }, t: { v: 6, l: '3/2' }, dims: [0.11], label: 'edges of piers & 1½B', geom: { parts: PROJ.flatMap(b => sides(b, yTB + .05, yTB + .35)) } },
  { tag: '½B', type: 'formwork', f: { h: .225 }, t: 2, dims: [4.48], label: 'both faces, 225 high', geom: { parts: sides(HALF, yTBh + .05, yTBh + .275) } },
  { tag: 'C.O.P int.', type: 'formwork', f: { h: .3, cop: 2750, side: 'internal' }, t: q, dims: [2.75], wnote: '3200 − 112.5 − 337.5 = 2750', label: 'inner curve', geom: { arc: [11.2, 3.2, 2.6, 2.65, -Q, 0], y0: yTB + .05, y1: yTB + .35 } },
  { tag: 'C.O.P ext.', type: 'formwork', f: { h: .3, cop: 3650, side: 'external' }, t: q, dims: [3.65], wnote: '3200 + 112.5 + 337.5 = 3650', label: 'outer curve', geom: { arc: [11.2, 3.2, 3.53, 3.58, -Q, 0], y0: yTB + .05, y1: yTB + .35 } },
];
export default {
  id: 'wb1', lab: 'wb', title: 'WB-1 Single Storey Villa', difficulty: 'Full', seed: 31,
  job: 'Proposed one unit single storey villa', drawingNo: 'PUB/QSD131/2009', scale: '1:100', topsoilDepth: TS, sectionZ: 6.5,
  outline: [[-6, -6], [21, -6], [21, 24], [-6, 24]],
  lines: [{ pts: [[0, 0], [11.2, 0], ...Array.from({ length: 9 }, (_, i) => { const a = -Q + Q * (i + 1) / 9; return [11.2 + 3.2 * Math.cos(a), 3.2 + 3.2 * Math.sin(a)]; }), [14.4, 18], [9.7, 18], [9.7, 12.8], [4.7, 12.8], [4.7, 18], [0, 18], [0, 0]] }],
  heaps: { topsoil: { x: -3.5, z: 21, label: 'Topsoil heap (100 m away)' } },
  pieces,
  girth: { 'wb1-1B': { adj: [], note: 'Lecture method: 2/(14400 + 18000) = 64800, add insets 2/5200 = 10400, less c.o.p 2/3200 = 6400, less 1½B length 3675 → 65125.' } },
  queryList: [
    { q: 'Where to place deposited topsoil?', a: 'Temporary spoil heaps', options: ['Temporary spoil heaps', 'Removed from site', 'Spread over the site'] },
    { q: 'What is the percentage amount of rock in trench?', a: '10%', options: ['10%', '25%', '50%'] },
    { q: 'What is the grade of concrete for blinding?', a: 'Grade 15', options: ['Grade 15', 'Grade 25', 'Grade 30'] },
    { q: 'What is the type of bonding for all brickwork?', a: 'English bond for 1B, 1½B; stretcher bond for ½B', options: ['English bond for 1B, 1½B; stretcher bond for ½B', 'Stretcher bond for all', 'Flemish bond for all'] },
    { q: 'What is the type of material for filling to excavation?', a: 'Material arising from excavation', options: ['Material arising from excavation', 'Imported hardcore', 'Sand'] },
    { q: 'What is the mortar ratio for brickwork?', a: 'C&S (1:3)', options: ['C&S (1:3)', 'C&S (1:6)', 'Gauged (1:1:6)'] },
    { q: 'What is the specification for DPM?', a: '1000 gauge, lapped 100mm at joints', options: ['1000 gauge, lapped 100mm at joints', '500 gauge, no laps', 'Bitumen paint 2 coats'] },
  ],
  lectureNotes: [
    { type: 'formwork', text: 'the worked sheet writes ½/2π for the 2750 internal-radius formwork and ¼/2π for the 3650 external radius. Both curves are the same quarter circle, so this lab uses ¼/2π for both.' },
    { type: 'trench', text: 'the ½B trench is booked 3.80 long, but blinding and concrete for the ½B wall use 4.48 (4700 − 225). The lab keeps the sheet’s figures; check with your lecturer which length applies.' },
  ],
  answerKey: [{ type: 'topsoil', qty: 265.00 }, { type: 'rl', qty: 13.25 }],
};
