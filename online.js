// The online part: small notes with no names, and "Report a bug or idea". A plain script, window.ONLINE. No 3D.
// The game never waits for it and never needs it. If this file or the server is missing, everything else works the same.
(() => {
  /* the web address and "publishable" key of the Supabase project. Both are meant to be public. Never put a secret key or a password here.
     While they are empty the online part is off: nothing is sent and nothing about it shows */
  const URL_ = 'https://anxlwadhaavghtvdhvbu.supabase.co', KEY_ = 'sb_publishable_FMb1XddH-MlG58rW0CR4fQ_6Q0jq8ne';
  /* tools/publish.mjs fills this in for the public game */
  const VERSION = '2026-12-25 3e293f6';
  /* true while the real database is being tested: playing on localhost is counted too. Keep it false otherwise, and always when publishing */
  const COUNT_LOCAL = false;
  /* the tests, on 127.0.0.1, can only reach a pretend server, which they name in window.__online. On localhost reports work, but playing is only counted if COUNT_LOCAL is on */
  const fake = window.__online, host = location.hostname, url = fake ? fake.url : URL_, key = fake ? fake.key : KEY_, on = !!(url && key) && (!!fake || host !== '127.0.0.1'), counts = on && (!!fake || host !== 'localhost' || COUNT_LOCAL);
  const uuid = () => { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('') };
  /* a random number for this device, to tell new players from returning ones. If it cannot be saved there is none, or every visit would look like a new player */
  let id; const device = () => { if (id !== undefined) return id; id = null; try { let d = JSON.parse(localStorage.getItem('racket-device')); if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(d)) d = null; if (!d) { d = uuid(); localStorage.setItem('racket-device', JSON.stringify(d)) } id = d } catch (e) { try { const d = uuid(); localStorage.setItem('racket-device', JSON.stringify(d)); id = d } catch (_) { } } return id };
  /* calls one server function. Gives up after ten seconds. Throws an error with the status if it did not work */
  async function call(fn, args = {}, { token, keepalive = false } = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 10000);
    try { const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(args), credentials: 'omit', keepalive, signal: stop.signal }); if (!r.ok) throw Object.assign(new Error(`The server said ${r.status}`), { status: r.status }); const s = await r.text(); return s ? JSON.parse(s) : null } finally { clearTimeout(t) }
  }
  /* what: open, start, won or lost. Sent once and forgotten: a lost note does not matter */
  function note(what, { mode, level, round, place } = {}) { if (!counts || !device()) return; call('game_note', { p_device: device(), p_what: what, p_mode: mode, p_level: level, p_round: round, p_place: place }, { keepalive: true }).catch(() => { }) }

  /* how points were won and lost: { sw: 3, ace: 1, ... }. The names are listed in server/setup.sql */
  function points({ mode, level, round } = {}, n) { if (!counts || !device()) return; call('game_points', { p_device: device(), p_mode: mode, p_level: level, p_round: round, p_points: n }, { keepalive: true }).catch(() => { }) }

  /* ---------- report a bug or idea ---------- */
  let box = null, kind = 'bug', draft = null, busy = false;
  const css = `.sheet{border:0;padding:0;margin:auto;width:min(460px,calc(100vw - 24px));max-height:calc(100% - 24px);overflow:auto;border-radius:14px;background:#fff;color:var(--ink);box-shadow:0 20px 60px rgba(5,20,50,.45)}.sheet::backdrop{background:rgba(9,25,54,.6)}.sheet form,.sheet .done{display:grid;gap:14px;padding:22px 24px 24px}.sheet h2{font-size:30px;font-weight:800}.sheet h2:focus{outline:none;box-shadow:none}
.sheet .seg button{background:var(--soft)}.sheet .seg button[aria-pressed=true]{background:var(--ink)}.sheet label{font-weight:600}.sheet :is(textarea,input:not([type=checkbox])){display:block;width:100%;min-height:48px;margin-top:6px;font:inherit;font-weight:400;color:inherit;background:#fff;border:2px solid #9fb3d1;border-radius:8px;padding:10px 12px}.sheet textarea{height:150px;min-height:90px;resize:vertical}.sheet .tick{display:flex;gap:9px;align-items:center;min-height:32px;font-size:15px}.sheet .tick input{width:20px;height:20px;accent-color:var(--ink)}.sheet p{line-height:1.45}.sheet .plain{background:none;text-decoration:underline;font-weight:600;padding:0}.sheet .stack{display:grid;gap:10px}.sheet .stack button{min-height:50px;font-weight:600;background:var(--soft);border-radius:8px}.sheet .left{font-size:14px;color:var(--mute);text-align:right;margin-top:-8px}.sheet .sent{font-size:14px;color:var(--mute);line-height:1.45}.sheet .tip{font-size:14px;color:var(--mute);margin-top:-8px}.sheet .tip:empty{display:none}.sheet .tip.bad{font-size:16px;font-weight:600;color:#a92a12}.sheet .oops{font-weight:600;color:#a92a12}.sheet .oops:empty{display:none}
.sheet .acts{display:grid;grid-template-columns:1fr 2fr;gap:10px}.sheet .acts button,.sheet .done button{min-height:52px;font-weight:600;font-size:18px;background:var(--soft);border-radius:8px}.sheet .acts .send,.sheet .done button{background:var(--ball)}.sheet button:disabled{opacity:.6;cursor:default}`;
  /* a card over the page. Keys stay in it. The game listens on the window, where Space swings and Escape carries on playing */
  let styled = false; function sheet(id, title, html) { if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = css; document.head.append(s) } const b = document.createElement('dialog'); b.id = id; b.className = 'sheet'; b.setAttribute('aria-labelledby', title); b.innerHTML = html; document.body.append(b);
    for (const t of ['keydown', 'keyup', 'keypress']) b.addEventListener(t, e => { e.stopPropagation(); if (t !== 'keydown') return; if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) b.close() } /* the Enter that opened this, still held */ else if (e.repeat && e.key === 'Enter' && !(e.target.tagName === 'TEXTAREA' && e.target.value)) e.preventDefault() }); return b }
  function build() {
    box = sheet('report', 'reporth', `<form novalidate><h2 id="reporth">Report a bug or idea</h2><div class="seg" role="group" aria-label="What is it?"><button type="button" data-v="bug">Bug</button><button type="button" data-v="idea">Idea</button></div>
<div><label for="reportt"></label><textarea id="reportt" maxlength="1000"></textarea></div><p class="left"></p><p class="sent">This also sends the game version, your browser, screen size, mode, difficulty, location, a random number for this device, and your username if you have one. Please leave out names and other private details.</p><p class="oops" role="alert"></p><div class="acts"><button type="button" class="shut">Cancel</button><button class="send">Send</button></div></form>
<div class="done" hidden><h2 tabindex="-1">Thanks, your report was sent.</h2><p>If there is an answer, it shows up in Profile.</p><button type="button" class="shut">Close</button></div>`);
    const q = s => box.querySelector(s), text = q('textarea');
    /* a changed report is a new report. The same words sent again keep their number, so the server keeps one */
    const fresh = () => { draft = null; q('.oops').textContent = '' }, left = () => q('.left').textContent = `${1000 - text.value.length} letters left`;
    const pick = k => { kind = k; for (const b of box.querySelectorAll('.seg button')) b.setAttribute('aria-pressed', b.dataset.v === k); q('label').textContent = k === 'bug' ? 'What went wrong? What were you doing?' : 'What is your idea?' };
    q('.seg').onclick = e => { const k = e.target.closest('button')?.dataset.v; if (k && k !== kind && !busy) { pick(k); fresh() } }; text.oninput = () => { fresh(); left() }; for (const b of box.querySelectorAll('.shut')) b.onclick = () => box.close();
    q('form').onsubmit = async e => { e.preventDefault(); if (busy) return; const words = text.value.replace(/\0/g, '').trim(); if (!words) { q('.oops').textContent = 'Write something first.'; text.focus(); return }
      busy = true; draft ??= uuid(); q('.oops').textContent = ''; q('.send').disabled = text.readOnly = true; q('.send').textContent = 'Sending…'; let r = null; const n = ONLINE.now() || {};
      try { r = await call('game_report', { p_id: draft, p_kind: kind, p_text: words, p_device: device(), p_version: VERSION, p_browser: navigator.userAgent, p_screen: `${innerWidth} x ${innerHeight} at ${+(window.devicePixelRatio || 1).toFixed(2)}`, p_mode: n.mode, p_level: n.level, p_place: n.place, p_back: true, ...(window.ACCOUNT?.token ? { p_token: window.ACCOUNT.token } : {}) }) } catch (e) { }
      busy = false; q('.send').disabled = text.readOnly = false; q('.send').textContent = 'Send';
      if (r?.ok === true) { remember(draft); text.value = ''; pick('bug'); fresh(); left(); q('form').hidden = true; q('.done').hidden = false; if (box.open) q('.done h2').focus() } else { q('.oops').textContent = r?.why === 'limit' ? 'There are too many reports today. Your words are still here. Try again tomorrow.' : 'That did not send. Your words are still here. Check your connection and try again.'; if (box.open) text.focus() } };
    pick(kind); left()
  }
  function report() { if (!on) return; if (!box) build(); if (box.open) return; box.querySelector('form').hidden = false; box.querySelector('.done').hidden = true; box.showModal(); box.querySelector('textarea').focus() }

  /* ---------- answers to reports ----------
     The random numbers of the reports sent from here are the only way to ask for an answer without an account. account.js treats them as part of a person's progress */
  const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, sent = () => { try { const l = JSON.parse(localStorage.getItem('racket-sent')); return Array.isArray(l) ? l.filter(x => UUID.test(x)).slice(-50) : [] } catch (e) { return [] } }, remember = i => { try { localStorage.setItem('racket-sent', JSON.stringify([...sent().filter(x => x !== i), i].slice(-50))) } catch (e) { } };
  let answers = [], asked = 0; const fresh = new Set(), node = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e };
  /* a dot on Profile while there is one nobody has looked at, and the list itself when Profile is open. Always plain text */
  function show() {
    const box = document.getElementById('preps'), n = answers.some(a => a.fresh); for (const b of document.querySelectorAll('[data-to=stats],#mS')) { b.toggleAttribute('data-new', n); n ? b.setAttribute('aria-label', 'Profile, new answer') : b.removeAttribute('aria-label') }
    if (!box) return; box.hidden = !answers.length; if (box.hidden) return; const l = node('ul'); for (const a of answers) { const li = node('li'); if (fresh.has(a.id)) li.append(node('b', 'New')); li.append(node('p', a.reply), node('small', `You wrote: ${a.words}`)); l.append(li) } box.replaceChildren(node('h3', 'Answers to your reports'), l)
  }
  async function fetchAnswers() {
    const token = window.ACCOUNT?.token || null, ids = sent(); if (!token && !ids.length) { answers = []; return show() } asked = Date.now();
    try { const r = await call('game_replies', { p_token: token, p_ids: ids }); if (r?.ok === true && Array.isArray(r.list)) answers = r.list.filter(a => UUID.test(a?.id) && typeof a.reply === 'string' && typeof a.words === 'string').map(a => ({ id: a.id, reply: a.reply, words: a.words, fresh: a.fresh === true })) } catch (e) { }
    seen()
  }
  /* opening Profile is what counts as looking */
  const looking = () => !!document.getElementById('preps') && document.getElementById('play').hidden;
  function seen() { const l = looking() ? answers.filter(a => a.fresh).map(a => a.id) : []; for (const a of answers) if (l.includes(a.id)) { a.fresh = false; fresh.add(a.id) } show(); if (l.length) call('game_replies', { p_token: window.ACCOUNT?.token || null, p_ids: sent(), p_read: l }).catch(() => { }) }
  const inbox = () => { seen(); if (Date.now() - asked > 20000) fetchAnswers() };

  /* now() says what is being played. play.js fills it in */
  window.ONLINE = { on, url, key, version: VERSION, call, note, points, report, inbox, sheet, uuid, now: () => null, busy: () => false };
  if (!on) return; const ready = () => { for (const e of document.querySelectorAll('[data-online]')) e.hidden = false }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
  document.addEventListener('click', e => { if (e.target.closest?.('[data-report]')) report() });
  /* the admin page uses this file too, and opening that is not playing */
  if (document.getElementById('play')) { const open = () => { note('open'); if (Date.now() - asked > 20000) fetchAnswers() }; if (document.readyState === 'complete') open(); else addEventListener('load', open); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 300000) fetchAnswers() }) }
})();
