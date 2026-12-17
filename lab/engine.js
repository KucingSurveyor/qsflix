/* =====================================================================
   QSflix 3D Labs — shared engine
   Used by /lab/site-clearance/ and /lab/wblff/.
   ---------------------------------------------------------------------
   0. Measurement library (SMM2 items, descriptions, rules)
   1. Small helpers + motion system (nothing snaps)
   2. State, pieces, lines, items (the dimension-paper model)
   3. 3D scene: site, entities, piece meshes, labels, camera
   4. Take-off ("one by one")
   5. Merge ("gabung"): precise description match, timesing, waste
   6. Paper rendering (Before / After)
   7. Rounds: Count, Dig & Merge, Sort, Order, Square, Query
   8. UI wiring, demo, start
   Scenario files hold data only; see /lab/scenarios/.
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld, sfx, emit } from './world.js?v=13';
import { mergeGuide, guideSeen } from './learn.js?v=1';

/* =====================================================================
   0. MEASUREMENT LIBRARY
   Each type: unit, clause, heading, Malay term, take-off order, rule,
   and segs(f) = description built from fixed fields. Segments with k
   are fields: two pieces merge only when every field is identical.
   ===================================================================== */
export function stageOf(mm) {
  const lo = Math.max(0, Math.ceil(mm / 300) - 1) * 300;   // 300 exactly = "n.e 300"
  return lo;
}
export function stageText(lo) {
  return lo === 0 ? 'n.e 300mm girth' : `exc. ${lo}mm but n.e ${lo + 300}mm girth`;
}
export function stageShort(lo) { return lo === 0 ? 'n.e 300' : `${lo}–${lo + 300}`; }
const STAGE_COL = ['#2f9e44', '#1c7ed6', '#e8590c', '#9c36b5', '#c2255c', '#0c8599', '#f08c00', '#5c7cfa'];
export function stageColor(lo) { return STAGE_COL[(lo / 300) % STAGE_COL.length]; }
function formworkBand(h) { return h <= 0.25 ? 'n.e 250mm high' : h <= 0.5 ? '250mm - 500mm high' : h <= 1 ? '500mm - 1.00m high' : 'exceeding 1.00m high'; }
export function depthBand(d) { return d <= 0.25 ? '0.25' : d <= 1 ? '1.00' : d <= 2 ? '2.00' : d <= 4 ? '4.00' : (Math.ceil((d - 4) / 2) * 2 + 4).toFixed(2); }

const FILL = 'including filling in voids with materials arising from excavation';
export const LIB = {
  /* ---- Site clearance (SMM2 D.2–D.5) ---- */
  clear: { unit: 'm²', clause: 'D.3', heading: 'Clearing undergrowth', mal: 'Membersih semak samun', order: 10,
    rule: 'D.3: clearing site of undergrowth, bushes, scrub and the like and grubbing up their roots, deemed to include disposal, given in square metres.',
    segs: () => [{ s: 'Clearing site of undergrowth, bushes, scrub and the like and grubbing up their roots including disposal' }] },
  tree: { unit: 'nr', clause: 'D.4', heading: 'Cutting down trees', mal: 'Menebang pokok', order: 20,
    rule: 'D.4: cutting down trees and grubbing up their roots, deemed to include disposal, enumerated in stages of 300 mm girth measured at 1.00 m above ground. Filling voids is stated in the description.',
    sortKey: f => f.stage,
    segs: f => [{ s: 'Cutting down trees' }, { k: 'stage', s: stageText(f.stage) }, { s: 'at the height of 1.00m above ground and grubbing up their roots' }, { k: 'fill', s: f.fill ? FILL : '' }] },
  stump: { unit: 'nr', clause: 'D.5', heading: 'Removing tree stumps', mal: 'Membuang tunggul pokok', order: 30,
    rule: 'D.5: removing existing tree stumps and grubbing up their roots, deemed to include disposal, enumerated in 300 mm girth stages measured at 1.00 m above ground or at their tops if lower.',
    sortKey: f => f.stage,
    segs: f => [{ s: 'Removing existing tree stumps' }, { k: 'stage', s: stageText(f.stage) }, { s: 'at the height of 1.00m above ground and grubbing up their roots' }, { k: 'fill', s: f.fill ? FILL : '' }] },
  hedge: { unit: 'm', clause: 'D.2', heading: 'Cutting down hedges', mal: 'Menebang pagar hidup', order: 40,
    rule: 'D.2: cutting down hedges and grubbing up their roots, deemed to include disposal, given in metres stating the nature and height of each hedge.',
    sortKey: f => f.height,
    segs: f => [{ s: 'Cutting down' }, { k: 'nature', s: `${f.nature} hedges` }, { k: 'height', s: `av. ${f.height}mm height` }, { s: 'and grubbing up their roots' }] },

  /* ---- WBLFF (SMM2 D, F, G, K) ---- */
  topsoil: { unit: 'm²', clause: 'D.7', heading: 'Excavate topsoil', mal: 'Korek tanah atas', order: 10,
    rule: 'D.7: excavating topsoil to be preserved, given in square metres stating the average depth. Handling and disposal follow D.17–D.22.',
    segs: f => [{ s: 'Excavate topsoil to be preserved, average' }, { k: 'depth', s: `${f.depth}mm deep` }] },
  tsdep: { unit: 'm³', clause: 'D.21', heading: 'Deposited topsoil', mal: 'Longgok tanah atas', order: 20,
    rule: 'D.21: topsoil for re-use: state the location of the deposits or the average distance from the excavation. D.22: topsoil removed from site.',
    segs: f => [{ s: 'Deposit preserved topsoil on site in temporary spoil heaps, average' }, { k: 'dist', s: `${f.dist}m distance from excavation` }] },
  rl: { unit: 'm³', clause: 'D.10, D.12.4', heading: 'Excavate to reduce level', mal: 'Korek ke aras dikurangkan', order: 30,
    rule: 'D.10 & D.12.4: excavating to reduce level in cubic metres, stating the maximum depth: n.e 0.25 m, n.e 1.00 m, n.e 2.00 m, n.e 4.00 m, then in 2.00 m stages. D.19: excavated material removed from site.',
    segs: f => [{ s: 'Excavate to reduce level, maximum depth' }, { k: 'band', s: `n.e ${f.band}m` }, { s: '& Remove excavated material from site' }] },
  trench: { unit: 'm³', clause: 'D.10, D.11, D.12.7', heading: 'Excavate trench', mal: 'Korek parit asas', order: 50,
    rule: 'D.10, D.11 & D.12.7: trench excavation in cubic metres stating the starting level and maximum depth band; earthwork support deemed included. D.12.3: curved excavation described irrespective of radius. D.23–D.25: filling to excavations.',
    sortKey: f => (f.cop ? 1 : 0),
    segs: f => [{ s: 'Excavate trench to receive foundation, starting from' }, { k: 'start', s: f.start }, { s: ', maximum depth' }, { k: 'band', s: `n.e ${f.band}m` }, { k: 'cop', s: f.cop ? ', C.O.P' : '' }, { s: '& Filling to excavation with material arising from the excavation' }] },
  rock: { unit: 'm³', clause: 'D.12.2, D.12.3', heading: 'Excavation in rock', mal: 'Korekan batu', order: 60,
    rule: 'D.12.2: excavation in rock is given as extra over the excavation it occurs in. Provisional quantity (query list: 10%). D.12.3: curved work described.',
    sortKey: f => (f.cop ? 1 : 0),
    segs: f => [{ s: 'E.O. for excavation in rock for excavate trench to receive foundation, starting from reduced level, maximum depth' }, { k: 'band', s: `n.e ${f.band}m` }, { k: 'cop', s: f.cop ? ', C.O.P' : '' }, { s: '(Provisional)' }] },
  water: { unit: 'Item', clause: 'D.15', heading: 'Disposal of water', mal: 'Buang air permukaan', order: 70,
    rule: 'D.15: keeping the surface of the site and the excavations free of surface water is given as an item.',
    segs: () => [{ s: 'Allow for keeping the surface of the site and the excavations free from surface water' }] },
  blinding: { unit: 'm³', clause: 'F.1.1, F.1.6, F.2.1', heading: 'Concrete blinding', mal: 'Konkrit alas', order: 80,
    rule: 'F.1.1, F.1.6 & F.2.1: in-situ concrete in cubic metres, thickness classified n.e 100, 100–150, 150–300, exc. 300 mm. D.19 & D.25: remove excavated material, deduct filling.',
    segs: f => [{ s: 'Plain in-situ concrete' }, { k: 'mix', s: `(${f.mix})` }, { s: 'for blinding' }, { k: 'thk', s: 'n.e 100mm thick' }, { s: 'laid on earth & Remove excavated material from site & Ddt. Filling to excavation with material arising from the excavation' }] },
  fdn: { unit: 'm³', clause: 'F.1.1, F.2.1, F.3.2', heading: 'Concrete foundation', mal: 'Konkrit asas', order: 90,
    rule: 'F.3.2: concrete in foundations in trenches in cubic metres. Adjust with: remove excavated material from site, deduct filling to excavation.',
    segs: f => [{ s: 'Plain in-situ concrete' }, { k: 'mix', s: `(${f.mix})` }, { s: 'in foundation in trench laid against faces of formwork & Remove excavated material from site & Ddt. Filling to excavation with material arising from the excavation' }] },
  formwork: { unit: 'm', clause: 'F.10, F.11.1', heading: 'Formwork', mal: 'Acuan', order: 100,
    rule: 'F.11.1: formwork to edges and faces of foundations: exceeding 1.00 m high in m²; not exceeding 1.00 m in metres stating the height: n.e 250 mm, 250–500 mm, 500 mm–1.00 m. Curved work states the radius.',
    sortKey: f => (f.h > 0.25 ? 1 : 0) * 10 + (f.cop ? (f.side === 'internal' ? 1 : 2) : 0),
    segs: f => [{ s: 'Formwork to edges and faces of foundation' }, { k: 'h', s: formworkBand(f.h) }, { k: 'cop', s: f.cop ? `, C.O.P ${f.cop}mm ${f.side} radius` : '' }] },
  bwk: { unit: 'm²', clause: 'G.1, G.2.1, G.3.1', heading: 'Brickwork in foundation', mal: 'Kerja bata asas', order: 110,
    rule: 'G.1, G.2.1 & G.3.1: brickwork in foundations in m², mean length × average height, stating kind and size of bricks, bond and mortar. G.2.4: curved work states the mean radius.',
    sortKey: f => f.thk,
    segs: f => [{ k: 'thk', s: `${f.thk}mm thick brickwall` }, { s: 'in common bricks in cement and sand (1:3) mortar laid in' }, { k: 'bond', s: f.bond }, { s: 'in foundation' }] },
  dpc: { unit: 'm', clause: 'G.28.1, G.28.2', heading: 'Damp proof course', mal: 'Lapisan kalis lembap', order: 130,
    rule: 'G.28: dpc over 225 mm wide in m²; not exceeding 225 mm wide in metres stating the width. No allowance for laps.',
    segs: f => [{ k: 'w', s: `${f.w}mm wide` }, { s: 'hor. dpc of single course hessian based, lapped 100mm at joints and bedded in gauged mortar (1:1:6)' }] },
  hardcore: { unit: 'm²', clause: 'D.26', heading: 'Hardcore', mal: 'Batu hampar', order: 150,
    rule: 'D.26: filling to make up levels over 250 mm thick in m³; not exceeding 250 mm thick in m² stating the average thickness.',
    segs: f => [{ s: 'Filling to make up level average' }, { k: 'thk', s: `${f.thk}mm thick` }, { s: 'hardcore of' }, { k: 'mat', s: f.mat }] },
  dpm: { unit: 'm²', clause: 'K.2.1, K.2.3', heading: 'Damp proof membrane', mal: 'Membran kalis lembap', order: 160,
    rule: 'K.2.1 & K.2.3: coverings over 300 mm wide in m²; not exceeding 300 mm wide in metres stating the width in 150 mm stages.',
    segs: f => [{ s: 'Polythene not less than' }, { k: 'gauge', s: `${f.gauge} gauge` }, { s: 'horizontal dpm lapped 100mm at joints laid on hardcore' }] },
  bed: { unit: 'm³', clause: 'F.1.1, F.2.1, F.3.1, F.3.8', heading: 'Concrete bed', mal: 'Lantai konkrit', order: 170,
    rule: 'F.3.8: concrete beds in m³ stating the thickness band; deemed to include thickenings but to exclude upstands.',
    segs: f => [{ s: 'Plain in-situ concrete' }, { k: 'mix', s: `(${f.mix})` }, { s: 'in bed' }, { k: 'band', s: `${f.band} thick` }, { s: 'laid on hardcore' }] },
  handpack: { unit: 'm', clause: 'D.28', heading: 'Hand-packing hardcore', mal: 'Susun batu hampar dengan tangan', order: 180,
    rule: 'D.28: hand-packing hardcore to vertical or battering faces: over 0.25 m high in m²; not exceeding 0.25 m high in metres stating the height.',
    segs: f => [{ s: 'Hand-packing hardcore to form battering faces' }, { k: 'h', s: `n.e ${f.h}m high` }] },
};
export const UNITS = ['m²', 'm³', 'm', 'nr', 'Item'];

/* =====================================================================
   1. HELPERS + MOTION
   ===================================================================== */
const r2 = x => Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100;
const f2 = x => r2(x).toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const prod = a => a.reduce((x, y) => x * y, 1);
const pIn = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if (((zi > pt[1]) !== (zj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi)) c = !c; } return c; };
const polyArea = p => Math.abs(p.reduce((s, [x, z], i) => { const [x2, z2] = p[(i + 1) % p.length]; return s + x * z2 - x2 * z; }, 0) / 2);
let SPEED = 1;
const E = { out: t => 1 - Math.pow(1 - t, 3), inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, lin: t => t };
const tweens = [];
function tween({ dur = 600, delay = 0, ease = E.inOut, update, done }) {
  return new Promise(res => {
    if (SPEED === 0) { update && update(1); done && done(); return res(); }
    tweens.push({ t0: performance.now() + delay / SPEED, dur: dur / SPEED, ease, update, done, res });
  });
}
function runTweens(now) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const w = tweens[i]; if (now < w.t0) continue;
    const p = Math.min(1, (now - w.t0) / w.dur); w.update && w.update(w.ease(p));
    if (p >= 1) { tweens.splice(i, 1); w.done && w.done(); w.res(); }
  }
}
const wait = ms => new Promise(r => SPEED === 0 ? r() : setTimeout(r, ms / SPEED));
let toastT = 0;
function toast(m, ms = 2600) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = m; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, ms);
}

/* =====================================================================
   2. STATE
   piece  = one physical thing taken off on its own (always starts 1/).
   line   = one row on the dimension paper: timesing parts × dims.
   item   = one description with one or more lines under it.
   ===================================================================== */
const S = {
  cfg: null, scen: null, lab: 'sc', pieces: [], ents: new Map(), lines: [], items: [], sel: new Set(), view: 'after',
  phase: 'dig', phases: [], opts: { count: true, sort: false, method: true, card: true, guide: true }, nid: 1, takenOrder: [],
  game: { att: 0, ok: 0, streak: 0, best: 0, mistakes: [], start: performance.now() },
};
window.__lab = S;
const typeOf = p => LIB[p.type];
const segsOf = p => LIB[p.type].segs(p.f).filter(s => s.s !== '');
const descOf = p => segsOf(p).map(s => s.s).join(' ').replace(/ ,/g, ',');
const keyOf = p => p.type + '|' + segsOf(p).filter(s => s.k).map(s => s.k + '=' + s.s).join('|');
const tPart = t => (typeof t === 'object' ? t : { v: t, l: fracLabel(t) });
function fracLabel(v) { if (Number.isInteger(v)) return String(v); if (Math.abs(v - .5) < 1e-9) return '½'; if (Math.abs(v - .25) < 1e-9) return '¼'; return String(r2(v)); }
const pieceSq = p => tPart(p.t).v * prod(p.dims.map(r2));          // dims are booked to 2 d.p.
const lineV = l => l.parts.reduce((s, q) => s + q.v, 0);
const lineSq = l => r2(lineV(l) * prod(l.dims) * (l.ddt ? -1 : 1));
const itemOfLine = id => S.items.find(it => it.lids.includes(id));
const lineById = id => S.lines.find(l => l.id === id);
const pieceById = id => S.pieces.find(p => p.id === id);
const repPiece = it => pieceById(lineById(it.lids[0]).pids[0]);
const itemTotal = it => r2(it.lids.reduce((s, id) => s + lineSq(lineById(id)), 0));
function lineSig(l) { return l.dims.map(f2).join('x') + (l.ddt ? 'D' : '') + (l.waste ? 'W' + l.id : ''); }

/* =====================================================================
   3. 3D SCENE
   ===================================================================== */
let renderer, scene, camera, controls, raycaster, mouse, canvas, labelsEl;
let W = null;                             // world layer: look, real excavations, machines, sound
const MAT = {};
const proxies = [];                       // pickable invisible meshes → piece
const labels = [];                        // {pos:Vector3, el, key, piece, ent}
let labelMode = 'all', hoverKey = null, planView = false, xray = false, section = false;
let siteMesh, bushes, bushData = [], heapMeshes = {}, heapVol = {}, centre = new THREE.Vector3(), siteSize = 50;
const secPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

function mat(c, o = {}) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)); }
function initMats() {
  Object.assign(MAT, {
    grass: mat(0x7fae5a), grassDim: mat(0x6c8f4e), earth: mat(0x9c7a52), soil: mat(0x7a5a3a), topsoil: mat(0x5b4330), hole: new THREE.MeshBasicMaterial({ color: 0x2a1f16, side: THREE.BackSide }),
    trunk: mat(0x6b4a2b), crown: mat(0x3f8f3f), crown2: mat(0x2f7a34), hedge: mat(0x4f9a3c), stump: mat(0x8a6a44), stumpTop: mat(0xd9c49b),
    concrete: mat(0xb9bcc0), blinding: mat(0x8f9399), brick: mat(0xb5532f), dpc: mat(0x222222), hardcore: mat(0x8c8270), dpm: new THREE.MeshLambertMaterial({ color: 0x2a6fd6, transparent: true, opacity: .55 }),
    form: mat(0xd8b36a), rock: mat(0x6c6f74), water: new THREE.MeshLambertMaterial({ color: 0x4aa3ff, transparent: true, opacity: .45 }),
    ddt: new THREE.MeshBasicMaterial({ color: 0xd83a1f, transparent: true, opacity: .28, depthWrite: false }),
    pick: new THREE.MeshBasicMaterial({ visible: false }), hover: new THREE.MeshBasicMaterial({ color: 0xff6b45, transparent: true, opacity: .35, depthWrite: false }),
    ground: mat(0xc7ccd1), bush: mat(0x4e8a37),
  });
}
const TYPE_MAT = { topsoil: 'topsoil', tsdep: 'topsoil', rl: 'soil', trench: 'soil', rock: 'rock', blinding: 'blinding', fdn: 'concrete', formwork: 'form', bwk: 'brick', dpc: 'dpc', hardcore: 'hardcore', dpm: 'dpm', bed: 'concrete', handpack: 'hardcore', water: 'water' };
const DUG = new Set(['topsoil', 'rl', 'trench']);

/* geometry from a piece's geom spec ----------------------------------- */
function prism(pts, y0, y1) {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, y1 - y0), bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
}
// built pieces are drawn 3 mm inside their true outline, so faces shared with the next layer or the
// excavation wall never sit on the same plane (no flicker, "z-fighting"); measured sizes are untouched
function inset(g, e = .003) {
  const c = g.clone(); c.computeBoundingBox(); const b = c.boundingBox, m = new THREE.Vector3(), z = new THREE.Vector3();
  if (!b || !b.getCenter) return c;
  b.getCenter(m); b.getSize(z);
  const f = (d, k = 2) => d > e * k * 2 ? (d - e * k) / d : 1;
  c.translate(-m.x, -m.y, -m.z); c.scale(f(z.x), f(z.y, 1.4), f(z.z)); c.translate(m.x, m.y, m.z);
  return c;
}
function arcPts(cx, cz, rIn, rOut, a0, a1, n = 20) {
  const o = [], i = [];
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; o.push([cx + rOut * Math.cos(a), cz + rOut * Math.sin(a)]); i.push([cx + rIn * Math.cos(a), cz + rIn * Math.sin(a)]); }
  return o.concat(i.reverse());
}
function bellPts(cx, cz, r, a0, a1, n = 18) {      // corner square r×r outside a quarter circle centred (cx,cz)
  const pts = [[cx + r * Math.cos(a0) + r * Math.cos(a1), cz + r * Math.sin(a0) + r * Math.sin(a1)]];
  for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return pts;
}
function geomList(p) {
  const g = p.geom; if (!g) return [];
  const out = [];
  const one = s => {
    if (s.need && !s.need.every(t => S.pieces.some(q => q.type === p.type && q.tag === t && q.taken))) return;   // a corner square: only once both runs that meet there are dug
    if (s.box) { const [x0, x1, z0, z1] = s.box; out.push({ pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0: s.y0, y1: s.y1 }); }
    else if (s.poly) out.push({ pts: s.poly, y0: s.y0, y1: s.y1 });
    else if (s.arc) { const [cx, cz, rIn, rOut, a0, a1] = s.arc; out.push({ pts: arcPts(cx, cz, rIn, rOut, a0, a1), y0: s.y0, y1: s.y1 }); }
    else if (s.bell) { const [cx, cz, r, a0, a1] = s.bell; out.push({ pts: bellPts(cx, cz, r, a0, a1), y0: s.y0, y1: s.y1 }); }
  };
  (g.parts || [g]).forEach(one);
  return out;
}
function footArea(p) { if (p.ent) return 1; return geomList(p).reduce((s, q) => s + polyArea(q.pts), 0) || 1e6; }
function centroidOf(p) {
  if (p.ent) { const e = S.ents.get(p.ent); return new THREE.Vector3(e.x, e.top || 2, e.z); }
  const gl = geomList(p); if (!gl.length) { const h = p.type === 'tsdep' && S.scen.heaps && S.scen.heaps.topsoil; return h ? new THREE.Vector3(h.x, 1.2, h.z) : centre.clone().setY(1); }
  let x = 0, z = 0, n = 0, ytop = -99; gl.forEach(q => { q.pts.forEach(([a, b]) => { x += a; z += b; n++; }); ytop = Math.max(ytop, q.y1); });
  return new THREE.Vector3(x / n, Math.max(ytop, 0) + .4, z / n);
}

