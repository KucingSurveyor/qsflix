/* SC-2 · Jalan Bunga Raya site plan (1:750, 175 m frontage)
   From the DQS101 site clearance notes; taking-off list PUB/QSD131/101/P2/1. */
import { run } from './geo.js';
const TOP = [[0, 0], [175, 0]], LEFT = [[71, 81], [0, 55]], RIGHT = [[175, 35], [161, 81]];
const t = (id, r, x, z) => ({ id, type: 'tree', range: r, x, z });
const hedges = [];
[[22], [40], [70], [100], [128], [150]].forEach(([x]) => hedges.push([[x, 3], [x + 12, 3]]));
[5, 25, 45].forEach(s => hedges.push(run(LEFT[0], LEFT[1], s, 12, 3)));
[4, 22].forEach(s => hedges.push(run(RIGHT[0], RIGHT[1], s, 12, 3)));
hedges.push([[172, 8], [172, 20]]);
export default {
  id: 'sc2', lab: 'sc', title: 'SC-2 Jalan Bunga Raya', difficulty: 'Standard', seed: 23, clearAuto: true,
  job: 'Site plan, Jalan Bunga Raya', drawingNo: 'PUB/QSD131/101/P2/1', scale: '1:750',
  outline: [[0, 0], [175, 0], [175, 35], [161, 81], [71, 81], [0, 55]],
  entities: [
    // 350–400 mm girth trees (group of 10) → 300–600 mm
    ...[[10, 8], [16, 8], [22, 8], [10, 14], [16, 14], [22, 14], [10, 20], [16, 20], [22, 20], [16, 26]].map(([x, z], i) => t('T' + (i + 1), [350, 400], x, z)),
    // 950 mm girth trees → 900–1200 mm
    t('T11', null, 46, 24), t('T12', null, 52, 24), t('T13', null, 49, 30), t('T14', null, 60, 56), t('T15', null, 66, 56), t('T16', null, 63, 62),
    // 650 mm girth trees → 600–900 mm
    t('T17', null, 74, 16), t('T18', null, 104, 16), t('T19', null, 78, 44), t('T20', null, 108, 44),
    // 350–500 mm girth trees → 300–600 mm
    t('T21', [350, 500], 140, 14), t('T22', [350, 500], 146, 14), t('T23', [350, 500], 143, 20),
    t('T24', [350, 500], 140, 40), t('T25', [350, 500], 146, 40), t('T26', [350, 500], 143, 46),
    // 320–420 mm girth stumps → 300–600 mm
    ...[[90, 72], [96, 72], [102, 72], [116, 72], [122, 72], [128, 72]].map(([x, z], i) => ({ id: 'S' + (i + 1), type: 'stump', range: [320, 420], x, z })),
    // 1500 mm high hedges, 12 m runs
    ...hedges.map((p, i) => ({ id: 'H' + (i + 1), type: 'hedge', nature: 'hibiscus', height: 1500, path: p })),
  ].map(e => (e.type === 'tree' && !e.range ? Object.assign(e, { girth: +({ T11: 950, T12: 950, T13: 950, T14: 950, T15: 950, T16: 950 }[e.id] || 650) }) : e)),
  queryList: [
    { q: 'Types of hedges?', a: 'Hibiscus', options: ['Hibiscus', 'Bamboo', 'Bougainvillea'] },
    { q: 'What is the type of filling material for the voids left by the roots?', a: 'Excavated material', options: ['Excavated material', 'Imported sand', 'Hardcore'] },
    { q: 'A tree group is marked “350–500mm girth”. Which stage is it booked in?', a: 'exc. 300 but n.e 600mm', options: ['n.e 300mm', 'exc. 300 but n.e 600mm', 'exc. 600 but n.e 900mm'], why: 'D.4: 300 mm girth stages measured at 1.00 m above ground. 350–500 mm is all inside 300–600 mm.' },
  ],
  answerKey: [{ type: 'tree', stage: 300, qty: 16 }, { type: 'tree', stage: 600, qty: 4 }, { type: 'tree', stage: 900, qty: 6 }, { type: 'stump', stage: 300, qty: 6 }, { type: 'hedge', height: 1500, qty: 144.00 }],
};
