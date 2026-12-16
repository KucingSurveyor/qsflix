/* QSflix akaun: log masuk, daftar akaun, dan simpan progress game ke Supabase.
   Progress game sedia ada disimpan dalam localStorage (kunci "qsflix-*"); modul ini
   menyalin kunci-kunci itu ke awan bila pemain log masuk, dan memulihkannya di peranti lain.
   Isikan dua nilai di bawah dari Supabase: Project Settings > API. Kunci "anon" memang
   dibuat untuk diletakkan dalam laman web awam; keselamatan data dijaga oleh RLS. */
const SUPABASE_URL = 'https://gdrjrhvtrljzlxojvnht.supabase.co';
const SUPABASE_ANON_KEY = ''; // kunci "anon public"
const GOOGLE = false;         // tukar ke true selepas Google diaktifkan di Supabase > Authentication > Providers

const PREFIX = 'qsflix-';
/* tetapan peranti (bunyi, susun atur, mood) kekal pada peranti itu sahaja */
const LOCAL_ONLY = new Set(['qsflix-acct-pulled', 'qsflix-lab-mute', 'qsflix-qhide', 'qsflix-rail', 'qsflix-lab-mood']);
const ready = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
let sb = null, user = null, pushT = 0, applying = false;

/* ---------- gaya ---------- */
const css = `
.qa-btn{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;font:700 14px/1 system-ui,sans-serif;padding:0;flex:none}
.qa-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8}
.qa-btn.in{background:#1f6f4a;border-color:#1f6f4a;color:#fff}
.qa-fixed{position:fixed;top:12px;right:12px;z-index:9999;background:rgba(255,255,255,.9);color:#111}
.qa-dlg{background:#fff!important;color:#1b1b1b!important;border:0;padding:0;border-radius:16px;width:min(380px,92vw);box-shadow:0 30px 80px rgba(0,0,0,.35);font:15px/1.45 system-ui,sans-serif;color:#1b1b1b}
.qa-dlg::backdrop{background:rgba(10,12,16,.55);backdrop-filter:blur(3px)}
.qa-in{padding:22px 22px 18px;position:relative;text-align:left}
.qa-dlg h2,.qa-dlg p,.qa-dlg label{color:inherit}.qa-dlg .qa-sub{color:#666}.qa-dlg label{color:#444}
.qa-dlg input{background:#fff!important;color:#111!important}
.topnav .qa-btn{margin-left:6px}
.qa-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border:0;border-radius:50%;background:#f1f1f1;cursor:pointer;font-size:18px;line-height:1}
.qa-h{margin:0 0 4px;font:800 22px/1.15 system-ui,sans-serif}
.qa-sub{margin:0 0 16px;color:#666;font-size:13.5px}
.qa-tabs{display:grid;grid-template-columns:1fr 1fr;background:#f1f1f1;border-radius:10px;padding:3px;margin-bottom:14px}
.qa-tabs button{border:0;background:none;padding:9px;border-radius:8px;font:600 14px system-ui,sans-serif;cursor:pointer;color:#555}
.qa-tabs button[aria-selected=true]{background:#fff;color:#111;box-shadow:0 1px 4px rgba(0,0,0,.12)}
.qa-f label{display:block;font-size:12.5px;font-weight:600;color:#444;margin:10px 0 4px}
.qa-f input{width:100%;box-sizing:border-box;border:1px solid #d5d5d5;border-radius:10px;padding:11px 12px;font:15px system-ui,sans-serif}
.qa-f input:focus{outline:2px solid #1f6f4a;outline-offset:1px;border-color:#1f6f4a}
.qa-go{width:100%;margin-top:16px;border:0;border-radius:10px;padding:12px;background:#1f6f4a;color:#fff;font:700 15px system-ui,sans-serif;cursor:pointer}
.qa-go:disabled{opacity:.6;cursor:wait}
.qa-g{width:100%;margin-top:10px;border:1px solid #d5d5d5;border-radius:10px;padding:11px;background:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}
.qa-msg{min-height:1.2em;margin:10px 0 0;font-size:13px;color:#b3261e}
.qa-msg.ok{color:#1f6f4a}
.qa-link{border:0;background:none;color:#1f6f4a;font:600 13px system-ui,sans-serif;cursor:pointer;padding:6px 0 0}
.qa-me{display:flex;align-items:center;gap:12px;margin:6px 0 14px}
.qa-av{width:46px;height:46px;border-radius:50%;background:#1f6f4a;color:#fff;display:grid;place-items:center;font:800 19px system-ui,sans-serif}
.qa-stat{background:#f4f7f5;border-radius:10px;padding:10px 12px;font-size:13.5px;color:#2b4a3a}
.qa-out{width:100%;margin-top:14px;border:1px solid #d5d5d5;border-radius:10px;padding:11px;background:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}
`;
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