function initScene() {
  canvas = $('#cv'); labelsEl = $('#labels');
  const PHONE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 700;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !PHONE, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2));
  S.phone = PHONE;
  renderer.localClippingEnabled = true;
  scene = new THREE.Scene();
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  scene.background = new THREE.Color(dark ? 0x151c24 : 0xeef1f5);
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 5000);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .1; controls.maxPolarAngle = Math.PI * 0.49; controls.screenSpacePanning = true;
  controls.minDistance = 3; controls.zoomSpeed = .8; controls.panSpeed = .8; controls.rotateSpeed = .7;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f7a, 1.05));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-60, 120, 80); scene.add(sun);
  raycaster = new THREE.Raycaster(); mouse = new THREE.Vector2();
  initMats();
  W = createWorld({ scene, camera, renderer, controls, canvas, S, MAT, tween, E, speed: () => SPEED, prism, geomList, centroidOf, pieceSq, toast, pIn, heaps: () => heapMeshes, growHeap, secPlane, fitCamera: () => fitCamera() });
}

function clearScene() { heapPick = null;
  for (let i = scene.children.length - 1; i >= 0; i--) { const o = scene.children[i]; if (!o.isLight) scene.remove(o); }
  pvMeshes = []; pvOn = null; { const b = document.getElementById('pvBar'); if (b) b.hidden = true; const pj = document.getElementById('projBox'); if (pj) pj.hidden = true; document.body.classList.remove('pj-open'); }
  proxies.length = 0; labels.length = 0; labelsEl.innerHTML = ''; heapMeshes = {}; heapVol = {}; bushData = [];
}

function buildSite() {
  const sc = S.scen, out = sc.outline;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; out.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
  centre.set((x0 + x1) / 2, 0, (z0 + z1) / 2); siteSize = Math.max(x1 - x0, z1 - z0, 10); if (controls) controls.maxDistance = siteSize * 4;
  camera.near = .25; camera.far = siteSize * 20; camera.updateProjectionMatrix();     // tighter depth range = steadier surfaces
  secPlane.constant = (sc.sectionZ != null ? sc.sectionZ : centre.z); secPlane.normal.set(0, 0, -1);
  siteMesh = W.buildSite(sc, out, centre, siteSize);          // sky, field, soil block, fence, machines
  // boundary line
  const bl = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(out.map(([x, z]) => new THREE.Vector3(x, .03, z))), new THREE.LineBasicMaterial({ color: 0x111821 }));
  scene.add(bl);
  // footprint / setting-out lines (WBLFF)
  (sc.lines || []).forEach(L => {
    const g = new THREE.BufferGeometry().setFromPoints(L.pts.map(([x, z]) => new THREE.Vector3(x, .04, z)));
    const m = new THREE.LineDashedMaterial({ color: L.color || 0x111821, dashSize: .4, gapSize: .25 });
    const ln = new THREE.Line(g, m); ln.computeLineDistances(); scene.add(ln);
  });
  // undergrowth bushes (site clearance)
  if (S.lab === 'sc') buildBushes();
  // spoil heaps
  (sc.heaps ? Object.entries(sc.heaps) : []).forEach(([k, h]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24), k === 'topsoil' ? MAT.topsoil : MAT.soil);
    m.position.set(h.x, 0, h.z); m.scale.set(.001, .001, .001); scene.add(m); heapMeshes[k] = m; heapVol[k] = 0;
    addLabel(new THREE.Vector3(h.x, 1.5, h.z), `<b>${esc(h.label || 'Spoil heap')}</b>`, 'heap-' + k);
  });
}
function buildBushes() {
  const out = S.scen.outline, A = polyArea(out), n = Math.min(1400, Math.max(200, Math.round(A / 6)));
  const g = new THREE.IcosahedronGeometry(1, 0);
  bushes = new THREE.InstancedMesh(g, MAT.bush, n); const m4 = new THREE.Matrix4();
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; out.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
  let k = 0, guard = 0; const rnd = mulberry(S.scen.seed || 7);
  while (k < n && guard++ < n * 30) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!pIn([x, z], out)) continue;
    if ([...S.ents.values()].some(e => (e.type === 'tree' || e.type === 'stump') && Math.hypot(e.x - x, e.z - z) < 1.6)) continue;
    const s = .35 + rnd() * .45; bushData.push({ x, z, s, live: 1 });
    m4.makeScale(s, s * .8, s).setPosition(x, s * .5, z); bushes.setMatrixAt(k++, m4);
  }
  bushes.count = k; scene.add(bushes);
}
function setBush(i, live) { const b = bushData[i]; b.live = live; const m4 = new THREE.Matrix4(); const s = b.s * Math.max(live, .0001); m4.makeScale(s, s * .8, s).setPosition(b.x, s * .5, b.z); bushes.setMatrixAt(i, m4); }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* entities: trees, stumps, hedges ------------------------------------- */
function buildEntities() {
  S.ents.forEach(e => {
    const grp = new THREE.Group(); grp.position.set(e.x, 0, e.z); e.obj = grp;
    if (e.type === 'tree') {
      const gm = e.girthMid / 1000, rT = Math.max(.12, gm / (2 * Math.PI) * 1.6), h = 3 + gm * 2.2, cr = 1.3 + gm * 1.1;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(rT * .8, rT, h, 10), MAT.trunk); trunk.position.y = h / 2;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(cr, 1), e.stage % 600 ? MAT.crown2 : MAT.crown); crown.position.y = h + cr * .55;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rT + .45, .09, 6, 28), new THREE.MeshBasicMaterial({ color: stageColor(e.stage) })); ring.rotation.x = Math.PI / 2; ring.position.y = .12;
      const ring2 = ring.clone(); ring2.position.y = 1.0; ring2.scale.set(.7, .7, .7);         // girth measured at 1.00 m
      grp.add(trunk, crown, ring, ring2); e.top = h + cr * 1.6; e.ring = ring; e.parts = [trunk, crown];
    } else if (e.type === 'stump') {
      const gm = e.girthMid / 1000, r = Math.max(.25, gm / (2 * Math.PI) * 1.6), h = .55;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(r * .92, r * 1.1, h, 14), [MAT.stump, MAT.stumpTop, MAT.stump]); st.position.y = h / 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + .4, .09, 6, 28), new THREE.MeshBasicMaterial({ color: stageColor(e.stage) })); ring.rotation.x = Math.PI / 2; ring.position.y = .1;
      grp.add(st, ring); e.top = 1.3; e.ring = ring; e.parts = [st];
    } else if (e.type === 'hedge') {
      grp.position.set(0, 0, 0); const h = e.height / 1000;
      for (let i = 0; i < e.path.length - 1; i++) {
        const [ax, az] = e.path[i], [bx, bz] = e.path[i + 1], L = Math.hypot(bx - ax, bz - az);
        const m = new THREE.Mesh(new THREE.BoxGeometry(L, h, .9), MAT.hedge); m.position.set((ax + bx) / 2, h / 2, (az + bz) / 2); m.rotation.y = -Math.atan2(bz - az, bx - ax); grp.add(m);
      }
      const mid = e.path[Math.floor((e.path.length - 1) / 2)], nx = e.path[Math.floor((e.path.length - 1) / 2) + 1];
      e.x = (mid[0] + nx[0]) / 2; e.z = (mid[1] + nx[1]) / 2; e.top = h + .6; e.parts = grp.children.slice();
    }
    scene.add(grp);
    e.parts.forEach(m => { m.userData.ent = e.id; proxies.push(m); });
    const txt = e.type === 'hedge' ? `<b>${e.id}</b> ${e.height}mm high` : `<b>${e.id}</b> ${e.range ? e.range[0] + '–' + e.range[1] : e.girth}mm gth`;
    addLabel(new THREE.Vector3(e.x, e.top, e.z), txt, 'ent-' + e.id, e);
  });
}

/* piece meshes (WBLFF + clearing areas) ------------------------------- */
let heapPick = null;
function buildPieceMeshes() {
  S.pieces.forEach(p => {
    if (p.ent) return;
    const gl = geomList(p);
    if (!gl.length && p.type === 'tsdep' && S.scen.heaps && S.scen.heaps.topsoil) { const h = S.scen.heaps.topsoil; heapPick = heapPick || (() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 2.6, 20).translate(h.x, 1.3, h.z), MAT.pick); m.userData.heap = 'topsoil'; scene.add(m); proxies.push(m); return m; })(); p.proxy = [heapPick]; return; }
    if (!gl.length) return;
    const geos = gl.map(q => prism(q.pts, q.y0, q.y1));
    p.proxy = geos.map(g => { const m = new THREE.Mesh(g, MAT.pick); m.userData.pid = p.id; scene.add(m); proxies.push(m); return m; });
    if (p.ddt) {
      p.ddtMesh = geos.map(g => { const m = new THREE.Mesh(g, MAT.ddt); m.visible = false; scene.add(m); return m; });
    } else if (p.type === 'clear') {
      p.mesh = gl.map(q => { const m = new THREE.Mesh(prism(q.pts, .005, .03), MAT.earth); m.visible = false; scene.add(m); return m; });
    } else if (DUG.has(p.type)) {
      p.mesh = geos.map(g => { const m = new THREE.Mesh(g, p.type === 'topsoil' ? MAT.topsoil : MAT.soil); m.visible = false; scene.add(m); return m; });
    } else {
      const mm = MAT[TYPE_MAT[p.type]] || MAT.concrete;
      p.mesh = geos.map(g => { const m = new THREE.Mesh(inset(g), mm); m.visible = false; scene.add(m); return m; });
    }
    if (S.lab === 'wb') addLabel(centroidOf(p), `<b>${esc(p.tag)}</b>`, 'pc-' + p.id, null, p);
    else if (p.type === 'clear') addLabel(centroidOf(p), `<b>${esc(p.tag)}</b>`, 'pc-' + p.id, null, p);
  });
  W.afterPieces();
}

