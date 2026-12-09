/* SC-1 · Taman Tar Ampang — General Landscaping (PUB/QSD131/2009/P2/1A, 1:250)
   From the DQS101 site clearance example drawing and worked dimension sheet. */
import { run } from './geo.js';
const DIAG_A = [80, 0], DIAG_B = [40, 50];                 // sloping boundary (the hedges follow it)
export default {
  id: 'sc1', lab: 'sc', title: 'SC-1 Taman Tar Ampang', difficulty: 'Starter', seed: 11,
  job: 'Proposed development in Taman Tar Ampang, Selangor', drawingNo: 'PUB/QSD131/2009/P2/1A', scale: '1:250',
  outline: [[0, 0], [80, 0], [40, 50], [10, 50], [0, 40]],
  entities: [
    // 200–250 mm girth trees → n.e 300 mm stage
    { id: 'T1', type: 'tree', range: [200, 250], x: 14, z: 13 }, { id: 'T2', type: 'tree', range: [200, 250], x: 18, z: 9 }, { id: 'T3', type: 'tree', range: [200, 250], x: 19, z: 15 },
    // 650–850 mm girth trees → 600–900 mm stage
    { id: 'T4', type: 'tree', range: [650, 850], x: 29, z: 11 }, { id: 'T5', type: 'tree', range: [650, 850], x: 35, z: 11 }, { id: 'T6', type: 'tree', range: [650, 850], x: 29, z: 18 }, { id: 'T7', type: 'tree', range: [650, 850], x: 35, z: 18 },
    // 1250–1450 mm girth trees → 1200–1500 mm stage
    { id: 'T8', type: 'tree', range: [1250, 1450], x: 5, z: 25 }, { id: 'T9', type: 'tree', range: [1250, 1450], x: 12, z: 26 }, { id: 'T10', type: 'tree', range: [1250, 1450], x: 6, z: 34 },
    { id: 'T11', type: 'tree', range: [1250, 1450], x: 14, z: 34 }, { id: 'T12', type: 'tree', range: [1250, 1450], x: 21, z: 29 },
    { id: 'T13', type: 'tree', girth: 1300, x: 66, z: 7 },
    // 200–250 mm girth stumps → n.e 300 mm stage
    { id: 'S1', type: 'stump', range: [200, 250], x: 31, z: 31 }, { id: 'S2', type: 'stump', range: [200, 250], x: 36, z: 28 }, { id: 'S3', type: 'stump', range: [200, 250], x: 36, z: 35 },
    { id: 'S4', type: 'stump', range: [200, 250], x: 41, z: 31 }, { id: 'S5', type: 'stump', range: [200, 250], x: 31, z: 38 },
    // hedges, 15 m runs
    { id: 'H1', type: 'hedge', nature: 'hibiscus', height: 2000, path: [[46, 3], [61, 3]] },
    { id: 'H2', type: 'hedge', nature: 'hibiscus', height: 2000, path: [[14, 46], [29, 46]] },
    { id: 'H3', type: 'hedge', nature: 'hibiscus', height: 1500, path: run(DIAG_A, DIAG_B, 8, 15, 3) },
    { id: 'H4', type: 'hedge', nature: 'hibiscus', height: 1200, path: run(DIAG_A, DIAG_B, 25, 15, 3) },
    { id: 'H5', type: 'hedge', nature: 'hibiscus', height: 1200, path: run(DIAG_A, DIAG_B, 42, 15, 3) },
  ],
  pieces: [
    { tag: 'Area A', type: 'clear', f: {}, t: { v: .5, l: '½' }, dims: [90, 10], wnote: 'a 40000 + b 50000 = 90000; height 10000', label: 'trapezium, left strip',
      geom: { poly: [[0, 0], [10, 0], [10, 50], [0, 40]], y0: 0, y1: .06 } },
    { tag: 'Area B', type: 'clear', f: {}, t: { v: .5, l: '½' }, dims: [100, 50], wnote: 'a 30000 + b 70000 = 100000; height 50000', label: 'trapezium, main area',
      geom: { poly: [[10, 0], [80, 0], [40, 50], [10, 50]], y0: 0, y1: .06 } },
  ],
  queryList: [
    { q: 'Types of hedges?', a: 'Hibiscus', options: ['Hibiscus', 'Bamboo', 'Bougainvillea'], why: 'Course query list assumption: hibiscus hedges.' },
    { q: 'What is the type of filling material for the voids left by the roots?', a: 'Excavated material', options: ['Excavated material', 'Imported sand', 'Hardcore'], why: 'Course query list assumption: materials arising from excavation.' },
  ],
  lectureNotes: [
    { type: 'tree', text: 'the worked sheet books 12 nr and 8 nr trees "n.e 300mm" with girths of 350–500 mm. 350–500 mm sits in the 300–600 mm stage. This lab follows the drawing and SMM2: 3 nr n.e 300 mm (200–250 mm girth).' },
  ],
  answerKey: [
    { type: 'clear', qty: 2950.00 }, { type: 'tree', stage: 0, qty: 3 }, { type: 'tree', stage: 600, qty: 4 }, { type: 'tree', stage: 1200, qty: 6 },
    { type: 'stump', stage: 0, qty: 5 }, { type: 'hedge', height: 1200, qty: 30.00 }, { type: 'hedge', height: 1500, qty: 15.00 }, { type: 'hedge', height: 2000, qty: 30.00 },
  ],
};
