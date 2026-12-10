/* QSflix — "How merging works": a short picture story instead of a wall of text.
   Seven slides, each one big animated drawing and one short line. Works for both labs. */

const EX = {
  wb: {
    item: 'Excavate trench', other: 'Excavate topsoil', unit: 'm³',
    cards: [
      { t: '1/', d: '12.00 × 0.68 × 1.73', tag: '(Run 1', g: 'A', q: 14.12 },
      { t: '1/', d: '12.00 × 0.68 × 1.73', tag: '(Run 3', g: 'A', q: 14.12 },
      { t: '1/', d: '8.00 × 0.68 × 1.73', tag: '(Run 2', g: 'A', q: 9.41 },
      { t: '1/', d: '15.30 × 18.90', tag: '(Area A · topsoil', g: 'B', q: 289.17 },
    ],
    same: [0, 1], diff: 2, merged: '2/', mergedQ: 28.24, total: 37.65,
    ddt: { a: 289.17, b: 21.32, unit: 'm²', what: 'Excavate topsoil', aTag: 'Area A', bTag: 'Area B (open court)' },
  },
  sc: {
    item: 'Cutting down trees n.e 300 girth', other: 'Cutting down hedges', unit: 'nr',
    cards: [
      { t: '1/', d: '1', tag: '(T1 · n.e 300 gth', g: 'A', q: 1 },
      { t: '1/', d: '1', tag: '(T2 · n.e 300 gth', g: 'A', q: 1 },
      { t: '1/', d: '1', tag: '(T3 · n.e 300 gth', g: 'A', q: 1 },
      { t: '1/', d: '15.00', tag: '(H1 · hedge', g: 'B', q: 15 },
    ],
    same: [0, 1], diff: null, merged: '2/', mergedQ: 2, total: 3,
    ddt: { a: 450.0, b: 50.0, unit: 'm²', what: 'Clearing undergrowth', aTag: 'Area A', bTag: 'Pond (not cleared)' },
  },
};

const ORANGE = '#ff8a3d', GREEN = '#4cc38a', GOLD = '#ffcc4d', RED = '#ff5a52', BLUE = '#5aa2ff', SHEET = '#f6efdc', INK = '#1b2330', PEN = '#1c3fb0';
const f2 = n => Number(n).toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function card(c, x, y, o = {}) {
  const w = o.w || 180, col = o.col || (c.g === 'A' ? ORANGE : GREEN);
  return `<g transform="translate(${x},${y})"><g class="${o.cls || ''}" style="${o.st || ''}">
    <rect width="${w}" height="34" rx="3" fill="${SHEET}" ${o.ring ? `stroke="${o.ring}" stroke-width="2.5"` : ''}/>
    <rect width="5" height="34" rx="1" fill="${col}"/>
    <text x="12" y="15" font-size="11" font-weight="700" fill="${PEN}" font-family="IBM Plex Mono,monospace">${esc(o.t || c.t)}</text>
    <text x="36" y="15" font-size="10.5" fill="${INK}" font-family="IBM Plex Mono,monospace">${esc(c.d)}</text>
    <text x="12" y="28" font-size="9.5" fill="#6b6250" font-family="IBM Plex Mono,monospace">${esc(c.tag)}</text>
    ${o.badge ? `<g transform="translate(${w + 9},17)"><circle r="9" fill="${o.badgeCol || GREEN}"/><text y="4" text-anchor="middle" font-size="12" font-weight="800" fill="#06210f">${o.badge}</text></g>` : ''}
  </g></g>`;
}

