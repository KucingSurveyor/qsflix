/* WB-3 · Thickening under an internal 100 mm block wall (Section C-C)
   From the DQS101 WBLFF thickening notes: items are excavate to reduce level & remove,
   hand-packing hardcore (new item, m), and concrete to bed (thickening deemed included). */
const L = 5.28, W = 7.78;                               // 5500 − 2/½/225 = 5275, 8000 − 225 = 7775
const X0 = .1125, X1 = 5.3875, Z0 = .1125, Z1 = 7.8875, ZC = 4.0;
const pieces = [
  { tag: 'Area A', type: 'rl', f: { band: '0.25' }, dims: [L, W, .15], wnote: 'L 5500 − 2/½/225 = 5275; W 8000 − 225 = 7775; to underside of hardcore', label: 'room, to underside of hardcore', geom: { box: [X0, X1, Z0, Z1], y0: -.15, y1: 0 } },
  { tag: 'Thickening', type: 'rl', f: { band: '0.25' }, t: { v: .5, l: '½' }, dims: [L, 1.20, .10], wnote: 'trapezium ½(a 700 + b 500) × h 100', label: 'extra dig under the wall', geom: { box: [X0, X1, ZC - .3, ZC + .3], y0: -.25, y1: -.15 } },
  { tag: 'Side 1', type: 'handpack', f: { h: '0.25' }, dims: [L], wnote: 'battering face, 150 high', label: 'north face of thickening', geom: { box: [X0, X1, ZC - .42, ZC - .3], y0: -.15, y1: 0 } },
  { tag: 'Side 2', type: 'handpack', f: { h: '0.25' }, dims: [L], wnote: 'battering face, 150 high', label: 'south face of thickening', geom: { box: [X0, X1, ZC + .3, ZC + .42], y0: -.15, y1: 0 } },
  { tag: 'Room', type: 'hardcore', f: { thk: 150, mat: 'broken bricks blinded with sand' }, dims: [L, W], label: '150 hardcore', geom: { box: [X0, X1, Z0, Z1], y0: -.15, y1: 0 } },
  { tag: 'Room', type: 'dpm', f: { gauge: 1000 }, dims: [L, W], label: 'on hardcore', geom: { box: [X0, X1, Z0, Z1], y0: 0, y1: .01 } },
  { tag: 'Slab', type: 'bed', f: { mix: '1:3:6-38mm agg', band: '100mm - 150mm' }, dims: [L, W, .15], label: '150 slab', geom: { box: [X0, X1, Z0, Z1], y0: .01, y1: .16 } },
  { tag: 'Thickening', type: 'bed', f: { mix: '1:3:6-38mm agg', band: '100mm - 150mm' }, t: { v: .5, l: '½' }, dims: [L, 1.20, .15], wnote: 'trapezium ½(a 700 + b 500) × h 150, deemed included in the bed (F.3.8)', label: 'concrete thickening', geom: { box: [X0, X1, ZC - .3, ZC + .3], y0: -.15, y1: .01 } },
];
export default {
  id: 'wb3', lab: 'wb', title: 'WB-3 Thickening under block wall', difficulty: 'Short', seed: 51,
  job: 'Slab thickening under 100 mm block wall', drawingNo: 'Section C-C', scale: '1:20', topsoilDepth: .15, sectionZ: 4.0,
  outline: [[-3, -3], [8.5, -3], [8.5, 11], [-3, 11]],
  lines: [{ pts: [[0, 0], [5.5, 0], [5.5, 8], [0, 8], [0, 0]] }, { pts: [[0, ZC], [5.5, ZC]], color: 0xc33d20 }],
  pieces,
  queryList: [
    { q: 'Why is the slab thickened here?', a: 'A load-bearing internal wall sits more than 1 m from the nearest beam', options: ['A load-bearing internal wall sits more than 1 m from the nearest beam', 'To hold the DPM down', 'To level the hardcore'], why: 'Thickening notes: to strengthen the slab where a load-bearing internal wall occurs more than 1 m from the nearest internal or edge beam.' },
    { q: 'Is the thickening concrete measured as a separate item?', a: 'No, it goes with the concrete bed (deemed included)', options: ['No, it goes with the concrete bed (deemed included)', 'Yes, as concrete in beams', 'Yes, as an Item'], why: 'F.3.8: concrete beds are deemed to include thickenings.' },
    { q: 'How is hand-packing hardcore n.e 0.25 m high measured?', a: 'In metres stating the height', options: ['In metres stating the height', 'In m²', 'In m³'], why: 'D.28.' },
  ],
  answerKey: [{ type: 'rl', qty: 6.48 }, { type: 'handpack', qty: 10.56 }, { type: 'bed', qty: 6.64 }],
};
