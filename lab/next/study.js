/* QSflix 3D labs — study layer.
   Beginner help on top of the game: tap-to-explain glossary, "Why this unit?" cards,
   exam mode (hints off) and an end-of-level revision card you can save as PDF.
   Reads window.__lab only; never changes the engine's measurements. */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* Plain-language glossary. Keys are matched as whole words, case-insensitive. */
const GL = [
  ['n.e', 'Not exceeding', 'Means "up to and including". "n.e 1.00 m deep" covers any depth from 0 up to 1.00 m. SMM2 groups excavation depths into bands like this, so lines in different bands never merge.'],
  ['girth', 'Girth', 'The distance round a tree trunk (like a measuring tape round your waist). For trees it is measured 1 m above the ground; for stumps, at the top. SMM2 groups trees and stumps in 300 mm girth stages.'],
  ['timesing', 'Timesing', 'The multiplier in column A. "2/" means the same dimensions happen twice. Two lines with exactly the same description merge into one: 1/ + 1/ becomes 2/.'],
  ['squaring', 'Squaring', 'Working out the quantity in column C: timesing × the dimensions, to 2 decimal places.'],
  ['waste', 'Waste (side calculation)', 'Not rubbish! The waste is the side area of the description column where you show your working, e.g. adding several trench lengths into one total before it goes into column B.'],
  ['ditto', 'Ditto (do)', '"Same as above". It repeats the earlier description so you do not write it out again.'],
  ['dimension paper', 'Dimension paper', 'The ruled sheet QS use to record measurements. A = timesing, B = dimensions, C = squaring (quantity), D = description and waste.'],
  ['take off', 'Taking off', 'Reading the drawings and writing every measurable piece onto dimension paper. It is the first stage of preparing a Bill of Quantities.'],
  ['taken off', 'Taking off', 'Reading the drawings and writing every measurable piece onto dimension paper. It is the first stage of preparing a Bill of Quantities.'],
  ['smm2', 'SMM2', 'Standard Method of Measurement of Building Works, 2nd Edition (Malaysia). The rule book that says how each item is measured, its unit and what is included.'],
  ['wblff', 'WBLFF', 'Work Below Lowest Floor Finish: everything from stripping the topsoil up to the ground floor slab (excavation, foundations, walls up to DPC, hardcore, DPM, bed).'],
  ['topsoil', 'Topsoil', 'The top layer of soil with roots and organic matter. It is stripped first because it cannot carry the building. The depth (often 150 mm) comes from the drawings or specification.'],
  ['reduce level', 'Reduce level excavation', 'Digging the whole building area down to one flat level (the formation) after the topsoil is gone, before trenches are dug. Measured in m³ by depth band.'],
  ['trench', 'Trench excavation', 'The narrow excavation for strip foundations. Its depth is measured from where digging starts (after topsoil / reduce level), not from the original ground.'],
  ['blinding', 'Blinding', 'A thin layer of weak concrete at the bottom of the trench or under the slab. It gives a clean, level surface to work on.'],
  ['formwork', 'Formwork', 'A temporary mould (usually timber or plywood) that holds wet concrete in shape until it hardens.'],
  ['hardcore', 'Hardcore', 'Broken stone or brick spread and compacted under the floor slab to make a firm, level base.'],
  ['hand-packing', 'Hand-packing', 'Placing and packing stones by hand instead of spreading them by machine, so the edge is tight and firm.'],
  ['dpc', 'DPC (damp proof course)', 'A waterproof strip built into the wall just above ground to stop moisture rising up the bricks.'],
  ['dpm', 'DPM (damp proof membrane)', 'A waterproof sheet (e.g. polythene) laid under the floor slab to stop ground moisture coming up through the floor.'],
  ['undergrowth', 'Undergrowth', 'Bushes, shrubs and small plants covering the site. Cleared as an area (m²).'],
  ['stump', 'Tree stump', 'The base of a tree left after it has been cut down. Counted (nr) by girth stage.'],
  ['hedge', 'Hedge', 'A row of bushes planted as a fence. Measured by length (m), stating the height.'],
  ['deemed included', 'Deemed included', 'Already paid for inside another item, so it is NOT measured separately. Measuring it again is double-counting.'],
  ['formation', 'Formation level', 'The final dug level on which the building\'s base layers are placed.'],
  ['spoil', 'Spoil', 'The soil that comes out of an excavation.'],
];
const RX = new RegExp('(^|[^A-Za-z])(' + GL.map(g => g[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|') + ')(?![A-Za-z])', 'i');
const find = w => GL.find(g => g[0].toLowerCase() === w.toLowerCase());

/* Why each item has the unit it has, in beginner words. */
const WHY = {
  clear: ['m²', 'D.3', 'Undergrowth covers a surface, so it is measured as an area. Disposal of what you clear is included, not measured again.'],
  tree: ['nr', 'D.4', 'Each tree is a separate job (cut, grub up roots, take away), so you count them. Bigger trees cost more, so they are grouped by 300 mm girth stage.'],
  stump: ['nr', 'D.5', 'Stumps are counted one by one, grouped by girth stage, because a bigger stump takes more work to dig out.'],
  hedge: ['m', 'D.2', 'A hedge is long and narrow, so its length matters most. State the height, because a taller hedge is more work.'],
  topsoil: ['m²', 'D.7', 'Topsoil is a thin skin over the site, so it is measured as an area, stating the average depth.'],
  tsdep: ['m³', 'D.21', 'The stripped topsoil is kept in a heap for re-use, so its volume is measured.'],
  rl: ['m³', 'D.10, D.12.4', 'Reduce level digging removes a block of soil, so it is a volume. Depth bands (n.e 0.25 / 1.00 / 2.00 / 4.00 m) exist because deeper digging costs more.'],
  trench: ['m³', 'D.12.7', 'A trench is a volume of soil (length × width × depth). Measure depth from where this dig starts, after topsoil and reduce level.'],
  rock: ['m³', 'D.12.2', 'Rock is much harder to break than soil, so it is measured as an extra volume over normal excavation.'],
  water: ['Item', 'D.15', 'Keeping the dig free of water is one lump-sum job for the contractor, not a volume.'],
  blinding: ['m³', 'F', 'Blinding is concrete, and concrete is bought by volume.'],
  fdn: ['m³', 'F', 'Foundation concrete is a volume (length × width × thickness).'],
  formwork: ['m', 'F.11.1', 'Edge formwork of a stated height is described by its length, because the height is fixed in the description.'],
  bwk: ['m²', 'G', 'Brick walls are measured on their face area, stating the thickness, because bricklayers work by area.'],
  dpc: ['m', 'G.28', 'A DPC is a narrow strip of a stated width, so its length is what changes.'],
  hardcore: ['m²', 'D.26', 'Hardcore is a layer of stated thickness, so it is measured as an area.'],
  dpm: ['m²', 'K.2', 'A membrane is a sheet, so it is an area.'],
  bed: ['m³', 'F', 'The floor bed is concrete, so it is a volume.'],
  handpack: ['m', 'D.28', 'Hand-packing runs along an edge, so it is measured by length.'],
};
const HEAD = { clear: 'Clearing undergrowth', tree: 'Cutting down trees', stump: 'Removing tree stumps', hedge: 'Cutting down hedges', topsoil: 'Excavate topsoil', tsdep: 'Deposited topsoil', rl: 'Excavate to reduce level', trench: 'Excavate trench', rock: 'Excavation in rock', water: 'Disposal of water', blinding: 'Concrete blinding', fdn: 'Concrete foundation', formwork: 'Formwork', bwk: 'Brickwork in foundation', dpc: 'Damp proof course', hardcore: 'Hardcore', dpm: 'Damp proof membrane', bed: 'Concrete bed', handpack: 'Hand-packing hardcore' };
const TYPE_BY_HEAD = Object.fromEntries(Object.entries(HEAD).map(([k, v]) => [v.toLowerCase(), k]));

const KEY = {
  sc: ['Work order: undergrowth → trees (smallest girth first) → stumps → hedges.', 'Trees and stumps are counted (nr) in 300 mm girth stages; undergrowth is m²; hedges are m with the height stated.', 'Disposal and grubbing up roots are deemed included, so never measure them separately.', 'Take off each piece as its own 1/ line, then merge only lines whose descriptions match exactly.'],
  wb: ['Work order: topsoil → reduce level → trench → blinding → foundation → brickwork → DPC → hardcore → DPM → bed.', 'Each dig starts where the last one stopped: trench depth is measured from reduce level, not from the original ground.', 'Depth bands (n.e 0.25 / 1.00 / 2.00 / 4.00 m) are part of the description, so lines in different bands never merge.', 'Earthwork support is deemed included with excavation; disposal of water is one Item.'],
};

export function startStudy() {
  const S = window.__lab; if (!S) return;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  /* ---- buttons in the HUD and settings ---- */
  const hr = $('.hud-r');
  const mk = (id, txt, title) => { const b = document.createElement('button'); b.className = 'ico'; b.id = id; b.textContent = txt; b.title = title; b.setAttribute('aria-label', title); hr.insertBefore(b, $('#helpB')); return b; };
  const glB = mk('glossB', '📖', 'Glossary: what the words mean');
  const rvB = mk('revB', '📝', 'Revision card for this level');
  const ex = document.createElement('label'); ex.className = 'chk';
  ex.innerHTML = '<input type="checkbox" id="optExam"> Exam mode (no hints, clauses hidden)';
  $('#setPop').insertBefore(ex, $('#genB') || null);

  /* ---- one shared side sheet for glossary / why / revision ---- */
  const sh = document.createElement('div'); sh.className = 'sheet'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = '<div class="sheet-box"><button class="ico sheet-x" aria-label="Close">✕</button><div class="sheet-in"></div></div>';
  document.body.appendChild(sh);
  const open = html => { sh.querySelector('.sheet-in').innerHTML = html; sh.hidden = false; sh.querySelector('.sheet-x').focus(); };
  const close = () => { sh.hidden = true; };
  sh.addEventListener('click', e => { if (e.target === sh || e.target.closest('.sheet-x')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sh.hidden) close(); });

  /* ---- glossary ---- */
  const uniq = GL.filter((g, i) => GL.findIndex(x => x[1] === g[1]) === i).sort((a, b) => a[1].localeCompare(b[1]));
  function glossary(q = '') {
    open(`<p class="lv-k">Glossary · Glosari</p><h2>What the words mean</h2>
      <input class="sel gl-q" type="search" placeholder="Search a word, e.g. girth" value="${esc(q)}" aria-label="Search glossary">
      <dl class="gl-list">${uniq.map(g => `<div data-k="${esc((g[0] + ' ' + g[1] + ' ' + g[2]).toLowerCase())}"><dt>${esc(g[1])}</dt><dd>${esc(g[2])}</dd></div>`).join('')}</dl>`);
    const inp = sh.querySelector('.gl-q');
    const run = () => { const v = inp.value.trim().toLowerCase(); sh.querySelectorAll('.gl-list>div').forEach(d => { d.hidden = v && !d.dataset.k.includes(v); }); };
    inp.addEventListener('input', run); run(); inp.focus();
  }
  glB.addEventListener('click', () => glossary());

  /* tap-to-explain: wrap known words inside the task text, paper descriptions, tour, notes */
  const ZONES = '#msg,.item .txt,.item .hdg,.lnote,.mist .r,#tourP,.slip,.qz .q,.pop';
  let busy = false;
  function wrap(root) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.gl,button,input,script,style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    nodes.forEach(n => {
      let t = n.nodeValue, m, frag = null;
      while ((m = RX.exec(t))) {
        frag = frag || document.createDocumentFragment();
        const at = m.index + m[1].length;
        frag.appendChild(document.createTextNode(t.slice(0, at)));
        const s = document.createElement('span'); s.className = 'gl'; s.tabIndex = 0; s.textContent = m[2]; s.dataset.g = m[2]; frag.appendChild(s);
        t = t.slice(at + m[2].length);
      }
      if (frag) { frag.appendChild(document.createTextNode(t)); n.replaceWith(frag); }
    });
  }
  function addWhy(root) {
    root.querySelectorAll('.item .hdg').forEach(h => {
      if (h.nextElementSibling && h.nextElementSibling.classList.contains('why-b')) return;
      const ty = TYPE_BY_HEAD[h.textContent.trim().toLowerCase()]; if (!ty) return;
      const b = document.createElement('button'); b.className = 'why-b'; b.dataset.t = ty; b.textContent = 'Why this unit?'; h.after(b);
    });
  }
  function scan() {
    if (busy) return; busy = true;
    try { document.querySelectorAll(ZONES).forEach(wrap); addWhy(document); } finally { busy = false; }
  }
  let tm = 0; new MutationObserver(() => { if (busy) return; clearTimeout(tm); tm = setTimeout(scan, 60); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  scan();

  const tip = document.createElement('div'); tip.className = 'gl-tip'; tip.hidden = true; document.body.appendChild(tip);
  function showTip(el) {
    const g = find(el.dataset.g); if (!g) return;
    tip.innerHTML = `<b>${esc(g[1])}</b><p>${esc(g[2])}</p><button class="bev gl-more">Open glossary</button>`;
    tip.hidden = false; const r = el.getBoundingClientRect();
    const w = Math.min(300, innerWidth - 16); tip.style.width = w + 'px';
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    const below = r.bottom + 8, h = tip.offsetHeight; tip.style.top = (below + h < innerHeight ? below : Math.max(8, r.top - h - 8)) + 'px';
    tip.querySelector('.gl-more').onclick = () => { tip.hidden = true; glossary(g[1]); };
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('.gl');
    if (g) { e.stopPropagation(); e.preventDefault(); showTip(g); return; }
    if (!e.target.closest('.gl-tip')) tip.hidden = true;
    const w = e.target.closest('.why-b');
    if (w) {
      e.stopPropagation(); const [u, cl, why] = WHY[w.dataset.t];
      open(`<p class="lv-k">Why this unit?</p><h2>${esc(HEAD[w.dataset.t])}</h2><div class="why-u"><b>${esc(u)}</b><span>SMM2 ${esc(cl)}</span></div><p class="why-p">${esc(why)}</p><p class="why-s">Quick check: ask yourself <i>"Does the cost change with how many (nr), how long (m), how big an area (m²) or how much volume (m³)?"</i> That usually tells you the unit.</p>`);
    }
  }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('gl')) { e.preventDefault(); showTip(e.target); } });

  /* ---- exam mode ---- */
  const exI = $('#optExam');
  const setExam = on => { document.body.classList.toggle('exam', on); exI.checked = on; store('qsflix-lab-exam', on ? '1' : '0'); };
  exI.addEventListener('change', () => setExam(exI.checked));
  setExam(store('qsflix-lab-exam') === '1');

  /* ---- revision card ---- */
  function revision() {
    const g = S.game, lab = S.lab;
    const lv = ($('#lvlTitle') && $('#lvlTitle').textContent) || '';
    const acc = g.att ? Math.round(g.ok / g.att * 100) + '%' : '—';
    const pieces = id => S.lines.filter(l => (S.items.find(i => i.id === id) || { lids: [] }).lids.includes(l.id)).reduce((n, l) => n + (l.pids ? l.pids.length : 1), 0);
    const seen = new Set();
    const rows = S.items.filter(it => WHY[it.type]).map(it => {
      const first = !seen.has(it.type); seen.add(it.type);
      return `<tr><td>${first ? esc(HEAD[it.type]) : '<span class="ditto">ditto</span>'}</td><td>${esc(WHY[it.type][0])}</td><td>${esc(WHY[it.type][1])}</td><td>${pieces(it.id)} → ${it.lids.length}</td></tr>`;
    }).join('');
    const byRound = {}; g.mistakes.forEach(m => (byRound[m.round] = byRound[m.round] || []).push(m));
    const mist = Object.keys(byRound).length ? Object.entries(byRound).map(([r, ms]) => `<h4>${esc(r)} · ${ms.length}</h4>${ms.map(m => `<div class="rv-m"><b>${esc(m.title)}</b><div>You: ${esc(m.given)} · Correct: ${esc(m.want)}</div><div class="r">${esc(m.rule)}</div><div class="cl">SMM2 ${esc(m.clause)}</div></div>`).join('')}`).join('') : '<p class="rv-ok">No mistakes yet. Nice!</p>';
    open(`<div class="rv"><p class="lv-k">Revision card · ${lab === 'sc' ? 'Site Clearance' : 'WBLFF'}</p><h2>${esc(lv)}</h2>
      <div class="rv-stats"><div><b>${acc}</b><span>Accuracy</span></div><div><b>${g.ok}/${g.att}</b><span>Correct</span></div><div><b>${g.best}</b><span>Best streak</span></div><div><b>${g.mistakes.length}</b><span>Mistakes</span></div></div>
      <h3>Key rules for this topic</h3><ol>${KEY[lab].map(k => `<li>${esc(k)}</li>`).join('')}</ol>
      <h3>Items on your dimension paper</h3>${rows ? `<table class="rv-t"><thead><tr><th>Item</th><th>Unit</th><th>SMM2</th><th>Pieces → lines</th></tr></thead><tbody>${rows}</tbody></table><p class="rv-n">"Pieces → lines" shows how many 1/ pieces you took off and how many lines are left after merging.</p>` : '<p>Take some pieces off first and they will appear here.</p>'}
      <h3>Your mistakes and the rule behind each</h3>${mist}
      <div class="rv-f"><button class="bev hot" id="rvPrint">🖨 Save as PDF / print</button></div></div>`);
    $('#rvPrint').addEventListener('click', () => { document.body.classList.add('printing'); window.print(); setTimeout(() => document.body.classList.remove('printing'), 500); });
  }
  rvB.addEventListener('click', revision);

  /* offer the revision card when a level is finished */
  let lastPh = S.phase;
  setInterval(() => {
    if (S.phase === 'done' && lastPh !== 'done') {
      setTimeout(() => { const m = $('#modal .mfoot'); if (m && !m.querySelector('.rv-open')) { const b = document.createElement('button'); b.className = 'bev rv-open'; b.textContent = '📝 Revision card'; b.addEventListener('click', () => { $('#modal').hidden = true; revision(); }); m.prepend(b); } }, 400);
      rvB.classList.add('pulse');
    }
    if (S.phase !== 'done') rvB.classList.remove('pulse');
    lastPh = S.phase;
  }, 400);
}
