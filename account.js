// Accounts: "Save my progress online". Nobody needs one, and the game never waits for it. A plain script, window.ACCOUNT. No 3D.
// What this device saved (localStorage) stays the truth while playing. This file sends it to the server, brings in what other devices did, and changes whose progress is on this device.
(() => {
  const { on, call, sheet, uuid } = window.ONLINE || {}; if (!on) return;
  const $ = i => document.getElementById(i), read = k => { try { return JSON.parse(localStorage.getItem('racket-' + k)) } catch (e) { return null } }, put = (k, v) => { try { v === null || v === undefined ? localStorage.removeItem('racket-' + k) : localStorage.setItem('racket-' + k, JSON.stringify(v)); return true } catch (e) { return false } };
  /* what belongs to a person. Keys, sound, admin, and the menu choices belong to the device */
  const MINE = ['won', 'stats', 'open', 'best-rally', 'tour', 'wild', 'look', 'gear', 'others', 'sent'], obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, list = a => Array.isArray(a) ? a.filter(x => typeof x === 'string') : [], union = (a, b) => [...new Set([...list(a), ...list(b)])];
  /* the same text for the same thing, whatever order its parts are in */
  const text = v => v && typeof v === 'object' ? Array.isArray(v) ? `[${v.map(text)}]` : `{${Object.keys(v).sort().map(k => k + ':' + text(v[k]))}}` : JSON.stringify(v) ?? 'null';
  /* who is logged in here: { name, token, part (this browser's own number), marks (when the tournament, outfit and racket last changed), off (how wrong this clock is), saved, out (the login stopped working), temp } */
  const good = a => { a = obj(a); return /^[A-Za-z0-9_-]{3,16}$/.test(a.name) && /^[0-9a-f]{48}$/.test(a.token) && /^[0-9a-f-]{36}$/.test(a.part) ? { ...a, marks: obj(a.marks), off: +a.off || 0 } : null };
  let A = good(read('account')), busy = null, more = false, sent = '', wait = 0, fails = 0, moving = false; const keep = () => { if (!moving) put('account', A) };
  const now = () => Date.now() + (A?.off || 0), /* the random map goes along with the tournament but never makes it newer: Rally draws a new one all the time, and that would put an old tournament over a newer one */ main = (k, v) => k === 'tour' ? v?.tour ?? null : v, NEW = { tour: () => { const tour = read('tour'), wild = read('wild'); return tour || wild ? { tour, wild } : null }, look: () => read('look'), gear: () => read('gear') };

  /* ---------- sending and bringing in ---------- */
  function mine() {
    const w = obj(read('won')), o = obj(read('open')), s = read('stats'), doc = { won: list(w.won), been: list(w.been), open: list(o.open), picks: obj(o.picks), best: Math.max(0, Math.floor(+read('best-rally') || 0)) }, stats = { ...(s ? STATS.flat(STATS.clean(s)) : {}), ...(w.lost > 0 ? { lost: w.lost } : {}) };
    /* the newest of these wins, so each needs the time it changed. Something chosen before there was an account counts as very old */
    for (const k in NEW) { const v = NEW[k](), t = text(main(k, v)), m = A.marks[k]; if (!m && main(k, v) === null) continue; if (!m || m.s !== t) A.marks[k] = { s: t, t: m ? now() : 1 }; doc[k] = { t: A.marks[k].t, v } }
    return { p_stats: stats, p_doc: doc }
  }
  function take(doc, others) {
    doc = obj(doc); let any = false, tour = false; const w = obj(read('won')), o = obj(read('open')), set = (k, v) => { if (text(read(k)) !== text(v)) { put(k, v); any = true; return true } };
    const won = union(w.won, doc.won), been = union(w.been, doc.been); if (won.length > list(w.won).length || been.length > list(w.been).length) set('won', { ...w, won, been });
    const open = union(o.open, doc.open), picks = { ...obj(o.picks) }; for (const [k, v] of Object.entries(obj(doc.picks))) if (Number.isInteger(v) && v > 0 && v < 100) picks[k] = Math.max(v, picks[k] || 0); if (open.length || Object.keys(picks).length) { const owed = Math.max(0, Object.values(picks).reduce((a, b) => a + b, 0) - open.length); if (text({ open: [...open].sort(), picks }) !== text({ open: [...list(o.open)].sort(), picks: obj(o.picks) })) set('open', { open, owed, picks }) }
    if (Number.isInteger(doc.best) && doc.best > (+read('best-rally') || 0)) set('best-rally', doc.best);
    for (const k in NEW) { const n = obj(doc[k]), m = A.marks[k]; if (!(n.t > (m?.t || 0)) || (k === 'tour' && ONLINE.busy())) continue; if (k === 'tour') { const v = obj(n.v); if (set('tour', v.tour ?? null)) tour = true; if (v.wild && set('wild', v.wild)) tour = true } else set(k, n.v ?? null); A.marks[k] = { s: text(main(k, NEW[k]())), t: n.t } }
    set('others', obj(others)); if (any && !moving) window.dispatchEvent(new CustomEvent('synced', { detail: { tour } }))
  }
  /* one save at a time. What is sent is always everything, so a lost or repeated one does no harm */
  function sync(o = {}) { if (!A || A.out || moving) return Promise.resolve(false); if (busy) { more = true; return busy } return busy = run(o).finally(() => { busy = null; draw(); if (more) { more = false; sync() } }) }
  async function run({ keepalive } = {}) {
    const who = A, m = mine(), s = text(m); let r = null; keep();
    try { r = obj(await call('game_sync', { p_token: who.token, p_part: who.part, ...m }, { keepalive })) } catch (e) { }
    if (A !== who || moving) return false;
    if (r?.why === 'login') { A.out = true; keep(); return false }
    if (r?.ok !== true) { fails++; wait = Date.now() + Math.min(300000, 10000 * 2 ** fails); return false }
    fails = 0; if (Number.isFinite(r.now)) A.off = r.now - Date.now(); A.temp = r.temp === true;
    /* this browser was not used for so long that its numbers were put with the rest. They come back in others, so start again from zero */
    if (r.closed === true) { A.part = uuid(); put('stats', null); const w = obj(read('won')); put('won', { ...w, lost: 0 }); more = true }
    take(r.doc, r.others); A.saved = Date.now(); sent = r.closed ? '' : s; keep(); return true
  }
  const dirty = () => A && !A.out && !moving && text(mine()) !== sent;
  setInterval(() => { if (dirty() && Date.now() > wait) sync(); else if (A) draw() }, 10000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (dirty()) sync({ keepalive: true }) } else if (A && Date.now() - (A.saved || 0) > 30000) sync() }); addEventListener('pagehide', () => { if (dirty() && !busy) sync({ keepalive: true }) }); addEventListener('online', () => { wait = 0; if (dirty()) sync() });

  /* ---------- changing who is here ----------
     The page loads again afterwards, so nothing in memory can carry over from one person to the next */
  const clear = () => MINE.forEach(k => put(k, null)), pack = () => Object.fromEntries(MINE.map(k => [k, read(k)]).filter(([, v]) => v !== null)), /* back to the same section */ again = () => { if ($('play')?.hidden) history.replaceState(null, '', '#profile'); location.reload() }, stop = () => { moving = true; window.GEAR.frozen = true };
  const hasGuest = () => { const s = STATS.flat(STATS.clean(read('stats'))), w = obj(read('won')); return list(w.won).length > 0 || w.lost > 0 || list(obj(read('open')).open).length > 0 || +read('best-rally') > 0 || Object.keys(s).some(k => /^(easy|medium|hard)\./.test(k)) || !!read('tour') || list(read('sent')).length > 0 };
  /* yours: the progress already on this device belongs to this person. If not, it is put aside until they log out */
  async function enter(r, yours) {
    const out = A?.out && A.name === r.name; stop(); if (!out) { if (!yours) { put('guest', pack()); clear() } put('others', null); A = { name: r.name, token: r.token, part: uuid(), marks: {}, off: 0 } } A.token = r.token; A.out = false; A.temp = r.temp === true; put('account', A);
    /* something that could not be sent when they logged out here */
    const held = obj(read('held')), k = r.name.toLowerCase(); if (Object.hasOwn(held, k)) { try { const h = await call('game_sync', { p_token: r.token, ...obj(held[k]), p_done: true }); if (h?.ok) { delete held[k]; put('held', Object.keys(held).length ? held : null) } } catch (e) { } }
    try { const m = mine(), s = await call('game_sync', { p_token: r.token, p_part: A.part, ...m }); if (s?.ok) { if (Number.isFinite(s.now)) A.off = s.now - Date.now(); take(s.doc, s.others); A.saved = Date.now() } } catch (e) { } put('account', A); again()
  }
  async function leave() {
    if (busy) await busy; STATS.save(); const who = A, m = { p_part: who.part, ...mine() }; stop(); let ok = false; if (!who.out) try { ok = (await call('game_sync', { p_token: who.token, ...m, p_done: true }))?.ok === true } catch (e) { }
    if (ok) call('game_logout', { p_token: who.token }, { keepalive: true }).catch(() => { }); else { const h = Object.entries(obj(read('held'))).filter(([k]) => k !== who.name.toLowerCase()).slice(-4); if (!put('held', { ...Object.fromEntries(h), [who.name.toLowerCase()]: m })) { moving = false; window.GEAR.frozen = false; return false } }
    const guest = obj(read('guest')); clear(); for (const k of MINE) if (k in guest) put(k, guest[k]); put('guest', null); put('account', null); again(); return true
  }

  /* ---------- the box in Profile, and the yellow one on the Play page ---------- */
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 5400 ? `${Math.round(s / 60)} minutes ago` : s < 129600 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago` }, el = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e }, btn = (x, f, c) => { const b = el('button', x, c); b.type = 'button'; b.onclick = f; return b };
  const HIDE = 'nudge';
  function nudge() {
    const box = $('pnew'); if (!box) return; const k = A ? A.out ? 'out' : '' : read(HIDE) === false ? '' : 'new'; if (box.dataset.k === k) return; box.dataset.k = k; box.hidden = !k; if (!k) return box.replaceChildren();
    const seg = el('div'), x = btn('', () => { put(HIDE, false); draw(); $('pnav')?.querySelector('[data-to=stats]').focus() }, 'x'); x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
    if (k === 'new') seg.append(btn('Create an account', () => view('signup'), 'main'), btn('Log in', () => view('login'))); else seg.append(btn('Log in', () => view('login'), 'main')); box.replaceChildren(el('p', k === 'new' ? 'Create an account to keep your progress on any device.' : `Log in again to keep saving, ${A.name}.`), ...(k === 'new' ? [x] : []), seg)
  }
  let shown = ''; function draw() {
    nudge(); const box = $('pacct'); if (!box) return; const say = !A ? 'Create an account to keep your prizes and stats on any device. You do not need one to play.' : A.out ? `Log in again to keep saving, ${A.name}. Your progress is still on this device.` : `${A.name}. ${A.saved && !fails ? `Saved ${ago(A.saved)}.` : 'Not saved right now. The game keeps trying, and nothing is lost.'}`; const s = say + !!A + !!A?.out; if (s === shown && box.dataset.k) return;
    /* only the words change every minute, so a button is never replaced under a finger */
    if (shown && box.dataset.k === String(!!A + !!A?.out)) { box.querySelector('p').textContent = say; shown = s; return } shown = s; box.dataset.k = !!A + !!A?.out; const seg = el('div', '', 'seg');
    if (!A) seg.append(btn('Create an account', () => view('signup')), btn('Log in', () => view('login'))); else if (A.out) seg.append(btn('Log in', () => view('login')), btn('Log out', () => view('out'))); box.replaceChildren(el('h3', A ? 'Your account' : 'Save your progress online'), el('p', say), A && !A.out ? btn('Account', () => view('account')) : seg)
  }

  /* ---------- the card ---------- */
  const WHY = { name: 'Use 3 to 16 letters, numbers, - or _ for your username. No spaces.', pass: 'Your password needs at least 4 characters, and not a very long one.', taken: 'Somebody already has that username. Try another.', limit: 'Too many people signed up today. Try again tomorrow.', wrong: 'Wrong username or password.', wait: 'Too many wrong tries. Wait 15 minutes.', login: 'Please log in again first.' }, LOST = 'The server did not answer. Try again in a minute. Your progress is safe on this device.';
  let card = null; const field = (l, name, type, auto) => `<label>${l}<input name="${name}" type="${type}" autocomplete="${auto}" autocapitalize="none" spellcheck="false" maxlength="${type === 'text' ? 16 : 64}"></label>`, eye = '<label class="tick"><input type="checkbox" name="see">Show password</label>', acts = b => `<p class="oops" role="alert"></p><div class="acts"><button type="button" class="shut">Cancel</button><button class="send">${b}</button></div>`;
  /* what is wrong with a username, in words, and one that would work. Spaces at the ends are only trimmed */
  const RULE = '3 to 16 letters, numbers, - or _. No spaces.', tip = `<p class="tip" role="status">${RULE}</p>`, wrongName = (v, typing) => { const n = v.trim(), fix = n.replace(/\s+/g, '_').replace(/[^\w-]/g, '').slice(0, 16); return /\s/.test(n) ? `Usernames cannot have spaces.${fix.length > 2 ? ` Try ${fix}` : ''}` : /[^A-Za-z0-9_-]/.test(n) ? 'Usernames can only have letters, numbers, - and _.' : !typing && n.length < 3 ? 'Usernames need at least 3 characters.' : '' };
  const VIEW = {
    signup: () => ['Create an account', field('Pick a username', 'name', 'text', 'username') + tip + field('Pick a password, 4 or more characters', 'pass', 'password', 'new-password') + eye + '<p class="sent">Do not reuse a real password, or use your full name as a username. Your username, stats and what you have unlocked are saved online.</p>' + acts('Create it'), async f => { const bad = wrongName(f.name.value); if (bad) { oops(bad); f.name.focus(); return } const r = await ask('game_signup', { p_name: f.name.value.trim(), p_pass: f.pass.value }); if (r) { stop(); A = { name: r.name, token: r.token, part: uuid(), marks: {}, off: 0 }; put('account', A); moving = false; window.GEAR.frozen = false; shown = ''; await sync(); draw(); view('made') } }],
    made: () => ['You are saved online', '<p>From now on your progress saves by itself. To play on another computer, press Log in there.</p><p>Remember your password. There is no email to send you a new one.</p><div class="stack"><button type="button" class="shut send">Close</button></div>'],
    login: () => ['Log in', (A ? '' : field('Username', 'name', 'text', 'username') + '<p class="tip" role="status"></p>') + field('Password', 'pass', 'password', 'current-password') + eye + '<p class="sent">Forgot it? The person who runs the game can give you a temporary password.</p>' + acts('Log in'), async f => { const bad = !A && wrongName(f.name.value); if (bad) { oops(bad); f.name.focus(); return } const r = await ask('game_login', { p_name: A ? A.name : f.name.value.trim(), p_pass: f.pass.value }); if (!r) return; if (A || !hasGuest()) { busyNow('Bringing in your progress…'); await enter(r, !!A || true) } else view('whose', r) }],
    whose: r => ['Is this progress yours?', `<p>Somebody has already played on this device without an account.</p><div class="stack"><button type="button" data-y="1">Yes, add it to my account</button><button type="button" data-y="">No, it is someone else’s</button></div><p class="sent">If it is not yours, it stays on this device and comes back when you log out.</p>`, null, b => { for (const x of b.querySelectorAll('[data-y]')) x.onclick = () => { busyNow('Bringing in your progress…'); enter(r, !!x.dataset.y) } }],
    account: () => ['Your account', '<p class="who"></p><div class="stack"><button type="button" data-v="password">Change password</button><button type="button" data-v="out">Log out</button><button type="button" data-v="remove">Delete my account</button><button type="button" class="shut">Close</button></div>', null, b => { b.querySelector('.who').textContent = `Logged in as ${A.name}.` }],
    password: () => ['Change password', (A.temp ? '<p>You are using a temporary password. Pick your own.</p>' : '') + field(A.temp ? 'The temporary password' : 'Password now', 'old', 'password', 'current-password') + field('New password, 4 or more characters', 'pass', 'password', 'new-password') + eye + '<p class="sent">Do not reuse a real password. This logs you out on other devices.</p>' + acts('Change it'), async f => { const r = await ask('game_password', { p_token: A.token, p_old: f.old.value, p_new: f.pass.value }, { wrong: 'That is not your password now.' }); if (r) { A.temp = false; keep(); view('changed') } }],
    changed: () => ['Password changed', '<div class="stack"><button type="button" class="shut send">Close</button></div>'],
    out: () => ['Log out?', '<p>Your progress leaves this device. It comes back when you log in again.</p>' + acts('Log out'), async () => { busyNow('Saving…'); if (!await leave()) oops('This device has no room to keep your progress safe, so you are still logged in. Try again when you are online.') }],
    remove: () => ['Delete my account?', '<p>This deletes your username and everything saved online, for good. What you did on this device stays here.</p>' + field('Your password', 'pass', 'password', 'current-password') + acts('Delete it'), async f => { const r = await ask('game_delete_account', { p_token: A.token, p_pass: f.pass.value }, { wrong: 'That is not your password.' }); if (r) { stop(); put('account', null); put('others', null); again() } }]
  };
  const oops = t => { const p = card?.querySelector('.oops'); if (p) p.textContent = t; const b = card?.querySelector('.send'); if (b) { b.disabled = false; if (b.dataset.t) b.textContent = b.dataset.t } }, busyNow = t => { const b = card?.querySelector('.send'); if (b) { b.disabled = true; b.dataset.t ||= b.textContent; b.textContent = t } else for (const x of card.querySelectorAll('button')) x.disabled = true };
  async function ask(fn, args, why = {}) { busyNow('One moment…'); let r = null; try { r = await call(fn, args) } catch (e) { } if (r?.ok === true && (!/signup|login/.test(fn) || good({ ...r, part: uuid() }))) return r; if (r?.why === 'login' && A) { A.out = true; keep(); draw() } oops((r && Object.hasOwn(why, r.why) && why[r.why]) || (r && Object.hasOwn(WHY, r.why) && WHY[r.why]) || LOST); return null }
  function view(k, arg) {
    const [title, body, send, after] = VIEW[k](arg); card ||= sheet('acct', 'accth', ''); card.innerHTML = `<form novalidate><h2 id="accth" tabindex="-1"></h2>${body}</form>`; card.querySelector('h2').textContent = title; const f = card.querySelector('form');
    for (const b of card.querySelectorAll('.shut')) b.onclick = () => card.close(); for (const b of card.querySelectorAll('[data-v]')) b.onclick = () => view(b.dataset.v); const see = f.elements.see; if (see) see.onchange = () => { for (const i of f.querySelectorAll('[autocomplete$=password]')) i.type = see.checked ? 'text' : 'password' };
    const nm = f.querySelector('[autocomplete=username]'), tp = f.querySelector('.tip'); if (nm && tp) { const plain = tp.textContent; nm.oninput = () => { const w = wrongName(nm.value, true), t = w || plain; if (tp.textContent !== t) tp.textContent = t; tp.classList.toggle('bad', !!w); nm.setAttribute('aria-invalid', !!w) } }
    f.onsubmit = e => { e.preventDefault(); if (send && !card.querySelector('.send').disabled) { card.querySelector('.oops').textContent = ''; send(f.elements) } }; after?.(card); if (!card.open) card.showModal(); (card.querySelector('input:not([type=checkbox])') || card.querySelector('h2')).focus()
  }

  window.ACCOUNT = { get token() { return A && !A.out ? A.token : null }, get name() { return A?.name || null }, sync, draw };
  const begin = () => { draw(); if (A) sync().then(() => { if (A?.temp && !A.out && !ONLINE.busy() && !document.querySelector('dialog[open]')) view('password') }) }; if (document.readyState === 'complete') begin(); else { draw(); addEventListener('load', begin) }
})();
