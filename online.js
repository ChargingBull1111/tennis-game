// The online part: small notes with no names, and "Report a bug or idea". A plain script, window.ONLINE. No 3D.
// The game never waits for it and never needs it. If this file or the server is missing, everything else works the same.
(() => {
  /* the web address and "publishable" key of the Supabase project. Both are meant to be public. Never put a secret key or a password here.
     While they are empty the online part is off: nothing is sent and nothing about it shows */
  const URL_ = 'https://anxlwadhaavghtvdhvbu.supabase.co', KEY_ = 'sb_publishable_FMb1XddH-MlG58rW0CR4fQ_6Q0jq8ne';
  /* tools/publish.mjs fills this in for the public game */
  const VERSION = '2026-12-25 7529235';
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
  const css = `#report{border:0;padding:0;margin:auto;width:min(460px,calc(100vw - 24px));max-height:calc(100% - 24px);overflow:auto;border-radius:14px;background:#fff;color:var(--ink);box-shadow:0 20px 60px rgba(5,20,50,.45)}#report::backdrop{background:rgba(9,25,54,.6)}#report form,#report .done{display:grid;gap:14px;padding:22px 24px 24px}#report h2{font-size:30px;font-weight:800}#report h2:focus{outline:none;box-shadow:none}
#report .seg button{background:var(--soft)}#report .seg button[aria-pressed=true]{background:var(--ink)}#report label{font-weight:600}#report textarea{display:block;width:100%;height:150px;min-height:90px;margin-top:6px;resize:vertical;font:inherit;font-weight:400;color:inherit;background:#fff;border:2px solid #9fb3d1;border-radius:8px;padding:10px 12px}#report .left{font-size:14px;color:var(--mute);text-align:right;margin-top:-8px}#report .sent{font-size:14px;color:var(--mute);line-height:1.45}#report .oops{font-weight:600;color:#a92a12}#report .oops:empty{display:none}
#report .acts{display:grid;grid-template-columns:1fr 2fr;gap:10px}#report .acts button,#report .done button{min-height:52px;font-weight:600;font-size:18px;background:var(--soft);border-radius:8px}#report .acts .send,#report .done button{background:var(--ball)}#report button:disabled{opacity:.6;cursor:default}`;
  function build() {
    const s = document.createElement('style'); s.textContent = css; document.head.append(s); box = document.createElement('dialog'); box.id = 'report'; box.setAttribute('aria-labelledby', 'reporth');
    box.innerHTML = `<form novalidate><h2 id="reporth">Report a bug or idea</h2><div class="seg" role="group" aria-label="What is it?"><button type="button" data-v="bug">Bug</button><button type="button" data-v="idea">Idea</button></div>
<div><label for="reportt"></label><textarea id="reportt" maxlength="1000"></textarea></div><p class="left"></p><p class="sent">This also sends the game version, your browser, screen size, mode, difficulty, location, and a random number for this device. Please leave out names and other private details.</p><p class="oops" role="alert"></p><div class="acts"><button type="button" class="shut">Cancel</button><button class="send">Send</button></div></form>
<div class="done" hidden><h2 tabindex="-1">Thanks, Connor will see this.</h2><button type="button" class="shut">Close</button></div>`;
    document.body.append(box); const q = s => box.querySelector(s), text = q('textarea');
    /* keys stay in here. The game listens on the window, where Space swings and Escape carries on playing */
    for (const t of ['keydown', 'keyup', 'keypress']) box.addEventListener(t, e => { e.stopPropagation(); if (t !== 'keydown') return; if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) box.close() } /* the Enter that opened this, still held */ else if (e.repeat && e.key === 'Enter' && !text.value) e.preventDefault() });
    /* a changed report is a new report. The same words sent again keep their number, so the server keeps one */
    const fresh = () => { draft = null; q('.oops').textContent = '' }, left = () => q('.left').textContent = `${1000 - text.value.length} letters left`;
    const pick = k => { kind = k; for (const b of box.querySelectorAll('.seg button')) b.setAttribute('aria-pressed', b.dataset.v === k); q('label').textContent = k === 'bug' ? 'What went wrong? What were you doing?' : 'What is your idea?' };
    q('.seg').onclick = e => { const k = e.target.closest('button')?.dataset.v; if (k && k !== kind && !busy) { pick(k); fresh() } }; text.oninput = () => { fresh(); left() }; for (const b of box.querySelectorAll('.shut')) b.onclick = () => box.close();
    q('form').onsubmit = async e => { e.preventDefault(); if (busy) return; const words = text.value.replace(/\0/g, '').trim(); if (!words) { q('.oops').textContent = 'Write something first.'; text.focus(); return }
      busy = true; draft ??= uuid(); q('.oops').textContent = ''; q('.send').disabled = text.readOnly = true; q('.send').textContent = 'Sending…'; let r = null; const n = ONLINE.now() || {};
      try { r = await call('game_report', { p_id: draft, p_kind: kind, p_text: words, p_device: device(), p_version: VERSION, p_browser: navigator.userAgent, p_screen: `${innerWidth} x ${innerHeight} at ${+(window.devicePixelRatio || 1).toFixed(2)}`, p_mode: n.mode, p_level: n.level, p_place: n.place }) } catch (e) { }
      busy = false; q('.send').disabled = text.readOnly = false; q('.send').textContent = 'Send';
      if (r?.ok === true) { text.value = ''; pick('bug'); fresh(); left(); q('form').hidden = true; q('.done').hidden = false; if (box.open) q('.done h2').focus() } else { q('.oops').textContent = r?.why === 'limit' ? 'There are too many reports today. Your words are still here. Try again tomorrow.' : 'That did not send. Your words are still here. Check your connection and try again.'; if (box.open) text.focus() } };
    pick(kind); left()
  }
  function report() { if (!on) return; if (!box) build(); if (box.open) return; box.querySelector('form').hidden = false; box.querySelector('.done').hidden = true; box.showModal(); box.querySelector('textarea').focus() }

  /* now() says what is being played. play.js fills it in */
  window.ONLINE = { on, url, key, version: VERSION, call, note, points, report, now: () => null };
  if (!on) return; const ready = () => { for (const e of document.querySelectorAll('[data-online]')) e.hidden = false }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
  document.addEventListener('click', e => { if (e.target.closest?.('[data-report]')) report() });
  /* the admin page uses this file too, and opening that is not playing */
  if (document.getElementById('play')) { if (document.readyState === 'complete') note('open'); else addEventListener('load', () => note('open')) }
})();