/* the little site plan on the left of most slides */
function plan(lab, hl = {}) {
  const on = k => hl[k] ? `class="glow" style="--gc:${hl[k]}"` : (hl.dim ? 'opacity=".25"' : '');
  if (lab === 'wb') return `<g transform="translate(8,24)">
    <rect width="140" height="160" rx="4" fill="#25402a"/>
    <rect x="6" y="6" width="128" height="148" fill="${GREEN}" opacity=".35" ${on('B')}/>
    <rect x="12" y="12" width="116" height="12" fill="${ORANGE}" ${on('r1')}/>
    <rect x="12" y="136" width="116" height="12" fill="${ORANGE}" ${on('r3')}/>
    <rect x="116" y="24" width="12" height="112" fill="${ORANGE}" ${on('r2')}/>
    <text x="40" y="21" font-size="9" font-weight="700" fill="#1b0d08">Run 1</text>
    <text x="40" y="145" font-size="9" font-weight="700" fill="#1b0d08">Run 3</text>
    <text x="110" y="84" font-size="9" font-weight="700" fill="#fff" transform="rotate(-90 110 84)">Run 2</text>
    <text x="40" y="84" font-size="9" fill="#e8edf3" opacity=".8">topsoil area</text>
  </g>`;
  return `<g transform="translate(8,24)">
    <rect width="140" height="160" rx="4" fill="#25402a"/>
    <g ${on('r1')}><circle cx="34" cy="40" r="13" fill="#3f8f3f" stroke="${GOLD}" stroke-width="3"/><text x="34" y="44" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">T1</text></g>
    <g ${on('r3')}><circle cx="92" cy="52" r="13" fill="#3f8f3f" stroke="${GOLD}" stroke-width="3"/><text x="92" y="56" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">T2</text></g>
    <g ${on('r2')}><circle cx="54" cy="96" r="13" fill="#3f8f3f" stroke="${GOLD}" stroke-width="3"/><text x="54" y="100" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">T3</text></g>
    <g ${on('B')}><rect x="16" y="136" width="108" height="9" rx="4" fill="${GREEN}"/><text x="70" y="130" text-anchor="middle" font-size="9" fill="#e8edf3">H1 hedge 15.00 m</text></g>
  </g>`;
}

