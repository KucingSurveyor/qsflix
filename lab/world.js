/* QSflix 3D labs — world layer.
   engine.js does the measuring; this file makes the site look and behave like a real one:
   · sky, grass field, site fence and trees around the boundary
   · soil with real holes: a shader cuts every dug piece out of the ground with its exact shape,
     so stripping, reduce level and trenches leave open excavations (deductions put ground back)
   · rock at the bottom of trenches, ground water that seeps in until it is pumped out
   · concrete pours, brick courses rise, hardcore tips in; excavator, tipper truck, mixer
   · particles, sound effects (mute button), walk mode (V), movable section cut, x-ray ghosts */
import * as THREE from 'three';

const TAU = Math.PI * 2, MAXV = 48;
const LAYER = { topsoil: 0, rl: 1, trench: 2 };
const GHOST = { topsoil: 0x6b4a2b, tsdep: 0x6b4a2b, rl: 0x9c7a52, trench: 0xd09a5a, rock: 0xa3a8ae, water: 0x4aa3ff, blinding: 0x9aa0a6, fdn: 0xd0d3d7, formwork: 0xe0bd70, bwk: 0xd0683f, dpc: 0x555555, hardcore: 0xb5ab95, dpm: 0x4a8fff, bed: 0xe8eaec, handpack: 0xb5ab95, clear: 0x9c7a52 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lam = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r1, r2, h, n, m) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m);
const v4s = () => Array.from({ length: MAXV }, () => new THREE.Vector4());
const rndOf = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const emit = (t, v) => { try { dispatchEvent(new CustomEvent('qs', { detail: { t, v } })); } catch (e) { /* old browser */ } };

/* ---------- sound: a tiny synth, no audio files ---------- */
let AC = null, OUT = null, NZ = null, ECHO = null, AMB = null, muted = false;
const lastSfx = {};
try { muted = localStorage.getItem('qsflix-lab-mute') === '1'; } catch (e) { /* private mode */ }
function audio() {
  if (AC === false) return null;
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      OUT = AC.createGain(); OUT.gain.value = .25; OUT.connect(AC.destination);
      // a soft echo for bells and chimes: makes the cute sounds feel "cosy" instead of dry
      ECHO = AC.createGain(); ECHO.gain.value = .22; const dl = AC.createDelay(1), fb = AC.createGain(), lp = AC.createBiquadFilter();
      dl.delayTime.value = .17; fb.gain.value = .28; lp.type = 'lowpass'; lp.frequency.value = 2600;
      ECHO.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(OUT);
      AMB = AC.createGain(); AMB.gain.value = .0001; AMB.connect(OUT); setTimeout(() => rainSound(rainLvl), 0);
      NZ = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NZ.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { AC = false; return null; }
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function env(g, t, peak, a, d) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
function tone(f, type, t, d, peak = .3, f2, wet) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  env(g, t, peak, .01, d); o.connect(g); g.connect(OUT); if (wet && ECHO) g.connect(ECHO); o.start(t); o.stop(t + d + .05);
}
// a soft bell: a sine plus a quiet inharmonic partial, long gentle decay, into the echo
function bell(f, t, d = .5, peak = .16) {
  [[1, peak], [2.76, peak * .22], [5.4, peak * .07]].forEach(([m, p]) => {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * m, t);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d / m ** .3);
    o.connect(g); g.connect(OUT); if (ECHO) g.connect(ECHO); o.start(t); o.stop(t + d + .1);
  });
}
// a bubbly "pop": quick upward pitch sweep, the core of cute UI clicks
function pop(f, t, peak = .2, up = 1.9) { tone(f, 'sine', t, .07, peak, f * up); tone(f * 3, 'sine', t, .02, peak * .25); }
const ST = n => Math.pow(2, n / 12);
function hiss(t, d, peak, type, f, q = 1, f2) {
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NZ; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  env(g, t, peak, .01, d); s.connect(fl); fl.connect(g); g.connect(OUT); s.start(t, Math.random()); s.stop(t + d + .05);
}
const SFX = {
  dig: t => { hiss(t, .35, .6, 'lowpass', 600, 1, 180); tone(75, 'sine', t, .3, .5, 40); },
  saw: t => { tone(150, 'sawtooth', t, .9, .1, 210); hiss(t, .9, .14, 'bandpass', 2600, 2); },
  breaker: t => { for (let i = 0; i < 12; i++) hiss(t + i * .06, .045, .5, 'bandpass', 900, 1.5); },
  pour: t => hiss(t, 1.3, .4, 'lowpass', 1400, .7, 300),
  brick: t => { for (let i = 0; i < 7; i++) tone(1700 + Math.random() * 500, 'square', t + i * .12, .03, .07); },
  pump: t => { tone(85, 'sine', t, 1.6, .35); hiss(t, 1.6, .2, 'lowpass', 380, 1); },
  thud: t => tone(62, 'sine', t, .3, .6, 38),
  thunk: t => { tone(190, 'triangle', t, .12, .3, 90); hiss(t, .08, .25, 'lowpass', 900, 1); },
  gravel: t => { for (let i = 0; i < 9; i++) hiss(t + i * .045, .07, .28, 'bandpass', 2400 + Math.random() * 1800, 1.2); },
  swoosh: t => hiss(t, .5, .3, 'bandpass', 500, .8, 2600),
  trim: t => { for (let i = 0; i < 6; i++) hiss(t + i * .08, .05, .3, 'highpass', 3200, .7); },
  mow: t => { tone(110, 'sawtooth', t, .7, .07); hiss(t, .7, .15, 'bandpass', 1500, 1); },
  engine: t => { tone(55, 'sawtooth', t, 1.2, .12, 80); hiss(t, 1.2, .1, 'lowpass', 300, 1); },
  // coin: two bright notes; the streak raises the pitch a semitone each time (combo feel)
  ok: (t, v = 1) => { const k = ST(Math.min(12, Math.max(0, (v || 1) - 1))); tone(988 * k, 'triangle', t, .07, .2); tone(1319 * k, 'triangle', t + .065, .22, .2, 0, 1); bell(2637 * k, t + .07, .35, .05); },
  bad: t => { tone(230, 'triangle', t, .18, .22, 150); tone(180, 'sine', t + .09, .2, .14, 120); },   // soft "bonk", never harsh
  merge: t => { pop(330, t, .24, 2.2); [784, 988, 1175, 1568].forEach((f, i) => bell(f, t + .06 + i * .055, .6, .12)); },
  hover: t => tone(2600, 'sine', t, .018, .03),
  click: t => pop(520, t, .16),
  tab: t => { pop(600, t, .13); pop(900, t + .05, .11); },
  open: t => { hiss(t, .18, .06, 'bandpass', 900, .8, 2600); bell(1047, t + .08, .5, .09); bell(1568, t + .14, .5, .06); },
  close: t => pop(700, t, .12, .55),
  card: t => { hiss(t, .06, .14, 'bandpass', 3200, 1.5); pop(820, t + .02, .1); },
  tick: t => tone(1800, 'sine', t, .015, .05),
  pick: t => pop(560, t, .17, 1.7),
  drop: t => pop(620, t, .15, .6),
  tool: t => { tone(1400, 'square', t, .02, .035); pop(760, t + .01, .1, 1.4); },
  step: t => hiss(t, .05, .07, 'lowpass', 420, 1),
  level: t => { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, t + i * .1, i === 4 ? 1.4 : .6, .16)); tone(262, 'triangle', t, .6, .1); },
  badge: t => [1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(f, t + i * .06, .7, .1)),
  // ambience, called by the scene every second or so depending on the mood
  horn: t => { tone(392, 'square', t, .14, .07); tone(392, 'square', t + .2, .2, .07); tone(494, 'triangle', t, .14, .08); tone(494, 'triangle', t + .2, .2, .08); },
  splash: t => hiss(t, .25, .2, 'bandpass', 1800, 1, 700),
  cricket: t => { const f = 4200 + Math.random() * 600; for (let i = 0; i < 3; i++) tone(f, 'sine', t + i * .045, .025, .018); },
  bird: t => { const f = 2200 + Math.random() * 900; tone(f, 'sine', t, .09, .03, f * 1.5); tone(f * 1.3, 'sine', t + .12, .07, .025, f); },
};
export function sfx(n, v) {
  if (muted || !SFX[n]) return; const now = performance.now(); if (now - (lastSfx[n] || 0) < 70) return; lastSfx[n] = now;
  const a = audio(); if (!a) return; try { SFX[n](a.currentTime + .02, v); } catch (e) { /* audio not ready */ }
}
// steady rain hiss for the rain mood; level 0..1
let rainSrc = null, rainLvl = 0;
export function rainSound(level) {
  rainLvl = level; const a = AC; if (!a || !AMB) return;   // never starts audio by itself (browsers need a tap first)
  if (level > 0 && !muted && !rainSrc) {
    rainSrc = a.createBufferSource(); rainSrc.buffer = NZ; rainSrc.loop = true;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; rainSrc.connect(f); f.connect(AMB); rainSrc.start();
  }
  AMB.gain.setTargetAtTime(level > 0 && !muted ? .12 * level : .0001, a.currentTime, .6);
}
export function setMuted(m) { muted = !!m; setTimeout(() => rainSound(rainLvl), 0); try { localStorage.setItem('qsflix-lab-mute', muted ? '1' : '0'); } catch (e) { /* private mode */ } }
export const isMuted = () => muted;
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { if (!muted) audio(); }, { once: true, capture: true }));
// every game button gives a soft pop; tabs a double pop
addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button, a.bev, .lv-card'); if (!b || b.disabled) return;
  if (b.matches('.slot, #muteB, #todoList button, [data-sb], .pj-b, #nextB')) return;   // these have their own sounds
  sfx(b.matches('.mtabs button, .side-tabs button, .seg button') ? 'tab' : b.matches('.lg-x, .sheet-x, [data-pjx], [data-pvx="x"]') ? 'close' : 'click');
}, true);

