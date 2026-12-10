/* QSflix 3D labs — game UI layer.
   Sits on top of engine.js without changing it: level select, quest card,
   progress bar, XP, how-to-play tour, settings and panel tabs.
   It reads the engine state (window.__lab) and drives the engine's own controls. */
const $ = s => document.querySelector(s);
import { sfx } from './world.js?v=13';
const ROUND = {
  count: ['Round 0 · Count', 'Count every tree and stump into its girth stage'],
  dig: ['Round 1 · Dig & Merge', 'Take off each piece, then merge like lines'],
  sort: ['Round 2 · Sort', 'Put each slip in its unit'],
  order: ['Round 3 · Order', 'Put the items in taking-off order'],
  square: ['Round 4 · Square it', 'Work out each squaring'],
  query: ['Round 5 · Query list', 'Pick the right assumption'],
  done: ['Level complete', 'Pick another level or play again'],
};
const STARS = { Starter: 1, Short: 1, Standard: 2, Full: 3, Random: 2 };
const TOUR = [
  { el: '.quest', t: 'Your mission', p: 'This card tells you which round you are in, what the tool in your hand does, and how far you have got.' },
  { el: '#hotbar', t: 'Pick the right tool', p: 'Press 1–9 or click a slot to choose the method: strip, dig, trench, concrete… Using the wrong tool on a piece is a miss. Enter takes off the next piece for your tool, and V lets you walk around the site.' },
  { el: '#stepBar', t: 'Your next step', p: 'This big button always says the next thing to do. Press it, or click the glowing piece on the site yourself. ◀ shows the steps you have already done, one by one, so you never miss an instruction.' },
  { el: '.tray', t: 'Take off one piece at a time', p: 'Click a piece here, or click it on the 3D site. It is lifted out and written on the dimension paper as its own 1/ line.' },
];