/* ---------- butang ---------- */
const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/></svg>';
const btn = document.createElement('button');
btn.type = 'button'; btn.className = 'qa-btn'; btn.innerHTML = icon; btn.title = 'Log masuk / Daftar akaun'; btn.setAttribute('aria-label', 'Log masuk atau daftar akaun');
const mount = document.querySelector('.hud-r') || document.querySelector('#topnav') || document.querySelector('.topbar .wrap');
if (mount) { if (mount.classList.contains('hud-r')) mount.prepend(btn); else mount.appendChild(btn); }
else { btn.classList.add('qa-fixed'); document.body.appendChild(btn); }

/* ---------- dialog ---------- */
const dlg = document.createElement('dialog'); dlg.className = 'qa-dlg'; dlg.setAttribute('aria-label', 'Akaun QSflix');
document.body.appendChild(dlg);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let mode = 'in';

function viewAuth(msg = '', ok = false) {
  const up = mode === 'up';
  dlg.innerHTML = `<div class="qa-in"><button class="qa-x" type="button" aria-label="Tutup">×</button>
  <h2 class="qa-h">${up ? 'Daftar akaun' : 'Log masuk'}</h2>
  <p class="qa-sub">Simpan progress game anda dan sambung di mana-mana peranti.</p>
  <div class="qa-tabs" role="tablist"><button type="button" role="tab" data-m="in" aria-selected="${!up}">Log masuk</button><button type="button" role="tab" data-m="up" aria-selected="${up}">Daftar akaun</button></div>
  <form class="qa-f" novalidate>
    ${up ? '<label for="qa-n">Nama</label><input id="qa-n" name="n" autocomplete="nickname" maxlength="40" required>' : ''}
    <label for="qa-e">Emel</label><input id="qa-e" name="e" type="email" autocomplete="email" required>
    <label for="qa-p">Kata laluan</label><input id="qa-p" name="p" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required>
    <button class="qa-go" type="submit">${up ? 'Daftar akaun' : 'Log masuk'}</button>
    ${GOOGLE ? '<button class="qa-g" type="button" data-g>Teruskan dengan Google</button>' : ''}
    ${up ? '' : '<button class="qa-link" type="button" data-forgot>Lupa kata laluan?</button>'}
    <p class="qa-msg${ok ? ' ok' : ''}" role="status">${esc(msg)}</p>
  </form></div>`;
  wire();
}

function viewMe() {
  const name = user.user_metadata?.name || user.email.split('@')[0];
  const keys = Object.keys(snapshot()).length;
  dlg.innerHTML = `<div class="qa-in"><button class="qa-x" type="button" aria-label="Tutup">×</button>
  <div class="qa-me"><div class="qa-av">${esc(name[0].toUpperCase())}</div><div><h2 class="qa-h">${esc(name)}</h2><p class="qa-sub" style="margin:0">${esc(user.email)}</p></div></div>
  <div class="qa-stat" role="status">✓ Progress disimpan dalam akaun anda${keys ? ` (${keys} rekod)` : ''}. Ia dikemas kini sendiri semasa anda bermain.</div>
  <button class="qa-out" type="button" data-out>Log keluar</button></div>`;
  wire();
}

function wire() {
  dlg.querySelector('.qa-x').onclick = () => dlg.close();
  dlg.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; viewAuth(); dlg.querySelector('input').focus(); });
  const f = dlg.querySelector('form');
  if (f) f.onsubmit = submit;
  const g = dlg.querySelector('[data-g]'); if (g) g.onclick = google;
  const fg = dlg.querySelector('[data-forgot]'); if (fg) fg.onclick = forgot;
  const out = dlg.querySelector('[data-out]'); if (out) out.onclick = logout;
}

btn.onclick = () => { user ? viewMe() : viewAuth(); dlg.showModal(); };
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

const say = (m, ok) => { const p = dlg.querySelector('.qa-msg'); if (p) { p.textContent = m; p.classList.toggle('ok', !!ok); } };
const MSG = {
  'Invalid login credentials': 'Emel atau kata laluan salah.',
  'Email not confirmed': 'Emel belum disahkan. Semak peti masuk anda.',
  'User already registered': 'Emel ini sudah ada akaun. Sila log masuk.',
};
const human = e => MSG[e?.message] || (/rate|seconds/i.test(e?.message || '') ? 'Terlalu banyak cubaan. Cuba lagi sebentar lagi.' : (e?.message || 'Ada masalah. Cuba lagi.'));