/* ---------- textures drawn on a canvas (UVs are in metres) ---------- */
let TEX = null;
function canvasTex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(rep, rep); t.anisotropy = 4; return t;
}
function speckle(g, w, h, rgb, amp) {
  const im = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const n = (Math.random() - .5) * amp; im.data[i * 4] = rgb[0] + n; im.data[i * 4 + 1] = rgb[1] + n; im.data[i * 4 + 2] = rgb[2] + n; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0);
}
const one = a => a[Math.floor(Math.random() * a.length)];
function textures() {
  if (TEX) return TEX;
  TEX = {
    grass: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#6b9b45'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { g.strokeStyle = one(['#5c8b3a', '#79a94f', '#86b65a', '#557f34', '#6fa047']); g.lineWidth = 1 + Math.random(); const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 3, y - 3 - Math.random() * 4); g.stroke(); }
    }, .25),
    brick: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#cfc4b4'; g.fillRect(0, 0, w, h); const ch = h / 13.33, bw = w / 4.44;
      for (let r = 0; r < 14; r++) for (let c = -1; c < 6; c++) { g.fillStyle = one(['#a5442a', '#b5532f', '#9c3f26', '#b8603a', '#a94b2d']); g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1.5, r * ch + 1.5, bw - 3, ch - 3); }
    }),
    concrete: canvasTex(128, 128, (g, w, h) => speckle(g, w, h, [188, 191, 195], 20), .5),
    gravel: canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#8c8270'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) { g.fillStyle = one(['#9a8f7b', '#7d7462', '#aaa08a', '#6f675a', '#b5ab95']); g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 3.5, 0, TAU); g.fill(); }
    }),
    rock: canvasTex(128, 128, (g, w, h) => {
      speckle(g, w, h, [112, 116, 122], 28); g.strokeStyle = 'rgba(40,40,45,.55)';
      for (let i = 0; i < 9; i++) { let x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; g.lineTo(x, y); } g.stroke(); }
    }, .7),
    wood: canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#d8b36a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(140,100,50,${.15 + Math.random() * .25})`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 6, 2 * w / 3, y - 6, w, y); g.stroke(); }
    }),
    sky: (() => {
      const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#3d78c9'); gr.addColorStop(.55, '#9cc4ea'); gr.addColorStop(1, '#dde9f2'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(),
  };
  return TEX;
}

/* ---------- the void shader: discard any surface whose solid side lies in a dug void ---------- */
const VOID_GLSL = `
uniform int uN;
uniform vec4 uA[${MAXV}];
uniform vec4 uB[${MAXV}];
uniform vec4 uC[${MAXV}];
uniform float uTS;
uniform float uSide;
varying vec3 vWP;
varying vec3 vWN;
bool qsIn(int i, vec3 p) {
  vec4 a = uA[i];
  if (p.y <= a.y || p.y >= 0.02) return false;
  vec4 b = uB[i];
  if (a.x < 0.5) return p.x > b.x && p.x < b.y && p.z > b.z && p.z < b.w;
  vec2 d = p.xz - b.xy;
  vec4 c = uC[i];
  if (a.x < 1.5) {
    float r = length(d);
    if (r <= b.z || r >= b.w) return false;
    return mod(atan(d.y, d.x) - c.x, 6.2831853) < c.y - c.x;
  }
  float u = dot(d, vec2(cos(c.x), sin(c.x)));
  float v = dot(d, vec2(cos(c.y), sin(c.y)));
  return u > 0.0 && v > 0.0 && u < b.z && v < b.z && u * u + v * v > b.z * b.z;
}
bool qsInVoid(vec3 p) {
  vec4 pos = vec4(0.0);
  vec4 neg = vec4(0.0);
  for (int i = 0; i < ${MAXV}; i++) {
    if (i >= uN) break;
    if (qsIn(i, p)) {
      vec4 m = vec4(equal(vec4(uA[i].z), vec4(0.0, 1.0, 2.0, 3.0)));
      if (uA[i].w > 0.0) pos = max(pos, m); else neg = max(neg, m);
    }
  }
  return any(greaterThan(pos * (vec4(1.0) - neg), vec4(0.5)));
}
vec3 qsSoil(vec3 p) {
  float h = fract(sin(dot(floor(p * vec3(8.0, 16.0, 8.0)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  vec3 c = p.y > uTS ? vec3(0.29, 0.20, 0.13) : mix(vec3(0.66, 0.49, 0.31), vec3(0.47, 0.33, 0.21), clamp((uTS - p.y) / 2.2, 0.0, 1.0));
  c *= (0.88 + 0.14 * h) * (0.95 + 0.05 * sin(p.y * 60.0));
  return pow(c, vec3(2.2));
}
`;