function slides(lab) {
  const E = EX[lab], C = E.cards, [a, b] = E.same, X = 162, Y = 26, keyOf = i => ['r1', 'r3', 'r2', 'B'][i];
  const s = [];
  // 1. one piece = one line
  s.push({ t: 'Take off <b>one piece at a time</b>. Every piece gets its own line.',
    svg: plan(lab) + C.map((c, i) => card(c, X, Y + i * 42, { cls: 'fly', st: `animation-delay:${.3 + i * .55}s` })).join('')
      + C.map((c, i) => `<g class="fly" style="animation-delay:${.3 + i * .55}s"><path d="M150 ${60 + i * 30} C 156 ${60 + i * 30}, 154 ${Y + 17 + i * 42}, ${X - 2} ${Y + 17 + i * 42}" fill="none" stroke="${c.g === 'A' ? ORANGE : GREEN}" stroke-width="1.5" stroke-dasharray="3 3"/></g>`).join('') });
  // 2. same words = same item
  s.push({ t: '<b>Same description?</b> Same item. Different words never merge.',
    svg: plan(lab, { r1: GOLD, r3: GOLD, r2: GOLD, B: BLUE })
      + C.map((c, i) => card(c, X, Y + i * 42, { ring: c.g === 'A' ? GOLD : BLUE, badge: c.g === 'A' ? '=' : '≠', badgeCol: c.g === 'A' ? GOLD : BLUE, cls: 'pop', st: `animation-delay:${.2 + i * .25}s` })).join('')
      + `<g class="fade" style="animation-delay:1.3s"><rect x="${X}" y="194" width="186" height="14" rx="3" fill="${GOLD}"/><text x="${X + 93}" y="204" text-anchor="middle" font-size="9.5" font-weight="800" fill="#241a00">${esc(E.item.toUpperCase())}</text></g>` });
  // 3. drag one onto the other
  s.push({ t: '<b>Drag</b> one line onto another with the same words. (Phone: hold, then drag.)',
    svg: plan(lab, { [keyOf(a)]: GOLD, [keyOf(b)]: GOLD, dim: 1 })
      + card(C[a], X, Y + 20, { ring: GOLD, cls: 'land', t: '1/' })
      + card(C[b], X, Y + 100, { cls: 'drag' })
      + `<g class="drag"><text x="${X + 150}" y="${Y + 132}" font-size="26">👆</text></g>`
      + `<g class="after">${card({ ...C[a], tag: C[a].tag + ' · ' + C[b].tag.replace('(', '') }, X, Y + 20, { ring: GREEN, t: E.merged, badge: '✓' })}</g>` });
  // 4. same size: timesing adds up
  s.push({ t: '<b>Same size?</b> Keep one line and add the timesing: <b>1/ + 1/ = 2/</b>.',
    svg: plan(lab, { [keyOf(a)]: GOLD, [keyOf(b)]: GOLD, dim: 1 })
      + card(C[a], X, Y, { cls: 'pop', st: 'animation-delay:.2s' })
      + `<text x="${X + 93}" y="${Y + 52}" text-anchor="middle" font-size="18" font-weight="900" fill="${GOLD}" class="pop" style="animation-delay:.5s">+</text>`
      + card(C[b], X, Y + 60, { cls: 'pop', st: 'animation-delay:.8s' })
      + `<text x="${X + 93}" y="${Y + 112}" text-anchor="middle" font-size="18" font-weight="900" fill="${GOLD}" class="pop" style="animation-delay:1.1s">=</text>`
      + card({ ...C[a], tag: `${C[a].tag} · ${C[b].tag.replace('(', '')}` }, X, Y + 120, { t: E.merged, ring: GREEN, cls: 'pop big', st: 'animation-delay:1.4s' })
      + `<text x="${X + 93}" y="${Y + 172}" text-anchor="middle" font-size="10" fill="#98a6b6" class="fade" style="animation-delay:1.8s">${f2(C[a].q)} + ${f2(C[b].q)} = ${f2(E.mergedQ)} ${E.unit}</text>` });
  // 5. different size: one heading, lines under it, one total
  const lines = [{ t: E.merged, d: C[a].d, q: E.mergedQ }, ...C.filter((c, i) => c.g === 'A' && i !== a && i !== b).map(c => ({ t: c.t, d: c.d, q: c.q }))];
  s.push({ t: '<b>Different size?</b> Same heading, each line under it, then <b>one total</b> for the bill.',
    svg: plan(lab, { r1: GOLD, r3: GOLD, r2: GOLD, dim: 1 }) + `<g transform="translate(${X},${Y - 4})">
      <rect width="192" height="${72 + lines.length * 30}" rx="4" fill="${SHEET}"/>
      <text x="10" y="18" font-size="10.5" font-weight="800" fill="${PEN}" text-decoration="underline">${esc(E.item.toUpperCase().slice(0, 30))}</text>
      ${lines.map((l, i) => `<g class="fly" style="animation-delay:${.3 + i * .5}s"><text x="10" y="${42 + i * 30}" font-size="11" font-weight="700" fill="${PEN}" font-family="IBM Plex Mono,monospace">${esc(l.t)}</text><text x="32" y="${42 + i * 30}" font-size="9.5" fill="${INK}" font-family="IBM Plex Mono,monospace">${esc(l.d)}</text><text x="186" y="${42 + i * 30}" text-anchor="end" font-size="10.5" font-weight="700" fill="#c33d20" font-family="IBM Plex Mono,monospace">${f2(l.q)}</text></g>`).join('')}
      <g class="pop" style="animation-delay:${.5 + lines.length * .5}s"><line x1="120" x2="186" y1="${48 + lines.length * 30}" y2="${48 + lines.length * 30}" stroke="${INK}" stroke-width="1.5"/>
      <text x="182" y="${64 + lines.length * 30 - 2}" text-anchor="end" font-size="12" font-weight="800" fill="${INK}" font-family="IBM Plex Mono,monospace">${f2(E.total)}</text><text x="10" y="${64 + lines.length * 30 - 2}" font-size="10" font-weight="700" fill="${INK}">SQD ${E.unit} → bill</text></g>
    </g>` });
  // 6. Ddt. takes away
  const D = E.ddt, W = 180, k = W / D.a;
  s.push({ t: '<b>Ddt.</b> means "take away": it goes under the same heading and makes the total smaller.',
    svg: `<g transform="translate(8,24)"><rect width="140" height="160" rx="4" fill="#25402a"/><rect x="12" y="12" width="116" height="136" fill="${GREEN}" opacity=".6"/><rect x="70" y="60" width="44" height="50" fill="${RED}" opacity=".85" class="blink"/><text x="70" y="40" font-size="10" fill="#fff" font-weight="700">${esc(D.aTag)}</text><text x="92" y="122" text-anchor="middle" font-size="9" fill="#fff">${esc(D.bTag.split(' (')[0])}</text></g>
      <g transform="translate(${X},${Y + 6})">
        <text font-size="10" fill="#98a6b6">${esc(D.what)}</text>
        <rect y="10" width="${W}" height="22" rx="3" fill="${GREEN}" class="grow"/><text x="6" y="25" font-size="10.5" font-weight="800" fill="#06210f">${esc(D.aTag)} ${f2(D.a)}</text>
        <g class="fade" style="animation-delay:.9s"><rect x="${W - D.b * k}" y="44" width="${D.b * k}" height="22" rx="3" fill="${RED}"/><text x="${W - D.b * k - 4}" y="59" text-anchor="end" font-size="10.5" font-weight="800" fill="${RED}">Ddt. −${f2(D.b)}</text></g>
        <g class="fade" style="animation-delay:1.7s"><rect y="80" width="${(D.a - D.b) * k}" height="22" rx="3" fill="${GOLD}"/><rect x="${(D.a - D.b) * k}" y="80" width="${D.b * k}" height="22" rx="3" fill="none" stroke="${RED}" stroke-dasharray="3 2"/><text x="6" y="95" font-size="10.5" font-weight="800" fill="#241a00">= ${f2(D.a - D.b)} ${D.unit}</text></g>
        <text y="128" font-size="9.5" fill="#98a6b6" class="fade" style="animation-delay:2.1s">On the site the red part shows up in red too.</text>
      </g>` });
  // 7. your turn
  s.push({ t: '<b>Your turn.</b> Find two lines with the same words and drag one onto the other.', last: true,
    svg: `<g transform="translate(180,105)"><g class="pop"><circle r="62" fill="#232b36" stroke="${GOLD}" stroke-width="3"/><text y="-8" text-anchor="middle" font-size="40">🏗</text><text y="26" text-anchor="middle" font-size="13" font-weight="800" fill="${GOLD}">1/ + 1/ = 2/</text></g></g>` });
  return s;
}