async function client() {
  if (!ready) throw new Error('Akaun belum disambungkan ke pelayan. Sila cuba lagi kemudian.');
  if (!sb) { const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'); sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY); }
  return sb;
}

async function submit(e) {
  e.preventDefault();
  const f = e.target, go = f.querySelector('.qa-go');
  const email = f.e.value.trim(), pass = f.p.value, name = f.n ? f.n.value.trim() : '';
  if (mode === 'up' && !name) return say('Sila isi nama.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('Sila isi emel yang betul.');
  if (pass.length < 6) return say('Kata laluan sekurang-kurangnya 6 aksara.');
  go.disabled = true; say('');
  try {
    const c = await client();
    if (mode === 'up') {
      const { data, error } = await c.auth.signUp({ email, password: pass, options: { data: { name }, emailRedirectTo: location.href } });
      if (error) throw error;
      if (!data.session) { mode = 'in'; viewAuth('Akaun dibuat. Semak emel anda untuk pautan pengesahan, kemudian log masuk.', true); return; }
    } else {
      const { error } = await c.auth.signInWithPassword({ email, password: pass });
      if (error) throw error;
    }
  } catch (err) { say(human(err)); }
  finally { go.disabled = false; }
}

async function google() {
  try { const c = await client(); await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href } }); }
  catch (err) { say(human(err)); }
}

async function forgot() {
  const email = dlg.querySelector('#qa-e').value.trim();
  if (!email) return say('Isi emel dahulu, kemudian tekan "Lupa kata laluan?".');
  try { const c = await client(); const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.href }); if (error) throw error; say('Pautan untuk tukar kata laluan telah dihantar ke emel anda.', true); }
  catch (err) { say(human(err)); }
}

async function logout() { sessionStorage.removeItem('qsflix-acct-pulled'); try { const c = await client(); await c.auth.signOut(); } catch (e) {} dlg.close(); }

/* ---------- progress ---------- */
function snapshot() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX) && !LOCAL_ONLY.has(k)) o[k] = localStorage.getItem(k); }
  return o;
}
const parse = v => { try { return JSON.parse(v); } catch (e) { return v; } };
/* gabung dua nilai tanpa kehilangan pencapaian: nombor ambil yang lebih tinggi, senarai digabung, objek digabung ikut kunci */
function mergeVal(a, b) {
  if (a === undefined) return b; if (b === undefined) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (Array.isArray(a) && Array.isArray(b)) { const s = [...a]; b.forEach(x => { if (!s.some(y => JSON.stringify(y) === JSON.stringify(x))) s.push(x); }); return s; }
  if (a && b && typeof a === 'object' && typeof b === 'object') { const o = { ...a }; for (const k in b) o[k] = mergeVal(a[k], b[k]); return o; }
  return a; // tetapan seperti bunyi atau mood: ikut peranti ini
}
function merge(local, cloud) {
  const out = { ...cloud };
  for (const k in local) {
    if (!(k in cloud)) { out[k] = local[k]; continue; }
    const m = mergeVal(parse(local[k]), parse(cloud[k]));
    out[k] = typeof m === 'string' ? m : JSON.stringify(m);
  }
  return out;
}

async function pull() {
  const c = await client();
  const { data, error } = await c.from('progress').select('data').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  const local = snapshot(), cloud = data?.data || {}, all = merge(local, cloud);
  let changed = false;
  applying = true;
  for (const k in all) if (localStorage.getItem(k) !== all[k]) { localStorage.setItem(k, all[k]); changed = true; }
  applying = false;
  await push(true);
  return changed;
}

async function push(now) {
  if (!user) return;
  clearTimeout(pushT);
  const go = async () => {
    try {
      const c = await client();
      await c.from('progress').upsert({ user_id: user.id, data: snapshot(), display_name: user.user_metadata?.name || null, updated_at: new Date().toISOString() });
    } catch (e) { /* cuba lagi pada perubahan seterusnya */ }
  };
  if (now) return go();
  pushT = setTimeout(go, 1500);
}

/* setiap kali game menyimpan progress, salinan ke awan dijadualkan */
const _set = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) { _set.call(this, k, v); if (this === localStorage && !applying && typeof k === 'string' && k.startsWith(PREFIX) && !LOCAL_ONLY.has(k)) push(); };
addEventListener('pagehide', () => { if (user) push(true); });