export function createWorld(C) {
  const { scene, camera, controls, canvas, S, tween, E } = C;
  const spd = () => C.speed() || 40;
  const T = textures();
  const U = { uN: { value: 0 }, uA: { value: v4s() }, uB: { value: v4s() }, uC: { value: v4s() }, uTS: { value: -.15 } };
  function voidMat(m, side, kind) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U); sh.uniforms.uSide = { value: side };
      sh.vertexShader = 'varying vec3 vWP;\nvarying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvWN = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = VOID_GLSL + sh.fragmentShader.replace('void main() {', 'void main() {\n\tif (qsInVoid(vWP + uSide * vWN * 0.006)) discard;');
      if (kind === 'soil') sh.fragmentShader = sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( qsSoil(vWP), opacity );');
    };
    m.customProgramCacheKey = () => 'qs-void-' + kind;
    return m;
  }
  const M = {
    grass: voidMat(lam(0xffffff, { map: T.grass }), -1, 'grass'),        // site surface
    soil: voidMat(lam(0xffffff), -1, 'soil'),                            // solid soil faces, section cap
    hole: voidMat(lam(0xffffff, { side: THREE.BackSide }), 1, 'soil'),   // inside of an excavation
    field: lam(0xffffff, { map: T.grass }),
    water: lam(0x3d8fe0, { transparent: true, opacity: .62 }),
    none: new THREE.MeshBasicMaterial({ visible: false }),
  };
  M.hole.polygonOffset = true; M.hole.polygonOffsetFactor = 2; M.hole.polygonOffsetUnits = 4;   // excavation sides always sit behind anything on the same plane
  Object.assign(C.MAT, {
    concrete: lam(0xffffff, { map: T.concrete, side: THREE.DoubleSide }), blinding: lam(0xb0b4ba, { map: T.concrete, side: THREE.DoubleSide }),
    brick: lam(0xffffff, { map: T.brick, side: THREE.DoubleSide }), hardcore: lam(0xffffff, { map: T.gravel, side: THREE.DoubleSide }),
    form: lam(0xffffff, { map: T.wood, side: THREE.DoubleSide }), rock: lam(0xffffff, { map: T.rock, side: THREE.DoubleSide }),
    dpc: lam(0x1d1f22, { side: THREE.DoubleSide }), dpm: lam(0x2a6fd6, { transparent: true, opacity: .7, side: THREE.DoubleSide }),
  });
  C.MAT.hover.depthTest = false;                                     // highlight shows through the ground

  let G = null, shapes = [], xray = false, section = false, shakeT = 0, shakeA = 0, lastT = 0;
  const off = new THREE.Vector3(), ghostMats = new Map();
  const gl = p => p._gl || (p._gl = C.geomList(p));

  /* ---------- site: sky, field, ground block, fence, scenery, machines ---------- */
  function buildSite(sc, out, centre, size) {
    const g = new THREE.Group(); scene.add(g);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; out.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    let yMin = 0; (sc.pieces || []).forEach(p => C.geomList(p).forEach(q => { yMin = Math.min(yMin, q.y0); }));
    const yB = Math.min(-1.2, yMin - .7);
    G = { g, out, x0, x1, z0, z1, cx: centre.x, cz: centre.z, size, yB, waters: [], ghosts: [], parts: [], arrows: [], pumpT: 0 };
    shapes = []; U.uN.value = 0; U.uTS.value = -(sc.topsoilDepth || .15);
    scene.background = T.sky; scene.fog = new THREE.Fog(0xdde9f2, size * 2.6, size * 8);
    g.add(new THREE.Mesh(fieldGeom(out, centre.x, centre.z, size * 9), M.field));
    const ground = new THREE.Mesh(C.prism(out, yB, 0), [M.grass, M.soil]); g.add(ground);
    G.cap = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, -yB), M.soil); G.cap.position.set((x0 + x1) / 2, yB / 2, C.secPlane.constant - .002); G.cap.visible = section; g.add(G.cap);
    fence(g, out); scenery(g, rndOf(sc.seed || 7)); hoarding(g);
    G.exc = excavator(); G.exc.g.position.set(x0 + 2.6, 0, z0 + 2.6); G.exc.g.rotation.y = Math.PI / 4; g.add(G.exc.g);
    [[G.exc.g, 2.2, 2.4]].forEach(([o, sx, sz]) => { const b = new THREE.Mesh(blobGeo(), blobMat()); b.scale.set(sx, 1, sz); b.position.y = .03; o.add(b); });
    G.truck = tipper(); G.truck.home = new THREE.Vector3(x1 + 3.4, 0, centre.z - 3); G.truck.g.position.copy(G.truck.home); g.add(G.truck.g);
    // spoil heap: dug soil and broken rock land here first, then the lorry carts it away load by load
    G.spoil = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 18), lam(0x7a5a3a)); G.spoil.position.set(x1 + 7.6, 0, centre.z - 3.2); G.spoil.scale.set(.001, .001, .001); g.add(G.spoil);
    { const b = new THREE.Mesh(blobGeo(), blobMat()); b.scale.set(2.6, 1, 2.6); b.position.set(x1 + 7.6, .03, centre.z - 3.2); g.add(b); }
    G.spoilVol = 0; makeRoad(g);
    if (S.lab === 'wb') { G.mixer = mixer(); G.mixer.g.position.set(x1 + 3.4, 0, centre.z + 5); g.add(G.mixer.g); }
    G.pump = pump(); g.add(G.pump);
    [G.truck.g, G.mixer && G.mixer.g].filter(Boolean).forEach(o => { const b = new THREE.Mesh(blobGeo(), blobMat()); b.scale.set(1.6, 1, 3); b.position.y = .03; o.add(b); });
    cosy(g);
    particles(g); applyXray(); ensureDom(); cutUI(); applyMood();
    return ground;
  }
  function fieldGeom(out, cx, cz, R) {
    const V = (x, z) => new THREE.Vector2(x, -z);
    const sh = new THREE.Shape([V(cx - R, cz - R), V(cx + R, cz - R), V(cx + R, cz + R), V(cx - R, cz + R)]);
    sh.holes.push(new THREE.Path(out.map(([x, z]) => V(x, z))));
    const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2); return geo;
  }
  function fence(g, out) {
    const posts = [], tape = [], cols = [], red = new THREE.Color(0xd83a1f), white = new THREE.Color(0xf4f4f4);
    for (let i = 0; i < out.length; i++) {
      const [ax, az] = out[i], [bx, bz] = out[(i + 1) % out.length], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.5)), m = Math.max(1, Math.round(L / .5));
      for (let k = 0; k < n; k++) posts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
      for (let k = 0; k < m; k++) { const c = k % 2 ? white : red; tape.push(ax + (bx - ax) * k / m, .95, az + (bz - az) * k / m, ax + (bx - ax) * (k + 1) / m, .95, az + (bz - az) * (k + 1) / m); cols.push(c.r, c.g, c.b, c.r, c.g, c.b); }
    }
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .06, 1.1, 6), lam(0xc8a26a), posts.length), m4 = new THREE.Matrix4();
    posts.forEach(([x, z], i) => pm.setMatrixAt(i, m4.makeTranslation(x, .55, z))); g.add(pm);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tape, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true })));
  }
  /* ---------- site hoarding along the back edge, with sponsor boards (lab/sponsors.js) ---------- */
  // a little dancing cat (our own drawing, redrawn a few times a second) for the empty sponsor boards
  function dancingCat(x, cx, cy, ph) {
    const T = ph * TAU, bob = Math.abs(Math.sin(T)) * -14, lean = Math.sin(T) * .16, armL = -1.1 + Math.sin(T) * 1.1, armR = 1.1 + Math.sin(T + Math.PI) * 1.1;
    x.save(); x.translate(cx, cy + bob); x.rotate(lean);
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#7a3e12'; x.lineWidth = 5;
    // tail
    x.beginPath(); x.moveTo(40, 75); x.quadraticCurveTo(100 + Math.sin(T * 2) * 25, 60, 85 + Math.sin(T * 2) * 30, 5); x.lineWidth = 16; x.strokeStyle = '#e8892f'; x.stroke(); x.lineWidth = 5; x.strokeStyle = '#7a3e12';
    // legs (one hops at a time)
    const legL = Math.max(0, Math.sin(T)) * 18, legR = Math.max(0, -Math.sin(T)) * 18;
    [[-26, legL], [26, legR]].forEach(([lx, up]) => { x.fillStyle = '#f4a24c'; x.beginPath(); x.ellipse(lx, 112 - up, 18, 14, 0, 0, TAU); x.fill(); x.stroke(); });
    // body + belly
    x.fillStyle = '#f4a24c'; x.beginPath(); x.ellipse(0, 50, 55, 62, 0, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#ffe6c7'; x.beginPath(); x.ellipse(0, 62, 32, 40, 0, 0, TAU); x.fill();
    // arms waving
    [[-46, armL], [46, armR]].forEach(([ax, a]) => {
      x.save(); x.translate(ax, 20); x.rotate(a); x.fillStyle = '#f4a24c'; x.beginPath(); x.ellipse(0, -30, 13, 32, 0, 0, TAU); x.fill(); x.stroke();
      x.fillStyle = '#ffe6c7'; x.beginPath(); x.arc(0, -58, 11, 0, TAU); x.fill(); x.stroke(); x.restore();
    });
    // head, ears, stripes
    x.fillStyle = '#f4a24c';
    [[-1], [1]].forEach(([d]) => { x.beginPath(); x.moveTo(d * 18, -88); x.lineTo(d * 50, -122); x.lineTo(d * 52, -70); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ffb3b3'; x.beginPath(); x.moveTo(d * 28, -88); x.lineTo(d * 46, -110); x.lineTo(d * 46, -80); x.closePath(); x.fill(); x.fillStyle = '#f4a24c'; });
    x.beginPath(); x.ellipse(0, -55, 60, 50, 0, 0, TAU); x.fill(); x.stroke();
    x.strokeStyle = '#d0711f'; x.lineWidth = 6; [-14, 0, 14].forEach(sx => { x.beginPath(); x.moveTo(sx, -104); x.lineTo(sx, -88); x.stroke(); });
    // happy closed eyes, cheeks, nose, mouth, whiskers
    x.strokeStyle = '#3a2010'; x.lineWidth = 5;
    [-22, 22].forEach(ex => { x.beginPath(); x.arc(ex, -56, 10, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); });
    x.fillStyle = 'rgba(255,120,140,.55)'; [-38, 38].forEach(ex => { x.beginPath(); x.ellipse(ex, -38, 10, 6, 0, 0, TAU); x.fill(); });
    x.fillStyle = '#ff7a9a'; x.beginPath(); x.moveTo(-6, -42); x.lineTo(6, -42); x.lineTo(0, -35); x.closePath(); x.fill();
    x.lineWidth = 4; x.beginPath(); x.arc(-6, -33, 6, 0, Math.PI); x.arc(6, -33, 6, 0, Math.PI); x.stroke();
    x.lineWidth = 2.5; x.strokeStyle = '#7a3e12'; [[-1], [1]].forEach(([d]) => { [-6, 2].forEach(wy => { x.beginPath(); x.moveTo(d * 32, -36 + wy); x.lineTo(d * 66, -42 + wy * 1.6); x.stroke(); }); });
    x.restore();
    // music notes floating up
    x.fillStyle = '#5aa2ff'; x.font = '900 40px Arial, sans-serif';
    [0, .33, .66].forEach((o, i) => { const q = (ph * 1 + o) % 1; x.globalAlpha = 1 - q; x.fillText(i % 2 ? '♫' : '♪', cx + (i - 1) * 90 + Math.sin((q + i) * TAU) * 12, cy - 70 - q * 90); });
    x.globalAlpha = 1;
  }
  function boardTex() {
    const SC = PHONE() ? .5 : 1, c = document.createElement('canvas'); c.width = 1024 * SC; c.height = 410 * SC;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.anim = true;
    t.draw = (sp, img, ph = 0) => {
      const x = c.getContext('2d'); if (!x) return;
      x.setTransform(SC, 0, 0, SC, 0, 0);
      x.fillStyle = '#f6f3ea'; x.fillRect(0, 0, 1024, 410);
      x.fillStyle = '#1f6f43'; x.fillRect(0, 0, 1024, 24); x.fillRect(0, 386, 1024, 24);
      x.textAlign = 'center';
      if (img) { const k = Math.min(940 / img.width, 330 / img.height); x.drawImage(img, 512 - img.width * k / 2, 205 - img.height * k / 2, img.width * k, img.height * k); }
      else if (sp && sp.name) { x.fillStyle = '#22262c'; x.font = '900 96px Arial, sans-serif'; x.fillText(sp.name, 512, 200, 960); x.fillStyle = '#5b6470'; x.font = '600 34px Arial, sans-serif'; x.fillText(sp.line || 'Proud sponsor of QSflix', 512, 280, 960); }
      else {
        dancingCat(x, 200, 235, ph);
        x.fillStyle = '#ff6b45'; x.font = '900 84px Arial, sans-serif'; x.fillText('YOUR ADS HERE', 665, 180, 660);
        x.fillStyle = '#22262c'; x.font = '800 40px Arial, sans-serif'; x.fillText("We're searching for sponsors!", 650, 248, 700);
        x.fillStyle = '#5b6470'; x.font = '500 28px Arial, sans-serif'; x.fillText('QSflix · qsflix.dpdns.org', 650, 310, 700);
      }
      t.needsUpdate = true;
    };
    t.draw(null); return t;
  }
  function hoarding(g) {
    const W0 = G.x1 - G.x0 + 4, z = G.z0 - 2.6, cx = (G.x0 + G.x1) / 2, H = 2.4, paint = lam(0x1f6f43), postM = lam(0x3a3f46);
    const wall = box(W0, H, .08, paint); wall.position.set(cx, H / 2, z); g.add(wall);
    const cap = box(W0, .08, .16, lam(0xf4f4f4)); cap.position.set(cx, H + .04, z); g.add(cap);
    for (let x = G.x0 - 2; x <= G.x1 + 2.01; x += 3) { const p = box(.1, H, .1, postM); p.position.set(x, H / 2, z - .1); g.add(p); }
    const n = Math.max(1, Math.min(3, Math.floor(W0 / 13))), bw = Math.min(6, W0 / n - 1), boards = []; G.boards = boards;
    for (let i = 0; i < n; i++) {
      const t = boardTex(), m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bw * .4), new THREE.MeshBasicMaterial({ map: t }));
      m.position.set(G.x0 - 2 + W0 * (i + .5) / n, H / 2 + .05, z + .05); g.add(m); boards.push(t);
      t.ph0 = i * .37;
    }
    import('./sponsors.js?v=1').then(mod => {
      const list = (mod.default || []).filter(sp => sp && (sp.name || sp.img)); if (!list.length) return;
      boards.forEach((t, i) => {
        const sp = list[i % list.length]; t.anim = false; t.draw(sp, null);
        if (sp.img) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => t.draw(sp, im); im.src = new URL(sp.img, import.meta.url).href; }
      });
    }).catch(() => {});
  }
  /* ---------- cosy look: soft blob shadows, site lamps, a site cabin, fireflies, rain, four moods ----------
     everything here is cheap on phones: no shadow maps, no post-processing, a fixed number of lights
     (so changing the mood never recompiles shaders), particle counts cut on phones */
  let BLOB = null, BLOBM = null;
  function blobGeo() {
    if (!BLOB) { BLOB = new THREE.CircleGeometry(1, 20); BLOB.rotateX(-Math.PI / 2); }
    return BLOB;
  }
  function blobMat() {
    if (!BLOBM) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      if (x) { const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
      BLOBM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: .8 });
    }
    return BLOBM;
  }
  let GLOWT = null;
  function glowTex() {
    if (GLOWT) return GLOWT;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    if (x) { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,170,1)'); gr.addColorStop(.25, 'rgba(255,190,90,.55)'); gr.addColorStop(1, 'rgba(255,160,60,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
    GLOWT = new THREE.CanvasTexture(c); GLOWT.colorSpace = THREE.SRGBColorSpace; return GLOWT;
  }
  const PHONE = () => !!S.phone;
  const MOODS = ['golden', 'day', 'night', 'rain'];
  const MOOD_ICON = { day: '☀️', golden: '🌅', night: '🌙', rain: '🌧' };
  let mood = 'golden'; try { const m = localStorage.getItem('qsflix-lab-mood'); if (MOODS.includes(m)) mood = m; } catch (e) { /* private */ }
  const LAMPS = [];                                    // point lights live on the scene and survive site changes
  let skies = null, fire = null, rain = null, ambT = 0, boardT = 0, autoMood = false, autoT = 0, ambOn = true;
  function skyTex(stops, stars) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); if (!g) return T.sky;
    const gr = g.createLinearGradient(0, 0, 0, 256); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    if (stars) for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${.3 + Math.random() * .7})`; g.fillRect(Math.random() * 64, Math.random() * 150, Math.random() < .2 ? 1.5 : .8, .8); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function cosy(g) {
    if (!skies) skies = {
      day: T.sky,
      golden: skyTex([[0, '#4a6fb3'], [.45, '#e7a07a'], [.75, '#ffc98f'], [1, '#ffe2b8']]),
      night: skyTex([[0, '#070d22'], [.6, '#18264d'], [1, '#33406b']], true),
      rain: skyTex([[0, '#4c5763'], [.6, '#7d8893'], [1, '#a6b0b9']]),
    };
    const nL = PHONE() ? 2 : 4;
    while (LAMPS.length < nL) { const l = new THREE.PointLight(0xffb45a, 0, 26, 2); scene.add(l); LAMPS.push(l); }
    // lamp posts at the corners outside the fence: pole, warm head, soft glow sprite
    const pts = [[G.x0 - 1.6, G.z0 - 1.2], [G.x1 + 1.6, G.z1 + 1.6], [G.x1 + 1.6, G.z0 - 1.2], [G.x0 - 1.6, G.z1 + 1.6]];
    G.lampHeads = []; G.glows = [];
    pts.forEach(([x, z], i) => {
      const pole = cyl(.06, .08, 3.4, 6, lam(0x2b2f36)); pole.position.set(x, 1.7, z); g.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(.36, .2, .36), new THREE.MeshBasicMaterial({ color: 0x8a8a7a })); head.position.set(x, 3.45, z); g.add(head); G.lampHeads.push(head);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      sp.scale.set(3.4, 3.4, 1); sp.position.set(x, 3.35, z); g.add(sp); G.glows.push(sp);
      const pool = new THREE.Mesh(blobGeo(), new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      pool.scale.set(4.5, 1, 4.5); pool.position.set(x, .04, z); g.add(pool); G.glows.push(pool);
      if (LAMPS[i]) LAMPS[i].position.set(x, 3.1, z);
    });
    // site cabin with windows that light up at night
    const cab = new THREE.Group(); cab.position.set(G.x0 - 5.2, 0, (G.z0 + G.z1) / 2 + 3); cab.rotation.y = Math.PI / 2; g.add(cab);
    const body = box(4.8, 2.5, 2.3, lam(0x4f7aa8)); body.position.y = 1.35; cab.add(body);
    const roof = box(5, .14, 2.5, lam(0xe9e4d6)); roof.position.y = 2.67; cab.add(roof);
    const winM = new THREE.MeshBasicMaterial({ color: 0x2b3a4a }); G.winM = winM;
    [-1.4, 0, 1.4].forEach(x => { const w = box(.8, .6, .05, winM); w.position.set(x, 1.6, 1.16); cab.add(w); });
    const door = box(.7, 1.6, .05, lam(0x2b2f36)); door.position.set(2, .95, 1.16); cab.add(door);
    const legs = box(4.6, .25, 2.1, lam(0x3a3f46)); legs.position.y = .12; cab.add(legs);
    const csh = new THREE.Mesh(blobGeo(), blobMat()); csh.scale.set(3.4, 1, 2.2); csh.position.y = .03; cab.add(csh);
    // fireflies around the site edge
    const nF = PHONE() ? 28 : 60, fp = new Float32Array(nF * 3), fd = [];
    for (let i = 0; i < nF; i++) { const a = Math.random() * TAU, r = (Math.hypot(G.x1 - G.x0, G.z1 - G.z0) / 2) + 2 + Math.random() * 10; fd.push({ x: G.cx + Math.cos(a) * r, z: G.cz + Math.sin(a) * r, y: .6 + Math.random() * 2, ph: Math.random() * TAU }); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    fire = new THREE.Points(fg, new THREE.PointsMaterial({ map: glowTex(), size: .55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xd8ff8a }));
    fire.userData.d = fd; fire.frustumCulled = false; g.add(fire);
    // rain streaks around the camera target
    const nR = PHONE() ? 220 : 520, rp = new Float32Array(nR * 6), rd = [];
    for (let i = 0; i < nR; i++) rd.push({ x: (Math.random() - .5) * 2, z: (Math.random() - .5) * 2, y: Math.random() * 14, v: 16 + Math.random() * 6 });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xc7d6e6, transparent: true, opacity: .45, depthWrite: false }));
    rain.userData.d = rd; rain.frustumCulled = false; g.add(rain);
  }
  function applyMood() {
    if (!G) return;
    const hemi = scene.children.find(o => o.isHemisphereLight), sun = scene.children.find(o => o.isDirectionalLight);
    const M_ = {
      day:    { hs: 0xffffff, hg: 0x8a8f7a, hi: 1.05, sc: 0xffffff, si: 1.2, sp: [-60, 120, 80], fog: 0xdde9f2, lamp: 0, glow: 0, win: 0x2b3a4a, head: 0x8a8a7a, fire: 0, rain: 0, blob: .8 },
      golden: { hs: 0xfff0d8, hg: 0x7a6a48, hi: 1.15, sc: 0xffc88a, si: 1.6, sp: [-110, 85, 70], fog: 0xf3cfa4, lamp: 8, glow: .35, win: 0xffcf7a, head: 0xffe0a0, fire: 0, rain: 0, blob: .95 },
      night:  { hs: 0x6f86c9, hg: 0x1b2233, hi: .5, sc: 0x9fb4ff, si: .38, sp: [60, 120, -40], fog: 0x1a2546, lamp: 80, glow: 1, win: 0xffc061, head: 0xfff0c0, fire: 1, rain: 0, blob: .45 },
      rain:   { hs: 0xc9d3dc, hg: 0x55606a, hi: .85, sc: 0xdfe6ee, si: .5, sp: [-40, 120, 60], fog: 0x9aa5ae, lamp: 14, glow: .55, win: 0xffcf7a, head: 0xffe8b0, fire: 0, rain: 1, blob: .5 },
    }[mood];
    if (hemi) { hemi.color.setHex(M_.hs); hemi.groundColor.setHex(M_.hg); hemi.intensity = M_.hi; }
    if (sun) { sun.color.setHex(M_.sc); sun.intensity = M_.si; sun.position.set(...M_.sp); }
    scene.background = skies[mood]; if (scene.fog) { scene.fog.color.setHex(M_.fog); scene.fog.near = G.size * (mood === 'rain' ? 1.6 : mood === 'night' ? 2 : 2.6); scene.fog.far = G.size * (mood === 'rain' ? 5 : 8); }
    LAMPS.forEach(l => { l.intensity = M_.lamp; });
    (G.glows || []).forEach(s => { s.material.opacity = M_.glow * (s.isSprite ? 1 : .55); s.visible = M_.glow > 0; });
    (G.lampHeads || []).forEach(h => h.material.color.setHex(M_.head));
    if (G.winM) G.winM.color.setHex(M_.win);
    if (fire) fire.visible = !!M_.fire; if (rain) rain.visible = !!M_.rain;
    if (BLOBM) BLOBM.opacity = M_.blob;
    rainSound(M_.rain);
    document.body.dataset.mood = mood;
    const b = document.getElementById('moodB'); if (b) { b.dataset.i = MOOD_ICON[mood]; b.textContent = mood[0].toUpperCase() + mood.slice(1); b.title = 'Light and weather: ' + mood + ' (tap to change)'; }
  }
  function setMood(m) { mood = MOODS.includes(m) ? m : MOODS[(MOODS.indexOf(mood) + 1) % MOODS.length]; try { localStorage.setItem('qsflix-lab-mood', mood); } catch (e) { /* private */ } applyMood(); sfx('tab'); }
  function moodUpdate(dt, now) {
    if (fire && fire.visible) {
      const a = fire.geometry.attributes.position.array, t = now / 1000;
      fire.userData.d.forEach((f, i) => { a[i * 3] = f.x + Math.sin(t * .7 + f.ph) * .8; a[i * 3 + 1] = f.y + Math.sin(t * 1.3 + f.ph * 2) * .35; a[i * 3 + 2] = f.z + Math.cos(t * .6 + f.ph) * .8; });
      fire.geometry.attributes.position.needsUpdate = true; fire.material.opacity = .65 + .35 * Math.sin(t * 3);
    }
    if (rain && rain.visible) {
      const a = rain.geometry.attributes.position.array, tg = controls.target, R = Math.max(14, G.size * .9);
      rain.userData.d.forEach((r, i) => {
        r.y -= r.v * dt; if (r.y < 0) { r.y = 12 + Math.random() * 4; r.x = (Math.random() - .5) * 2; r.z = (Math.random() - .5) * 2; }
        const x = tg.x + r.x * R, z = tg.z + r.z * R; a.set([x, r.y, z, x + .05, r.y + .55, z + .02], i * 6);
      });
      rain.geometry.attributes.position.needsUpdate = true;
    }
    if (mood === 'night' && LAMPS.length) LAMPS[0].intensity = 80 * (.93 + .07 * Math.sin(now / 90) * Math.sin(now / 37));   // a gentle flicker
    boardT -= dt;
    if (boardT <= 0 && G.boards) { boardT = PHONE() ? .14 : .09; const ph = (now / 1000 * 1.1) % 1; G.boards.forEach(b => { if (b.anim) b.draw(null, null, (ph + b.ph0) % 1); }); }
    if (autoMood) { autoT += dt; if (autoT > 40) { autoT = 0; const nx = { golden: 'night', night: 'day', day: 'golden', rain: 'day' }[mood]; mood = nx; applyMood(); } }
    if (!ambOn) ambT = 1;
    ambT -= dt; if (ambT <= 0) { ambT = .8 + Math.random() * 1.6; if (mood === 'night' && Math.random() < .7) sfx('cricket'); if (mood === 'day' && Math.random() < .25) sfx('bird'); if (mood === 'golden' && Math.random() < .12) sfx('bird'); }
  }
  function scenery(g, rnd) {
    const n = 44, tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .24, 2.4, 6), lam(0x6b4a2b), n), cr = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), lam(0xffffff), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), greens = [0x3f8f3f, 0x2f7a34, 0x4f9a3c, 0x5aa84a];
    const R0 = Math.hypot(G.x1 - G.x0, G.z1 - G.z0) / 2;
    const sh = new THREE.InstancedMesh(blobGeo(), blobMat(), n);
    let k = 0, guard = 0;
    while (k < n && guard++ < 800) {
      const a = rnd() * TAU, r = R0 + 6 + rnd() * 18, x = G.cx + Math.cos(a) * r, z = G.cz + Math.sin(a) * r;
      if (x > G.x1 && x < G.x1 + 9 && Math.abs(z - G.cz) < 12) continue;            // keep the truck bay clear
      { const dx = Math.max(G.x0 - x, 0, x - G.x1), dz = Math.max(G.z0 - z, 0, z - G.z1), dd = Math.max(dx, dz); if (dd > 8 && dd < 15) continue; }   // and the haul road
      const h = .8 + rnd() * .7, cs = 1.4 + rnd() * 1.3;
      tr.setMatrixAt(k, m4.compose(p.set(x, 1.2 * h, z), q.identity(), s.set(h, h, h)));
      sh.setMatrixAt(k, m4.compose(p.set(x + .35, .03, z + .3), q.identity(), s.set(cs * 1.15, 1, cs * 1.15)));
      cr.setMatrixAt(k, m4.compose(p.set(x, 2.4 * h + cs * .6, z), q.identity(), s.set(cs, cs * 1.1, cs)));
      cr.setColorAt(k, col.set(greens[Math.floor(rnd() * greens.length)])); k++;
    }
    tr.count = cr.count = sh.count = k; g.add(sh, tr, cr);
  }

  /* ---------- machines ---------- */
  function excavator() {
    const Y = lam(0xf2b21b), D = lam(0x2b2f36), g = new THREE.Group();
    [-.85, .85].forEach(x => { const t = box(.5, .5, 2.8, D); t.position.set(x, .25, 0); g.add(t); });
    const up = new THREE.Group(); up.position.y = .55; g.add(up);
    const body = box(1.9, .75, 2.1, Y); body.position.set(0, .4, -.25); up.add(body);
    const cab = box(.85, .9, .9, Y); cab.position.set(-.45, 1.2, .35); up.add(cab);
    const win = box(.87, .45, .5, lam(0x9fd3ff)); win.position.set(-.45, 1.3, .58); up.add(win);
    const boom = new THREE.Group(); boom.position.set(.42, .85, .65); up.add(boom);
    const b1 = box(.3, .3, 2.4, Y); b1.position.z = 1.2; boom.add(b1);
    const arm = new THREE.Group(); arm.position.z = 2.4; boom.add(arm);
    const a1 = box(.24, .24, 1.7, Y); a1.position.z = .85; arm.add(a1);
    const bk = box(.65, .4, .4, D); bk.position.set(0, -.1, 1.75); arm.add(bk);
    boom.rotation.x = -.55; arm.rotation.x = 1.25;
    return { g, up, boom, arm, to: null, face: null, dig: 0, kind: '' };
  }
  function tipper() {
    const g = new THREE.Group(), D = lam(0x22262c), grey = lam(0x9aa0a8);
    const ch = box(1.9, .35, 5, D); ch.position.y = .6; g.add(ch);
    const cab = box(1.9, 1.3, 1.4, lam(0x2f6fd0)); cab.position.set(0, 1.35, 1.9); g.add(cab);
    const win = box(1.92, .5, .3, lam(0x9fd3ff)); win.position.set(0, 1.6, 2.5); g.add(win);
    const bed = new THREE.Group(); bed.position.set(0, .8, -.8); g.add(bed);
    bed.add(box(1.9, .12, 3.2, grey));
    [-.9, .9].forEach(x => { const s = box(.1, .7, 3.2, grey); s.position.set(x, .35, 0); bed.add(s); });
    [1.6, -1.6].forEach(z => { const s = box(1.9, .7, .1, grey); s.position.set(0, .35, z); bed.add(s); });
    const load = box(1.7, .6, 3, lam(0x7a5a3a)); load.position.y = .06; load.scale.y = .001; bed.add(load);
    const wheels = [];
    [[-1, 1.7], [1, 1.7], [-1, -1.4], [1, -1.4], [-1, -2.3], [1, -2.3]].forEach(([x, z]) => { const w = cyl(.42, .42, .3, 14, D); w.rotation.z = Math.PI / 2; w.position.set(x, .42, z); g.add(w); wheels.push(w); });
    return { g, load, bed, wheels, fill: 0, state: 'park', t: 0, home: null };
  }
  function mixer() {
    const g = new THREE.Group(), D = lam(0x22262c), Wt = lam(0xf4f4f4), O = lam(0xff6b45);
    const ch = box(1.9, .35, 5.2, D); ch.position.y = .6; g.add(ch);
    const cab = box(1.9, 1.3, 1.4, Wt); cab.position.set(0, 1.35, 2); g.add(cab);
    const drum = new THREE.Group(); drum.position.set(0, 1.95, -.7); drum.rotation.x = -.22; g.add(drum);
    const rot = new THREE.Group(); drum.add(rot);
    const d1 = cyl(.95, .65, 3, 16, O); d1.rotation.x = Math.PI / 2; rot.add(d1);
    [-.6, .5].forEach(z => { const r = cyl(.9, .9, .2, 16, Wt); r.rotation.x = Math.PI / 2; r.position.z = z; rot.add(r); });
    [[-1, 1.8], [1, 1.8], [-1, -1.5], [1, -1.5], [-1, -2.4], [1, -2.4]].forEach(([x, z]) => { const w = cyl(.42, .42, .3, 14, D); w.rotation.z = Math.PI / 2; w.position.set(x, .42, z); g.add(w); });
    return { g, rot, spin: 0 };
  }
  function pump() {
    const g = new THREE.Group(); g.visible = false;
    const b = box(.7, .45, .5, lam(0x3a9b5c)); b.position.y = .23; g.add(b);
    const m = cyl(.18, .18, .5, 12, lam(0x22262c)); m.rotation.z = Math.PI / 2; m.position.set(0, .5, 0); g.add(m);
    const hose = cyl(.06, .06, 2.4, 8, lam(0x1d1f22)); hose.position.set(.6, -.6, 0); hose.rotation.z = .5; g.add(hose);
    return g;
  }
  function goDig(c, kind) {
    const e = G && G.exc; if (!e) return;
    const p = e.g.position, d = new THREE.Vector2(p.x - c.x, p.z - c.z); if (d.length() < .1) d.set(1, 0);
    d.normalize().multiplyScalar(3.6);
    e.to = new THREE.Vector3(clamp(c.x + d.x, G.x0 + 1.5, G.x1 - 1.5), 0, clamp(c.z + d.y, G.z0 + 1.5, G.z1 - 1.5)); e.face = c.clone(); e.kind = kind || ''; e.dig = 0;
  }
  const angTo = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
  function excUpdate(e, dt) {
    if (!e) return;
    const p = e.g.position;
    if (e.to) {
      const d = new THREE.Vector3(e.to.x - p.x, 0, e.to.z - p.z), L = d.length();
      if (L > .05) { e.g.rotation.y = angTo(e.g.rotation.y, Math.atan2(d.x, d.z), Math.min(1, dt * 6)); p.addScaledVector(d.normalize(), Math.min(L, 8 * dt * spd())); p.y = Math.max(-.3, floorAt(p.x, p.z)); }
      else { e.to = null; e.dig = 1; }
    }
    if (e.face) e.up.rotation.y = angTo(e.up.rotation.y, Math.atan2(e.face.x - p.x, e.face.z - p.z) - e.g.rotation.y, Math.min(1, dt * 5));
    if (e.dig > 0) {
      e.dig = Math.max(0, e.dig - dt * 1.4 * Math.min(spd(), 6)); const k = Math.sin((1 - e.dig) * Math.PI);
      e.boom.rotation.x = -.55 + k * .75; e.arm.rotation.x = 1.25 - k * .55;
      e.arm.position.y = e.kind === 'break' ? Math.sin(performance.now() / 16) * .04 * k : 0;
    }
  }
  // the haul road: a lap around the site outside the fence, with the tip at the far corner
  function makeRoad(g) {
    const o = 11, h = G.truck.home, pts = [[h.x, h.z], [G.x1 + o, h.z + 5], [G.x1 + o, G.z1 + o], [G.x0 - o, G.z1 + o], [G.x0 - o, G.z0 - o], [G.x1 + o, G.z0 - o], [G.x1 + o, h.z - 7], [h.x, h.z - 7], [h.x, h.z]];
    const seg = []; let len = 0;
    for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); seg.push({ ax, az, bx, bz, l, s: len }); len += l; }
    G.road = { seg, len, tipAt: seg[2].s + seg[2].l * .97 };
    // a gravel track so the road is visible, and the tip heap at the far corner
    const mat = new THREE.MeshLambertMaterial({ color: 0xb8a68a });
    seg.forEach(q => { if (q.l < .1) return; const m = new THREE.Mesh(new THREE.PlaneGeometry(3, q.l + 3), mat); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(q.bx - q.ax, q.bz - q.az); m.position.set((q.ax + q.bx) / 2, .015, (q.az + q.bz) / 2); g.add(m); });
    G.tip = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16), lam(0x6b4a2b)); G.tip.position.set(G.x0 - o + 3, 0, G.z1 + o + 3.5); G.tip.scale.set(.001, .001, .001); g.add(G.tip); G.tipVol = 0;
  }
  function roadAt(d) {
    const R = G.road; d = Math.max(0, Math.min(R.len, d));
    const q = R.seg.find(q => d <= q.s + q.l) || R.seg[R.seg.length - 1], k = q.l ? (d - q.s) / q.l : 0;
    return { x: q.ax + (q.bx - q.ax) * k, z: q.az + (q.bz - q.az) * k };
  }
  function growTip() { if (!G.tip) return; G.tipVol += 4; const s = Math.max(.8, Math.cbrt(G.tipVol) * .9); tween({ dur: 500, ease: E.back, update: k => { const q = .001 + s * k; G.tip.scale.set(q, q * .55, q); G.tip.position.y = q * .27; } }); burst(G.tip.position.clone().setY(.4), 'dirt', 10, { r: 1.5 }); sfx('thud'); }
  function spoilTop() { return G && G.spoil ? G.spoil.position.clone().setY(Math.max(.6, G.spoil.scale.y) + .3) : truckBed(); }
  function spoilScale() { const s = G.spoilVol > 0 ? Math.max(.5, Math.cbrt(G.spoilVol) * .75) : .001; return s; }
  function addSpoil(v) {
    if (!G || !G.spoil) return truckLoad();
    G.spoilVol += v; const m = G.spoil, s0 = m.scale.x, s1 = spoilScale();
    burst(m.position.clone().setY(.4), 'dirt', 10, { r: 1.2 }); sfx('thud');
    tween({ dur: 500, ease: E.back, update: k => { const q = s0 + (s1 - s0) * k; m.scale.set(q, q * .6, q); m.position.y = q * .3; } });
  }
  // the lorry: park → reverse to the heap and get loaded → beep → drive off the site with dust → come back empty
  function truckUpdate(t, dt) {
    if (!t) return;
    const sp = Math.min(spd(), 6);
    if (t.state === 'park' && G.spoilVol > .05) { t.state = 'load'; t.t = 0; }
    if (t.state === 'load') {
      t.t += dt * sp;
      if (Math.random() < dt * 6) { const a = G.spoil.position.clone().setY(G.spoil.scale.y * .6 + .2); burst(a, 'dirt', 3, { up: 2.2, spread: .6 }); }
      const take = Math.min(G.spoilVol, dt * sp * 6); G.spoilVol -= take; t.fill = Math.min(1, t.fill + take / 12);
      t.load.scale.y = Math.max(.001, t.fill); const q = spoilScale(); G.spoil.scale.set(q, q * .6, q); G.spoil.position.y = q * .3;
      if (t.fill >= .99 || (G.spoilVol <= .05 && t.t > .8)) { t.state = 'go'; t.t = 0; t.d = 0; t.tipped = false; sfx('horn'); later(250, () => sfx('engine')); }
      return;
    }
    if (t.state === 'tip') {                                                   // at the tip: raise the bed, dump, lower it
      t.t += dt * sp; const k = Math.min(1, t.t / 1.6), a = Math.sin(k * Math.PI) * .75;
      if (t.bed) t.bed.rotation.x = -a;
      if (k > .3 && t.fill > 0) { t.fill = Math.max(0, t.fill - dt * sp * 1.2); t.load.scale.y = Math.max(.001, t.fill); if (Math.random() < dt * 14) burst(t.g.localToWorld(new THREE.Vector3(0, .6, -2.6)), 'dirt', 3, { up: 1, spread: .8 }); }
      if (k >= 1) { if (t.bed) t.bed.rotation.x = 0; t.state = 'go'; t.t = 0; growTip(); }
      return;
    }
    if (t.state !== 'go') return;
    const R = G.road; if (!R) { t.state = 'park'; return; }
    t.d = (t.d || 0) + dt * sp * 12;                                          // metres along the road
    if (!t.tipped && t.d >= R.tipAt) { t.d = R.tipAt; t.tipped = true; t.state = 'tip'; t.t = 0; sfx('swoosh'); return; }
    const P = roadAt(t.d), Q = roadAt(t.d + 1.5);
    t.g.position.set(P.x, Math.abs(Math.sin(t.d * 2.2)) * .05, P.z);            // a little bounce on the track
    const want = Math.atan2(Q.x - P.x, Q.z - P.z); t.g.rotation.y = angTo(t.g.rotation.y, want, Math.min(1, dt * 6));
    (t.wheels || []).forEach(w => { w.rotation.x += dt * sp * 9; });
    if (Math.random() < dt * 8) burst(t.g.localToWorld(new THREE.Vector3(0, .3, -2.8)), 'dust', 2, { up: .8, spread: .8 });
    if (t.d >= R.len) { t.state = 'park'; t.d = 0; t.tipped = false; t.g.position.copy(t.home); t.g.rotation.y = 0; }
  }
  function truckBed() {
    const t = G && G.truck; if (!t) return new THREE.Vector3(G ? G.cx - G.size * 1.4 : 0, 0, G ? G.cz : 0);
    t.g.updateMatrixWorld(true); return t.g.localToWorld(new THREE.Vector3(0, 1.5, -.8));
  }
  function truckLoad() { if (G && G.spoil) addSpoil(4); }

  /* ---------- particles: one instanced mesh of little cubes ---------- */
  const PAL = { dirt: [0x6b4a2b, 0x8a6a44, 0x5b4330, 0x9c7a52], leaf: [0x3f8f3f, 0x5aa84a, 0x2f7a34, 0x7cbf5a], dust: [0xc9cdd2, 0xb0b5bb, 0xdfe2e6], rock: [0x8a8f96, 0x6c6f74, 0xa3a8ae], wood: [0xc49a6c, 0xa77b4f, 0xe0c08f], water: [0x4aa3ff, 0x9fd3ff, 0x2f86e0], brick: [0xb5532f, 0x9c3f26, 0xcfc4b4], gravel: [0x9a8f7b, 0x7d7462, 0xb5ab95], confetti: [0xff6b45, 0xffcc4d, 0x4cc38a, 0x5aa2ff, 0xffffff] };
  function particles(g) {
    const N = 420, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lam(0xffffff), N), col = new THREE.Color(0xffffff);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
    for (let i = 0; i < N; i++) m.setColorAt(i, col);
    m.count = 0; g.add(m); G.pm = m; G.N = N;
  }
  function burst(pos, kind, n = 16, o = {}) {
    if (!G || !G.pm) return; const pal = PAL[kind] || PAL.dirt;
    for (let i = 0; i < n; i++) {
      if (G.parts.length >= G.N) G.parts.shift();
      const a = Math.random() * TAU, sp = (o.spread || 2.2) * (.4 + Math.random() * .8), r = o.r || .6;
      const q = { p: new THREE.Vector3(pos.x + (Math.random() - .5) * r, pos.y + Math.random() * .2, pos.z + (Math.random() - .5) * r), v: new THREE.Vector3(Math.cos(a) * sp, (o.up || 3.5) * (.6 + Math.random() * .7), Math.sin(a) * sp), life: 0, max: .9 + Math.random() * .8, s: (o.size || .12) * (.6 + Math.random() * .8), c: pal[i % pal.length], rx: Math.random() * TAU, g: o.g == null ? 9.8 : o.g };
      if (o.to) { const T = .75 + Math.random() * .2; q.v.set((o.to.x - q.p.x) / T + (Math.random() - .5) * .6, (o.up || 3) * (.9 + Math.random() * .2), (o.to.z - q.p.z) / T + (Math.random() - .5) * .6); q.max = 1.3; q.g = 2 * ((o.up || 3) * T + q.p.y - o.to.y) / (T * T); }
      q.fl = floorAt(q.p.x, q.p.z); G.parts.push(q);
    }
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
  function partsUpdate(dt) {
    const L = G.parts; for (let i = L.length - 1; i >= 0; i--) { L[i].life += dt; if (L[i].life > L[i].max) L.splice(i, 1); }
    L.forEach((q, i) => {
      q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt);
      if (q.p.y < q.fl + q.s / 2) { q.p.y = q.fl + q.s / 2; q.v.multiplyScalar(.35); q.v.y = Math.abs(q.v.y) * .3; }
      const s = q.s * Math.min(1, (q.max - q.life) / .25); q.rx += dt * 6;
      _e.set(q.rx, q.rx * .7, 0); _q.setFromEuler(_e); _s.set(s, s, s); _m.compose(q.p, _q, _s); G.pm.setMatrixAt(i, _m); G.pm.setColorAt(i, _c.set(q.c));
    });
    G.pm.count = L.length; G.pm.instanceMatrix.needsUpdate = true; if (G.pm.instanceColor) G.pm.instanceColor.needsUpdate = true;
  }
  function shake(a) { shakeT = .25; shakeA = Math.max(shakeA, a); }
  function later(ms, f) { tween({ dur: 1, delay: ms, done: f }); }

  /* ---------- voids: what has been dug (deductions put ground back) ---------- */
  function shapesOf(p) {
    const g = p.geom; if (!g) return [];
    return (g.parts || [g]).filter(s => !s.need || s.need.every(t => S.pieces.some(q => q.type === p.type && q.tag === t && q.taken))).map(s => {
      if (s.box) return { k: 0, y0: s.y0, b: s.box.slice(), c: [0, 0] };
      if (s.arc) { const [cx, cz, ri, ro, a0, a1] = s.arc; return { k: 1, y0: s.y0, b: [cx, cz, ri, ro], c: a1 >= a0 ? [a0, a1] : [a1, a0] }; }
      if (s.bell) { const [cx, cz, r, a0, a1] = s.bell; return { k: 2, y0: s.y0, b: [cx, cz, r, 0], c: [a0, a1] }; }
      if (s.poly) { const xs = s.poly.map(q => q[0]), zs = s.poly.map(q => q[1]); return { k: 0, y0: s.y0, b: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], c: [0, 0] }; }
      return null;
    }).filter(Boolean);
  }
  function syncVoids() {
    shapes = [];
    S.pieces.forEach(p => { const L = LAYER[p.type]; if (L === undefined || !p.taken || p._pending) return; shapesOf(p).forEach(s => shapes.push(Object.assign(s, { L, sign: p.ddt ? -1 : 1 }))); });
    shapes.length = Math.min(shapes.length, MAXV);
    U.uN.value = shapes.length;
    shapes.forEach((s, i) => { U.uA.value[i].set(s.k, s.y0, s.L, s.sign); U.uB.value[i].set(s.b[0], s.b[1], s.b[2], s.b[3]); U.uC.value[i].set(s.c[0], s.c[1], 0, 0); });
  }
  function inShape(s, x, y, z) {
    if (y <= s.y0 || y >= .02) return false;
    if (s.k === 0) return x > s.b[0] && x < s.b[1] && z > s.b[2] && z < s.b[3];
    const dx = x - s.b[0], dz = z - s.b[1];
    if (s.k === 1) { const r = Math.hypot(dx, dz); if (r <= s.b[2] || r >= s.b[3]) return false; let t = (Math.atan2(dz, dx) - s.c[0]) % TAU; if (t < 0) t += TAU; return t < s.c[1] - s.c[0]; }
    const u = dx * Math.cos(s.c[0]) + dz * Math.sin(s.c[0]), v = dx * Math.cos(s.c[1]) + dz * Math.sin(s.c[1]);
    return u > 0 && v > 0 && u < s.b[2] && v < s.b[2] && u * u + v * v > s.b[2] * s.b[2];
  }
  /* ground height at a plan point: lowest open void floor, raised by anything solid standing there */
  function floorAt(x, z) {
    let f = 0; const lay = [];
    shapes.forEach(s => { if (!inShape(s, x, -.001, z)) return; const L = lay[s.L] || (lay[s.L] = { y: 0, pos: false, neg: false }); if (s.sign > 0) { L.pos = true; L.y = Math.min(L.y, s.y0); } else L.neg = true; });
    lay.forEach(L => { if (L && L.pos && !L.neg) f = Math.min(f, L.y); });
    if (f < 0) S.pieces.forEach(p => {
      if (p.ent || p.ddt || LAYER[p.type] !== undefined || p.type === 'water' || p.type === 'tsdep') return;
      if (p.type === 'rock' ? p.taken : !p.taken) return;
      gl(p).forEach(q => { if (q.y1 > f && q.y1 < .6 && C.pIn([x, z], q.pts)) f = q.y1; });
    });
    return f;
  }

  /* ---------- after the engine builds piece meshes: rock is there from the start; x-ray ghosts ---------- */
  function afterPieces() {
    S.pieces.forEach(p => {
      if (p.type === 'rock') (p.mesh || []).forEach(m => { m.visible = true; });
      if (p.ent || !p.proxy || !G) return;
      const col = p.ddt ? 0xff4a3a : (GHOST[p.type] || 0xffffff);
      if (!ghostMats.has(col)) ghostMats.set(col, [new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .18, depthWrite: false }), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .8 })]);
      const [fm, lm] = ghostMats.get(col), gr = new THREE.Group(); gr.userData.p = p;
      p.proxy.forEach(m => { gr.add(new THREE.Mesh(m.geometry, fm)); gr.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), lm)); });
      gr.userData.mats = [fm, lm]; G.g.add(gr); G.ghosts.push(gr); p._ghost = gr; setGhost(gr);
    });
  }

  /* ---------- take-off visuals ---------- */
  function fx(p) {                                   // site clearance pieces (the engine animates the plants)
    const e = p.ent ? S.ents.get(p.ent) : null;
    if (p.type === 'tree' && e) {
      sfx('saw'); burst(new THREE.Vector3(e.x, .7, e.z), 'wood', 14, { up: 2, spread: 1.5 });
      later(900, () => { sfx('thud'); shake(.06); burst(new THREE.Vector3(e.x, .4, e.z), 'leaf', 26, { r: 3, up: 2.5, spread: 2 }); });
      later(1500, () => { const lg = cyl(.18, .22, 2.2, 8, lam(0x8a5a33)); lg.rotation.z = Math.PI / 2; lg.position.set(e.x, .3, e.z); G.g.add(lg); flyObj(lg, truckBed(), 0, () => { G.g.remove(lg); truckLoad(); }); });
      return;
    }
    if (p.type === 'stump' && e) { goDig(new THREE.Vector3(e.x, 0, e.z)); sfx('dig'); burst(new THREE.Vector3(e.x, .2, e.z), 'dirt', 18); return; }
    if (p.type === 'hedge' && e) { sfx('trim'); e.path.forEach(([x, z]) => burst(new THREE.Vector3(x, .8, z), 'leaf', 7, { up: 2 })); return; }
    if (p.type === 'clear') { sfx('mow'); const c = C.centroidOf(p); burst(new THREE.Vector3(c.x, .4, c.z), 'leaf', 16, { r: 2.5, up: 2 }); }
  }
  function take(p) {
    if (p._ghost) p._ghost.visible = false;
    if (p.type === 'tsdep') return heapBump(p);
    if (p.type === 'water') return pumpOut();
    if (LAYER[p.type] !== undefined) return p.ddt ? restore(p) : dig(p);
    if (p.type === 'rock') return breakRock(p);
    if (p.ddt) { (p.ddtMesh || []).forEach(m => { m.visible = true; m.scale.y = .01; tween({ dur: 600, ease: E.back, update: k => { m.scale.y = Math.max(.01, k); } }); }); sfx('swoosh'); return; }
    build(p);
  }
  function center(m) {
    if (m.userData.cent) return;
    m.geometry = m.geometry.clone(); m.geometry.computeBoundingBox(); const c = new THREE.Vector3(); m.geometry.boundingBox.getCenter(c);
    m.geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c); m.userData.cent = c;
  }
  function flyObj(m, dest, delay, done) {
    const c0 = m.position.clone(), lift = Math.max(c0.y, 0) + 2.4;
    tween({ dur: 600, delay, ease: E.out, update: k => { m.position.y = c0.y + (lift - c0.y) * k; } })
      .then(() => tween({ dur: 850, update: k => { m.position.set(c0.x + (dest.x - c0.x) * k, lift + (dest.y - lift) * k + Math.sin(k * Math.PI) * 1.6, c0.z + (dest.z - c0.z) * k); m.scale.setScalar(Math.max(.02, 1 - k * .9)); } }))
      .then(() => { m.visible = false; if (done) done(); });
  }
  function dig(p) {
    S.pieces.forEach(q => { if (q.geom && q.geom.parts && q.geom.parts.some(s => s.need)) q._gl = null; });   // corner squares open when the second run is dug
    gl(p).forEach(q => G.g.add(new THREE.Mesh(C.prism(q.pts, q.y0, 0), M.hole)));
    syncVoids();
    const c = C.centroidOf(p); goDig(c); sfx('dig'); shake(p.type === 'trench' ? .08 : .05);
    burst(new THREE.Vector3(c.x, 0, c.z), 'dirt', 22, { r: 1.2 });
    const heap = p.type === 'topsoil' && C.heaps().topsoil, dest = heap ? heap.position.clone().setY(1) : spoilTop();
    const vol = Math.abs(C.pieceSq(p) * (p.type === 'topsoil' ? (S.scen.topsoilDepth || .15) : 1));
    (p.mesh || []).forEach((m, i) => { center(m); m.visible = true; m.position.copy(m.userData.cent); m.scale.set(1, 1, 1); flyObj(m, dest, 250 + i * 60, () => { if (i === 0) { if (heap) C.growHeap('topsoil', vol); else addSpoil(vol); } }); });
    if (p.type === 'trench') seep(p);
  }
  function restore(p) {                              // a deduction: that part was never dug, put the ground back
    p._pending = true; sfx('swoosh');
    const parts = gl(p).map(q => { const m = new THREE.Mesh(C.prism(q.pts, q.y0, 0), p.type === 'topsoil' ? C.MAT.topsoil : C.MAT.soil); center(m); const c0 = m.userData.cent.clone(); m.position.set(c0.x, c0.y + 3, c0.z); G.g.add(m); return { m, c0 }; });
    let left = parts.length;
    parts.forEach(({ m, c0 }, i) => tween({ dur: 650, delay: i * 60, ease: E.back, update: k => { m.position.y = c0.y + 3 * (1 - k); } }).then(() => {
      if (--left) return;
      p._pending = false;
      gl(p).forEach(q => {
        G.g.add(new THREE.Mesh(C.prism(q.pts, q.y0, 0), [M.none, M.soil]));                 // walls of the ground kept
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(q.pts.concat([q.pts[0]]).map(([x, z]) => new THREE.Vector3(x, .04, z))), new THREE.LineDashedMaterial({ color: 0xff4a3a, dashSize: .35, gapSize: .2 }));
        l.computeLineDistances(); G.g.add(l);
      });
      syncVoids(); sfx('thud'); burst(new THREE.Vector3(c0.x, .05, c0.z), 'dirt', 10);
      parts.forEach(o => G.g.remove(o.m));
    }));
  }
  function breakRock(p) {
    const c = C.centroidOf(p); goDig(c, 'break'); sfx('breaker'); shake(.12);
    (p.mesh || []).forEach((m, i) => {
      center(m); const c0 = m.userData.cent.clone(); m.visible = true;
      tween({ dur: 700, update: k => { m.position.set(c0.x + (Math.random() - .5) * .08 * (1 - k), c0.y, c0.z + (Math.random() - .5) * .08 * (1 - k)); } })
        .then(() => { burst(c0.clone().setY(c0.y + .25), 'rock', 8, { up: 2.5, spread: 1.2 }); flyObj(m, spoilTop(), 0, () => { if (i === 0) addSpoil(Math.abs(C.pieceSq(p)) + 1); }); });
    });
  }
  function seep(p) {                                 // ground water collects in an open trench until it is pumped
    const w = S.pieces.find(q => q.type === 'water'); if (!w || w.taken) return;
    gl(p).forEach(q => {
      const y0 = q.y0 + .01, m = new THREE.Mesh(C.prism(q.pts, y0, q.y0 + .26), M.water);
      m.userData.y0 = y0; m.userData.at = q.pts[0]; m.scale.y = .001; m.position.y = y0 * .999; G.g.add(m); G.waters.push(m);
      tween({ dur: 1300, delay: 900, update: k => { const s = Math.max(.001, k); m.scale.y = s; m.position.y = y0 * (1 - s); } });
    });
  }
  function pumpOut() {
    sfx('pump');
    if (!G.waters.length) {
      const m = new THREE.Mesh(C.prism(G.out, .02, .05), M.water.clone()); G.g.add(m);
      tween({ dur: 1400, update: k => { m.material.opacity = .45 * (1 - k); } }).then(() => G.g.remove(m));
      C.toast('Disposal of water is one Item: the pump keeps every excavation dry while the work goes on.'); return;
    }
    const [ax, az] = G.waters[0].userData.at, px = ax - .9, pz = az - .9;
    G.pump.position.set(px, 3, pz); G.pump.visible = true; G.pumpT = 5.5;
    tween({ dur: 600, ease: E.back, update: k => { G.pump.position.y = 3 * (1 - k); } });
    // spray: water arcs from the pump out over the fence into the drain, for a few seconds
    const out = new THREE.Vector3(G.x0 - 3, .2, pz);
    for (let i = 0; i < 18; i++) later(700 + i * 200, () => {
      if (!G.pump.visible) return;
      G.pump.position.x = px + (Math.random() - .5) * .05; G.pump.position.z = pz + (Math.random() - .5) * .05;
      burst(new THREE.Vector3(px - .4, .9, pz), 'water', 4, { up: 3, spread: .3, to: out });
      if (i % 4 === 0) { sfx('splash'); burst(out, 'water', 4, { up: 1, spread: .6 }); }
    });
    G.waters.forEach(w => { tween({ dur: 3800, delay: 700, update: k => { const s = Math.max(.001, 1 - k); w.scale.y = s; w.position.y = w.userData.y0 * (1 - s); } }).then(() => G.g.remove(w)); });
    G.waters = [];
  }
  function heapBump(p) {
    const m = C.heaps().topsoil; if (!m) return; sfx(p.ddt ? 'swoosh' : 'thud'); burst(m.position.clone().setY(.5), 'dirt', 10, { r: 1.5 });
    const s = m.scale.x || 1; tween({ dur: 700, ease: E.back, update: k => { const q = s * (1 + Math.sin(k * Math.PI) * (p.ddt ? -.15 : .25)); m.scale.set(q, m.scale.y, q); } });
  }
  function grow(m, axis, dur, delay, steps) {
    m.geometry.computeBoundingBox(); const lo = m.geometry.boundingBox.min[axis];
    const set = s => { m.scale[axis] = Math.max(.001, s); m.position[axis] = lo * (1 - m.scale[axis]); };
    m.visible = true; set(.001);
    tween({ dur, delay, ease: E.out, update: k => set(steps ? Math.ceil(k * steps) / steps : k) });
  }
  function drop(m, delay) { m.visible = true; m.position.y = 3; tween({ dur: 750, delay, ease: E.back, update: k => { m.position.y = 3 * (1 - k); } }); }
  function build(p) {
    const ms = p.mesh || []; if (!ms.length) return;
    const c = C.centroidOf(p), t = p.type;
    if (t === 'blinding' || t === 'fdn' || t === 'bed') { sfx('pour'); if (G.mixer) G.mixer.spin = 2.5; ms.forEach((m, i) => grow(m, 'y', 1100, i * 40)); burst(c, 'dust', 14, { up: 1.5, spread: 1 }); return; }
    if (t === 'bwk') { sfx('brick'); ms.forEach((m, i) => grow(m, 'y', 1500, i * 30, 18)); burst(c, 'brick', 10, { up: 1.5 }); return; }
    if (t === 'dpm') { sfx('swoosh'); ms.forEach((m, i) => grow(m, 'x', 900, i * 40)); return; }
    if (t === 'hardcore' || t === 'handpack') { sfx('gravel'); shake(.05); ms.forEach((m, i) => drop(m, i * 60)); burst(c, 'gravel', 18, { up: 2 }); return; }
    sfx('thunk'); ms.forEach((m, i) => drop(m, i * 60));
  }
  function celebrate() {
    if (!G) return; sfx('level');
    for (let i = 0; i < 6; i++) later(i * 180, () => burst(new THREE.Vector3(G.x0 + Math.random() * (G.x1 - G.x0), 7, G.z0 + Math.random() * (G.z1 - G.z0)), 'confetti', 30, { up: 2, spread: 3, size: .18, g: 3 }));
  }

  /* ---------- x-ray, section cut ---------- */
  function applyXray() {
    [M.grass, M.soil].forEach(m => { m.transparent = xray; m.opacity = xray ? .18 : 1; m.depthWrite = !xray; m.needsUpdate = true; });
    M.hole.transparent = xray; M.hole.opacity = xray ? .45 : 1; M.hole.depthWrite = !xray; M.hole.needsUpdate = true;
    if (G) G.ghosts.forEach(setGhost);
  }
  function setXray(on) { xray = on; applyXray(); if (on) emit('xray'); }
  /* where to dig: pieces for the tool in hand glow through the ground in the tool colour
     (deductions darker, the next piece brighter), with a bobbing ▼ over each */
  let guideOn = null, gT = 0;
  const guideMats = new Map(), arrowGeo = new THREE.ConeGeometry(.32, .75, 8); arrowGeo.rotateX(Math.PI);
  function tint(col, p, next) { const c = new THREE.Color(col); if (p.ddt) c.multiplyScalar(.55); if (next) c.offsetHSL(0, 0, .14); return '#' + c.getHexString(); }
  function gMat(hex) {
    if (!guideMats.has(hex)) guideMats.set(hex, [new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .35, depthTest: false, depthWrite: false }), new THREE.LineBasicMaterial({ color: hex, transparent: true, depthTest: false }), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .95, depthTest: false })]);
    return guideMats.get(hex);
  }
  function setGhost(gh) {
    const p = gh.userData.p, [fm, lm] = gh.userData.mats, g = guideOn;
    const on = !p.taken && g && g.types.includes(p.type);
    if (on) { const [gf, gl2] = gMat(tint(g.col, p, p === g.next)); gh.children.forEach((m, i) => { m.material = i % 2 ? gl2 : gf; m.renderOrder = 9; }); gh.visible = true; return; }
    gh.children.forEach((m, i) => { m.material = i % 2 ? lm : fm; m.renderOrder = 0; }); gh.visible = xray && !p.taken;
  }
  function guide(g) {
    guideOn = g; if (!G) return;
    G.arrows.forEach(a => G.g.remove(a)); G.arrows = [];
    G.ghosts.forEach(setGhost);
    if (!g) return;
    S.pieces.forEach(p => {
      if (p.taken || !g.types.includes(p.type)) return;
      const heap = p.type === 'tsdep' && C.heaps().topsoil; if (!heap && !p.ent && !p.geom) return;
      const nx = p === g.next, c = heap ? heap.position.clone().setY(1.2) : C.centroidOf(p), a = new THREE.Mesh(arrowGeo, gMat(tint(g.col, p, nx))[2]);
      a.position.set(c.x, c.y + (nx ? 1.7 : 1.1), c.z); a.scale.setScalar(nx ? 1.6 : .85); a.renderOrder = 10; a.userData.y = a.position.y; a.userData.ph = Math.random() * 6;
      G.g.add(a); G.arrows.push(a);
    });
  }
  function setSection(on) { section = on; if (G) G.cap.visible = on; const w = document.querySelector('.cutr'); if (w) w.hidden = !on; if (on) emit('section'); }
  function setCut(v) { C.secPlane.constant = v; if (G) G.cap.position.z = v - .002; const r = document.getElementById('cutR'); if (r && +r.value !== v) r.value = v; }
  function cutUI() { const r = document.getElementById('cutR'); if (!r || !G) return; r.min = G.z0 + .3; r.max = G.z1 - .3; r.value = C.secPlane.constant; }
  function moveCut(d) { if (!section || !G) return; setCut(clamp(C.secPlane.constant + d, G.z0 + .3, G.z1 - .3)); }

  /* ---------- walk mode ---------- */
  const walk = { on: false, yaw: 0, pitch: -.1, keys: {}, pos: new THREE.Vector3(), look: null, step: 0 };
  const TOUCH = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches;
  function setWalk(on) {
    if (on && TOUCH()) { C.toast('Walk mode needs a keyboard and mouse. Open QSflix on a laptop or desktop computer to walk the site.'); sfx('bad'); return; }
    if (walk.on === on || !G) return; walk.on = on; controls.enabled = !on;
    const b = document.getElementById('walkB'); if (b) b.classList.toggle('on', on);
    const h = document.getElementById('walkHint'); if (h) h.hidden = !on;
    if (on) {
      const d = new THREE.Vector3().subVectors(controls.target, camera.position);
      walk.yaw = Math.atan2(-d.x, -d.z); walk.pitch = -.12; walk.keys = {};
      walk.pos.set(clamp(camera.position.x, G.x0 + 1, G.x1 - 1), 0, clamp(camera.position.z, G.z0 + 1, G.z1 - 1)); walk.pos.y = floorAt(walk.pos.x, walk.pos.z) + 1.7;
      emit('walk');
    } else C.fitCamera();
  }
  function walkStep(dt) {
    const k = walk.keys, f = new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw)), r = new THREE.Vector3(Math.cos(walk.yaw), 0, -Math.sin(walk.yaw)), mv = new THREE.Vector3();
    if (k.w || k.arrowup) mv.add(f); if (k.s || k.arrowdown) mv.sub(f); if (k.a || k.arrowleft) mv.sub(r); if (k.d || k.arrowright) mv.add(r);
    if (mv.lengthSq()) { walk.pos.addScaledVector(mv.normalize(), (k.shift ? 7 : 3.5) * dt); walk.step += dt; if (walk.step > (k.shift ? .3 : .45)) { walk.step = 0; sfx('step'); } }
    walk.pos.x = clamp(walk.pos.x, G.x0 - 6, G.x1 + 6); walk.pos.z = clamp(walk.pos.z, G.z0 - 6, G.z1 + 6);
    walk.pos.y += (floorAt(walk.pos.x, walk.pos.z) + 1.7 - walk.pos.y) * Math.min(1, dt * 8);
    camera.position.copy(walk.pos); camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
  }
  const typing = e => e.target && e.target.matches && e.target.matches('input,select,textarea');
  addEventListener('keydown', e => {
    if (typing(e)) return; const k = e.key.toLowerCase();
    if (k === 'v' && !e.ctrlKey && !e.metaKey) { setWalk(!walk.on); return; }
    if (k === '[' || k === ']') { moveCut(k === ']' ? .25 : -.25); return; }
    if (!walk.on) return;
    if (k === 'escape') { setWalk(false); return; }
    walk.keys[k] = true; if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { walk.keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { walk.keys = {}; });
  canvas.addEventListener('pointerdown', e => { if (walk.on) walk.look = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => { walk.look = null; });
  canvas.addEventListener('pointermove', e => {
    if (!walk.on || !walk.look || !e.buttons) return;
    walk.yaw -= (e.clientX - walk.look.x) * .004; walk.pitch = clamp(walk.pitch - (e.clientY - walk.look.y) * .004, -1.3, 1.2); walk.look = { x: e.clientX, y: e.clientY };
  });

  /* ---------- extra buttons: sound, walk, move the cut ---------- */
  function ensureDom() {
    const hud = document.querySelector('.hud-r');
    if (hud && !document.getElementById('muteB')) {
      const b = document.createElement('button'); b.className = 'ico'; b.id = 'muteB';
      const sync = () => { b.textContent = muted ? '🔇' : '🔊'; b.title = muted ? 'Sound is off' : 'Sound is on'; b.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound'); };
      b.addEventListener('click', () => { setMuted(!muted); sync(); sfx('tool'); }); sync();
      hud.insertBefore(b, document.getElementById('helpB'));
    }
    if (hud && !document.getElementById('fsB') && !TOUCH() && document.fullscreenEnabled) {
      const f = document.createElement('button'); f.className = 'ico'; f.id = 'fsB'; f.title = 'Full screen'; f.setAttribute('aria-label', 'Full screen'); f.textContent = '⛶';
      f.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });
      document.addEventListener('fullscreenchange', () => { f.classList.toggle('on', !!document.fullscreenElement); f.title = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
      hud.insertBefore(f, document.getElementById('helpB'));
    }
    const rail = document.querySelector('.rail');
    if (rail && !document.getElementById('moodB')) { const b = document.createElement('button'); b.className = 'ico'; b.id = 'moodB'; rail.insertBefore(b, rail.firstChild);
      // a small menu: pick a mood, or let the day turn on its own
      const pop = document.createElement('div'); pop.className = 'mood-pop'; pop.hidden = true;
      pop.innerHTML = MOODS.map(m => `<button data-m="${m}">${MOOD_ICON[m]} ${m[0].toUpperCase() + m.slice(1)}</button>`).join('') + '<button data-m="auto">🔁 Day cycle</button><label><input type="checkbox" id="ambChk" checked> Nature sounds</label>';
      document.body.appendChild(pop);
      b.addEventListener('click', e => { e.stopPropagation(); if (!pop.hidden) { pop.hidden = true; return; } const r = b.getBoundingClientRect(); pop.style.top = r.top + 'px'; pop.style.left = Math.max(8, r.left - 178) + 'px'; pop.hidden = false; syncPop(); });
      pop.addEventListener('click', e => { const o = e.target.closest('[data-m]'); if (!o) return; if (o.dataset.m === 'auto') { autoMood = !autoMood; autoT = 0; } else { autoMood = false; setMood(o.dataset.m); } syncPop(); });
      pop.querySelector('#ambChk').addEventListener('change', e => { ambOn = e.target.checked; });
      document.addEventListener('click', e => { if (!pop.contains(e.target) && e.target !== b) pop.hidden = true; });
      const syncPop = () => pop.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === 'auto' ? autoMood : (!autoMood && x.dataset.m === mood)));
    }
    if (rail && !document.getElementById('walkB')) { const b = document.createElement('button'); b.className = 'ico'; b.id = 'walkB'; b.title = 'Walk around the site (V)'; b.textContent = 'Walk (V)'; b.addEventListener('click', () => setWalk(!walk.on)); rail.appendChild(b); }
    const sec = document.getElementById('secB');
    if (sec && !document.getElementById('cutR')) {
      const w = document.createElement('label'); w.className = 'cutr'; w.hidden = !section;
      w.innerHTML = '<span>Move the cut · [ ]</span><input type="range" id="cutR" step="0.05" aria-label="Move the section cut">';
      sec.after(w); w.querySelector('input').addEventListener('input', e => setCut(+e.target.value));
    }
    const st = document.querySelector('.stagecol');
    if (st && !document.getElementById('walkHint')) { const h = document.createElement('div'); h.className = 'walkhint'; h.id = 'walkHint'; h.hidden = true; h.innerHTML = `<b>🚶 Walk mode</b>
      <div class="wk"><div class="wk-keys"><span></span><kbd>W</kbd><span></span><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><small>move</small></div>
      <div class="wk"><span class="wk-mouse">🖱</span><small>drag to look</small></div>
      <div class="wk"><kbd class="w">Shift</kbd><small>run</small></div>
      <div class="wk"><kbd>↑</kbd><kbd>↓</kbd><small>also move</small></div>
      <div class="wk"><kbd class="w">Esc</kbd><small>leave</small></div>`; st.appendChild(h); }
  }

  /* ---------- every frame ---------- */
  function frame(now) {
    const dt = Math.min(.05, lastT ? (now - lastT) / 1000 : .016); lastT = now;
    if (!G) return;
    if (walk.on) walkStep(dt);
    excUpdate(G.exc, dt); truckUpdate(G.truck, dt);
    if (G.mixer) { G.mixer.spin = Math.max(0, G.mixer.spin - dt); G.mixer.rot.rotation.z += dt * (.6 + G.mixer.spin * 5); }
    if (G.pumpT > 0) { G.pumpT -= dt; if (G.pumpT <= 0) G.pump.visible = false; }
    partsUpdate(dt); moodUpdate(dt, now);
    gT += dt; guideMats.forEach(([f]) => { f.opacity = .2 + .25 * (.5 + .5 * Math.sin(gT * 4)); });
    G.arrows.forEach(a => { a.position.y = a.userData.y + Math.sin(gT * 4 + a.userData.ph) * .18; a.rotation.y += dt * 2; });
    if (shakeT > 0 && !walk.on) { shakeT -= dt; off.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(shakeA * Math.max(0, shakeT) * 6); camera.position.add(off); }
    else { off.set(0, 0, 0); shakeA = 0; }
  }
  function after() { if (off.lengthSq()) camera.position.sub(off); }

  return { buildSite, afterPieces, fx, take, frame, after, celebrate, setXray, setSection, floorAt, walking: () => walk.on, setWalk, guide, setMood, mood: () => mood };
}