/* labels: fade by distance, never overlap ----------------------------- */
function addLabel(pos, html, key, ent, piece) {
  const el = document.createElement('div'); el.className = 'lab3d'; el.innerHTML = html; labelsEl.appendChild(el);
  labels.push({ pos, el, key, ent, piece });
}
const vtmp = new THREE.Vector3();
let labTick = 0;
function updateLabels() {
  labTick++;
  const W = canvas.clientWidth, H = canvas.clientHeight, placed = [];
  const camPos = camera.position, arr = [];
  labels.forEach(L => {
    if (pvOn ? !L.pv : L.pv) { L.el.style.display = 'none'; return; }
    if (L.piece && S.phase === 'dig' && S.tool && (L.piece.taken || (toolFor(L.piece.type) || {}).id !== S.tool)) { L.el.style.display = 'none'; return; }   // only name what the tool in hand can take off   // while something is previewed, only its own dimension tags show
    if (!L.pv && (labelMode === 'off' || (labelMode === 'hover' && L.key !== hoverKey && !(L.piece && 'pc-' + L.piece.id === hoverKey)))) { L.el.style.opacity = 0; L.el.style.display = 'none'; return; }
    vtmp.copy(L.pos).project(camera);
    if (vtmp.z > 1 || vtmp.z < -1) { L.el.style.display = 'none'; return; }
    arr.push({ L, x: (vtmp.x + 1) / 2 * W, y: (1 - vtmp.y) / 2 * H, d: camPos.distanceTo(L.pos) });
  });
  arr.sort((a, b) => a.d - b.d);
  const dNear = siteSize * .6, dFar = siteSize * 2.6;
  arr.forEach(o => {
    const el = o.L.el; el.style.display = 'block';
    if (!o.L.w || labTick % 60 === 0) { o.L.w = el.offsetWidth || 60; o.L.h = el.offsetHeight || 16; }
    const w = o.L.w, h = o.L.h, r = { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h, y1: o.y };
    const hit = placed.some(q => !(r.x1 < q.x0 || r.x0 > q.x1 || r.y1 < q.y0 || r.y0 > q.y1));
    if (hit && o.L.key !== hoverKey && !o.L.pv) { el.style.display = 'none'; return; }
    placed.push(r); el.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`;
    const f = Math.max(.35, Math.min(1, 1 - (o.d - dNear) / (dFar - dNear) * .65)); el.style.opacity = f;
    const pc = o.L.piece || (o.L.ent && S.pieces.find(p => p.ent === o.L.ent.id));
    el.classList.toggle('done', !!(pc && pc.taken));
  });
}

/* camera ---------------------------------------------------------------- */
function fitCamera(anim = true) {
  const W = canvas.clientWidth || 800, H = canvas.clientHeight || 600; camera.aspect = W / H; camera.updateProjectionMatrix();
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; S.scen.outline.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
  const w = (x1 - x0) * 1.12, d = (z1 - z0) * 1.12, vf = THREE.MathUtils.degToRad(camera.fov);
  const distH = (d / 2) / Math.tan(vf / 2), distW = (w / 2) / (Math.tan(vf / 2) * camera.aspect);
  const dist = Math.max(distH, distW, 12);
  const to = planView ? new THREE.Vector3(centre.x, dist * 1.02, centre.z + .01) : new THREE.Vector3(centre.x + dist * .32, dist * .78, centre.z + dist * .72);
  flyCam(to, centre.clone(), anim ? 900 : 0);
}
function flyCam(pos, tgt, dur = 900) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  if (!dur) { camera.position.copy(pos); controls.target.copy(tgt); controls.update(); return Promise.resolve(); }
  return tween({ dur, update: k => { camera.position.lerpVectors(p0, pos, k); controls.target.lerpVectors(t0, tgt, k); } });
}
function flyTo(p) {
  const c = centroidOf(p), r = Math.max(6, Math.sqrt(footArea(p) > 1e5 ? 40 : footArea(p)) * 1.6);
  return flyCam(new THREE.Vector3(c.x + r * .6, c.y + r * 1.1, c.z + r * 1.2), new THREE.Vector3(c.x, Math.max(0, c.y - .5), c.z), 800);
}
function resize() {
  const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
  renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
}

/* picking --------------------------------------------------------------- */
function pickAt(ev) {
  const r = canvas.getBoundingClientRect(); mouse.set((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(proxies, false);
  const cands = [];
  hits.forEach(h => {
    let p = null;
    if (h.object.userData.ent) p = S.pieces.find(q => q.ent === h.object.userData.ent);
    else if (h.object.userData.pid) p = pieceById(h.object.userData.pid);
    else if (h.object.userData.heap) p = S.pieces.find(q => q.type === 'tsdep' && !q.taken) || null;
    if (p && !p.taken && !cands.includes(p)) cands.push(p);
    if (h.object.userData.ent && S.phase === 'count') { const e = S.ents.get(h.object.userData.ent); if (!cands.includes(e)) cands.unshift(e); }
  });
  if (S.phase === 'count') return cands.find(c => c && c.type && !c.pids && (c.type === 'tree' || c.type === 'stump') && c.x !== undefined) || null;
  cands.sort((a, b) => S.lab === 'wb' ? (typeOf(a).order - typeOf(b).order) || (footArea(a) - footArea(b)) : (footArea(a) - footArea(b)));
  return cands[0] || null;
}
let hoverMeshes = [];
function setHover(p) {
  hoverMeshes.forEach(m => scene.remove(m)); hoverMeshes = [];
  hoverKey = p ? (p.ent ? 'ent-' + p.ent : (p.id ? 'pc-' + p.id : null)) : null;
  if (p && p.proxy) p.proxy.forEach(m => { const h = new THREE.Mesh(m.geometry, MAT.hover); scene.add(h); hoverMeshes.push(h); });
  canvas.style.cursor = p ? 'pointer' : 'grab';
}

/* preview: tap an item or a piece card and the site shows exactly what it measures */
let pvMeshes = [], pvOn = null, pvMat = null;
/* plain-language "why" for the card that was tapped; shown under the highlight bar */
const FW_SVG = '<svg viewBox="0 0 220 84" role="img" aria-label="Plan of a footing corner: external face, centre line and internal face"><rect width="220" height="84" rx="4" fill="#121820"/><path d="M14 70V14h192" fill="none" stroke="#9aa0a8" stroke-width="22" stroke-linejoin="miter"/><path d="M3 70V3h203" fill="none" stroke="#ff8a3d" stroke-width="3"/><path d="M25 70V25h181" fill="none" stroke="#5aa2ff" stroke-width="3"/><path d="M14 70V14h192" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="5 4"/><text x="112" y="11" font-size="8.5" font-weight="700" fill="#ff8a3d" font-family="monospace" text-anchor="middle" dy="-1">external face (longer)</text><text x="118" y="38" font-size="8.5" font-weight="700" fill="#5aa2ff" font-family="monospace" text-anchor="middle">internal face (shorter)</text><text x="118" y="56" font-size="8.5" fill="#fff" font-family="monospace" text-anchor="middle">- - centre line = the average</text></svg>';
const WHY = {
  formwork: () => FW_SVG + '<p><b>Formwork goes on both faces of the footing:</b> the <span style="color:#ff8a3d">external face</span> and the <span style="color:#5aa2ff">internal face</span>. At every corner the external line is longer and the internal line is shorter by the same amount, so external + internal = 2 × the centre line. That is why the paper books <b>2/ centre-line girth</b> in metres (height band n.e 250 or 250–500), not two separate lengths. The yellow strips on site are those two faces.</p>',
  water: () => '<p><b>Disposal of water is one Item, with no dimensions.</b> Nobody can measure how much rain or groundwater will come into the trenches, so SMM2 D.15 does not ask for a volume. The contractor prices keeping every excavation dry for the whole job. That is why this card has no numbers and nothing to point at: on site it is the pump you saw running.</p>',
  tsdep: () => '<p><b>Deposited topsoil is the same soil you stripped, measured again as a volume.</b> Stripping is in m² (area only). The soil is then carried to the temporary spoil heap and kept for landscaping, and that is paid in m³: the same areas × the topsoil depth. So Area A, and the same Ddt. pieces, appear a second time with the depth added as a third dimension. On site it is the heap, not a hole.</p>',
};
function whyHtml(type, pids = []) { const R = LIB[type] || {}; return (WHY[type] ? WHY[type]() : (R.rule ? `<p>${esc(R.rule)} <i>(SMM2 ${esc(R.clause || '')})</i></p>` : '')) + srcHtml(pids); }
/* where each booked figure is taken from (the waste calculation off the drawing) and how the deductions work */
function srcHtml(pids) {
  const ps = pids.map(pieceById).filter(Boolean); if (!ps.length || LIB[ps[0].type].unit === 'Item') return '';
  const unit = LIB[ps[0].type].unit, names = unit === 'm' ? 'length' : unit === 'm²' ? 'length × width' : unit === 'm³' ? 'length × width × depth' : '';
  const row = p => { const d = p.dims || []; return `<li class="${p.ddt ? 'ddt' : ''}"><b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b>${p.label ? ` <i>${esc(p.label)}</i>` : ''}<code>${d.length ? esc(tPart(p.t).l) + '/ ' + d.map(f2).join(' × ') + ' = ' : ''}${p.ddt ? '−' : ''}${f2(Math.abs(pieceSq(p)))} ${unit}</code>${p.wnote ? `<small>from the drawing: ${esc(p.wnote)}</small>` : ''}</li>`; };
  const d0 = descOf(ps[0]), rel = mergePending() ? [] : S.pieces.filter(q => q.type === ps[0].type && !ps.includes(q) && descOf(q) === d0), all = ps.concat(rel);
  const add = all.filter(p => !p.ddt), ddt = all.filter(p => p.ddt), sum = a => a.reduce((t, p) => t + Math.abs(pieceSq(p)), 0), cut = (a, n = 6) => a.slice(0, n).map(row).join('') + (a.length > n ? `<li><i>and ${a.length - n} more, on the paper</i></li>` : '');
  let h = `<h5>📐 Where the numbers come from</h5><p>${names ? `Each line is <b>timesing/ ${names}</b>. ` : ''}The figures are worked out from the drawing dimensions in the waste column first, then booked.</p><ul class="pv-src">${cut(ps)}</ul>`;
  h += '<h5 class="red">✂ How to deduct (Ddt.)</h5>';
  if (ddt.length) h += `<p>Measure the <b>whole</b> shape first, as if nothing were missing. Then write <b class="red">Ddt.</b> under the same description and book every part that is not really there. The paper takes it away:</p><ul class="pv-src">${cut(ddt)}</ul><p class="pv-sum"><code>${f2(sum(add))} <span class="red">− ${f2(sum(ddt))}</span> = <b>${f2(sum(add) - sum(ddt))} ${unit}</b></code></p>${rel.length ? '<p><i>This is the whole description. Lines with the same description are merged under one heading, so the Ddt. sits below the Add.</i></p>' : ''}`;
  else h += '<p>Nothing is deducted on this card. When a part must come out (a court, an opening, a void), do not change the first dimension: book the missing part as its own <b class="red">Ddt.</b> line under the same description, in red.</p>';
  return h;
}
function pvLabel(pos, html, cls = '') {
  const el = document.createElement('div'); el.className = 'lab3d dim ' + cls; el.innerHTML = html; labelsEl.appendChild(el);
  labels.push({ pos, el, key: 'pv', pv: true });
}
// write the booked dimensions on the site, on the edges they measure
function pvDims(p, few) {
  if (p.ent) { const e = S.ents.get(p.ent); if (e && e.x !== undefined) pvLabel(new THREE.Vector3(e.x, e.top || 2, e.z), `<b>${esc(e.id)}</b>`, 'tagd'); return; }
  const gl = geomList(p);
  if (!gl.length) { const hm = p.type === 'tsdep' && heapMeshes.topsoil; if (hm) pvLabel(hm.position.clone().setY(2.2), `<b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b> ${esc(tPart(p.t).l)}/ ${(p.dims || []).map(f2).join(' × ')}<small>goes to this heap</small>`, 'tagd' + (p.ddt ? ' red' : '')); return; }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, yt = -99; gl.forEach(q => { q.pts.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }); yt = Math.max(yt, q.y1 || 0); });
  const y = Math.max(yt, 0) + .3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = p.dims || [], unit = LIB[p.type].unit, T = tPart(p.t).l;
  const sq = unit === 'Item' ? 'Item' : `${p.ddt ? '−' : ''}${f2(Math.abs(pieceSq(p)))} ${unit}`;
  if (few && d.length >= 2 && unit !== 'm' && gl.length === 1) {
    const ex = x1 - x0, ez = z1 - z0, sw = Math.abs(d[0] - ex) + Math.abs(d[1] - ez) > Math.abs(d[1] - ex) + Math.abs(d[0] - ez), dx = sw ? d[1] : d[0], dz = sw ? d[0] : d[1];
    pvLabel(new THREE.Vector3(cx, y, z1), `↔ ${f2(dx)}`);
    pvLabel(new THREE.Vector3(x1, y, cz), `↕ ${f2(dz)}`);
    pvLabel(new THREE.Vector3(cx, y + .2, cz), `<b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b> ${esc(T)}/ ${d.map(f2).join(' × ')} = ${sq}${d[2] ? `<small>${unit === 'm³' ? 'depth / thickness ' + f2(d[2]) : ''}</small>` : ''}`, 'tagd' + (p.ddt ? ' red' : ''));
  } else pvLabel(new THREE.Vector3(cx, y, cz), `<b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b> ${d.length ? esc(T) + '/ ' + d.map(f2).join(' × ') : sq}${p.type === 'formwork' && tPart(p.t).v === 2 ? '<small>2/ = external + internal face</small>' : ''}`, 'tagd' + (p.ddt ? ' red' : ''));
}
function clearPreview() {
  for (let i = labels.length - 1; i >= 0; i--) if (labels[i].pv) { labels[i].el.remove(); labels.splice(i, 1); }
  pvMeshes.forEach(m => scene.remove(m)); pvMeshes = []; pvOn = null;
  document.body.classList.remove('pv-open');
  document.querySelectorAll('.rel-add,.rel-ddt,.rel-me').forEach(x => x.classList.remove('rel-add', 'rel-ddt', 'rel-me'));
  document.querySelectorAll('#projList .pj-rel').forEach(x => x.remove()); document.querySelectorAll('#projList .pj-same').forEach(x => x.classList.remove('pj-same'));
  { const pb = $('#pvBar'); if (pb) { pb.classList.remove('open'); const m = pb.querySelector('.pv-more'); if (m) { m.classList.remove('on'); m.setAttribute('aria-expanded', 'false'); } } }
  if (document.body.dataset.lt === 'why') setLT('task');
  if (S._qh) { S._qh = false; document.body.classList.add('q-hide'); }
  const b = $('#pvBar'); if (b) b.hidden = true;
  document.querySelectorAll('.pv-on').forEach(x => x.classList.remove('pv-on'));
}
/* left sidebar menu: Task · Explain · Plan, one at a time (big screens) */
function setLT(v) { document.body.dataset.lt = v; document.querySelectorAll('.ltabs button').forEach(b => b.classList.toggle('on', b.dataset.lt === v)); }
function toSite() { if ($('.lab').dataset.tab === 'paper') { const b = $('.mtabs button[data-tab="site"]'); if (b) b.click(); } }
function previewPieces(pids, title, sub, key, opts = {}) {
  if (pvOn === key) { clearPreview(); return; }
  clearPreview(); pvOn = key;
  if (!opts.lite) document.body.classList.add('pv-open');   // while a card is explained, the other panels step aside
  if (!pvMat) pvMat = { add: new THREE.MeshBasicMaterial({ color: 0xffcc4d, transparent: true, opacity: .6, depthWrite: false, depthTest: false }), ddt: new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: .6, depthWrite: false, depthTest: false }) };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, yt = 0;
  const grow = (x, z, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); };
  pids.map(pieceById).filter(Boolean).forEach(p => {
    const ms = p.proxy && p.proxy.length ? p.proxy : proxies.filter(m => p.ent && m.userData.ent === p.ent);
    ms.forEach(m => { const h = new THREE.Mesh(m.geometry, p.ddt ? pvMat.ddt : pvMat.add); h.renderOrder = 999; scene.add(h); pvMeshes.push(h); });
    geomList(p).forEach(q => { q.pts.forEach(([x, z]) => grow(x, z)); yt = Math.max(yt, q.y1 || 0); });
    pvDims(p, pids.length <= 3);
    if (p.ent) { const e = S.ents.get(p.ent); if (e && e.x !== undefined) grow(e.x, e.z, 2); }
    if (p.type === 'tsdep' && heapMeshes.topsoil) grow(heapMeshes.topsoil.position.x, heapMeshes.topsoil.position.z, 4);
  });
  if (!opts.lite) { // every card and paper line with the same description lights up too: blue = Add, red = Ddt.
    const ps = pids.map(pieceById).filter(Boolean), d0 = ps[0] && descOf(ps[0]);
    const hush = mergePending();   // while lines are still to be merged, lighting up the whole group would give the answer away
    if (ps[0]) S.pieces.filter(q => hush ? ps.includes(q) : q.type === ps[0].type && descOf(q) === d0).forEach(q => {
      const me = ps.includes(q), cls = [q.ddt ? 'rel-ddt' : 'rel-add'].concat(me ? ['rel-me'] : []);
      document.querySelectorAll(`#shelf .pc[data-p="${q.id}"]`).forEach(c => c.classList.add(...cls));
      S.lines.filter(l => l.pids.includes(q.id)).forEach(l => { const el = document.querySelector(`.ln[data-l="${l.id}"]`); if (el) el.classList.add(...cls); });
      if (!me && q.taken) { if (!pvMat.radd) { pvMat.radd = new THREE.MeshBasicMaterial({ color: 0x3d8bff, transparent: true, opacity: .32, depthWrite: false, depthTest: false }); pvMat.rddt = new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: .32, depthWrite: false, depthTest: false }); }
        (q.proxy && q.proxy.length ? q.proxy : []).forEach(m => { const h = new THREE.Mesh(m.geometry, q.ddt ? pvMat.rddt : pvMat.radd); h.renderOrder = 998; scene.add(h); pvMeshes.push(h); }); }
    });
    const f = document.querySelector('#shelf .pc.rel-me'); if (f && f.scrollIntoView && !S.phone) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (!opts.lite) { const b = $('#pvBar'), dl = document.querySelector('.dockL'); if (b && dl) (document.body.classList.contains('pj-open') ? $('.stagecol') || dl : dl).appendChild(b); }
  if (!opts.lite && !document.body.classList.contains('pj-open')) { if (document.body.classList.contains('q-hide')) { S._qh = true; document.body.classList.remove('q-hide'); } setLT('why'); }   // a hidden task panel opens for the explanation, then hides again
  if (!opts.lite) { const p0 = pieceById(pids[0]), w = document.querySelector('#pvBar .pv-why'); if (w) { w.innerHTML = p0 ? whyHtml(p0.type, pids) : ''; w.hidden = !w.innerHTML; } }
  const b = !opts.lite && $('#pvBar'); if (b) { b.querySelector('b').textContent = title; b.querySelector('small').textContent = sub; b.hidden = false; }
  toSite();
  if (x0 < 1e8) {
    const c = new THREE.Vector3((x0 + x1) / 2, Math.max(0, yt - .5), (z0 + z1) / 2), r = Math.max(6, Math.max(x1 - x0, z1 - z0) * .9);
    setTimeout(() => flyCam(new THREE.Vector3(c.x + r * .45, c.y + r * 1.05, c.z + r * .95), c, 750), 40);
  }
  sfx('hover');
}
function previewItem(it) {
  if (!it) return;
  const R = LIB[it.type], pids = it.lids.flatMap(id => lineById(id).pids), nd = pids.map(pieceById).filter(p => p && p.ddt).length;
  const q = R.unit === 'Item' ? 'Item' : f2(Math.abs(itemTotal(it))) + ' ' + R.unit;
  previewPieces(pids, R.heading, `${q} · ${pids.length} piece${pids.length > 1 ? 's' : ''}${nd ? ` (${nd} deducted, in red)` : ''}`, 'it-' + it.id);
  document.querySelectorAll(`#paper .item[data-i="${it.id}"], #projList [data-pi="${it.id}"]`).forEach(x => x.classList.add('pv-on'));
  { // finished project rail: the picked item says how many Add and Ddt. pieces it has; items measured over the same places are marked too
    const ps = pids.map(pieceById).filter(Boolean), tags = new Set(ps.map(q => q.tag)), me = document.querySelector(`#projList [data-pi="${it.id}"]`);
    if (me) { const na = ps.filter(q => !q.ddt).length; me.insertAdjacentHTML('beforeend', `<span class="pj-rel">${na ? `<i class="a">Add ${na}</i>` : ''}${nd ? `<i class="d">Ddt. ${nd}</i>` : ''}</span>`); }
    S.items.forEach(o => { if (o === it) return; const el = document.querySelector(`#projList [data-pi="${o.id}"]`); if (!el) return;
      const ot = o.lids.flatMap(id => lineById(id).pids).map(pieceById).filter(Boolean); if (!ot.some(q => tags.has(q.tag))) return;
      const od = ot.filter(q => q.ddt && tags.has(q.tag)).length; el.classList.add('pj-same'); el.insertAdjacentHTML('beforeend', `<span class="pj-rel"><i class="s">same place</i>${od ? `<i class="d">Ddt. ${od}</i>` : ''}</span>`); });
  }
  if (!S.phone) {   // the calculation for this item comes into view on the dimension paper as well
    const tb = document.querySelector('.side-tabs button[data-st="paper"]'); if (tb && !tb.classList.contains('on')) tb.click();
    setTimeout(() => { const el = document.querySelector(`#paper .item[data-i="${it.id}"]`); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
  }
}

/* view the finished project: the built site plus the final bill of quantities */
function allTaken() { return S.pieces.length > 0 && S.pieces.every(p => p.taken) && S.items.length > 0; }
function refreshProj() { const ok = allTaken(); document.querySelectorAll('.pj-b').forEach(b => { b.hidden = !ok; }); }
function viewProject() {
  clearPreview(); toSite();
  const box = $('#projBox'); if (!box) return;
  const sc = S.scen;
  box.querySelector('.pj-t').textContent = sc.title;
  $('#projList').innerHTML = S.items.map(it => {
    const R = LIB[it.type], n = it.lids.reduce((a, id) => a + lineById(id).pids.length, 0);
    return `<button data-pi="${it.id}" title="${esc(R.heading)} · ${esc(descOf(repPiece(it))).slice(0, 120)}">${icoHtml(it.type)}<span class="pj-n"><b>${esc(R.heading)}</b><small>${esc(descOf(repPiece(it))).slice(0, 90)}</small></span><em>${R.unit === 'Item' ? 'Item' : f2(Math.abs(itemTotal(it)))}<i>${R.unit === 'Item' ? '' : R.unit} · ${n}</i></em></button>`;
  }).join('');
  box.hidden = false; box.classList.remove('mini'); document.body.classList.add('pj-open');
  setTimeout(() => fitCamera(), 40);
  if (!S.sandbox) W.celebrate();
}

/* =====================================================================
   4. TAKE-OFF ("one by one")
   ===================================================================== */
function newLineFor(p) {
  const l = { id: 'L' + (S.nid++), pids: [p.id], parts: [tPart(p.t)], dims: p.dims.map(r2), dotted: false, ddt: !!p.ddt, waste: null, fresh: true };
  S.lines.push(l);
  S.items.push({ id: 'I' + (S.nid++), key: keyOf(p), type: p.type, f: p.f, lids: [l.id] });
  return l;
}
/* site conditions: rock and groundwater are only discovered once the trenches are open, like on a real site.
   They are booked from the Site conditions card in one tap (all rock pieces, or the one water Item). */
const COND = ['rock', 'water'];
function condLocked(p) { return S.lab === 'wb' && COND.includes(p.type) && !S.condShown; }
function condCheck() {
  if (S.lab !== 'wb' || S.condShown || S.phase !== 'dig') return;
  const cp = S.pieces.filter(p => COND.includes(p.type)); if (!cp.length) return;
  if (!S.pieces.filter(p => p.type === 'trench').every(p => p.taken)) return;
  S.condShown = true; renderCond(); sfx('badge');
  document.body.classList.remove('q-hide'); try { localStorage.setItem('qsflix-qhide', '0'); } catch (e) {}
  toast('Trenches are open: you hit rock and groundwater. See Site conditions.');
}
function renderCond() {
  const box = $('#condBox'); if (!box) return;
  const rows = [['rock', '🪨', 'Rock at the trench bottom', 'About 10% of each trench. Measured extra over the excavation (SMM2 D.12).', 'Break out the rock'],
                ['water', '💧', 'Groundwater in the trenches', 'Keep the excavations dry: one Item, not a volume (SMM2 D.15).', 'Pump it out']]
    .map(([t, ic, h, d, btn]) => { const ps = S.pieces.filter(p => p.type === t); if (!ps.length) return ''; const left = ps.filter(p => !p.taken).length;
      return `<div class="cond-r${left ? '' : ' done'}"><span class="cond-i">${ic}</span><span class="cond-t"><b>${h}</b><small>${d}</small></span>${left ? `<button class="bev hot" data-cond="${t}">${btn}${ps.length > 1 ? ` · ${left}` : ''}</button>` : '<em>✓ booked</em>'}</div>`; }).join('');
  box.innerHTML = `<div class="cond-h">⚠️ Site conditions found</div>${rows}`;
  box.hidden = !S.condShown || S.phase !== 'dig' || S.pieces.filter(p => COND.includes(p.type)).every(p => p.taken) && !box.dataset.keep;
}
async function condTake(type) {
  const t = toolFor(type), ps = S.pieces.filter(p => p.type === type && !p.taken); if (!ps.length) return;
  if (t) setTool(t.id, true);
  score(true);
  for (const p of ps) { await takeOff(p, { quiet: true, batch: true }); await wait(type === 'rock' ? 260 : 120); }
  renderCond();
}
async function takeOff(p, opts = {}) {
  if (!p || p.taken) return;
  if (condLocked(p)) { toast('Not found yet: rock and groundwater only show up once the trenches are dug.'); sfx('bad'); return; }
  if (COND.includes(p.type) && !opts.batch && S.lab === 'wb') { condTake(p.type); return; }
  if (S.phase !== 'dig' && !opts.force) { toast(S.phase === 'count' ? 'Count round: click trees and stumps to count them first.' : 'Take-off is finished for this round.'); return; }
  if (!toolOk(p, opts)) return;
  const remaining = S.pieces.filter(q => !q.taken);
  const minOrd = Math.min(...remaining.map(q => typeOf(q).order));
  if (S.lab === 'wb' && typeOf(p).order > minOrd && !opts.quiet && !S.sandbox) {
    const nxt = remaining.find(q => typeOf(q).order === minOrd);
    toast(`Usual order: ${LIB[nxt.type].heading} comes before ${LIB[p.type].heading}. Booked anyway.`);
  }
  p.taken = true; S.takenOrder.push(p.id);
  const l = newLineFor(p);
  addPieceCard(p); renderAll(); refreshLegend();
  animateTake(p);
  emit('take', p.type);
  setTimeout(() => { l.fresh = false; }, 1200);
  condCheck(); if (S.condShown) renderCond();
  if (S.pieces.every(q => q.taken)) { msg('Site work done! Now merge: drag a line onto another line with the same description (or tick both and press Merge).'); if (!opts.quiet) setTimeout(mergeCoach, 900); }
}
function animateTake(p) {
  if (p.ent || p.type === 'clear') W.fx(p);
  if (p.ent) {
    const e = S.ents.get(p.ent), g = e.obj;
    if (e.type === 'tree') {
      const ax = Math.random() * Math.PI * 2;
      tween({ dur: 900, ease: E.out, update: k => { g.rotation.z = Math.cos(ax) * k * 1.45; g.rotation.x = Math.sin(ax) * k * 1.45; } })
        .then(() => tween({ dur: 600, update: k => { g.scale.setScalar(1 - k); g.position.y = -k * .6; } }));
    } else if (e.type === 'stump') {
      tween({ dur: 700, ease: E.back, update: k => { g.position.y = k * 1.4; } }).then(() => tween({ dur: 500, update: k => g.scale.setScalar(1 - k) }));
    } else tween({ dur: 900, update: k => { g.scale.y = 1 - k; } });
    if (e.ring) tween({ dur: 400, update: k => e.ring.scale.setScalar(1 + k * .8) });
    return;
  }
  if (p.type === 'clear') {
    (p.mesh || []).forEach(m => { m.visible = true; m.material = MAT.earth.clone(); m.material.transparent = true; tween({ dur: 900, update: k => m.material.opacity = k }); });
    const gl = geomList(p);
    bushData.forEach((b, i) => { if (b.live > 0 && gl.some(q => pIn([b.x, b.z], q.pts))) tween({ dur: 700, delay: Math.random() * 500, update: k => { setBush(i, 1 - k); bushes.instanceMatrix.needsUpdate = true; } }); });
    return;
  }
  W.take(p);                              // dig, restore (Ddt.), break rock, pump, pour, build
}
function growHeap(k, v) {
  heapVol[k] += v; const m = heapMeshes[k]; const s0 = m.scale.x, s1 = Math.max(.6, Math.cbrt(heapVol[k]) * .9);
  tween({ dur: 500, ease: E.back, update: t => { const s = s0 + (s1 - s0) * t; m.scale.set(s, s * .55, s); m.position.y = s * .55 / 2; } });
}

/* =====================================================================
   5. MERGE — precise description match, timesing grows, waste
   ===================================================================== */
function selectedLines() { return S.lines.filter(l => S.sel.has(l.id)); }
function wordDiff(pa, pb) {
  // segment-level diff: field segments that differ are marked
  const sa = segsOf(pa), sb = segsOf(pb);
  const mk = (arr, other) => arr.map(s => { const o = other.find(x => x.k && x.k === s.k); const d = s.k && (!o || o.s !== s.s); return d ? `<span class="df">${esc(s.s)}</span>` : esc(s.s); }).join(' ');
  if (pa.type !== pb.type) return [`<span class="df">${esc(descOf(pa))}</span>`, `<span class="df">${esc(descOf(pb))}</span>`];
  return [mk(sa, sb), mk(sb, sa)];
}
async function mergeSelected(opts = {}) {
  const ls = selectedLines(); if (ls.length < 2) { toast('Select two or more lines on the paper first.'); return false; }
  const its = [...new Set(ls.map(l => itemOfLine(l.id)))];
  const k0 = its[0].key, bad = its.find(i => i.key !== k0);
  if (bad) {
    const pa = repPiece(its[0]), pb = repPiece(bad), [da, db] = wordDiff(pa, pb);
    const R = LIB[pb.type], diffField = segsOf(pb).find(s => s.k && !segsOf(pa).some(x => x.k === s.k && x.s === s.s));
    if (S.phase === 'dig' && !opts.quiet) score(false, { round: 'Merge', title: `${LIB[pa.type].heading} + ${LIB[pb.type].heading}`, given: 'merged', want: 'kept apart', rule: pa.type === pb.type ? `${R.rule} The descriptions differ in "${diffField ? diffField.s : ''}".` : 'Different items never merge.', clause: R.clause });
    modal('Not the same description', `<p>Lines merge only when the description is identical, word for word. The words in red are different:</p>
      <div class="diff">${da}</div><div class="diff">${db}</div><p class="r" style="color:var(--muted);font-size:13px">${esc(LIB[pb.type].rule)}</p>`);
    return false;
  }
  // FLIP: remember where the merging rows sit now
  const before = new Map(); ls.forEach(l => { const el = document.querySelector(`.ln[data-l="${l.id}"]`); if (el) before.set(l.id, el.getBoundingClientRect()); });
  const target = its[0];
  // 1) bring every selected line into the first item (one bracket, one description)
  its.slice(1).forEach(it => { it.lids.forEach(id => { if (!target.lids.includes(id)) target.lids.push(id); }); it.lids = []; });
  S.items = S.items.filter(it => it.lids.length);
  // 2) lines with the same dimensions combine: timesing grows 1/ → 1/·1/ → 2/
  const groups = new Map(); ls.forEach(l => { const k = lineSig(l); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(l); });
  const combined = [];
  groups.forEach(g => {
    if (g.length < 2) return;
    const keep = g[0];
    g.slice(1).forEach(l => { keep.parts = keep.parts.concat(l.parts); keep.pids = keep.pids.concat(l.pids); S.lines = S.lines.filter(x => x !== l); target.lids = target.lids.filter(id => id !== l.id); });
    keep.dotted = false; keep.collapseAt = performance.now() + 1100 / (SPEED || 1); combined.push(keep);   // shows 1/·1/ first, then 2/
  });
  S.sel.clear();
  if (S.phase === 'dig' && !opts.quiet) score(true);
  if (combined.length) { sfx('merge'); emit('merge', Math.max(...combined.map(l => l.pids.length))); }
  renderPaper();
  // animate ghosts of removed rows sliding into the row they joined
  combined.forEach(keep => {
    const dst = document.querySelector(`.ln[data-l="${keep.id}"]`); if (!dst) return;
    const r1 = dst.getBoundingClientRect();
    before.forEach((r0, lid) => {
      if (lineById(lid)) return;
      const gh = document.createElement('div'); gh.className = 'ghostln'; gh.textContent = '1/'; Object.assign(gh.style, { position: 'fixed', left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px', background: 'color-mix(in srgb,var(--accent) 18%,transparent)', border: '1px dashed var(--accent)', zIndex: 15, pointerEvents: 'none', font: '600 12px var(--mono)', padding: '4px 8px' });
      document.body.appendChild(gh);
      tween({ dur: 650, update: k => { gh.style.top = (r0.top + (r1.top - r0.top) * k) + 'px'; gh.style.opacity = 1 - k * .8; }, done: () => gh.remove() });
    });
    dst.classList.add('flash');
  });
  if (combined.length) setTimeout(() => renderPaper(), 1150 / (SPEED || 1) + 30);
  return true;
}
async function mergeSelectedNoCombine() {          // bring lines under one description without combining equal dims
  const ls = selectedLines(), its = [...new Set(ls.map(l => itemOfLine(l.id)))], t = its[0];
  its.slice(1).forEach(it => { it.lids.forEach(id => t.lids.push(id)); it.lids = []; });
  S.items = S.items.filter(it => it.lids.length); S.sel.clear(); renderPaper();
}
function canWaste(ls) {
  if (ls.length < 2) return false;
  const its = new Set(ls.map(l => itemOfLine(l.id).key)); if (its.size !== 1) return false;
  const rest = ls[0].dims.slice(1).map(f2).join('x');
  const v0 = ls[0].parts[0].v;
  return ls.every(l => !l.ddt && !l.waste && l.parts.every(q => q.v === v0) && l.dims.length >= 1 && l.dims.slice(1).map(f2).join('x') === rest);
}
function mergeWaste() {
  const ls = selectedLines(); if (!canWaste(ls)) { toast('Add lengths in waste needs lines with the same description, the same width and depth, and single timesing.'); return false; }
  const it = itemOfLine(ls[0].id);
  const rows = [], pids = [];
  ls.forEach(l => l.pids.forEach(pid => { const p = pieceById(pid); rows.push([p.tag + (p.wnote ? ' · ' + p.wnote : ''), r2(p.dims[0])]); pids.push(pid); }));
  let sum = r2(rows.reduce((s, r) => s + r[1], 0)), adj = [];
  // girth adjustments (e.g. corners) apply when the whole girth group is in
  const groups = new Set(pids.map(id => pieceById(id).girth).filter(Boolean));
  groups.forEach(g => {
    const all = S.pieces.filter(p => p.girth === g), gi = (S.scen.girth || {})[g];
    if (gi && all.every(p => pids.includes(p.id))) { (gi.adj || []).forEach(a => adj.push(a)); }
  });
  const total = r2(sum + adj.reduce((s, a) => s + a[1], 0));
  const note = [...groups].map(g => ((S.scen.girth || {})[g] || {}).note).filter(Boolean).join(' ');
  const nl = { id: 'L' + (S.nid++), pids, parts: [ls[0].parts[0]], dims: [total].concat(ls[0].dims.slice(1)), dotted: false, ddt: false, waste: { rows, sum, adj, total, note } };
  const idx = it.lids.indexOf(ls[0].id);
  it.lids = it.lids.filter(id => !ls.some(l => l.id === id)); it.lids.splice(Math.max(0, idx), 0, nl.id);
  S.lines = S.lines.filter(l => !ls.includes(l)); S.lines.push(nl); S.sel.clear();
  if (S.phase === 'dig') score(true);
  renderPaper(); const el = document.querySelector(`.ln[data-l="${nl.id}"]`); if (el) el.classList.add('flash');
  return true;
}
function splitSelected() {
  const ls = selectedLines().filter(l => l.pids.length > 1); if (!ls.length) { toast('Select a merged line to split.'); return; }
  ls.forEach(l => {
    const it = itemOfLine(l.id); it.lids = it.lids.filter(id => id !== l.id); if (!it.lids.length) S.items = S.items.filter(x => x !== it);
    S.lines = S.lines.filter(x => x !== l);
    l.pids.forEach(pid => newLineFor(pieceById(pid)));
  });
  S.sel.clear(); renderPaper();
}
function toggleDotted() { selectedLines().forEach(l => { l.dotted = !l.dotted; l.collapseAt = 0; }); renderPaper(); }
// Σ squaring of the 1/ pieces vs the merged line
function lineCheck(l) {
  const ps = l.pids.map(pieceById), sumP = ps.reduce((s, p) => s + pieceSq(p), 0) * (l.ddt ? -1 : 1);
  let expect = sumP;
  if (l.waste && l.waste.adj.length) expect += l.waste.adj.reduce((s, a) => s + a[1], 0) * lineV(l) * prod(l.dims.slice(1));
  return { sumP: r2(sumP), expect: r2(expect), got: lineSq(l), ok: Math.abs(r2(expect) - lineSq(l)) < 0.015 };
}

/* =====================================================================
   6. PAPER
   ===================================================================== */
function partsHtml(l) {
  const collapse = !l.dotted && !(l.collapseAt && performance.now() < l.collapseAt);
  const allInt = l.parts.every(q => Number.isInteger(q.v) && q.l === String(q.v));
  if (l.parts.length > 1 && collapse && allInt) return `${lineV(l)}/`;
  return l.parts.map((q, i) => (i ? '<span class="dot">·</span>' : '') + `${esc(q.l)}/`).join('');
}
function dimsHtml(l) { return l.dims.map(d => `<span>${f2(d)}</span>`).join(''); }
/* after the site work: show the student how merging works, using two of their own lines */
function mergeCoach() {
  if (document.body.classList.contains('exam') || S.phase !== 'dig') return;
  const by = new Map(); S.items.forEach(it => { const a = by.get(it.key) || []; a.push(it); by.set(it.key, a); });
  const pair = [...by.values()].find(a => a.length > 1);
  const showPair = () => {
    const pt = document.querySelector('.mtabs button[data-tab="paper"]'); if (pt && pt.offsetParent) pt.click();
    if (!pair) return;
    setTimeout(() => [lineById(pair[0].lids[0]), lineById(pair[1].lids[0])].forEach(l => { const el = l && document.querySelector(`.ln[data-l="${l.id}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('coach'); setTimeout(() => el.classList.remove('coach'), 4500); } }), 120);
  };
  if (!guideSeen()) { (sfx('open'), mergeGuide)({ lab: S.lab, onTry: showPair }); return; }   // first time: the picture story
  if (!pair) return;
  const la = lineById(pair[0].lids[0]), lb = lineById(pair[1].lids[0]), p = repPiece(pair[0]), R = LIB[p.type], same = lineSig(la) === lineSig(lb);
  const row = (l, cls = '') => `<div class="mc-ln ${cls}"><span class="mc-a">${partsHtml(l)}</span><span class="mc-b">${l.dims.map(f2).join(' × ')}</span></div>`;
  const res = same ? `<div class="mc-ln mc-res"><span class="mc-a">${fracLabel(lineV(la) + lineV(lb))}/</span><span class="mc-b">${la.dims.map(f2).join(' × ')}</span></div>` : `<div class="mc-res2">${row(la)}${row(lb)}</div>`;
  modal('Site work done: now merge', `<p>Two of your lines have <b>exactly the same description</b>:</p><div class="mc-d"><b>${esc(R.heading)}</b> ${esc(descOf(p))}</div>
    <div class="mc-demo"><div class="mc-in">${row(la, 'mc-1')}${row(lb, 'mc-2')}</div><div class="mc-arrow">${same ? 'same dimensions, so the timesing adds up' : 'different dimensions: one description, both lines under it'}</div>${res}</div>
    <p><b>How:</b> drag one line onto the other on the dimension paper (on a phone, hold the line, then drag). Or tick both lines and press <b>Merge</b>. Lines with different words never merge.</p>`, () => {
    const pt = document.querySelector('.mtabs button[data-tab="paper"]'); if (pt && pt.offsetParent) pt.click();
    setTimeout(() => [la, lb].forEach(l => { const el = document.querySelector(`.ln[data-l="${l.id}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('coach'); setTimeout(() => el.classList.remove('coach'), 4500); } }), 80);
  }, 'Show me on the paper');
  sfx('badge');
}
function wasteHtml(l) {
  const w = l.waste; if (!w) return '';
  return `<div class="waste">${w.rows.map(r => `<div class="r"><span>${esc(r[0])}</span><span>${f2(r[1])}</span></div>`).join('')}
    <div class="r t"><span>Σ lengths</span><span>${f2(w.sum)}</span></div>
    ${w.adj.map(a => `<div class="r adj"><span>${esc(a[0])}</span><span>${a[1] < 0 ? '−' : '+'}${f2(Math.abs(a[1]))}</span></div>`).join('')}
    ${w.adj.length ? `<div class="r t"><span>Girth</span><span>${f2(w.total)}</span></div>` : ''}
    ${w.note ? `<div class="note">${esc(w.note)}</div>` : ''}</div>`;
}
function lineHtml(l, it, mode) {
  const ps = l.pids.map(pieceById), tags = ps.map(p => p.tag).join(', ');
  const isItem = LIB[it.type].unit === 'Item';
  let c = isItem ? 'Item' : f2(Math.abs(lineSq(l)));
  if (mode === 'square' && !isItem) {
    const val = l.ans != null ? esc(l.ans) : '';
    c = `<input data-sq="${l.id}" inputmode="decimal" aria-label="Squaring for ${esc(LIB[it.type].heading)} ${esc(tags)}" value="${val}" class="${l.ok ? 'ok' : ''}" ${l.ok ? 'readonly' : ''} placeholder="?">`;
  }
  const notes = ps.map(p => p.wnote).filter(Boolean);
  const add = !l.ddt && it.lids && it.lids.indexOf(l.id) > 0;      // a further plus line under the same description
  const d = `<span class="w">${l.ddt ? '<b class="sg">Ddt.</b> ' : add ? '<b class="sg">Add</b> ' : ''}(${esc(tags)}</span>${!l.waste && notes.length && ps.length === 1 ? `<span class="w">${esc(notes[0])}</span>` : ''}${ps.length > 1 && !l.waste ? `<span class="w">${l.parts.map(q => q.l + '/').join(' + ')} = ${fracLabel(r2(lineV(l)))}/</span>` : ''}`;
  return `<div class="ln${S.sel.has(l.id) ? ' sel' : ''}${l.ddt ? ' ddt' : add ? ' add' : ''}${l.fresh ? ' flash' : ''}" data-l="${l.id}" tabindex="0" role="button" aria-pressed="${S.sel.has(l.id)}">
    <div class="a">${isItem ? '' : partsHtml(l)}</div><div class="bcol">${dimsHtml(l)}</div><div class="c">${c}</div><div class="d">${d}</div></div>${wasteHtml(l)}`;
}
// heading: big, black, with the icon and colour of the tool that does the work
function icoHtml(type) {
  const t = toolFor(type);
  return `<span class="hdg-i" style="--tc:${t ? t.col : '#888'}">${t && IC[t.id] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[t.id]}</svg>` : '■'}</span>`;
}
function hdgHtml(type) { return `<div class="hdg">${icoHtml(type)}<span>${esc(LIB[type].heading)}</span></div>`; }
/* a line that still has a twin with the same description somewhere on the paper: it gets one neutral icon and no heading,
   so the student has to READ the descriptions to find what belongs together (the heading appears once it is merged) */
const looseItem = it => S.phase === 'dig' && S.items.some(o => o !== it && o.key === it.key);
const mergePending = () => S.phase === 'dig' && S.items.some(looseItem);
const LOOSE_HDG = '<div class="hdg loose"><span class="hdg-i lq">?</span><span>Not merged yet · read the description</span></div>';
function itemHtml(it, prev, mode) {
  const p = repPiece(it), R = LIB[it.type], loose = looseItem(it), prevLoose = prev && looseItem(prev);
  let txt = esc(descOf(p));
  if (prev && prev.type === it.type && !loose && !prevLoose) {                       // Ditto: same item, exactly one field differs
    const a = segsOf(repPiece(prev)), b = segsOf(p);
    const diff = b.filter(s => s.k && !a.some(x => x.k === s.k && x.s === s.s));
    const fa = a.filter(s => s.k).length, fb = b.filter(s => s.k).length;
    if (diff.length === 1 && fa === fb) txt = `Ditto ${esc(diff[0].s.replace(/^, /, ''))} ditto`;
  }
  const head = loose ? LOOSE_HDG : !prev || prev.type !== it.type || prevLoose ? hdgHtml(it.type) : '';
  const lines = it.lids.map(id => lineHtml(lineById(id), it, mode)).join('');
  const multi = it.lids.length > 1 || it.lids.some(id => lineById(id).pids.length > 1);
  const chks = it.lids.map(lineById).filter(l => l.pids.length > 1).map(l => { const c = lineCheck(l); return `<div class="chk ${c.ok ? 'ok' : 'no'}">${c.ok ? '✓' : '✗'} ${l.pids.length} pieces: Σ ${f2(c.sumP)}${l.waste && l.waste.adj.length ? ' + girth adjustment' : ''} = merged ${f2(Math.abs(c.got))} ${R.unit}</div>`; }).join('');
  const ln = (S.scen.lectureNotes || []).filter(n => n.type === it.type).map(n => `<div class="lnote">Lecture sheet differs: ${esc(n.text)}</div>`).join('');
  const tot = mode !== 'square' && it.lids.length > 1 && R.unit !== 'Item' ? `<div class="tot"><div></div><div></div><div class="c">${f2(itemTotal(it))}</div><div class="d">SQD ${R.unit}</div></div>` : '';
  return `<div class="item${multi ? ' brk' : ''}${loose ? ' loose' : ''}" data-i="${it.id}"><div class="desc">${head}<div class="txt">${txt}</div>${loose ? '' : `<button class="clause" data-info="${it.id}">ⓘ SMM2 ${esc(R.clause)} · ${R.unit}</button>`}<button class="pv-b" data-pv="${it.id}">👁 Show on site</button></div>${lines}${tot}${chks}${ln}</div>`;
}
function renderPaper() {
  const el = $('#paper'); if (!el) return;
  const hd = `<div class="prow hd"><div>Timesing</div><div>Dimension</div><div>Squaring</div><div>Description</div></div>`;
  if (!S.lines.length) { el.innerHTML = hd + '<div class="pnone">Nothing booked yet. Click a tree, stump, hedge or area on the site (or pick from “To take off”) and its line is written here, one piece at a time.</div>'; return; }
  let h = hd;
  const mode = S.phase === 'square' || S.phase === 'done' && S.squared ? 'square' : 'after';
  if (S.view === 'before') {
    S.takenOrder.forEach((pid, n) => {
      const p = pieceById(pid), R = LIB[p.type], prevP = n ? pieceById(S.takenOrder[n - 1]) : null;
      const fake = { id: 'b' + pid, pids: [pid], parts: [tPart(p.t)], dims: p.dims.map(r2), ddt: !!p.ddt, waste: null };
      h += `<div class="item loose"><div class="desc">${LOOSE_HDG.replace('Not merged yet · read the description', 'Loose line')}<div class="txt">${esc(descOf(p))}</div></div>
        <div class="ln${p.ddt ? ' ddt' : ''}" data-b="${pid}"><div class="a">${esc(tPart(p.t).l)}/</div><div class="bcol">${dimsHtml(fake)}</div><div class="c">${R.unit === 'Item' ? 'Item' : f2(Math.abs(pieceSq(p)))}</div><div class="d"><span class="w">${p.ddt ? '<b class="sg">Ddt.</b> ' : ''}(${esc(p.tag)}</span></div></div></div>`;
    });
  } else {
    S.items.forEach((it, i) => { h += itemHtml(it, S.items[i - 1], mode); });
  }
  el.innerHTML = h;
  if (pvOn && pvOn.startsWith('it-')) { const x = el.querySelector(`.item[data-i="${pvOn.slice(3)}"]`); if (x) x.classList.add('pv-on'); }
  refreshTools(); refreshProj();
}
function refreshTools() {
  const ls = selectedLines();
  $('#mergeB').disabled = ls.length < 2 || S.view === 'before' || S.phase !== 'dig';
  $('#wasteB').disabled = !canWaste(ls) || S.view === 'before' || S.phase !== 'dig';
  $('#splitB').disabled = !ls.some(l => l.pids.length > 1) || S.phase !== 'dig';
  $('#dotB').disabled = !ls.some(l => l.parts.length > 1);
  $('#selInfo').textContent = ls.length ? `${ls.length} selected` : '';
}
function sketchSVG(p) {
  if (p.ent) { const e = S.ents.get(p.ent); if (e.type === 'hedge') return `<svg viewBox="0 0 100 30"><rect x="6" y="10" width="88" height="10" rx="5" fill="#4f9a3c"/><text x="50" y="29" font-size="8" text-anchor="middle" fill="currentColor">${e.height}mm high</text></svg>`;
    return `<svg viewBox="0 0 100 30"><circle cx="50" cy="15" r="11" fill="${e.type === 'tree' ? '#3f8f3f' : '#d9c49b'}" stroke="${stageColor(e.stage)}" stroke-width="4"/></svg>`; }
  const gl = geomList(p); if (!gl.length) return `<svg viewBox="0 0 100 30"><text x="50" y="19" font-size="11" text-anchor="middle" fill="currentColor">Item</text></svg>`;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; gl.forEach(q => q.pts.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }));
  const s = Math.min(90 / Math.max(x1 - x0, .01), 26 / Math.max(z1 - z0, .01));
  const path = gl.map(q => 'M' + q.pts.map(([x, z]) => `${(5 + (x - x0) * s).toFixed(1)},${(2 + (z - z0) * s).toFixed(1)}`).join('L') + 'Z').join('');
  return `<svg viewBox="0 0 100 30"><path d="${path}" fill="${p.ddt ? '#d83a1f55' : '#9c7a5288'}" stroke="currentColor" stroke-width=".8"/></svg>`;
}
function addPieceCard(p) {
  const sh = $('#shelf'), d = document.createElement('div');
  d.className = 'pc new'; d.dataset.p = p.id; d.tabIndex = 0;
  d.innerHTML = `<b>${esc(p.tag)}</b> · ${LIB[p.type].unit}${sketchSVG(p)}${esc(tPart(p.t).l)}/ ${p.dims.map(f2).join(' × ')}<br>= <span class="q">${LIB[p.type].unit === 'Item' ? 'Item' : (p.ddt ? '−' : '') + f2(Math.abs(pieceSq(p)))}</span>`;
  sh.appendChild(d); sfx('card'); d.scrollIntoView({ block: 'nearest', inline: 'end', behavior: SPEED ? 'smooth' : 'auto' });
}

/* =====================================================================
   7. ROUNDS
   ===================================================================== */
const ROUND_NAME = { count: 'Count', dig: 'Dig & Merge', sort: 'Sort', order: 'Order', square: 'Square', query: 'Query list', done: 'Done' };
function computePhases() {
  if (S.sandbox) return ['dig'];
  const ph = [];
  if (S.lab === 'sc' && S.opts.count) ph.push('count');
  ph.push('dig'); if (S.opts.sort) ph.push('sort'); ph.push('order', 'square', 'query'); return ph;
}
function msg(t) { $('#msg').textContent = t; }
function score(ok, mistake) {
  sfx(ok ? 'ok' : 'bad', ok ? (S.game.streak || 0) + 1 : 0);
  if (S.sandbox) return;                  // sandbox: nothing is marked
  const g = S.game; g.att++;
  if (ok) { g.ok++; g.streak++; if (g.streak > g.best) { g.best = g.streak; try { localStorage.setItem('qsflix-lab-streak', g.best); } catch (e) {} } }
  else { g.streak = 0; if (mistake) g.mistakes.push(mistake); }
  refreshStats();
}
function refreshStats() {
  const g = S.game; $('#sAcc').textContent = g.att ? Math.round(g.ok / g.att * 100) + '%' : '—';
  $('#sStreak').textContent = g.streak; $('#sBest').textContent = g.best;
}
function refreshSteps() {
  const ph = S.phases, cur = ph.indexOf(S.phase);
  $('#steps').innerHTML = ['count', 'dig', 'sort', 'order', 'square', 'query'].filter(k => k !== 'count' || S.lab === 'sc').map(k => {
    const i = ph.indexOf(k); const cls = i < 0 ? 'off' : (k === S.phase ? 'on' : (S.phase === 'done' || (cur >= 0 && i < cur) ? 'done' : ''));
    return `<span class="${cls}">R${['count', 'dig', 'sort', 'order', 'square', 'query'].indexOf(k)} ${ROUND_NAME[k]}</span>`;
  }).join('');
  $('#nextB').textContent = { count: 'Check count', dig: 'Check merging', sort: 'Finish sort', order: 'Check order', square: 'Check squaring', query: 'Finish', done: 'Restart' }[S.phase] || 'Next';
}
function setPhase(ph) {
  S.phase = ph; S.sel.clear(); S.game.start = performance.now();
  $('#rpanel').innerHTML = ''; $('#rpanel').hidden = true;
  if (ph === 'count') msg('R0 Count (Kira). Click each tree and stump, then pick its girth stage. Drawing ranges like 650–850mm go into one 300 mm stage.');
  if (ph === 'dig') msg(S.lab === 'sc' ? 'R1 Dig & Merge. Pick a tool with keys 1–4 (or the hotbar), then click each tree, stump, hedge and area. Each piece gets its own 1/ line. Then merge lines with the same description.' : 'R1 Dig & Merge. Pick the right tool with the number keys, then take off pieces top layer first: strip topsoil → reduce level → trench → concrete… Enter takes off the next piece for your tool. Then merge lines with the same description.');
  if (ph === 'dig' && S.sandbox) msg('Sandbox: play freely. Any tool works on any piece, in any order, and nothing is marked. Try walk mode (V), X-ray, the section cut, or dig and build everything at once.');
  if (ph === 'sort') startSort();
  if (ph === 'order') startOrder();
  if (ph === 'square') startSquare();
  if (ph === 'query') startQuery();
  if (ph === 'done') { msg('All rounds finished. Reset to try again, or pick another version.'); }
  if (ph !== 'square') S.view = 'after';
  syncViewBtns(); refreshSteps(); renderPaper(); renderTodo(); refreshLegend(); renderHotbar();
  if (ph === 'done') W.celebrate();
}
function nextPhase() { const i = S.phases.indexOf(S.phase); setPhase(i < 0 || i + 1 >= S.phases.length ? 'done' : S.phases[i + 1]); }
function roundCard(title, list, next) {
  const g = S.game, secs = Math.floor((performance.now() - g.start) / 1000), acc = g.att ? Math.round(g.ok / g.att * 100) : 100;
  modal(title, `<div class="big"><div><b>${acc}%</b><span>accuracy</span></div><div><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b><span>time</span></div><div><b>${g.best}</b><span>best streak</span></div></div>
    ${list.length ? '<p style="font-size:13px">Each mistake and the rule behind it:</p>' + list.map(m => `<div class="mist"><b>${esc(m.title)}</b><div>You: ${esc(m.given)} · Correct: ${esc(m.want)}</div><div class="r">${esc(m.rule)}</div><div class="cl">SMM2 ${esc(m.clause)}</div></div>`).join('') : '<p>No mistakes in this round.</p>'}`, next, next ? 'Next round' : 'Close');
}
function roundMistakes(r) { return S.game.mistakes.filter(m => m.round === r); }

/* R0 count -------------------------------------------------------------- */
function countable() { return [...S.ents.values()].filter(e => e.type === 'tree' || e.type === 'stump'); }
function openCountPop(e, ev) {
  closePop(); if (e.counted) { toast(`${e.id} is already counted.`); return; }
  const stages = [...new Set(countable().map(x => x.stage).concat([0, 300, 600, 900, 1200, 1500]))].sort((a, b) => a - b);
  const pop = document.createElement('div'); pop.className = 'pop'; pop.id = 'pop';
  const r = $('.stagecol').getBoundingClientRect();
  pop.style.left = Math.min(r.width - 260, Math.max(6, ev.clientX - r.left + 10)) + 'px'; pop.style.top = Math.min(r.height - 150, Math.max(6, ev.clientY - r.top + 10)) + 'px';
  pop.innerHTML = `<b>${e.id}</b> · ${e.type} · drawing says <b>${e.range ? e.range[0] + '–' + e.range[1] : e.girth}mm girth</b><div>Which 300 mm stage?</div><div class="chips">${stages.map(s => `<button data-st="${s}">${stageShort(s)}</button>`).join('')}</div><div class="why" id="popWhy"></div>`;
  $('.stagecol').appendChild(pop);
  pop.querySelector('button').focus();
  pop.addEventListener('click', ev2 => {
    const b = ev2.target.closest('[data-st]'); if (!b) return; const st = +b.dataset.st;
    if (st === e.stage) {
      e.counted = true; score(true); closePop(); refreshLegend(true, e); tween({ dur: 500, ease: E.back, update: k => e.ring.scale.setScalar(1 + Math.sin(k * Math.PI) * .9) });
      if (countable().every(x => x.counted)) setTimeout(() => roundCard('Round 0 complete · Count', roundMistakes('Count'), () => nextPhase()), 400 / (SPEED || 1));
    } else {
      if (!e.missed) { e.missed = true; score(false, { round: 'Count', title: `${e.id} ${e.range ? e.range.join('–') : e.girth}mm girth`, given: stageShort(st), want: stageShort(e.stage), rule: LIB[e.type].rule, clause: LIB[e.type].clause }); }
      pop.classList.remove('shake'); void pop.offsetWidth; pop.classList.add('shake');
      $('#popWhy').textContent = `Not ${stageShort(st)}. ${e.range ? `${e.range[0]}–${e.range[1]} mm` : e.girth + ' mm'} sits in one 300 mm stage measured at 1.00 m above ground${e.type === 'stump' ? ' (or at the top if lower)' : ''}.`;
    }
  });
}
function closePop() { const p = $('#pop'); if (p) p.remove(); }

/* R1 check -------------------------------------------------------------- */
function checkDig() {
  const left = S.pieces.filter(p => !p.taken);
  if (left.length) { toast(`${left.length} piece${left.length > 1 ? 's' : ''} still to take off.`); return; }
  const byKey = new Map(); S.items.forEach(it => { if (!byKey.has(it.key)) byKey.set(it.key, []); byKey.get(it.key).push(it); });
  const issues = [];
  byKey.forEach((its) => { if (its.length > 1) issues.push({ it: its[0], why: `${its.length} separate items share this description. Merge them under one description.` }); });
  S.items.forEach(it => { const sigs = new Map(); it.lids.map(lineById).forEach(l => { const k = l.dims.map(f2).join('x') + (l.ddt ? 'D' : ''); sigs.set(k, (sigs.get(k) || 0) + 1); }); sigs.forEach((n) => { if (n > 1) issues.push({ it, why: `${n} lines have the same dimensions. Merge them so the timesing grows (1/ + 1/ = 2/).` }); }); });
  if (issues.length) {
    issues.forEach(x => score(false, { round: 'Merge', title: LIB[x.it.type].heading + ': ' + descOf(repPiece(x.it)).slice(0, 60) + '…', given: 'not merged', want: 'merged', rule: x.why, clause: LIB[x.it.type].clause }));
    modal('Still to merge', issues.map(x => `<div class="mist"><b>${esc(LIB[x.it.type].heading)}</b><div class="r">${esc(descOf(repPiece(x.it)))}</div><div>${esc(x.why)}</div></div>`).join(''));
    return;
  }
  S.items.forEach(() => score(true));
  roundCard('Round 1 complete · Dig & Merge', roundMistakes('Merge'), () => nextPhase());
}

/* R2 sort (optional): which unit, or not measured --------------------- */
const DECOYS = {
  sc: [{ heading: 'Cutting down trees', text: 'Disposal of felled trees, roots and undergrowth off site', why: 'Disposal is deemed included in D.3, D.4 and D.5. It is not measured separately.', clause: 'D.3–D.5' },
    { heading: 'Cutting down trees', text: 'Grubbing up roots of felled trees', why: 'D.4 already includes grubbing up the roots. Measuring it again double-counts.', clause: 'D.4' }],
  wb: [{ heading: 'Excavate trench', text: 'Earthwork support to sides of trench excavation', why: 'Earthwork support is deemed included with the trench excavation (notes, D.14).', clause: 'D.14' },
    { heading: 'Disposal of water', text: 'Disposal of surface water measured by volume pumped', why: 'D.15 keeps the site free of surface water as one Item, not a volume.', clause: 'D.15' }],
};
let sortSlips = [], pickedSlip = null;
function startSort() {
  sortSlips = S.items.map(it => ({ id: it.id, heading: LIB[it.type].heading, text: descOf(repPiece(it)), unit: LIB[it.type].unit, clause: LIB[it.type].clause, rule: LIB[it.type].rule }))
    .concat(DECOYS[S.lab].map((d, i) => ({ id: 'd' + i, heading: d.heading, text: d.text, unit: 'none', clause: d.clause, rule: d.why })));
  sortSlips.sort(() => Math.random() - .5); pickedSlip = null; S.sortMissed = new Set();
  msg('R2 Sort. Pick a slip, then the unit it is measured in, or “Not measured”. Some slips are traps.');
  renderSort();
}
function renderSort() {
  const rp = $('#rpanel'); rp.hidden = false;
  rp.innerHTML = `<div class="bins">${UNITS.concat(['none']).map(u => `<button class="bin" data-bin="${esc(u)}">${u === 'none' ? 'Not measured' : esc(u)}<small>${u === 'none' ? 'deemed included / wrong' : 'unit'}</small></button>`).join('')}</div>
    <div class="slips">${sortSlips.filter(s => !s.done).map(s => `<div class="slip${pickedSlip === s.id ? ' sel' : ''}" data-s="${s.id}" tabindex="0"><div class="hdg">${esc(s.heading)}</div>${esc(s.text)}${s.why ? `<div class="why">${esc(s.why)}</div>` : ''}</div>`).join('') || '<p>All sorted.</p>'}</div>`;
}
function dropSort(sid, bin) {
  const s = sortSlips.find(x => x.id === sid); if (!s) return;
  if (s.unit === bin) { s.done = true; if (!S.sortMissed.has(sid)) score(true); pickedSlip = null; renderSort(); const b = document.querySelector(`.bin[data-bin="${CSS.escape(bin)}"]`); if (b) b.classList.add('flash'); if (sortSlips.every(x => x.done)) roundCard('Round 2 complete · Sort', roundMistakes('Sort'), () => nextPhase()); }
  else { if (!S.sortMissed.has(sid)) { S.sortMissed.add(sid); score(false, { round: 'Sort', title: `${s.heading}: ${s.text.slice(0, 60)}…`, given: bin === 'none' ? 'Not measured' : bin, want: s.unit === 'none' ? 'Not measured' : s.unit, rule: s.rule, clause: s.clause }); }
    s.why = `Not ${bin === 'none' ? '“not measured”' : bin}. ${s.rule}`; renderSort(); }
}

/* R3 order -------------------------------------------------------------- */
let orderIds = [], orderChecked = false;
function canonical(items) { return items.slice().sort((a, b) => (LIB[a.type].order - LIB[b.type].order) || ((LIB[a.type].sortKey ? LIB[a.type].sortKey(a.f) : 0) - (LIB[b.type].sortKey ? LIB[b.type].sortKey(b.f) : 0))); }
function startOrder() {
  orderIds = S.items.map(i => i.id); const corr = canonical(S.items).map(i => i.id);
  for (let k = 0; k < 6 && orderIds.join() === corr.join(); k++) orderIds.sort(() => Math.random() - .5);
  orderChecked = false; msg('R3 Order. Put the items in taking-off list order, as in your notes. Use ↑ ↓, then Check order.'); renderOrder();
}
function renderOrder(marks) {
  const rp = $('#rpanel'); rp.hidden = false;
  rp.innerHTML = `<ol class="olist">${orderIds.map((id, n) => { const it = S.items.find(i => i.id === id); return `<li class="${marks ? (marks[n] ? 'good' : 'bad') : ''}" data-o="${id}" title="${esc(descOf(repPiece(it)))}"><span class="n">${n + 1}</span>${icoHtml(it.type)}<span class="o-t"><b>${esc(LIB[it.type].heading)}</b> · ${esc(LIB[it.type].unit)}<br><small>${esc(descOf(repPiece(it)).slice(0, 90))}</small></span><span class="mv"><button data-up="${id}" aria-label="Move up">↑</button><button data-dn="${id}" aria-label="Move down">↓</button></span></li>`; }).join('')}</ol>`;
}
function checkOrder() {
  const corr = canonical(S.items).map(i => i.id), marks = orderIds.map((id, n) => id === corr[n]), right = marks.filter(Boolean).length;
  if (!orderChecked) {
    orderChecked = true; S.game.att += orderIds.length; S.game.ok += right;
    orderIds.forEach((id, n) => { if (!marks[n]) { const it = S.items.find(i => i.id === id); S.game.mistakes.push({ round: 'Order', title: LIB[it.type].heading, given: `position ${n + 1}`, want: `position ${corr.indexOf(id) + 1}`, rule: S.lab === 'sc' ? 'Site clearance order in the notes: clearing undergrowth → cutting down trees (smallest girth first) → removing stumps → cutting down hedges.' : 'WBLFF order in the notes: topsoil → deposit → reduce level → trench → rock → water → blinding → foundation → formwork → brickwork → DPC → hardcore → DPM → bed.', clause: LIB[it.type].clause }); } });
    refreshStats();
  }
  renderOrder(marks);
  if (right === orderIds.length) setTimeout(() => roundCard('Round 3 complete · Order', roundMistakes('Order'), () => nextPhase()), 300 / (SPEED || 1));
  else toast(`${right} of ${orderIds.length} in the right place. Fix the red ones and check again.`);
}

/* R4 square ------------------------------------------------------------- */
function startSquare() {
  S.lines.forEach(l => { l.ans = null; l.ok = LIB[itemOfLine(l.id).type].unit === 'Item'; l.tried = false; });
  S.items = canonical(S.items); S.view = 'after';
  msg('R4 Square it. Type the squaring for each line in column C (timesing × dimensions, 2 d.p.). Enter checks it.');
  renderPaper(); const f = $('#paper input[data-sq]'); if (f) f.focus();
}
function checkSq(inp) {
  const l = lineById(inp.dataset.sq); if (!l || l.ok) return;
  const v = parseFloat(String(inp.value).replace(/,/g, '')); if (isNaN(v)) return;
  const want = Math.abs(lineSq(l)), it = itemOfLine(l.id), R = LIB[it.type]; l.ans = inp.value;
  if (Math.abs(v - want) < .006) { l.ok = true; if (!l.tried) score(true); renderPaper(); const nx = [...document.querySelectorAll('#paper input[data-sq]')].find(x => !x.readOnly); if (nx) nx.focus(); else setTimeout(() => roundCard('Round 4 complete · Square it', roundMistakes('Square'), () => nextPhase()), 300 / (SPEED || 1)); }
  else { if (!l.tried) { l.tried = true; score(false, { round: 'Square', title: `${R.heading} — ${partsHtml(l).replace(/<[^>]+>/g, '')} ${l.dims.map(f2).join(' × ')}`, given: inp.value, want: f2(want), rule: l.parts.length > 1 ? `Add the timesing first (${l.parts.map(q => q.l + '/').join(' + ')}), then multiply by the dimensions.` : `Squaring = timesing × dimensions, to 2 decimal places.`, clause: R.clause }); }
    inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); }
}

/* R5 query list --------------------------------------------------------- */
function startQuery() {
  const ql = S.scen.queryList || []; S.qa = ql.map(q => ({ ...q, opts: q.options.slice().sort(() => Math.random() - .5), done: false }));
  msg('R5 Query list. Pick the assumption you would write on your query list, as in the course examples.');
  renderQuery(); if (!ql.length) nextPhase();
}
function renderQuery() {
  const rp = $('#rpanel'); rp.hidden = false;
  rp.innerHTML = `<div class="qz">${S.qa.map((q, i) => `<div><div class="q">${i + 1}. ${esc(q.q)}</div><div class="opts2">${q.opts.map(o => `<button data-q="${i}" data-a="${esc(o)}" class="${q.done && o === q.a ? 'good' : (q.bad && q.bad.includes(o) ? 'bad' : '')}">${esc(o)}</button>`).join('')}</div></div>`).join('')}</div>`;
}
function answerQ(i, a) {
  const q = S.qa[i]; if (q.done) return;
  if (a === q.a) { q.done = true; if (!q.bad) score(true); }
  else { q.bad = (q.bad || []).concat(a); if (q.bad.length === 1) score(false, { round: 'Query', title: q.q, given: a, want: q.a, rule: q.why || 'As in the course query list.', clause: 'Query list' }); }
  renderQuery();
  if (S.qa.every(x => x.done)) setTimeout(() => roundCard('Round 5 complete · Query list', roundMistakes('Query'), () => { finalCard(); }), 300 / (SPEED || 1));
}
function finalCard() { setPhase('done'); roundCard('All rounds done', S.game.mistakes, null); }

/* =====================================================================
   8. UI
   ===================================================================== */
let modalNext = null;
function modal(title, body, next, go = 'Close') {
  $('#mTitle').textContent = title; $('#mBody').innerHTML = body; $('#mGo').textContent = next ? go : 'Close';
  modalNext = next || null; $('#modal').hidden = false; $('#mGo').focus(); sfx('open');
}
function closeModal() { $('#modal').hidden = true; const n = modalNext; modalNext = null; if (n) n(); }
function infoDrawer(it) {
  const p = repPiece(it), R = LIB[it.type];
  modal(`${R.heading}`, `<div class="drawer"><p style="color:var(--muted)">(${esc(R.mal)})</p><dl><dt>Heading</dt><dd>${esc(R.heading)}</dd><dt>Description</dt><dd>${esc(descOf(p))}</dd><dt>Unit</dt><dd>${esc(R.unit)}</dd><dt>SMM2</dt><dd>${esc(R.clause)}</dd><dt>Rule</dt><dd>${esc(R.rule)}</dd></dl><button class="b" id="showOn">Show me on the site</button></div>`);
  $('#showOn').onclick = () => { closeModal(); flyTo(p); setHover(p); setTimeout(() => setHover(null), 2500); };
}
function refreshLegend(bump, ent) {
  const el = $('#legend'); if (!el) return;
  if (S.lab === 'sc') {
    const ents = [...S.ents.values()], stages = [...new Set(ents.filter(e => e.type !== 'hedge').map(e => e.stage))].sort((a, b) => a - b);
    const cnt = (t, s, f) => ents.filter(e => e.type === t && e.stage === s && f(e)).length;
    const taken = e => S.pieces.find(p => p.ent === e.id)?.taken;
    const hs = [...new Set(ents.filter(e => e.type === 'hedge').map(e => e.height))].sort((a, b) => a - b);
    const cell = (t, s) => { const tot = cnt(t, s, () => 1); if (!tot) return '–'; return S.phase === 'count' ? `${cnt(t, s, e => e.counted)}/${tot}` : `${tot} <small>(${cnt(t, s, taken)} off)</small>`; };
    el.innerHTML = `<h4>Girth stages · measured at 1.00 m</h4><table><tr><td></td><td class="n">Trees</td><td class="n">Stumps</td></tr>${stages.map(s => `<tr data-st="${s}" class="${bump && ent && ent.stage === s ? 'bump' : ''}"><td><span class="sw" style="border-color:${stageColor(s)}"></span>${stageShort(s)} mm</td><td class="n">${cell('tree', s)}</td><td class="n">${cell('stump', s)}</td></tr>`).join('')}</table>
      ${hs.length ? `<h4 style="margin-top:8px">Hedges by height</h4><table>${hs.map(h => { const list = ents.filter(e => e.type === 'hedge' && e.height === h); const L = list.reduce((s, e) => s + e.len, 0); return `<tr><td><span class="sw" style="border-color:#4f9a3c;border-radius:2px"></span>${h}mm high</td><td class="n">${list.length} run${list.length > 1 ? 's' : ''}</td><td class="n">${f2(L)} m</td></tr>`; }).join('')}</table>` : ''}`;
  } else {
    const types = [...new Set(S.pieces.map(p => p.type))].sort((a, b) => LIB[a].order - LIB[b].order);
    el.innerHTML = `<h4>Layers · work top to bottom</h4><table>${types.map((t, i) => { const ps = S.pieces.filter(p => p.type === t), d = ps.filter(p => p.taken).length; return `<tr><td>${i + 1}. ${esc(LIB[t].heading)}</td><td class="n">${d}/${ps.length}</td></tr>`; }).join('')}</table>`;
  }
}
function renderTodo() {
  const ul = $('#todoList'), left = S.pieces.filter(p => !p.taken);
  $('#todoN').textContent = left.length;
  if (S.phase === 'count') { ul.innerHTML = countable().filter(e => !e.counted).map(e => `<li><button data-ce="${e.id}"><span class="tg">${e.id}</span>${e.type} · ${e.range ? e.range.join('–') : e.girth}mm</button></li>`).join(''); return; }
  const vis = left.filter(p => !condLocked(p));
  let h = '', last = '', minOrd = vis.length ? Math.min(...vis.map(p => LIB[p.type].order)) : 0;
  const curT = S.phase === 'dig' ? S.tool : null, isCur = p => { const t = toolFor(p.type); return !curT || (t && t.id === curT); };
  vis.slice().sort((a, b) => (isCur(b) - isCur(a)) || (LIB[a.type].order - LIB[b.type].order)).forEach(p => {
    if (p.type !== last) { h += `<li class="grp">${esc(LIB[p.type].heading)}</li>`; last = p.type; }
    h += `<li class="${LIB[p.type].order === minOrd ? 'next' : ''}${curT ? (isCur(p) ? ' can' : ' cant') : ''}"><button data-tp="${p.id}" ${curT && !isCur(p) ? `title="Needs tool ${(toolFor(p.type) || {}).key || ''} · ${esc((toolFor(p.type) || {}).name || '')}"` : ''} style="--tc:${(toolFor(p.type) || {}).col || 'transparent'}"><span class="tg">${p.ddt ? '<i class="sg ddt">− Ddt.</i>' : S.pieces.find(q => q.type === p.type) !== p ? '<i class="sg add">+ Add</i>' : ''}${esc(p.tag)}</span>${esc(p.label || '')}${curT && !isCur(p) && toolFor(p.type) ? `<i class="tk">tool ${toolFor(p.type).key}</i>` : ''}</button></li>`;
  });
  ul.innerHTML = h || '<li style="padding:8px;font-size:12px;color:var(--muted)">Everything is taken off.</li>';
}
function renderAll() { renderPaper(); renderTodo(); refreshLegend(); renderHotbar(); }
function syncViewBtns() {
  $('#vAfter').classList.toggle('on', S.view === 'after'); $('#vBefore').classList.toggle('on', S.view === 'before');
  $('#planB').classList.toggle('on', planView); $('#planB').textContent = planView ? '3D view' : 'Plan view';
}

/* =====================================================================
   7c. TOOLS — the number-key hotbar (like Slip Sort 3D)
   Pick the method, then take off. The wrong tool on a piece is a miss
   with the rule; Enter takes off the next piece for the tool in hand.
   ===================================================================== */
const IC = {
  clear: '<path d="M12 21V11M12 11c0-4 3-7 7-7 0 4-3 7-7 7zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z"/>',
  fell: '<path d="M4 20l9-9M13 11l3-7 4 4-7 3z"/>',
  grub: '<path d="M12 3v8M12 11l-5 9M12 11l5 9M12 11l-1 10M8 7h8"/>',
  hedge: '<path d="M3 14c2-6 6-8 9-8s7 2 9 8zM6 14v6M18 14v6"/>',
  strip: '<path d="M3 11h18M3 15h18M3 19h18M8 3l4 4 4-4"/>',
  heap: '<path d="M2 19h20L15 8l-3 4-2-3z"/>',
  level: '<path d="M3 18h9v-4H3zM12 15l4-8 5 3-2 4M5 21h5"/>',
  trench: '<path d="M2 7h7v11h6V7h7"/>',
  rock: '<path d="M14 3l7 7-3 3-7-7zM11 7L4 21"/>',
  pump: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  concrete: '<circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M2 16V9h6l2-3h8l4 4v6"/>',
  form: '<path d="M4 4h4v16H4zM16 4h4v16h-4zM8 9h8M8 15h8"/>',
  brick: '<path d="M3 6h18v12H3zM3 12h18M9 6v6M15 12v6"/>',
  damp: '<path d="M3 16h18M5 12c2-3 4-3 6 0s4 3 6 0"/>',
  fill: '<circle cx="7" cy="16" r="3"/><circle cx="16" cy="17" r="3"/><circle cx="11" cy="9" r="3"/>',
};
const TOOLS = {
  sc: [
    { id: 'clear', name: 'Brush cutter', short: 'Clear', types: ['clear'], how: ['Measure the area of undergrowth (m²).', 'Odd shapes: split into strips, ½/(a + b) × width.'], why: 'Undergrowth is cleared as an area in m² (D.3).' },
    { id: 'fell', name: 'Chainsaw', short: 'Fell tree', types: ['tree'], how: ['Count each tree (nr).', 'Group by girth stage (300 mm steps) taken 1.00 m above the ground.', 'Grubbing up roots and disposal are deemed included.'], why: 'Cutting down trees is counted in nr by girth stage (D.4).' },
    { id: 'grub', name: 'Stump puller', short: 'Stump', types: ['stump'], how: ['Count each stump (nr) by girth stage, measured at the top.', 'State filling the hole if required.'], why: 'Removing tree stumps is counted in nr by girth stage (D.5).' },
    { id: 'hedge', name: 'Hedge trimmer', short: 'Hedge', types: ['hedge'], how: ['Measure the length (m), stating the height.', 'Different heights are different items.'], why: 'Cutting down hedges is measured in metres, stating the height (D.2).' },
  ],
  wb: [
    { id: 'strip', name: 'Strip topsoil', short: 'Strip', types: ['topsoil'], how: ['Area = building plus working space (m²).', 'State the average depth, e.g. 100mm deep.', 'Deduct open courts and curved corners (Ddt.).'], why: 'Topsoil is stripped first and measured as an area, stating the depth (D.7).' },
    { id: 'heap', name: 'Stockpile', short: 'Heap', types: ['tsdep'], how: ['Volume = stripped area × topsoil depth (m³).', 'State where it goes: temporary spoil heap, how far away.'], why: 'Topsoil deposited in temporary heaps is measured in m³, stating the distance (D.21).' },
    { id: 'level', name: 'Reduce level', short: 'Dig level', types: ['rl'], how: ['Dig the whole area to formation (underside of hardcore).', 'Depth = hardcore − topsoil; state the depth band, n.e 0.25 m.'], why: 'Excavating to reduce level is a volume in a depth band (D.10, D.12.4).' },
    { id: 'trench', name: 'Trench digger', short: 'Trench', types: ['trench'], how: ['Length = centre-line girth of the wall.', 'Width = foundation width; depth from reduced level.', 'State "starting from reduced level" and the depth band.'], why: 'Trenches for foundations are a separate volume, measured from reduced level (D.12.7).' },
    { id: 'rock', name: 'Rock breaker', short: 'Rock', types: ['rock'], how: ['Extra over the excavation: only the rock part (m³).', 'Often a provisional %, e.g. 10% of the trench.'], why: 'Rock is measured extra over the excavation it is found in (D.12.2).' },
    { id: 'pump', name: 'Water pump', short: 'Pump', types: ['water'], how: ['One Item: keep the excavations free of surface water.'], why: 'Disposal of surface water is one Item, not a volume (D.15).' },
    { id: 'concrete', name: 'Concrete mixer', short: 'Concrete', types: ['blinding', 'fdn', 'bed'], how: ['Volume = length × width × thickness (m³).', 'Blinding, foundation and bed are separate items; state the mix.'], why: 'Blinding, foundations and beds are concrete, measured in m³ stating the mix (F).' },
    { id: 'form', name: 'Formwork', short: 'Formwork', types: ['formwork'], how: ['Length of each face (m), stating the height band.', 'Both faces of a strip footing: 2/ × length.'], why: 'Formwork to the sides of foundations is measured in metres, stating the height (F.11.1).' },
    { id: 'brick', name: 'Bricklayer', short: 'Bricks', types: ['bwk'], how: ['Area = centre-line girth × height up to DPC (m²).', 'State the thickness and the bond.'], why: 'Brickwork in foundations is measured as an area, stating thickness and bond (G).' },
    { id: 'damp', name: 'Damp-proofing', short: 'DPC/DPM', types: ['dpc', 'dpm'], how: ['DPC: length along the wall (m), state the width.', 'DPM: area under the slab (m²), state the gauge and laps.'], why: 'DPC is measured in metres and DPM in m² (G.28, K.2).' },
    { id: 'fill', name: 'Hardcore', short: 'Hardcore', types: ['hardcore', 'handpack'], how: ['Hardcore bed: area (m²), state the thickness.', 'Hand-packing to faces: length (m), state the height.'], why: 'Hardcore is an area stating thickness (D.26); hand-packing is in metres (D.28).' },
  ],
};
let toolList = [];
const TCOL = { clear: '#8bd46f', fell: '#2fb36b', grub: '#c27a3c', hedge: '#c6e04a', strip: '#e0b52e', heap: '#b98a3a', level: '#f08a3c', trench: '#ff5a4e', rock: '#9aa8b6', pump: '#3fa7ff', concrete: '#d5dbe2', form: '#f2c66b', brick: '#e0673f', damp: '#7d8cff', fill: '#c4a98e' };
const toolFor = type => toolList.find(t => t.types.includes(type));
function initTools() {
  const ord = t => Math.min(...t.types.map(x => (LIB[x] ? LIB[x].order : 999)));
  toolList = TOOLS[S.lab].filter(t => S.pieces.some(p => t.types.includes(p.type))).sort((a, b) => ord(a) - ord(b)).slice(0, 10).map((t, i) => Object.assign({}, t, { key: String((i + 1) % 10), col: TCOL[t.id] || '#ffcc4d' }));
  S.tool = toolList.length ? toolList[0].id : null;
}
function setTool(id, quiet) { if (!toolList.some(t => t.id === id)) return; const was = S.tool; if (S.tool !== id && !quiet) sfx('tool'); S.tool = id; renderHotbar();
  /* the stockpile pieces live at the topsoil heap, off to the side of the site: show it */
  if (was !== id) { const t = toolList.find(x => x.id === id), hp = t && t.types.includes('tsdep') && S.pieces.find(q => q.type === 'tsdep' && !q.taken); if (hp) flyTo(hp); } }
function renderHotbar() {
  const hb = $('#hotbar'); if (!hb) return;
  hb.hidden = S.phase !== 'dig' || !toolList.length;
  hb.innerHTML = toolList.map(t => {
    const ps = S.pieces.filter(p => t.types.includes(p.type)), d = ps.filter(p => p.taken).length;
    return `<button class="slot${d === ps.length ? ' done' : ''}" style="--tc:${t.col}" data-tool="${t.id}" aria-pressed="${t.id === S.tool}" title="${esc(t.name)} · key ${t.key}"><span class="k">${t.key}</span><svg viewBox="0 0 24 24" aria-hidden="true">${IC[t.id] || ''}</svg><span class="n">${esc(t.short)}</span><i class="pg"><b style="width:${ps.length ? Math.round(d / ps.length * 100) : 0}%"></b></i></button>`;
  }).join('');
  renderToolCard(); guide(); renderMap(); questSync();
}
/* the task card always says the very next thing to do: which tool is in hand and what it can take off now.
   "Check merging" only appears once the site work is finished. */
function questSync() { questSync0(); stepSync(); }
/* the step bar in the middle, beside the tools: "Step 5 of 43 · what it is", the big next-step button, and ◀ Back,
   which shows the steps already done one by one (look only: nothing is undone) */
let revAt = null, revLen = 0;
function stepSync() {
  const sb = $('#stepBar'); if (!sb) return;
  const cap = $('#stpCap'), bk = $('#stpBack'), nb = $('#nextB'), dig = S.phase === 'dig', done = S.takenOrder.length, n = S.pieces.length;
  if (revAt != null && (done !== revLen || !dig)) revShow(null);
  bk.hidden = !dig; bk.disabled = !done; cap.hidden = !dig; sb.classList.toggle('dig', dig);
  stepHint(dig && !done);
  if (!dig) { nb.title = ''; return; }
  if (revAt != null) { cap.innerHTML = `<b>◀ Looking back</b> · step ${revAt + 1} of ${n}`; return; }
  const left = S.pieces.filter(p => !p.taken && !condLocked(p));
  if (!left.length) { cap.innerHTML = `<b>Site work done</b> · ${done} of ${n} pieces off · now merge`; nb.title = 'Checks the merging on the dimension paper'; return; }
  const t = toolList.find(x => x.id === S.tool), nx = nextFor(t), p = nx || left.slice().sort((a, c) => LIB[a.type].order - LIB[c.type].order)[0];
  cap.innerHTML = `<b>Step ${done + 1} of ${n}</b> · ${esc(LIB[p.type].heading)}${nx ? '' : ' · change tool first'}`;
  nb.title = nx ? `Takes off ${nx.ddt ? 'Ddt. ' : ''}${nx.tag} with the tool in your hand. You can also click it on the site or on its glowing card.` : 'Picks the tool for the next job';
}
function revShow(i) {
  const rv = $('#stpRev'), sb = $('#stepBar'); if (!rv || !sb) return;
  if (i == null || i < 0 || i >= S.takenOrder.length) {
    const was = revAt != null; revAt = null; rv.hidden = true; sb.classList.remove('rev');
    if (was && pvOn && pvOn.startsWith('rv-')) clearPreview();
    if (was) stepSync(); return;
  }
  revAt = i; revLen = S.takenOrder.length;
  const p = pieceById(S.takenOrder[i]), R = LIB[p.type], tl = toolFor(p.type), dd = p.ddt ? ' red' : '';
  const line = R.unit === 'Item' ? 'Item (no dimensions)' : `${tPart(p.t).l}/ ${(p.dims || []).map(f2).join(' × ')} = ${p.ddt ? '−' : ''}${f2(Math.abs(pieceSq(p)))} ${R.unit}`;
  rv.innerHTML = `<div class="stp-rh"><b>Step ${i + 1} of ${S.pieces.length} · done ✓</b><button class="stp-x" data-rv="x" aria-label="Close and go back to now">✕</button></div>
    <p class="stp-rt">${icoHtml(p.type)}<span>${esc(R.heading)}</span></p>
    <ol class="stp-do"><li>Pick tool <b>${tl ? esc(tl.key + ' · ' + tl.name) : '—'}</b></li><li>Take off <b class="${dd}">${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b>${p.label ? ` <i>${esc(p.label)}</i>` : ''}</li><li>The paper books <code class="${dd}">${esc(line)}</code></li></ol>
    ${p.wnote ? `<p class="stp-w">From the drawing: ${esc(p.wnote)}</p>` : ''}
    <div class="stp-nav"><button class="bev" data-rv="older" ${i ? '' : 'disabled'}>◀ Older</button><span>${i + 1} / ${S.takenOrder.length}</span><button class="bev" data-rv="newer">${i + 1 < S.takenOrder.length ? 'Newer ▶' : 'Back to now ▶'}</button></div>`;
  rv.hidden = false; sb.classList.add('rev'); stepHint(false, true);
  previewPieces([p.id], R.heading, '', 'rv-' + p.id + '-' + i, { lite: true });
  stepSync();
}
function stepHint(show, seen) {
  const h = $('#stpHint'); if (!h) return;
  let was = false; try { was = localStorage.getItem('qsflix-stephint') === '1'; } catch (e) {}
  if (seen || (!show && S.takenOrder.length)) { if (!was) try { localStorage.setItem('qsflix-stephint', '1'); } catch (e) {} was = true; }
  h.hidden = !(show && !was);
}
function questSync0() {
  document.body.classList.toggle('dig-done', S.phase !== 'count' && (S.phase !== 'dig' || S.pieces.every(p => p.taken)));   // (the count round still needs its tray)   // nothing left to take off: put the tools and the empty tray away
  if (S.phase !== 'dig') { S.questAct = null; return; }
  renderTodo();
  const left = S.pieces.filter(p => !p.taken && !condLocked(p)), b = $('#nextB'); if (!b) return;
  if (!left.length) { S.questAct = null; b.textContent = 'Check merging'; return; }
  const t = toolList.find(x => x.id === S.tool), nx = nextFor(t);
  if (nx) { S.questAct = 'take'; b.textContent = `▶ Take off ${nx.ddt ? 'Ddt. ' : ''}${nx.tag}`; msg(`Tool ${t.key} · ${t.name} is in your hand. The glowing cards below, and the glowing shapes on the site, are what this tool can take off. Tap one, or press the button.`); }
  else { const p = left.slice().sort((a, c) => LIB[a.type].order - LIB[c.type].order)[0], need = toolFor(p.type); S.questAct = 'tool'; S.questTool = need && need.id; b.textContent = need ? `Pick tool ${need.key} · ${need.short}` : 'Next'; msg(`${t ? 'Nothing left for ' + t.name + '. ' : ''}Next job: ${LIB[p.type].heading}. Pick tool ${need ? need.key + ' · ' + need.name : ''} from the bar, or press the button.`); }
}
function renderToolCard() {
  const tc = $('#toolCard'), t = toolList.find(x => x.id === S.tool); if (!tc) return;
  tc.hidden = !t || !S.opts.card || S.phase !== 'dig';
  if (!t) return;
  const items = [...new Set(t.types.filter(x => S.pieces.some(p => p.type === x)))].map(x => `<li><b>${esc(LIB[x].heading)}</b> · ${LIB[x].unit} · SMM2 ${esc(LIB[x].clause)}</li>`).join('');
  tc.innerHTML = `<button class="tc-x" data-x aria-label="Hide the method card">×</button><div class="tc-h"><span class="k">${t.key}</span>${esc(t.name)}</div><ul class="tc-i">${items}</ul><ol class="tc-m">${t.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol>`;
}
function flashSlot(id) { const b = document.querySelector(`.slot[data-tool="${id}"]`); if (!b) return; b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint'); }
function toolOk(p, opts) {
  if (opts.force || opts.quiet || S.phase !== 'dig') return true;
  const need = toolFor(p.type); if (!need) return true;
  if (!S.opts.method) { setTool(need.id, true); return true; }
  if (S.tool === need.id) { score(true); return true; }
  const have = toolList.find(t => t.id === S.tool), exam = document.body.classList.contains('exam');
  score(false, { round: 'Method', title: `${LIB[p.type].heading} · ${p.tag}`, given: have ? `${have.key} ${have.name}` : 'no tool', want: `${need.key} ${need.name}`, rule: need.why, clause: LIB[p.type].clause });
  toast(exam ? 'Wrong tool for this piece.' : `Wrong tool: ${LIB[p.type].heading} needs ${need.key} ${need.name}.`);
  if (!exam) flashSlot(need.id);
  return false;
}
function applyNext() {
  const t = toolList.find(x => x.id === S.tool), left = S.pieces.filter(p => !p.taken && !condLocked(p)).sort((a, b) => LIB[a.type].order - LIB[b.type].order);
  const p = t && left.find(q => t.types.includes(q.type));
  if (!p) { toast(left.length ? `Nothing left for ${t ? t.name : 'this tool'}. Pick another tool.` : 'Everything is taken off.'); return; }
  flyTo(p); takeOff(p);
}
/* where to dig: highlight every piece for the tool in hand, ▼ on the next one; and the 2D layout plan */
function nextFor(t) { return t ? S.pieces.filter(p => !p.taken && !condLocked(p) && t.types.includes(p.type)).sort((a, b) => LIB[a.type].order - LIB[b.type].order)[0] || null : null; }
function guide() {
  const t = toolList.find(x => x.id === S.tool), on = S.phase === 'dig' && S.opts.guide && !document.body.classList.contains('exam');
  if (W.guide) W.guide(on && t ? { types: t.types, col: t.col, next: nextFor(t) } : null);
}
function renderMap() {
  const box = $('#planMap'); if (!box || !S.scen) return;
  const out = S.scen.outline; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; out.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
  const w = 260, s = (w - 16) / (x1 - x0), h = (z1 - z0) * s + 16, P = ([x, z]) => `${(8 + (x - x0) * s).toFixed(1)},${(8 + (z - z0) * s).toFixed(1)}`;
  const t = S.phase === 'dig' ? toolList.find(x => x.id === S.tool) : null, nx = nextFor(t);
  let g = `<polygon points="${out.map(P).join(' ')}" class="pm-site"/>`;
  (S.scen.lines || []).forEach(L => { g += `<polyline points="${L.pts.map(P).join(' ')}" class="pm-line"/>`; });
  const cur = p => t && toolFor(p.type) === t;
  S.pieces.slice().sort((a, b) => (cur(a) - cur(b)) || (LIB[a.type].order - LIB[b.type].order)).forEach(p => {
    const tl = toolFor(p.type); let body = '';
    if (p.ent) { const e = S.ents.get(p.ent); const [cx, cy] = P([e.x, e.z]).split(','); body = e.type === 'hedge' ? `<polyline points="${e.path.map(P).join(' ')}"/>` : `<circle cx="${cx}" cy="${cy}" r="${e.type === 'tree' ? 4 : 3}"/>`; }
    else body = geomList(p).map(q => `<polygon points="${q.pts.map(P).join(' ')}"/>`).join('');
    if (!body && p.type === 'tsdep' && S.scen.heaps && S.scen.heaps.topsoil) { const [cx, cy] = P([S.scen.heaps.topsoil.x, S.scen.heaps.topsoil.z]).split(','); body = `<circle cx="${cx}" cy="${cy}" r="6"/>`; }
    if (!body) return;
    const cls = 'pm-p' + (p.taken ? ' done' : '') + (cur(p) ? ' cur' : '') + (p === nx ? ' next' : '') + (p.ddt ? ' ddt' : '');
    g += `<g class="${cls}" style="--c:${tl ? tl.col : '#9aa0a8'}" data-tp="${p.id}"><title>${esc(LIB[p.type].heading)} · ${esc(p.tag)}${p.ddt ? ' (Ddt.)' : ''}</title>${body}</g>`;
  });
  box.querySelector('.pm-svg').innerHTML = `<svg viewBox="0 0 ${w} ${h.toFixed(0)}" role="img" aria-label="Layout plan of the drawing">${g}</svg>`;
  box.querySelector('.pm-t').textContent = `${S.scen.drawingNo || ''}${S.scen.scale ? ' · ' + S.scen.scale : ''}`;
  renderDetail(nx);
}
/* detail drawing: when the next piece is small (a pier projection, a bit of rock, a notch), show it enlarged on a
   little plan with its neighbours, its size and where it sits, so nobody has to hunt for it in 3D */
let detFor = null, detOff = false;
function renderDetail(p) {
  const box = $('#detBox'); if (!box) return;
  const gl = p && !p.ent ? geomList(p) : [];
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; gl.forEach(q => q.pts.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }));
  const small = gl.length && (footArea(p) < 2.5 || Math.max(x1 - x0, z1 - z0) < 1.6 || p.type === 'rock');
  if (!small || detOff || S.phase !== 'dig') { box.hidden = true; detFor = null; return; }
  if (detFor === p.id && !box.hidden) return; detFor = p.id;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = Math.max(2.2, Math.max(x1 - x0, z1 - z0) * .9 + 1.2);
  const W = 220, H = 150, k = Math.min(W, H) / (2 * half), P = ([x, z]) => `${(W / 2 + (x - cx) * k).toFixed(1)},${(H / 2 + (z - cz) * k).toFixed(1)}`;
  const siteSpan = (() => { const o = S.scen.outline; let a = 1e9, b = -1e9; o.forEach(([x]) => { a = Math.min(a, x); b = Math.max(b, x); }); return b - a; })();
  const zoom = Math.max(1, Math.round(siteSpan / (2 * half)));
  let g = `<rect width="${W}" height="${H}" fill="#1b2a1c"/>`;
  S.pieces.forEach(q => { if (q.ent || q === p || q.type === 'topsoil' || q.type === 'tsdep' || q.type === 'rl') return; geomList(q).forEach(r => { g += `<polygon points="${r.pts.map(P).join(' ')}" fill="${LIB[q.type] && q.taken ? '#5b4a38' : '#3d4a3a'}" stroke="#8fa08a" stroke-width=".6" opacity=".75"/>`; }); });
  const col = (toolFor(p.type) || {}).col || '#ffcc4d';
  g += gl.map(r => `<polygon class="det-p" points="${r.pts.map(P).join(' ')}" fill="${col}" stroke="#fff" stroke-width="1.6"/>`).join('');
  // a dimension line under the piece
  const bx0 = W / 2 + (x0 - cx) * k, bx1 = W / 2 + (x1 - cx) * k, by = H / 2 + (z1 - cz) * k + 12;
  g += `<g stroke="#ffcc4d" stroke-width="1"><line x1="${bx0}" x2="${bx1}" y1="${by}" y2="${by}"/><line x1="${bx0}" x2="${bx0}" y1="${by - 4}" y2="${by + 4}"/><line x1="${bx1}" x2="${bx1}" y1="${by - 4}" y2="${by + 4}"/></g>`;
  g += `<text x="${(bx0 + bx1) / 2}" y="${by + 12}" text-anchor="middle" font-size="10" font-weight="700" fill="#ffcc4d" font-family="IBM Plex Mono,monospace">${f2(x1 - x0)} m</text>`;
  g += `<text x="6" y="${H - 6}" font-size="9" fill="#cfd6dc" font-family="IBM Plex Mono,monospace">plan · zoomed ${zoom}×</text>`;
  const R = LIB[p.type];
  box.innerHTML = `<div class="det-h"><span>🔍 Small part</span><button class="det-x" aria-label="Hide detail">✕</button></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Enlarged plan of ${esc(p.tag)}">${g}</svg>
    <p class="det-t"><b style="color:${col}">${esc(p.tag)}</b> · ${esc(R.heading)}</p>
    <p class="det-d">${esc(p.label || '')}${p.dims && p.dims.length ? ` · <span>${esc(tPart(p.t).l)}/ ${p.dims.map(f2).join(' × ')}</span>` : ''}</p>
    <button class="bev det-go" data-tp="${p.id}">📍 Show me on site</button>`;
  box.hidden = false;
}

/* demo: take everything off, then merge like items ------------------- */
/* a slow, captioned walk-through: the first piece of every tool is done step by step, then the first merge is shown
   line by line; "Skip" runs the rest quickly */
let demoFast = false;
function demoCap(html) {
  let c = $('#demoCap');
  if (!c) { c = document.createElement('div'); c.id = 'demoCap'; c.className = 'demo-cap'; c.hidden = true; document.body.appendChild(c); c.addEventListener('click', e => { const b = e.target.closest('[data-dx]'); if (b) { demoFast = true; b.disabled = true; b.textContent = 'Skipping…'; } }); }
  if (html == null) { c.hidden = true; return; }
  c.innerHTML = `<div class="dc-t">${html}</div><button class="bev" data-dx ${demoFast ? 'disabled' : ''}>${demoFast ? 'Skipping…' : 'Skip ▸▸'}</button>`; c.hidden = false;
}
const dwait = ms => (demoFast || SPEED === 0) ? wait(40) : new Promise(r => setTimeout(r, ms));
async function quickDemo() {
  if (S.phase === 'count') { countable().forEach(e => e.counted = true); refreshLegend(); setPhase('dig'); }
  if (S.phase !== 'dig') { toast('The demo runs in the Dig & Merge round. Press Reset first.'); return; }
  const prev = SPEED, pace = () => { SPEED = prev === 0 ? 0 : demoFast ? Math.max(prev, 4) : Math.min(prev, 1); };
  demoFast = false; $('#demoB').disabled = true; document.body.classList.add('demo-on');
  const order = S.pieces.filter(p => !p.taken).sort((a, b) => LIB[a.type].order - LIB[b.type].order), seen = new Set();
  let n = 0; toSite();
  for (const p of order) {
    const tl = toolFor(p.type), first = !seen.has(p.type); seen.add(p.type); pace();
    if (condLocked(p)) continue;
    if (first && !demoFast) {
      demoCap(`<b>Step ${++n} · ${esc(LIB[p.type].heading)}</b>1. Pick tool <b>${tl ? tl.key + ' · ' + esc(tl.name) : ''}</b> from the bar.`);
      if (tl) setTool(tl.id, true); await dwait(1500);
      demoCap(`<b>Step ${n} · ${esc(LIB[p.type].heading)}</b>2. Click <b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b> on the site (or its glowing card).`);
      setHover(p); await dwait(1400); setHover(null);
      await takeOff(p, { quiet: true });
      demoCap(`<b>Step ${n} · ${esc(LIB[p.type].heading)}</b>3. Its line is written on the paper: <code>${p.dims && p.dims.length ? esc(tPart(p.t).l) + '/ ' + p.dims.map(f2).join(' × ') : 'Item'}</code>${p.wnote ? `<small>${esc(p.wnote)}</small>` : ''}`);
      await dwait(2300);
    } else {
      if (!demoFast) demoCap(`<b>${esc(LIB[p.type].heading)}</b>Same tool, next piece: <b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b>${p.ddt ? ' (a deduction, booked in red)' : ''}`);
      if (tl) setTool(tl.id, true); await takeOff(p, { quiet: true }); await dwait(650);
    }
  }
  for (const b of document.querySelectorAll('#condBox [data-cond]')) { if (!demoFast) demoCap('<b>Site conditions</b>The trenches are open, so rock and water show up. One tap books each.'); b.click(); await dwait(1800); }
  for (const p of S.pieces.filter(q => !q.taken)) { pace(); const tl = toolFor(p.type); if (tl) setTool(tl.id, true); await takeOff(p, { quiet: true }); await dwait(400); }
  // merging, shown slowly once
  pace(); await dwait(600);
  { const t = $('.mtabs button[data-tab="paper"]'); if (t && matchMedia('(max-width:900px)').matches) t.click(); }
  const byKey = new Map(); S.items.forEach(it => { if (!byKey.has(it.key)) byKey.set(it.key, []); byKey.get(it.key).push(it); });
  const grp = [...byKey.values()].find(a => a.length > 1 && !a.some(it => it.lids.some(id => lineById(id).pids.some(pid => pieceById(pid).girth))));
  if (grp && !demoFast) {
    const lids = grp.flatMap(it => it.lids), show = id => { const el = document.querySelector(`.ln[data-l="${id}"]`); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    demoCap('<b>Merging · 1</b>Every loose line has the same <b>?</b> icon. Read the descriptions and find two that say exactly the same thing.'); S.sel.clear(); renderPaper(); show(lids[0]); await dwait(2600);
    for (let k = 0; k < lids.length; k++) { S.sel.add(lids[k]); renderPaper(); show(lids[k]); demoCap(`<b>Merging · 2</b>Tick line ${k + 1}: “${esc(descOf(repPiece(grp[0])).slice(0, 70))}…”`); sfx('hover'); await dwait(1700); }
    demoCap('<b>Merging · 3</b>Same description on all of them, so press <b>Merge</b>.'); $('#mergeB').classList.add('coach'); await dwait(1700); $('#mergeB').classList.remove('coach');
    if (!demoFast) { await mergeSelected({ quiet: true }); show(lids[0]);
      demoCap('<b>Merging · 4</b>Now it is one description with its real heading. The plus line stays on top, every <b style="color:#ff6a5e">Ddt.</b> goes below in red, and the paper totals them.'); await dwait(3600); }
    demoCap('<b>Merging · 5</b>The rest are merged the same way…'); await dwait(1500);
  }
  demoFast = true; pace();
  await autoMerge();
  SPEED = prev; $('#demoB').disabled = false; demoCap(null); document.body.classList.remove('demo-on');
  toast('Demo done: every piece is off and like descriptions are merged. Press Restart to try it yourself.');
}
export async function autoMerge() {
  const byKey = new Map(); S.items.forEach(it => { if (!byKey.has(it.key)) byKey.set(it.key, []); byKey.get(it.key).push(it); });
  for (const its of byKey.values()) {
    // girth runs first: add their lengths in the waste column
    const groups = new Map(); its.flatMap(it => it.lids).map(lineById).forEach(l => { const g = l.pids.length === 1 && pieceById(l.pids[0]).girth; if (g) { if (!groups.has(g)) groups.set(g, []); groups.get(g).push(l); } });
    for (const ls of groups.values()) {
      if (ls.length < 2) continue;
      const hold = new Set(ls.map(l => itemOfLine(l.id)));                 // put them under one description first
      if (hold.size > 1) { S.sel = new Set(ls.map(l => l.id)); await mergeSelectedNoCombine(); }
      S.sel = new Set(ls.map(l => l.id)); if (canWaste(ls)) { mergeWaste(); await wait(250); }
    }
    const lids = S.items.filter(i => i.key === its[0].key).flatMap(it => it.lids);
    if (lids.length > 1) { S.sel = new Set(lids); await mergeSelected({ quiet: true }); await wait(250); }
  }
  S.sel.clear(); renderPaper();
}

/* clearing areas cut into vertical trapezium strips: ½/ (a + b) × width */
function zRange(poly, x) {
  const zs = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((xi <= x && xj > x) || (xj <= x && xi > x)) zs.push(zi + (x - xi) * (zj - zi) / (xj - xi));
  }
  return zs.length >= 2 ? [Math.min(...zs), Math.max(...zs)] : null;
}
export function autoStrips(poly) {
  const xs = [...new Set(poly.map(p => r2(p[0])))].sort((a, b) => a - b), out = [];
  for (let k = 0; k < xs.length - 1; k++) {
    const xa = xs[k], xb = xs[k + 1], w = xb - xa, d = Math.min(.001, w / 10);
    const A = zRange(poly, xa + d), B = zRange(poly, xb - d); if (!A || !B) continue;
    const ext = (u, v) => u + (u - v) * d / (w - 2 * d);                     // extrapolate to the strip edge
    const at = [ext(A[0], B[0]), ext(A[1], B[1])], bt = [ext(B[0], A[0]), ext(B[1], A[1])];
    const ha = r2(at[1] - at[0]), hb = r2(bt[1] - bt[0]), same = Math.abs(ha - hb) < .005;
    out.push({ tag: 'Area ' + (out.length + 1), type: 'clear', f: {}, t: same ? 1 : { v: .5, l: '½' }, dims: same ? [r2(w), ha] : [r2(ha + hb), r2(w)],
      wnote: same ? `rectangle ${f2(w)} × ${f2(ha)}` : `trapezium a ${f2(ha)} + b ${f2(hb)}, width ${f2(w)}`, label: `undergrowth strip x ${xa}–${xb} m`,
      geom: { poly: [[xa, at[0]], [xb, bt[0]], [xb, bt[1]], [xa, at[1]]], y0: 0, y1: .06 } });
  }
  return out;
}
setInterval(() => { const el = document.getElementById('sTime'); if (!el || S.phase === 'done') return; const s = Math.floor((performance.now() - S.game.start) / 1000); el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 500);

/* scenario loading -------------------------------------------------------- */
function loadScenario(sc) {
  S.scen = sc; S.pieces = []; S.ents = new Map(); S.lines = []; S.items = []; S.sel.clear(); S.takenOrder = []; S.nid = 1; S.squared = false; S.condShown = false; { const cb = document.getElementById('condBox'); if (cb) cb.hidden = true; }
  S.game.mistakes = []; S.game.att = 0; S.game.ok = 0; S.game.streak = 0;
  // entities → pieces (one piece each)
  (sc.entities || []).forEach(e => {
    const en = Object.assign({}, e);
    en.girthMid = e.range ? (e.range[0] + e.range[1]) / 2 : e.girth;
    if (e.type !== 'hedge') en.stage = stageOf(e.range ? e.range[1] : e.girth);
    if (e.type === 'hedge') en.len = r2(e.path.reduce((s, p, i) => i ? s + Math.hypot(p[0] - e.path[i - 1][0], p[1] - e.path[i - 1][1]) : 0, 0));
    S.ents.set(e.id, en);
    const f = e.type === 'hedge' ? { nature: e.nature || 'hibiscus', height: e.height } : { stage: en.stage, fill: e.fill === false ? '' : 'yes' };
    S.pieces.push({ id: 'P' + e.id, tag: e.id, type: e.type, f, t: 1, dims: e.type === 'hedge' ? [en.len] : [1], ent: e.id, label: e.type === 'hedge' ? `${e.height}mm high, ${f2(en.len)} m` : `${e.type} ${e.range ? e.range.join('–') : e.girth}mm` });
  });
  (sc.pieces || []).forEach((p, i) => S.pieces.push(Object.assign({ id: 'Q' + i, t: 1 }, p)));
  if (sc.clearAuto) autoStrips(sc.outline).forEach((p, i) => S.pieces.push(Object.assign({ id: 'C' + i }, p)));
  S.pieces.forEach(p => { p.taken = false; if (p.type === 'tree' || p.type === 'stump') { p.f.fill = p.f.fill ? 'yes' : ''; } });
  clearScene(); buildSite(); buildEntities(); buildPieceMeshes(); initTools();
  $('#shelf').innerHTML = '';
  $('#jobLine').textContent = `${sc.job} · ${sc.drawingNo || ''} ${sc.scale ? '· ' + sc.scale : ''}`;
  S.phases = computePhases(); setPhase(S.phases[0]);
  refreshStats(); fitCamera(false); resize();
}

/* =====================================================================
   START
   ===================================================================== */
/* loading screen: a little ASCII cloud, then the lab fades in */
const CLOUD = ['        .--~~--.\n     .-(        )-.\n    (    QSflix    )\n     `-(________)-\'\n', ["      '  .  '  .", "      .  '  .  '", "       '  '  .  ."]];
function loader() {
  if (document.getElementById('qsLoad')) return;
  const d = document.createElement('div'); d.id = 'qsLoad'; d.innerHTML = '<pre aria-hidden="true"></pre><p>Loading the site…</p>';
  document.body.appendChild(d); document.body.classList.add('boot'); setTimeout(() => document.body.classList.remove('boot'), 3400);
  const pre = d.querySelector('pre'); let n = 0;
  const tick = () => { const k = n % 12, pad = ' '.repeat(Math.abs(3 - (n % 6))); pre.textContent = CLOUD[0].split('\n').map(l => pad + l).join('\n') + pad + CLOUD[1][n % 3] + '\n\n   [' + '#'.repeat(k + 1) + '.'.repeat(11 - k) + ']'; n++; };
  tick(); const iv = setInterval(tick, 110);
  setTimeout(() => { d.classList.add('out'); document.body.classList.add('ready'); setTimeout(() => { clearInterval(iv); d.remove(); }, 700); }, 1500);
}
export function startLab(cfg) {
  loader();
  S.cfg = cfg; S.lab = cfg.lab; S.opts.count = cfg.lab === 'sc';
  S.sandbox = /[?&]mode=sandbox\b/.test(location.search);
  if (S.sandbox) { Object.assign(S.opts, { count: false, sort: false, method: false }); document.body.classList.add('sandbox'); }
  try { S.game.best = +(localStorage.getItem('qsflix-lab-streak') || 0); } catch (e) {}
  initScene();
  const vs = $('#version');
  vs.innerHTML = cfg.scenarios.map((s, i) => `<option value="${i}">${esc(s.title)}${s.difficulty ? ' · ' + esc(s.difficulty) : ''}</option>`).join('') + (cfg.generate ? '<option value="gen">Random layout</option>' : '');
  const pick = v => { const sc = v === 'gen' ? cfg.generate(Math.floor(Math.random() * 1e6)) : cfg.scenarios[+v]; loadScenario(sc); };
  vs.addEventListener('change', () => pick(vs.value));
  $('#genB') && $('#genB').addEventListener('click', () => { vs.value = 'gen'; pick('gen'); });
  // canvas interaction
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; closePop(); });
  canvas.addEventListener('pointermove', e => { if (e.buttons) return; const p = pickAt(e); setHover(p && p.pids === undefined ? p : null); });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; } down = null;
    const p = pickAt(e); if (!p) return;
    if (S.phase === 'count') { openCountPop(p, e); return; }
    takeOff(p);
  });
  canvas.addEventListener('pointerleave', () => setHover(null));
  // view buttons
  $('#planB').addEventListener('click', () => { W.setWalk(false); planView = !planView; controls.maxPolarAngle = planView ? .001 : Math.PI * .49; controls.minPolarAngle = 0; fitCamera(); syncViewBtns(); });
  $('#fitB').addEventListener('click', () => { W.setWalk(false); fitCamera(); });
  $('#lblB').addEventListener('click', e => { labelMode = { all: 'hover', hover: 'off', off: 'all' }[labelMode]; e.currentTarget.textContent = 'Labels: ' + { all: 'All', hover: 'Hover', off: 'Off' }[labelMode]; });
  const xb = $('#xrayB'); if (xb) xb.addEventListener('click', () => { xray = !xray; xb.classList.toggle('on', xray); W.setXray(xray); });
  const sb = $('#secB'); if (sb) sb.addEventListener('click', () => { section = !section; sb.classList.toggle('on', section); renderer.clippingPlanes = section ? [secPlane] : []; W.setSection(section); });
  $('#speed').addEventListener('change', e => SPEED = +e.target.value);
  $('#demoB').addEventListener('click', quickDemo);
  $('#resetB').addEventListener('click', () => pick(vs.value));
  $('#nextB').addEventListener('click', () => {
    if (S.phase === 'count') { const left = countable().filter(e => !e.counted).length; if (left) toast(`${left} still to count.`); else nextPhase(); }
    else if (S.phase === 'dig') { if (S.questAct === 'take') applyNext(); else if (S.questAct === 'tool' && S.questTool) setTool(S.questTool); else checkDig(); }
    else if (S.phase === 'sort') { if (sortSlips.every(s => s.done)) nextPhase(); else toast('Sort every slip first.'); }
    else if (S.phase === 'order') checkOrder();
    else if (S.phase === 'square') { const left = S.lines.filter(l => !l.ok).length; toast(left ? `${left} squaring${left > 1 ? 's' : ''} still to do.` : 'All squared.'); }
    else if (S.phase === 'query') { if (S.qa.every(q => q.done)) finalCard(); else toast('Answer every query first.'); }
    else pick(vs.value);
  });
  // options
  $('#optCount') && $('#optCount').addEventListener('change', e => { S.opts.count = e.target.checked; if (S.phase === 'count' && !S.opts.count) { S.phases = computePhases(); setPhase('dig'); } else { S.phases = computePhases(); refreshSteps(); } });
  $('#optSort').addEventListener('change', e => { S.opts.sort = e.target.checked; S.phases = computePhases(); refreshSteps(); });
  // tool hotbar, method card and the method-check option
  const stage = $('.stagecol');
  const hb = document.createElement('div'); hb.className = 'hotbar'; hb.id = 'hotbar'; hb.setAttribute('role', 'toolbar'); hb.setAttribute('aria-label', 'Tools, number keys'); stage.appendChild(hb);
  const tc = document.createElement('div'); tc.className = 'toolcard'; tc.id = 'toolCard'; stage.appendChild(tc);
  hb.addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
  tc.addEventListener('click', e => { if (e.target.closest('[data-x]')) { S.opts.card = false; renderToolCard(); } });
  const sp = $('#setPop');
  if (sp) {
    const lb = document.createElement('label'); lb.className = 'chk'; lb.innerHTML = '<input type="checkbox" id="optMethod" checked> Method check: wrong tool = miss';
    const ref = sp.querySelector('#optCount, #optSort'); sp.insertBefore(lb, ref ? ref.closest('label') : null);
    lb.querySelector('input').addEventListener('change', e => { S.opts.method = e.target.checked; });
    lb.querySelector('input').checked = S.opts.method; const oc = $('#optCount'); if (oc) oc.checked = S.opts.count;
    const lc = document.createElement('label'); lc.className = 'chk'; lc.innerHTML = '<input type="checkbox" id="optCard" checked> Show the method card';
    sp.insertBefore(lc, lb.nextSibling); lc.querySelector('input').addEventListener('change', e => { S.opts.card = e.target.checked; renderToolCard(); });
    const lg = document.createElement('label'); lg.className = 'chk'; lg.innerHTML = '<input type="checkbox" id="optGuide" checked> Show where to dig (highlights)';
    sp.insertBefore(lg, lc.nextSibling); lg.querySelector('input').addEventListener('change', e => { S.opts.guide = e.target.checked; guide(); });
  }
  const trayEl = $('.tray');
  if (trayEl) new ResizeObserver(() => stage.style.setProperty('--trayH', trayEl.offsetHeight + 'px')).observe(trayEl);
  const pm = document.createElement('div'); pm.className = 'planmap'; pm.id = 'planMap';
  pm.innerHTML = '<div class="pm-h"><b>Layout plan</b><span class="pm-t"></span><button class="pm-z" aria-label="Enlarge the plan" title="Enlarge">⤢</button><button class="pm-x" aria-label="Hide the plan" title="Hide">×</button></div><div class="pm-svg"></div><div class="pm-k"><i></i>tool in hand <i class="n"></i>next <i class="d"></i>taken off · click a piece to take it off</div>';
  stage.appendChild(pm);
  const railEl = $('.rail');
  const mb = document.createElement('button'); mb.className = 'ico on'; mb.id = 'mapB'; mb.title = 'Show the layout plan'; mb.textContent = 'Layout plan';
  const wide = () => !matchMedia('(max-width:900px)').matches;
  const showMap = v => { pm.hidden = !v; mb.classList.toggle('on', v); if (!v && document.body.dataset.lt === 'map') setLT('task'); };
  mb.addEventListener('click', () => { if (wide()) { const on = document.body.dataset.lt === 'map' && !pm.hidden; showMap(!on); if (!on) { document.body.classList.remove('q-hide'); setLT('map'); } } else showMap(pm.hidden); }); if (railEl) { railEl.appendChild(mb); new ResizeObserver(() => stage.style.setProperty('--railH', railEl.offsetHeight + 'px')).observe(railEl); }
  // big screens: dock the floating panels into a left and a right column so they never sit on top of each other
  // (on phones the docks use display:contents, so every panel keeps its own phone position)
  {
    const dL = document.createElement('div'), dR = document.createElement('div'); dL.className = 'dock dockL'; dR.className = 'dock dockR';
    stage.append(dL, dR);
    const cb = document.createElement('div'); cb.className = 'condbox'; cb.id = 'condBox'; cb.hidden = true;
    cb.addEventListener('click', e => { const b = e.target.closest('[data-cond]'); if (b) { b.disabled = true; condTake(b.dataset.cond); } });
    [$('.quest'), cb, tc, $('#legendBox')].forEach(e => { if (e) dL.appendChild(e); });
    // hide / show the task panel (left), remembered on this device
    const qt = document.createElement('button'); qt.className = 'qtog'; qt.id = 'qTog';
    const syncQ = () => { const h = document.body.classList.contains('q-hide'); qt.innerHTML = h ? '<span>▶</span> Task' : '◀'; qt.title = h ? 'Show the task panel' : 'Hide the task panel'; qt.setAttribute('aria-expanded', String(!h)); };
    qt.addEventListener('click', () => { const h = document.body.classList.toggle('q-hide'); try { localStorage.setItem('qsflix-qhide', h ? '1' : '0'); } catch (e) {} syncQ(); });
    try { if (localStorage.getItem('qsflix-qhide') === '1') document.body.classList.add('q-hide'); } catch (e) {}
    stage.appendChild(qt); syncQ();
    const db = document.createElement('div'); db.className = 'detbox'; db.id = 'detBox'; db.hidden = true;
    db.addEventListener('click', e => {
      if (e.target.closest('.det-x')) { detOff = true; db.hidden = true; return; }
      const b = e.target.closest('[data-tp]'); if (b) { const p = pieceById(b.dataset.tp); if (p) { flyTo(p); setHover(p); setTimeout(() => setHover(null), 2500); } }
    }); new MutationObserver(syncQ).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    [railEl, db].forEach(e => { if (e) dR.appendChild(e); });
    { // the view menu stays folded behind one small button until it is wanted (big screens); remembered on this device
      const rt = document.createElement('button'); rt.className = 'ico rail-t'; rt.id = 'railT';
      const sync = () => { const o = document.body.classList.contains('rail-open'); rt.innerHTML = o ? '✕ Close' : '👁 View ▾'; rt.title = o ? 'Hide the view menu' : 'View menu: mood, plan view, fit, labels, X-ray, section, layout plan, walk'; rt.setAttribute('aria-expanded', String(o)); };
      let o = false; try { o = localStorage.getItem('qsflix-rail') === '1'; } catch (e) {}
      document.body.classList.toggle('rail-open', o); sync();
      rt.addEventListener('click', () => { const v = document.body.classList.toggle('rail-open'); try { localStorage.setItem('qsflix-rail', v ? '1' : '0'); } catch (e) {} sync(); });
      dR.prepend(rt);
    }
    const lt = document.createElement('div'); lt.className = 'ltabs'; lt.innerHTML = '<button data-lt="task" class="on" title="Your task and tools">📋 Task</button><button data-lt="why" title="Explanation of the card you clicked">💡 Explain</button><button data-lt="map" title="Layout plan">🗺 Plan</button>';
    lt.addEventListener('click', e => { const b = e.target.closest('[data-lt]'); if (!b) return; if (b.dataset.lt === 'map') { showMap(true); setLT('map'); } else { if (document.body.dataset.lt === 'map') showMap(false); setLT(b.dataset.lt); } });
    const hint = document.createElement('div'); hint.className = 'lt-hint'; hint.innerHTML = '<b>💡 Nothing picked yet.</b><p>Click a <b>piece card</b>, or 👁 on a line of the dimension paper. This panel then shows where its numbers come from on the drawing, what is added and what is deducted. Related cards light up: <span class="b">blue = Add</span>, <span class="r">red = Ddt.</span></p>';
    dL.prepend(lt); dL.append(hint, pm); showMap(true); setLT('task');
    new ResizeObserver(() => stage.style.setProperty('--hbH', hb.offsetHeight + 'px')).observe(hb);
  }
  // enlarge = a proper window on top of everything (moved to <body> so nothing can sit over it); Esc closes it
  const setBig = v => { const tp = document.querySelector('.pm-tip'); if (tp) tp.hidden = true; pm.classList.toggle('big', v); (v ? document.body : (document.querySelector('.dockL') || stage)).appendChild(pm); pm.querySelector('.pm-z').textContent = v ? '⤡' : '⤢'; };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pm.classList.contains('big')) setBig(false); });
  // hover (or touch) a shape: a label says what it is, and the piece lights up on the site
  const tip = document.createElement('div'); tip.className = 'pm-tip'; tip.hidden = true; document.body.appendChild(tip);
  pm.addEventListener('pointermove', e => {
    const g = e.target.closest('[data-tp]'), p = g && pieceById(g.dataset.tp);
    if (!p) { tip.hidden = true; if (pm._hv) { pm._hv = null; setHover(null); } return; }
    if (pm._hv !== p) { pm._hv = p; setHover(p); const R = LIB[p.type]; tip.innerHTML = `<b>${p.ddt ? 'Ddt. ' : ''}${esc(p.tag)}</b> · ${esc(R.heading)}<small>${p.dims && p.dims.length ? esc(tPart(p.t).l) + '/ ' + p.dims.map(f2).join(' × ') + ' · ' : ''}${R.unit}${p.taken ? ' · ✓ taken off' : ''}</small>`; }
    tip.hidden = false; tip.style.left = Math.min(innerWidth - 240, e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 16) + 'px';
  });
  pm.addEventListener('pointerleave', () => { tip.hidden = true; pm._hv = null; setHover(null); });
  { const st = $('.stats'); if (st) { st.title = 'Click to show bigger'; st.addEventListener('click', () => st.classList.toggle('big')); } }
  pm.addEventListener('click', e => {
    if (e.target.closest('.pm-x')) { setBig(false); showMap(false); return; }
    if (e.target.closest('.pm-z')) { setBig(!pm.classList.contains('big')); return; }
    const g = e.target.closest('[data-tp]'); if (!g) return; const p = pieceById(g.dataset.tp); if (!p) return;
    flyTo(p); if (!p.taken && S.phase === 'dig') takeOff(p);
  });
  if (matchMedia('(max-width:900px)').matches) showMap(false);
  if (S.sandbox) {                        // sandbox controls inside the task card
    const sbx = document.createElement('div'); sbx.className = 'sb-row';
    sbx.innerHTML = '<b>Sandbox tools</b><button class="bev" data-sb="all">⚡ Dig &amp; build everything</button><button class="bev" data-sb="merge">🔗 Auto-merge the paper</button><button class="bev" data-sb="reset">↺ Fresh site</button>' + (cfg.generate ? '<button class="bev" data-sb="gen">🎲 New random site</button>' : '');
    const q = $('.quest'); if (q) q.appendChild(sbx);
    sbx.addEventListener('click', async e => {
      const b = e.target.closest('[data-sb]'); if (!b || b.disabled) return; const k = b.dataset.sb;
      if (k === 'all') { b.disabled = true; for (const p of S.pieces.filter(x => !x.taken).sort((a, c) => LIB[a.type].order - LIB[c.type].order)) { const tl = toolFor(p.type); if (tl) setTool(tl.id, true); await takeOff(p, { quiet: true }); await wait(160); } b.disabled = false; }
      if (k === 'merge') { await autoMerge(); renderAll(); }
      if (k === 'reset') pick(vs.value);
      if (k === 'gen') { vs.value = 'gen'; pick('gen'); }
    });
  }
  // preview bar, finished project panel, View project buttons
  {
    const st = $('.stagecol');
    st.insertAdjacentHTML('beforeend', `<div class="pv-bar" id="pvBar" hidden><span class="pv-dot"></span><span class="pv-t"><b></b><small></small></span><button class="bev pv-more" data-pvx="more" aria-expanded="false" title="Show or hide the explanation">💡 Explain</button><button class="bev pv-back" data-pvx="paper">📜 Paper</button><button class="bev" data-pvx="x" aria-label="Clear highlight">✕</button><div class="pv-why" hidden></div></div>
      <div class="projbox" id="projBox" hidden><div class="pj-h"><span>🏗 Finished project</span><button class="bev" data-pjx aria-label="Back to the game">← Back</button></div><p class="pj-t"></p><p class="pj-k">Tap an item to see exactly what it measures. <i class="a"></i> measured <i class="d"></i> deducted</p><div id="projList"></div></div>`);
    $('#pvBar').addEventListener('click', e => { const b = e.target.closest('[data-pvx]'); if (!b) return; if (b.dataset.pvx === 'more') { const o = $('#pvBar').classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); b.classList.toggle('on', o); return; } clearPreview(); if (b.dataset.pvx === 'paper') { const t = $('.mtabs button[data-tab="paper"]'); if (t) t.click(); } });
    $('#projBox').addEventListener('click', e => { if (e.target.closest('[data-pjx]')) { document.body.classList.remove('pj-open'); $('#projBox').hidden = true; clearPreview(); fitCamera(); return; } if (e.target.closest('[data-pjl]')) { $('#projBox').classList.remove('mini'); return; } const r = e.target.closest('[data-pi]'); if (r) { previewItem(S.items.find(i => i.id === r.dataset.pi)); if (matchMedia('(max-width:900px)').matches) { $('#projBox').classList.add('mini'); r.scrollIntoView({ inline: 'center', block: 'nearest' }); } } });
    const qb = document.createElement('button'); qb.className = 'bev pj-b'; qb.hidden = true; qb.textContent = '🏗 View finished project'; $('#nextB').after(qb);
    const vs2 = $('.viewseg'); if (vs2) { const pb = document.createElement('button'); pb.className = 'bev pj-b pj-top'; pb.hidden = true; pb.textContent = '🏗 View finished project'; vs2.before(pb); }
    document.querySelectorAll('.pj-b').forEach(b => b.addEventListener('click', viewProject));
    // the picture guide to merging, any time
    const vsg = $('.viewseg'); if (vsg) { const g = document.createElement('button'); g.className = 'bev mg-b'; g.innerHTML = '🎬 How merging works'; g.onclick = () => (sfx('open'), mergeGuide)({ lab: S.lab }); vsg.appendChild(g); }
    const qs = $('.q-sub'); if (qs) { const g = document.createElement('button'); g.className = 'bev'; g.innerHTML = '🎬 Merging'; g.title = 'How merging works (picture guide)'; g.onclick = () => (sfx('open'), mergeGuide)({ lab: S.lab }); qs.appendChild(g); }
    { // the paper panel's two big tabs and its merge helpers become one slim icon rail on the right edge
      const side = $('.side'), tabs = $('.side-tabs');
      if (side && tabs && !$('.srail')) {
        const rail = document.createElement('nav'); rail.className = 'srail'; rail.setAttribute('aria-label', 'Paper panel');
        tabs.before(rail); rail.appendChild(tabs);
        const ic = (el, i, l, t) => { if (!el) return; const keep = el.querySelector('b'); el.innerHTML = `<span class="st-i" aria-hidden="true">${i}</span><span class="st-l">${l}</span>`; if (keep) el.appendChild(keep); el.title = t; el.setAttribute('aria-label', t); };
        ic(tabs.querySelector('[data-st="paper"]'), '📜', 'Paper', 'Dimension paper');
        ic(tabs.querySelector('[data-st="cards"]'), '🃏', 'Cards', 'Piece cards');
        const g = document.createElement('div'); g.className = 'st-grp'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Paper view');
        const mg = $('.viewseg .mg-b');
        ic($('#vBefore'), '≡', 'Before', 'Before merging: every line as it was taken off');
        ic($('#vAfter'), '⇊', 'Merged', 'After merging');
        ic(mg, '🎬', 'Guide', 'How merging works (picture guide)');
        [$('#vBefore'), $('#vAfter'), mg].forEach(el => { if (el) g.appendChild(el); });
        rail.appendChild(g);
        side.dataset.st = 'paper';
        tabs.addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) side.dataset.st = b.dataset.st; });
      }
    }
    { // the big next-step button leaves the task card and sits in the middle of the site, beside the tools, with ◀ Back
      const nb = $('#nextB'), hbx = $('#hotbar'), stg = $('.stagecol');
      if (nb && hbx && stg && !$('#stepBar')) {
        const row = document.createElement('div'); row.className = 'botrow'; row.id = 'botRow';
        hbx.before(row); row.appendChild(hbx);
        const sb = document.createElement('div'); sb.className = 'stepbar'; sb.id = 'stepBar';
        sb.innerHTML = `<div class="stp-rev" id="stpRev" hidden></div>
          <div class="stp-hint" id="stpHint" hidden><b>👇 This button is your next step.</b> Press it, or click the glowing piece on the site yourself. <b>◀</b> shows the steps you have already done, so you never miss one.<button class="bev" data-hint="ok">Got it</button></div>
          <div class="stp-cap" id="stpCap"></div><div class="stp-row"><button class="bev stp-back" id="stpBack" aria-label="Look at the step before" title="Look at the step before (look only, nothing is undone)">◀</button></div>`;
        sb.querySelector('.stp-row').appendChild(nb);
        row.appendChild(sb);
        $('#stpBack').addEventListener('click', () => { sfx('click'); revShow(revAt == null ? S.takenOrder.length - 1 : Math.max(0, revAt - 1)); });
        sb.addEventListener('click', e => {
          const r = e.target.closest('[data-rv]'); if (r) { const k = r.dataset.rv; if (k === 'x') revShow(null); else if (k === 'older') revShow(revAt - 1); else revShow(revAt + 1 < S.takenOrder.length ? revAt + 1 : null); return; }
          if (e.target.closest('[data-hint]')) stepHint(false, true);
        });
        nb.addEventListener('click', () => { if (revAt != null) revShow(null); stepHint(false, true); }, true);
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && revAt != null) revShow(null); });
        new ResizeObserver(() => stg.style.setProperty('--botH', row.offsetHeight + 'px')).observe(row);
        stepSync();
      }
    }
    $('#projBox .pj-h').insertAdjacentHTML('beforeend', '<button class="bev pj-list" data-pjl aria-label="Show the full list">☰ List</button>');
  }
  // paper interaction
  const paper = $('#paper');
  paper.addEventListener('click', e => {
    if (paper._drag) { paper._drag = false; return; }
    const info = e.target.closest('[data-info]'); if (info) { infoDrawer(S.items.find(i => i.id === info.dataset.info)); return; }
    const pv = e.target.closest('[data-pv], .item .hdg'); if (pv && S.view !== 'before') { const it = S.items.find(i => i.id === (pv.dataset.pv || pv.closest('.item').dataset.i)); previewItem(it); return; }
    if (e.target.closest('input')) return;
    const ln = e.target.closest('.ln[data-l]'); if (!ln || S.view === 'before') return;
    const id = ln.dataset.l; if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id);
    ln.classList.toggle('sel', S.sel.has(id)); ln.setAttribute('aria-pressed', S.sel.has(id)); refreshTools();
    const p = pieceById(lineById(id).pids[0]); setHover(p); clearTimeout(paper._h); paper._h = setTimeout(() => setHover(null), 1600);
  });
  paper.addEventListener('keydown', e => {
    if (e.target.matches('input[data-sq]') && e.key === 'Enter') { e.preventDefault(); checkSq(e.target); return; }
    const ln = e.target.closest('.ln[data-l]'); if (ln && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ln.click(); }
  });
  paper.addEventListener('change', e => { if (e.target.matches('input[data-sq]')) checkSq(e.target); });
  // drag a line onto another line to merge them (mouse: drag; touch: hold, then drag)
  let dg = null;
  const lnAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest('#paper .ln[data-l]'); };
  paper.addEventListener('pointerover', e => { const ln = e.target.closest('.ln[data-l]'); if (ln && e.pointerType === 'mouse' && ln !== paper._hov && !dg) { paper._hov = ln; sfx('hover'); } });
  const startDrag = () => {
    if (!dg || dg.on || !lineById(dg.id)) return;
    const l = lineById(dg.id), it = itemOfLine(dg.id); dg.on = true; dg.el.classList.add('dragsrc'); sfx('pick'); if (navigator.vibrate) navigator.vibrate(12);
    const gh = document.createElement('div'); gh.className = 'dragghost'; gh.innerHTML = `<b>${partsHtml(l)}</b> ${l.dims.map(f2).join(' × ')}<small>${esc(LIB[it.type].heading)} · drop on a matching line</small>`;
    gh.style.left = dg.x + 14 + 'px'; gh.style.top = dg.y + 14 + 'px'; document.body.appendChild(gh); dg.gh = gh;
  };
  paper.addEventListener('pointerdown', e => {
    const ln = e.target.closest('.ln[data-l]'); if (!ln || e.target.closest('input') || S.phase !== 'dig' || S.view === 'before' || e.button > 0) return;
    dg = { id: ln.dataset.l, el: ln, x: e.clientX, y: e.clientY, on: false, tgt: null, touch: e.pointerType !== 'mouse' };
    if (dg.touch) dg.timer = setTimeout(startDrag, 280);
  });
  paper.addEventListener('touchmove', e => { if (dg && dg.on) e.preventDefault(); }, { passive: false });
  addEventListener('pointermove', e => {
    if (!dg) return;
    const d = Math.hypot(e.clientX - dg.x, e.clientY - dg.y);
    if (!dg.on) { if (dg.touch) { if (d > 10) { clearTimeout(dg.timer); dg = null; } return; } if (d < 6) return; startDrag(); if (!dg || !dg.on) return; }
    dg.gh.style.left = e.clientX + 14 + 'px'; dg.gh.style.top = e.clientY + 14 + 'px';
    const t = lnAt(e.clientX, e.clientY), tgt = t && t.dataset.l !== dg.id ? t : null;
    if (tgt !== dg.tgt) {
      if (dg.tgt) dg.tgt.classList.remove('drop-ok', 'drop-no'); dg.tgt = tgt;
      if (tgt) { const ok = itemOfLine(tgt.dataset.l).key === itemOfLine(dg.id).key; tgt.classList.add(ok ? 'drop-ok' : 'drop-no'); sfx(ok ? 'hover' : 'tool'); }
    }
  });
  const endDrag = async ok => {
    if (!dg) return; const d = dg; dg = null; clearTimeout(d.timer);
    if (!d.on) return;
    paper._drag = true; setTimeout(() => { paper._drag = false; }, 60);
    if (d.gh) d.gh.remove(); d.el.classList.remove('dragsrc'); if (d.tgt) d.tgt.classList.remove('drop-ok', 'drop-no');
    if (!ok || !d.tgt) { sfx('drop'); return; }
    S.sel = new Set(S.sel.has(d.id) ? [...S.sel, d.tgt.dataset.l] : [d.id, d.tgt.dataset.l]);
    await mergeSelected(); renderPaper(); refreshTools();
  };
  addEventListener('pointerup', () => endDrag(true)); addEventListener('pointercancel', () => endDrag(false));
  $('#mergeB').addEventListener('click', () => mergeSelected());
  $('#wasteB').addEventListener('click', () => mergeWaste());
  $('#splitB').addEventListener('click', splitSelected);
  $('#dotB').addEventListener('click', toggleDotted);
  $('#vAfter').addEventListener('click', () => { S.view = 'after'; syncViewBtns(); renderPaper(); });
  $('#vBefore').addEventListener('click', () => { S.view = 'before'; S.sel.clear(); syncViewBtns(); renderPaper(); });
  { // hover any number on the dimension paper: a tip says what it is and where it comes from on the drawing; the piece lights up on site
    const tip = document.createElement('div'); tip.className = 'pm-tip num-tip'; tip.hidden = true; document.body.appendChild(tip);
    const eq = (t, v) => Math.abs(+t / 1000 - v) < .006 || (t.includes('.') && Math.abs(+t - v) < .006), nums = x => String(x || '').match(/\d+(?:\.\d+)?/g) || [];
    const segs = q => String(q.wnote || '').split(/;| · /).map(x => x.trim()).filter(Boolean), order = p => [p].concat(S.pieces.filter(q => q !== p && q.tag === p.tag), S.pieces.filter(q => q !== p && q.tag !== p.tag));
    const src = (p, v) => {          // best first: a working that ends in this figure, the girth note, any working or label that mentions it
      const qs = order(p); let r;
      for (const q of qs) { r = segs(q).find(sg => { const n = nums(sg); return n.length && eq(n[n.length - 1], v); }); if (r) return 'from the drawing: ' + r; }
      const g = Object.values(S.scen.girth || {}).map(x => x.note).find(n => { const m = nums(n); return m.length && eq(m[m.length - 1], v); }); if (g) return 'centre-line girth. ' + g;
      for (const q of qs.filter(q => q.tag === p.tag)) { r = segs(q).find(sg => !sg.includes('=') && nums(sg).some(n => eq(n, v))); if (r) return 'from the drawing: ' + r; }
      for (const q of qs) if (nums(q.label).some(n => eq(n, v))) return 'from the section drawing: ' + q.label + ' (' + q.tag + ')';
      return '';
    };
    const off = () => { tip.hidden = true; if (tip._p) { tip._p = null; setHover(null); } };
    $('#paper').addEventListener('pointermove', e => {
      const cell = e.target.closest('.ln .a, .ln .bcol, .ln .c'), ln = cell && cell.closest('.ln'), l = ln && lineById(ln.dataset.l);
      if (!l || document.body.classList.contains('exam') || e.target.closest('input')) { off(); return; }
      const ps = l.pids.map(pieceById).filter(Boolean), p0 = ps[0]; if (!p0) { off(); return; }
      const R = LIB[p0.type], unit = R.unit, names = unit === 'm' ? ['length'] : ['length', 'width', unit === 'm³' ? 'depth / thickness' : 'height'], many = ps.length > 1 ? `<small>same for ${ps.length} merged pieces: ${esc(ps.map(q => q.tag).join(', '))}</small>` : '';
      let h = '';
      if (cell.classList.contains('bcol')) {
        const sp = e.target.closest('.bcol span'), i = sp ? [...cell.children].indexOf(sp) : -1; if (i < 0) { off(); return; }
        const v = r2(l.dims[i]), sg = l.waste ? '' : src(p0, v);
        h = `<b>${f2(v)} m · ${names[i] || 'dimension'}</b><small>${sg ? esc(sg) : i === 2 ? 'read from the section drawing and the description (depth or thickness)' : p0.wnote ? 'from the drawing: ' + esc(p0.wnote) : 'taken from the plan dimensions of ' + esc(p0.label || p0.tag)}</small>${many}`;
      } else if (cell.classList.contains('a')) {
        const T = l.parts.map(q => q.l + '/').join(' + '); if (!T) { off(); return; }
        h = `<b>${esc(T)} · timesing</b><small>The dimensions beside it are multiplied by this.${p0.type === 'formwork' && l.parts.some(q => q.v === 2) ? ' 2/ = the external face + the internal face.' : ''}${l.parts.some(q => /14|π/.test(q.l)) ? ' A fraction like this turns a square or a radius into a curved shape.' : ''}${p0.label ? ' ' + esc(p0.label) + '.' : ''}</small>${many}`;
      } else {
        if (unit === 'Item' || S.phase === 'square') { off(); return; }
        h = `<b>= ${l.ddt ? '−' : ''}${f2(Math.abs(lineSq(l)))} ${unit}</b><small>${esc(fracLabel(r2(lineV(l))))} × ${l.dims.map(f2).join(' × ')}${l.ddt ? ' · Ddt.: taken away from the total of this description' : ''}</small>`;
      }
      tip.innerHTML = h; tip.hidden = false; tip.style.left = Math.max(8, Math.min(innerWidth - 250, e.clientX - 250)) + 'px'; tip.style.top = Math.min(innerHeight - 90, e.clientY + 16) + 'px';
      if (tip._p !== p0) { tip._p = p0; setHover(p0); }
    });
    $('#paper').addEventListener('pointerleave', off);
  }
  $('#shelf').addEventListener('click', e => { const c = e.target.closest('.pc'); if (!c) return; const p = pieceById(c.dataset.p); previewPieces([p.id], (p.ddt ? 'Ddt. ' : '') + p.tag + ' · ' + LIB[p.type].heading, `${tPart(p.t).l}/ ${p.dims.map(f2).join(' × ')} = ${LIB[p.type].unit === 'Item' ? 'Item' : f2(Math.abs(pieceSq(p))) + ' ' + LIB[p.type].unit}`, 'pc-' + p.id); const l = S.lines.find(x => x.pids.includes(p.id)); if (l && S.view === 'after' && S.phase === 'dig') { S.sel.add(l.id); renderPaper(); } });
  $('#todoT').addEventListener('click', () => { const u = $('#todoList'); u.hidden = !u.hidden; $('#todoT').setAttribute('aria-expanded', !u.hidden); });
  $('#todoList').addEventListener('click', e => {
    const b = e.target.closest('[data-tp]'); if (b) { const p = pieceById(b.dataset.tp); flyTo(p); takeOff(p); return; }
    const c = e.target.closest('[data-ce]'); if (c) { const en = S.ents.get(c.dataset.ce); flyTo(S.pieces.find(p => p.ent === en.id)); const r = c.getBoundingClientRect(); openCountPop(en, { clientX: r.left - 260, clientY: r.top - 40 }); }
  });
  $('#rpanel').addEventListener('click', e => {
    const s = e.target.closest('[data-s]'); if (s) { pickedSlip = pickedSlip === s.dataset.s ? null : s.dataset.s; renderSort(); return; }
    const b = e.target.closest('[data-bin]'); if (b) { if (!pickedSlip) toast('Pick a slip first.'); else dropSort(pickedSlip, b.dataset.bin); return; }
    const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-dn]');
    if (up || dn) { const id = (up || dn).dataset[up ? 'up' : 'dn'], k = orderIds.indexOf(id), to = k + (up ? -1 : 1); if (to < 0 || to >= orderIds.length) return; orderIds.splice(k, 1); orderIds.splice(to, 0, id); renderOrder(); const btn = document.querySelector(`[data-${up ? 'up' : 'dn'}="${id}"]`); if (btn) btn.focus(); return; }
    const q = e.target.closest('[data-q]'); if (q) answerQ(+q.dataset.q, q.dataset.a);
  });
  $('#rpanel').addEventListener('keydown', e => { const s = e.target.closest('[data-s]'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); s.click(); } });
  $('#mGo').addEventListener('click', closeModal);
  $('#modal').addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  window.addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    if (e.key === 'm' || e.key === 'M') { if (!$('#mergeB').disabled) mergeSelected(); }
    if ((e.key === 'p' || e.key === 'P') && !W.walking()) $('#planB').click();
    if (/^[0-9]$/.test(e.key) && S.phase === 'dig') { const t = toolList[(+e.key + 9) % 10]; if (t) { setTool(t.id); e.preventDefault(); } }
    if (e.key === 'Enter' && S.phase === 'dig' && !e.target.closest('button,a,[role=button],.ln,.lv-card')) { e.preventDefault(); applyNext(); }
    if (e.key === 'Escape') { closePop(); S.sel.clear(); renderPaper(); }
  });
  // mobile tabs
  document.querySelectorAll('.mtabs button').forEach(b => b.addEventListener('click', () => { $('.lab').dataset.tab = b.dataset.tab; document.querySelectorAll('.mtabs button').forEach(x => x.classList.toggle('on', x === b)); setTimeout(() => { resize(); }, 30); }));
  new ResizeObserver(() => resize()).observe($('.stagecol'));
  ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.target !== canvas) e.preventDefault(); }, { passive: false });
  if (matchMedia('(max-width:900px)').matches) { $('#todoList').hidden = true; $('#todoT').setAttribute('aria-expanded', 'false'); }
  // go
  pick('0');
  let lf = 0;
  const stageEl = $('.stagecol');
  renderer.setAnimationLoop(now => {
    if (document.hidden || !stageEl.offsetWidth) return;      // Paper tab or background: no 3D work
    runTweens(now); if (!W.walking()) controls.update();
    if (camera.position.y < .3 && !W.walking()) camera.position.y = .3;
    W.frame(now);
    // collapse dotted timesing after the merge animation
    renderer.render(scene, camera); W.after();
    if (++lf % (S.phone ? 3 : 2) === 0) updateLabels();
  });
}
export { S, takeOff, mergeSelected, mergeWaste, splitSelected, LIB as library };