function setUser(u) {
  user = u || null;
  btn.classList.toggle('in', !!user);
  if (user) { const n = user.user_metadata?.name || user.email; btn.textContent = n[0].toUpperCase(); btn.title = 'Akaun: ' + n; btn.setAttribute('aria-label', 'Akaun ' + n); }
  else { btn.innerHTML = icon; btn.title = 'Log masuk / Daftar akaun'; btn.setAttribute('aria-label', 'Log masuk atau daftar akaun'); }
}

if (ready) {
  client().then(c => {
    c.auth.onAuthStateChange(async (ev, session) => {
      setUser(session?.user);
      /* sekali bagi setiap sesi pelayar: gabungkan progress awan dengan peranti ini */
      const tag = 'qsflix-acct-pulled';
      if (session && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && sessionStorage.getItem(tag) !== session.user.id) {
        sessionStorage.setItem(tag, session.user.id);
        try {
          const changed = await pull();
          if (dlg.open) dlg.close();
          if (changed) location.reload(); // papar progress yang dipulihkan
        } catch (e) { if (dlg.open) say('Log masuk berjaya, tetapi progress belum dapat disegerakkan. Cuba muat semula.'); }
      }
    });
  }).catch(() => {});
}

/* ---------- ulasan game: bintang 1–5 dan komen untuk setiap lab ---------- */
const LABS = { 'wblff': 'WBLFF Lab', 'site-clearance': 'Site Clearance Lab' };
const labHere = (location.pathname.match(/\/lab\/(?:next\/)?(wblff|site-clearance)\//) || [])[1];
const rcss = document.createElement('style'); rcss.textContent = `
.qa-rv{display:inline-flex;align-items:center;gap:5px;border:1px solid currentColor;background:transparent;color:inherit;border-radius:99px;padding:0 11px;height:36px;font:700 13px/1 system-ui,sans-serif;cursor:pointer;flex:none}
.qa-rv b{color:#f2b51b}
.qa-chip{display:inline-flex;align-items:center;gap:4px;margin-top:8px;border:0;border-radius:99px;padding:5px 10px;background:rgba(242,181,27,.14);color:inherit;font:700 12.5px/1 system-ui,sans-serif;cursor:pointer}
.qa-chip b{color:#f2b51b}
.qa-stars{display:flex;gap:6px;margin:6px 0 4px}
.qa-stars button{border:0;background:none;font-size:30px;line-height:1;color:#d6d6d6;cursor:pointer;padding:0}
.qa-stars button.on{color:#f2b51b}
.qa-dlg textarea{width:100%;box-sizing:border-box;min-height:84px;border:1px solid #d5d5d5;border-radius:10px;padding:10px 12px;font:14px system-ui,sans-serif;background:#fff!important;color:#111!important;resize:vertical}
.qa-avg{display:flex;align-items:baseline;gap:8px;margin:2px 0 12px;color:#444}
.qa-avg b{font:800 26px/1 system-ui,sans-serif;color:#111}
.qa-list{max-height:220px;overflow:auto;margin-top:14px;border-top:1px solid #eee}
.qa-it{padding:10px 0;border-bottom:1px solid #f0f0f0;font-size:13.5px}
.qa-it .s{color:#f2b51b;letter-spacing:1px}
.qa-it small{color:#888;margin-left:6px}
.qa-it p{margin:4px 0 0;color:#333;white-space:pre-wrap;word-break:break-word}
`; document.head.appendChild(rcss);

const starTxt = n => '★'.repeat(n) + '☆'.repeat(5 - n);
async function loadReviews(lab) {
  const c = await client();
  const { data, error } = await c.from('reviews').select('rating,comment,display_name,created_at,user_id').eq('lab', lab).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}
const summary = rows => rows.length ? { avg: rows.reduce((a, r) => a + r.rating, 0) / rows.length, n: rows.length } : { avg: 0, n: 0 };

async function openReviews(lab) {
  dlg.innerHTML = `<div class="qa-in"><button class="qa-x" type="button" aria-label="Tutup">×</button>
    <h2 class="qa-h">Ulasan ${esc(LABS[lab])}</h2><p class="qa-sub">Apa pendapat anda tentang game ini?</p><div class="qa-body"><p class="qa-sub">Memuatkan…</p></div></div>`;
  dlg.querySelector('.qa-x').onclick = () => dlg.close();
  if (!dlg.open) dlg.showModal();
  let rows = [];
  try { rows = await loadReviews(lab); } catch (e) { dlg.querySelector('.qa-body').innerHTML = `<p class="qa-msg">${esc(ready ? 'Ulasan tidak dapat dimuatkan. Cuba lagi sebentar lagi.' : 'Ulasan belum dibuka. Sila cuba lagi kemudian.')}</p>`; return; }
  const mine = user && rows.find(r => r.user_id === user.id), s = summary(rows);
  let pick = mine ? mine.rating : 0;
  const body = dlg.querySelector('.qa-body');
  body.innerHTML = `
    <div class="qa-avg">${s.n ? `<b>${s.avg.toFixed(1)}</b><span class="s" style="color:#f2b51b">${starTxt(Math.round(s.avg))}</span><span>${s.n} ulasan</span>` : '<span>Belum ada ulasan. Jadilah yang pertama.</span>'}</div>
    ${user ? `<form class="qa-f" novalidate>
      <label>Bintang anda</label>
      <div class="qa-stars" role="radiogroup" aria-label="Bintang">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" role="radio" aria-label="${n} bintang">★</button>`).join('')}</div>
      <label for="qa-c">Komen (pilihan)</label><textarea id="qa-c" maxlength="500" placeholder="Apa yang awak suka, atau apa yang boleh diperbaiki?">${esc(mine?.comment || '')}</textarea>
      <button class="qa-go" type="submit">${mine ? 'Kemas kini ulasan' : 'Hantar ulasan'}</button>
      <p class="qa-msg" role="status"></p></form>`
    : `<button class="qa-go" type="button" data-login>Log masuk untuk beri ulasan</button>`}
    <div class="qa-list">${rows.map(r => `<div class="qa-it"><span class="s">${starTxt(r.rating)}</span><small>${esc(r.display_name || 'Pemain')} · ${new Date(r.created_at).toLocaleDateString('ms-MY')}</small>${r.comment ? `<p>${esc(r.comment)}</p>` : ''}</div>`).join('')}</div>`;
  const lg = body.querySelector('[data-login]'); if (lg) lg.onclick = () => { mode = 'in'; viewAuth('Log masuk dahulu untuk memberi ulasan.', true); };
  const f = body.querySelector('form'); if (!f) return;
  const paint = () => f.querySelectorAll('.qa-stars button').forEach(b => { b.classList.toggle('on', +b.dataset.n <= pick); b.setAttribute('aria-checked', +b.dataset.n === pick); });
  f.querySelectorAll('.qa-stars button').forEach(b => b.onclick = () => { pick = +b.dataset.n; paint(); }); paint();
  f.onsubmit = async e => {
    e.preventDefault(); const msg = f.querySelector('.qa-msg');
    if (!pick) { msg.textContent = 'Pilih bilangan bintang dahulu.'; return; }
    const go = f.querySelector('.qa-go'); go.disabled = true;
    try {
      const c = await client();
      const { error } = await c.from('reviews').upsert({ user_id: user.id, lab, rating: pick, comment: f.querySelector('textarea').value.trim().slice(0, 500) || null, display_name: user.user_metadata?.name || user.email.split('@')[0] }, { onConflict: 'user_id,lab' });
      if (error) throw error;
      await openReviews(lab); refreshChips();
      const m2 = dlg.querySelector('.qa-avg'); if (m2) m2.insertAdjacentHTML('afterend', '<p class="qa-msg ok" role="status">Terima kasih! Ulasan anda disimpan.</p>');
    } catch (err) { msg.textContent = human(err); go.disabled = false; }
  };
}

/* butang ulasan: dalam lab di sebelah butang akaun, dan cip bintang pada kad lab di halaman utama */
const chips = [];
if (labHere) {
  const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'qa-rv'; rb.innerHTML = '<b>★</b><span>Ulasan</span>'; rb.title = 'Beri ulasan untuk game ini';
  rb.onclick = () => openReviews(labHere); btn.after(rb); chips.push([rb, labHere, true]);
} else {
  document.querySelectorAll('.site').forEach(card => {
    const a = card.querySelector('a[href^="lab/"]'), lab = a && (a.getAttribute('href').match(/lab\/(wblff|site-clearance)\//) || [])[1];
    if (!lab) return;
    const ch = document.createElement('button'); ch.type = 'button'; ch.className = 'qa-chip'; ch.innerHTML = '<b>★</b> Ulasan';
    ch.onclick = e => { e.preventDefault(); e.stopPropagation(); openReviews(lab); };
    (card.querySelector('.site-p') || card).appendChild(ch); chips.push([ch, lab, false]);
  });
}
async function refreshChips() {
  if (!ready || !chips.length) return;
  for (const [el, lab, inLab] of chips) {
    try { const s = summary(await loadReviews(lab)); if (s.n) el.innerHTML = `<b>★</b> ${s.avg.toFixed(1)}${inLab ? '' : ` <span style="opacity:.7">(${s.n})</span>`}`; } catch (e) { /* biarkan label asal */ }
  }
}
refreshChips();