const CSS = `
.lg{position:fixed;inset:0;z-index:80;background:rgba(5,8,12,.82);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:12px}
.lg-box{position:relative;width:min(560px,100%);background:#1a2029;border-radius:10px;box-shadow:inset 0 0 0 2px #3e4a5a,0 30px 60px rgba(0,0,0,.6);padding:14px 14px 12px;animation:lgin .25s}
@keyframes lgin{from{transform:scale(.96);opacity:0}}
.lg-k{font:800 10.5px/1 "IBM Plex Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#ffcc4d}
.lg-x{position:absolute;top:10px;right:10px;width:32px;height:32px;border:0;border-radius:4px;background:#232b36;color:#e8edf3;cursor:pointer;box-shadow:inset 2px 2px 0 #3e4a5a,inset -2px -2px 0 #06080b}
.lg svg{display:block;width:100%;height:auto;margin:10px 0 8px;background:#121820;border-radius:6px}
.lg-t{font:500 16px/1.4 "IBM Plex Sans",system-ui,sans-serif;color:#e8edf3;min-height:46px}
.lg-t b{color:#ffcc4d}
.lg-f{display:flex;align-items:center;gap:8px;margin-top:10px}
.lg-dots{display:flex;gap:5px;flex:1}
.lg-dots i{width:8px;height:8px;border-radius:50%;background:#3e4a5a}.lg-dots i.on{background:#ff6b45;width:20px;border-radius:4px}
.lg-b{border:0;border-radius:4px;padding:10px 14px;font:800 14px/1 "Archivo",system-ui,sans-serif;cursor:pointer;background:#232b36;color:#e8edf3;box-shadow:inset 2px 2px 0 #3e4a5a,inset -2px -2px 0 #06080b}
.lg-b.hot{background:#ff6b45;color:#1b0d08;box-shadow:inset 2px 2px 0 #ffa58b,inset -2px -2px 0 #9b2f14}
.lg-b:disabled{opacity:.35}
.lg .fly{opacity:0;animation:lgfly .5s forwards}
@keyframes lgfly{from{opacity:0;transform:translateX(-60px)}to{opacity:1;transform:none}}
.lg .pop{opacity:0;animation:lgpop .45s forwards;transform-box:fill-box;transform-origin:center}
@keyframes lgpop{0%{opacity:0;transform:scale(.8)}70%{opacity:1;transform:scale(1.06)}100%{opacity:1;transform:none}}
.lg .fade{opacity:0;animation:lgfade .5s forwards}
@keyframes lgfade{to{opacity:1}}
.lg .glow{animation:lgglow 1.2s infinite}
@keyframes lgglow{50%{filter:drop-shadow(0 0 6px var(--gc));opacity:1}}
.lg .drag{animation:lgdrag 3.2s infinite}
@keyframes lgdrag{0%,15%{transform:none;opacity:1}55%{transform:translateY(-80px);opacity:1}62%,100%{transform:translateY(-80px);opacity:0}}
.lg .land{animation:lgland 3.2s infinite}
@keyframes lgland{0%,58%{opacity:1}62%,100%{opacity:0}}
.lg .after{animation:lgafter 3.2s infinite}
@keyframes lgafter{0%,58%{opacity:0}64%{opacity:1;transform:scale(1.04)}70%,100%{opacity:1;transform:none}}
.lg .grow{transform-box:fill-box;transform-origin:left;animation:lggrow .7s}
@keyframes lggrow{from{transform:scaleX(0)}}
.lg .blink{animation:lgblink 1s infinite}
@keyframes lgblink{50%{opacity:.4}}
@media (prefers-reduced-motion:reduce){.lg *{animation:none!important;opacity:1!important}}
`;