export function startUI() {
  const SB = document.body.classList.contains('sandbox');
  // the menu: Part 1 labs, Sandbox, home
  const here = location.pathname.includes('wblff') ? 'wb' : 'sc', oldLink = document.querySelector('.hud-r a.bev.ghost');
  if (oldLink) {
    const on = (lab, sb) => here === lab && SB === sb ? ' class="on" aria-current="page"' : '';
    const w = document.createElement('div'); w.className = 'menu';
    w.innerHTML = `<button class="bev menu-b" aria-haspopup="true" aria-expanded="false" aria-label="Menu">☰<span class="mt"> Menu</span></button><div class="menu-p" hidden>
      <p class="menu-h">Part 1 · take-off labs</p>
      <a href="../wblff/"${on('wb', false)}><b>WBLFF Lab</b><small>Topsoil to slab · scored levels</small></a>
      <a href="../site-clearance/"${on('sc', false)}><b>Site Clearance Lab</b><small>Trees, stumps, hedges, undergrowth · scored levels</small></a>
      <p class="menu-h">Sandbox · explore and have fun</p>
      <a href="../wblff/?mode=sandbox"${on('wb', true)}><b>WBLFF Sandbox</b><small>Dig, pour and build in any order · no marks</small></a>
      <a href="../site-clearance/?mode=sandbox"${on('sc', true)}><b>Site Clearance Sandbox</b><small>Fell, grub and clear · random sites</small></a>
      <p class="menu-h">QSflix</p>
      <a href="../../"><b>Home</b><small>All modules and courses</small></a></div>`;
    oldLink.replaceWith(w);
    const b = w.querySelector('.menu-b'), p = w.querySelector('.menu-p'), set = v => { p.hidden = !v; b.setAttribute('aria-expanded', String(v)); };
    b.addEventListener('click', e => { e.stopPropagation(); set(p.hidden); });
    document.addEventListener('click', e => { if (!w.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  }
  // phone: the task card shows two lines; "More" opens the rest
  const qc = document.querySelector('.quest'), qm = document.getElementById('msg');
  if (qc && qm) {
    const mb = document.createElement('button'); mb.className = 'q-more'; mb.type = 'button'; mb.textContent = 'More ▾';
    qm.after(mb);
    const tog = () => { const o = qc.classList.toggle('open'); mb.textContent = o ? 'Less ▴' : 'More ▾'; };
    mb.addEventListener('click', tog); qm.addEventListener('click', () => { if (matchMedia('(max-width:600px)').matches) tog(); });
  }
  if (SB) {
    const k = document.querySelector('.lv-k'); if (k) k.textContent = (here === 'wb' ? 'WBLFF' : 'Site Clearance') + ' Sandbox · free play, no marks';
    const t = document.getElementById('lvTitle'); if (t) t.textContent = 'Pick a site to play with';
    const f = document.querySelector('.lv-foot'); if (f) f.textContent = 'Use any tool in any order, dig and build everything, walk the site, and try X-ray and the section cut. Nothing here is marked.';
  }
  const S = window.__lab; if (!S) return;
  const vs = $('#version');

  /* ---- level select ---- */
  function thumb(sc) {
    const pts = sc.outline; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(([x, z]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    const W = 240, H = 110, s = Math.min((W - 20) / (x1 - x0), (H - 20) / (z1 - z0)), ox = (W - (x1 - x0) * s) / 2, oz = (H - (z1 - z0) * s) / 2;
    const P = ([x, z]) => `${(ox + (x - x0) * s).toFixed(1)},${(oz + (z - z0) * s).toFixed(1)}`;
    let g = `<polygon points="${pts.map(P).join(' ')}" fill="#3d5a2e" stroke="#7fae5a" stroke-width="1.5"/>`;
    (sc.lines || []).forEach(l => { g += `<polyline points="${l.pts.map(P).join(' ')}" fill="none" stroke="#ffcc4d" stroke-width="1.5" stroke-dasharray="4 3"/>`; });
    (sc.entities || []).forEach(e => {
      if (e.type === 'hedge') g += `<polyline points="${e.path.map(P).join(' ')}" fill="none" stroke="#6fcf4f" stroke-width="3"/>`;
      else { const [cx, cz] = P([e.x, e.z]).split(','); g += `<circle cx="${cx}" cy="${cz}" r="${e.type === 'tree' ? 3.2 : 2.4}" fill="${e.type === 'tree' ? '#2f9e44' : '#d9c49b'}"/>`; }
    });
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${g}</svg>`;
  }
  function count(sc) { return (sc.entities || []).length + (sc.pieces || []).length; }
  /* ---- saved results and badges (kept in this browser) ---- */
  const KEYB = 'qsflix-lab-best', KEYG = 'qsflix-lab-badges';
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  const idOf = sc => S.lab + ':' + (sc.id || sc.title);
  const bestOf = sc => { const b = load(KEYB, {})[idOf(sc)]; return b == null ? null : b; };
  const BADGES = [
    { id: 'first', ic: '⛏️', name: 'First dig', d: 'Take off your first piece.' },
    { id: 'streak', ic: '🧰', name: 'Right tool', d: 'Ten right answers in a row.' },
    { id: 'merge', ic: '🔗', name: 'Timesing', d: 'Merge two 1/ lines into 2/.' },
    { id: 'big', ic: '🧮', name: 'Big merge', d: 'Merge five or more pieces into one line.' },
    { id: 'walk', ic: '🚶', name: 'Site walk', d: 'Walk the site in walk mode (V).' },
    { id: 'xray', ic: '🔍', name: 'Under the ground', d: 'Use X-ray or the section cut.' },
    { id: 'clean', ic: '✨', name: 'Clean sheet', d: 'Finish a level with no mistakes.' },
    { id: 'champ', ic: '🏆', name: 'Lab champion', d: 'Finish every level in this lab.' },
  ];
  function badge(id) {
    const have = load(KEYG, []); if (have.includes(id)) return; have.push(id); save(KEYG, have);
    const b = BADGES.find(x => x.id === id); if (!b) return; sfx('badge');
    const el = document.createElement('div'); el.className = 'badge-pop'; el.setAttribute('role', 'status');
    el.innerHTML = `<span class="bi">${b.ic}</span><span><small>Badge unlocked</small><b>${b.name}</b>${b.d}</span>`;
    document.body.appendChild(el); setTimeout(() => el.classList.add('out'), 2600); setTimeout(() => el.remove(), 3200);
  }
  addEventListener('qs', e => {
    const t = e.detail.t;
    if (t === 'take') badge('first');
    if (t === 'merge') { badge('merge'); if (e.detail.v >= 5) badge('big'); }
    if (t === 'walk') badge('walk');
    if (t === 'xray' || t === 'section') badge('xray');
  });
  function finishLevel() {
    if (document.body.classList.contains('sandbox')) return;
    const g = S.game, acc = g.att ? Math.round(g.ok / g.att * 100) : 100, all = load(KEYB, {}), k = idOf(S.scen);
    if (all[k] == null || acc > all[k]) { all[k] = acc; save(KEYB, all); }
    if (!g.mistakes.length) badge('clean');
    if (S.cfg.scenarios.every(sc => all[idOf(sc)] != null)) badge('champ');
  }
  function badgeRow() { const have = load(KEYG, []); return `<div class="lv-badges"><b>Badges ${have.length}/${BADGES.length}</b>${BADGES.map(b => `<span class="${have.includes(b.id) ? 'on' : ''}" title="${b.name}: ${b.d}">${b.ic}</span>`).join('')}</div>`; }
  function buildLevels() {
    const list = S.cfg.scenarios.map((sc, i) => ({ sc, v: String(i) }));
    let h = list.map(({ sc, v }, i) => {
      const st = STARS[sc.difficulty] || 2, best = bestOf(sc), won = best == null ? 0 : best >= 100 ? 3 : best >= 80 ? 2 : best >= 50 ? 1 : 0;
      return `<button class="lv-card" data-v="${v}">${thumb(sc)}<span class="lv-b"><span class="lv-n">LEVEL ${i + 1}</span><h3>${sc.title.replace(/^\w+-\d+\s*/, '')}</h3><span class="stars" title="${best == null ? 'Not finished yet' : 'Your best: ' + best + '%'}">${'★'.repeat(won)}${'☆'.repeat(3 - won)} <small>${best == null ? 'not played' : 'best ' + best + '%'}</small></span><p>${sc.job}</p><span class="tagline"><span>${'●'.repeat(st)}${'○'.repeat(3 - st)} ${sc.difficulty || ''}</span><span>${sc.drawingNo || ''}</span><span>${count(sc) || 'auto'} pieces</span>${sc.scale ? `<span>${sc.scale}</span>` : ''}</span></span></button>`;
    }).join('');
    if (S.cfg.generate) h += `<button class="lv-card" data-v="gen"><svg viewBox="0 0 240 110" aria-hidden="true"><text x="120" y="68" text-anchor="middle" font-size="44" fill="#ffcc4d">🎲</text></svg><span class="lv-b"><span class="lv-n">BONUS</span><h3>Random site</h3><span class="stars">★★☆</span><p>A new layout every time. Good for practice before the test.</p></span></button>`;
    $('#lvGrid').innerHTML = h;
    const old = document.querySelector('.lv-badges'); if (old) old.remove();
    const lf = document.querySelector('.lv-foot'); if (lf) lf.insertAdjacentHTML('beforebegin', badgeRow());
  }
  function openLevels() { buildLevels(); $('#levels').hidden = false; const c = $('#lvGrid .lv-card'); if (c) c.focus(); }
  function pickLevel(v) {
    vs.value = v; vs.dispatchEvent(new Event('change'));
    $('#levels').hidden = true; syncTitle();
    try { if (!localStorage.getItem('qsflix-lab-tour')) { localStorage.setItem('qsflix-lab-tour', '1'); setTimeout(() => tour(0), 400); } } catch (e) {}
  }
  $('#lvGrid').addEventListener('click', e => { const c = e.target.closest('.lv-card'); if (c) pickLevel(c.dataset.v); });
  $('#levels').addEventListener('keydown', e => { if (e.key === 'Escape') $('#levels').hidden = true; });
  $('#levels').addEventListener('click', e => { if (e.target.id === 'levels') $('#levels').hidden = true; });
  $('#levelB').addEventListener('click', openLevels);
  const gen = $('#genB'); if (gen) gen.addEventListener('click', () => { $('#setPop').hidden = true; syncTitle(); });
  function syncTitle() { const sc = S.scen; if (!sc) return; $('#lvlTitle').textContent = sc.title; }

  /* ---- settings popover ---- */
  const setB = $('#setB'), pop = $('#setPop');
  setB.addEventListener('click', e => { e.stopPropagation(); pop.hidden = !pop.hidden; setB.setAttribute('aria-expanded', !pop.hidden); });
  document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target) && e.target !== setB) { pop.hidden = true; setB.setAttribute('aria-expanded', 'false'); } });

  /* ---- legend + tray collapse ---- */
  $('#legT').addEventListener('click', () => { const l = $('#legend'); l.hidden = !l.hidden; $('#legT').setAttribute('aria-expanded', !l.hidden); $('#legT i').textContent = l.hidden ? '▸' : '▾'; });
  $('#todoT').addEventListener('click', () => { $('#todoT i').textContent = $('#todoList').hidden ? '▸' : '▾'; });

  /* ---- side tabs: paper / piece cards ---- */
  document.querySelectorAll('.side-tabs button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.side-tabs button').forEach(x => x.classList.toggle('on', x === b));
    const cards = b.dataset.st === 'cards';
    $('#shelf').hidden = !cards; $('#paper').hidden = cards; $('.viewseg').hidden = cards;
  }));

  /* ---- how-to-play tour with a spotlight ring ---- */
  let ring = null, tstep = 0;
  function tour(i) {
    tstep = i; const st = TOUR[i]; if (!st) return endTour();
    const tgt = $(st.el); $('#tour').hidden = false;
    $('#tourN').textContent = `How to play · ${i + 1} of ${TOUR.length}`; $('#tourT').textContent = st.t; $('#tourP').textContent = st.p;
    $('#tourNext').textContent = i === TOUR.length - 1 ? 'Start playing' : 'Next';
    let back = $('#tourBack'); if (!back) { back = document.createElement('button'); back.id = 'tourBack'; back.className = 'bev'; back.textContent = '← Back'; back.addEventListener('click', () => tour(Math.max(0, tstep - 1))); $('#tourSkip').after(back); }
    back.disabled = i === 0;
    const tr = tgt && tgt.offsetParent !== null ? tgt.getBoundingClientRect() : null;
    $('#tour').style.placeItems = tr && tr.top + tr.height / 2 < innerHeight / 2 && tr.height < innerHeight * .6 ? 'end center' : (tr && tr.top > innerHeight / 2 ? 'start center' : 'center');
    if (!ring) { ring = document.createElement('div'); Object.assign(ring.style, { position: 'fixed', zIndex: 39, pointerEvents: 'none', borderRadius: '8px', boxShadow: '0 0 0 3px #ffcc4d, 0 0 0 9999px rgba(5,8,12,.55)', transition: 'all .3s' }); document.body.appendChild(ring); }
    if (tgt && tgt.offsetParent !== null) { const r = tgt.getBoundingClientRect(); Object.assign(ring.style, { display: 'block', left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: Math.min(r.height, innerHeight - r.top) + 8 + 'px' }); }
    else ring.style.display = 'none';
    $('#tour').style.background = 'transparent';
    $('#tourNext').focus();
  }
  function endTour() { $('#tour').hidden = true; if (ring) ring.style.display = 'none'; }
  $('#tourNext').addEventListener('click', () => tour(tstep + 1));
  $('#tourSkip').addEventListener('click', endTour);
  $('#tour').addEventListener('keydown', e => { if (e.key === 'Escape') endTour(); else if (e.key === 'ArrowLeft' && tstep > 0) tour(tstep - 1); else if (e.key === 'ArrowRight') tour(tstep + 1); });
  $('#helpB').addEventListener('click', () => tour(0));

  /* ---- live HUD: quest title, progress, XP, selection ---- */
  let lastOk = 0, lastAtt = 0, lastPhase = '', xp = 0;
  function xpPop(ok, gain = 10, mult = 1) {
    const q = $('#nextB').getBoundingClientRect(), d = document.createElement('div');
    d.className = 'xp ' + (ok ? 'ok' : 'no'); d.textContent = ok ? `+${gain} XP${mult > 1 ? ' ×' + mult : ''}` : 'Miss';
    d.style.left = (q.left + q.width / 2 - 30) + 'px'; d.style.top = (q.top - 8) + 'px';
    document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
  }
  function progress() {
    const ph = S.phase;
    if (ph === 'count') { const c = [...S.ents.values()].filter(e => e.type === 'tree' || e.type === 'stump'); return [c.filter(e => e.counted).length, c.length, 'counted']; }
    if (ph === 'dig') {
      const t = S.pieces.filter(p => p.taken).length, n = S.pieces.length;
      if (t < n) return [t, n, 'pieces off'];
      const keys = new Set(S.items.map(i => i.key)).size; return [keys, S.items.length, S.items.length > keys ? `items · merge down to ${keys}` : 'all merged · press Check'];
    }
    if (ph === 'square') { const ls = S.lines; return [ls.filter(l => l.ok).length, ls.length, 'squared']; }
    if (ph === 'query') { const q = S.qa || []; return [q.filter(x => x.done).length, q.length, 'answered']; }
    if (ph === 'done') return [1, 1, 'complete'];
    return [0, 0, ''];
  }
  setInterval(() => {
    const g = S.game, ph = S.phase;
    if (g.att < lastAtt) { lastOk = g.ok; lastAtt = g.att; xp = 0; }
    if (g.att !== lastAtt) {
      const ok = g.ok > lastOk, mult = Math.min(3, 1 + Math.floor(g.streak / 5)), gain = ok ? (g.ok - lastOk) * 10 * mult : 0;
      xp += gain; xpPop(ok, gain, mult); const st = $('#sXP').closest('.stat'); st.classList.remove('pulse'); void st.offsetWidth; st.classList.add('pulse'); lastOk = g.ok; lastAtt = g.att;
      if (g.streak >= 10) badge('streak');
    }
    $('#sXP').textContent = xp;
    if (ph === 'done' && lastPhase !== 'done') finishLevel();
    if (ph !== lastPhase) { lastPhase = ph; const [t, sub] = ROUND[ph] || ['', '']; $('#qTitle').innerHTML = `${t}<small>${sub}</small>`; }
    const [a, b, lbl] = progress();
    $('#progBar').style.width = b ? Math.round(a / b * 100) + '%' : '0%';
    $('#progTxt').textContent = b ? (ph === 'dig' && lbl.startsWith('items') ? `${b} ${lbl}` : `${a} / ${b} ${lbl}`) : lbl;
    document.body.classList.toggle('has-sel', S.sel.size > 0);
    $('#cardN').textContent = $('#shelf').children.length;
    if (S.scen && $('#lvlTitle').textContent !== S.scen.title) syncTitle();
  }, 250);

  /* ---- start: a level picked on the home page (?lv=0, ?lv=gen) opens straight away; otherwise show the level select ---- */
  { const q = new URLSearchParams(location.search).get('lv'); if (q != null && (q === 'gen' ? !!S.cfg.generate : !!S.cfg.scenarios[+q])) pickLevel(q); else openLevels(); }
}
