/* Random site clearance layout: a valid new version every time.
   Girth ranges never straddle a 300 mm stage, trees keep 3 m+ apart. */
const RANGES = [[150, 250], [200, 280], [320, 420], [350, 500], [380, 560], [620, 780], [650, 850], [700, 880], [920, 1100], [950, 1150], [1250, 1450]];
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function inside(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if (((zi > pt[1]) !== (zj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi)) c = !c; } return c; }
export function generate(seed) {
  const R = rng(seed), W = 60 + Math.round(R() * 50), D = 40 + Math.round(R() * 30), ch = 6 + Math.round(R() * 10);
  const outline = [[0, ch], [ch, 0], [W, 0], [W, D - ch * 1.5], [W - ch * 2, D], [0, D]].map(([x, z]) => [Math.round(x), Math.round(z)]);
  const ents = [], placed = [];
  const free = (x, z, r) => placed.every(([a, b]) => Math.hypot(a - x, b - z) >= r) && inside([x, z], outline) && inside([x + 3, z], outline) && inside([x - 3, z], outline) && inside([x, z + 3], outline) && inside([x, z - 3], outline);
  const groups = 3 + Math.floor(R() * 3); let ti = 1, si = 1;
  for (let g = 0; g < groups; g++) {
    const rg = RANGES[Math.floor(R() * RANGES.length)], n = 1 + Math.floor(R() * 4), stump = R() < .3;
    let cx = 8 + R() * (W - 16), cz = 8 + R() * (D - 16), tries = 0;
    for (let k = 0; k < n && tries < 200; tries++) {
      const x = Math.round(cx + (R() - .5) * 14), z = Math.round(cz + (R() - .5) * 12);
      if (!free(x, z, 5)) continue; placed.push([x, z]);
      ents.push(stump ? { id: 'S' + si++, type: 'stump', range: rg, x, z } : { id: 'T' + ti++, type: 'tree', range: rg, x, z }); k++;
    }
  }
  const hs = [1000, 1200, 1500, 2000], hn = 2 + Math.floor(R() * 3);
  for (let i = 0; i < hn; i++) {
    const h = hs[Math.floor(R() * hs.length)], L = [10, 12, 15][Math.floor(R() * 3)];
    const z = i % 2 ? D - 3 : 3, x = Math.round(ch + 4 + R() * (W - L - ch * 2 - 8));
    ents.push({ id: 'H' + (i + 1), type: 'hedge', nature: 'hibiscus', height: h, path: [[x, z], [x + L, z]] });
  }
  return {
    id: 'gen' + seed, lab: 'sc', title: 'Random layout #' + seed, difficulty: 'Random', seed, clearAuto: true,
    job: 'Random site · ' + W + ' × ' + D + ' m', drawingNo: 'GEN/' + seed, scale: '',
    outline, entities: ents,
    queryList: [
      { q: 'Types of hedges?', a: 'Hibiscus', options: ['Hibiscus', 'Bamboo', 'Bougainvillea'] },
      { q: 'What is the type of filling material for the voids left by the roots?', a: 'Excavated material', options: ['Excavated material', 'Imported sand', 'Hardcore'] },
    ],
  };
}