export function mergeGuide({ lab = 'wb', onTry, onClose } = {}) {
  if (!document.getElementById('lg-css')) { const st = document.createElement('style'); st.id = 'lg-css'; st.textContent = CSS; document.head.appendChild(st); }
  const S = slides(EX[lab] ? lab : 'wb');
  let i = 0;
  const wrap = document.createElement('div'); wrap.className = 'lg'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'How merging works');
  wrap.innerHTML = `<div class="lg-box"><p class="lg-k">How merging works · <span class="lg-n"></span></p><button class="lg-x" aria-label="Close">✕</button><div class="lg-stage"></div><p class="lg-t" aria-live="polite"></p>
    <div class="lg-f"><div class="lg-dots">${S.map(() => '<i></i>').join('')}</div><button class="lg-b lg-back">◀</button><button class="lg-b hot lg-next">Next ▶</button></div></div>`;
  document.body.appendChild(wrap);
  const $ = q => wrap.querySelector(q);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key); try { localStorage.setItem('qsflix-guide-merge', '1'); } catch (e) {} if (onClose) onClose(); };
  const show = n => {
    i = Math.max(0, Math.min(S.length - 1, n)); const sl = S[i];
    $('.lg-stage').innerHTML = `<svg viewBox="0 0 360 212" role="img" aria-label="Animated example">${sl.svg}</svg>`;
    $('.lg-t').innerHTML = sl.t; $('.lg-n').textContent = `${i + 1} / ${S.length}`;
    wrap.querySelectorAll('.lg-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    $('.lg-back').disabled = i === 0;
    $('.lg-next').textContent = sl.last ? (onTry ? 'Show me my lines ▶' : 'Got it ✓') : 'Next ▶';
  };
  const next = () => { if (S[i].last) { const t = onTry; close(); if (t) t(); } else show(i + 1); };
  $('.lg-next').onclick = next; $('.lg-back').onclick = () => show(i - 1); $('.lg-x').onclick = close;
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  const key = e => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  let x0 = null; wrap.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  wrap.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) dx < 0 ? next() : show(i - 1); x0 = null; });
  show(0); $('.lg-next').focus();
}
export function guideSeen() { try { return !!localStorage.getItem('qsflix-guide-merge'); } catch (e) { return false; } }
