// What you have done: counting it, saving it, and the Stats page. No 3D. A plain script like gear.js, shared by every page as window.STATS
(() => {
  const { read, write } = window.GEAR, LV = ['easy', 'medium', 'hard'], NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  /* everything counted for each difficulty. m is a single match, q0 q1 q2 a tournament quarterfinal, semifinal and final, and w or l is won or lost.
     s points were on your serve and r points on theirs. The ones in TOP keep the highest instead of adding up */
  const TOP = ['rtop', 'long', 'serve', 'hot'], KEYS = ['mw', 'ml', 'q0w', 'q0l', 'q1w', 'q1l', 'q2w', 'q2l', 'sw', 'sl', 'rw', 'rl', 'gw', 'gl', 'tbw', 'tbl', 'clean', 'back', 'win', 'ace', 'dbl', 'drop', 'lob', 'front', 'net', 'rn', 'rs', 'normal', 'power', 'dropped', 'lobbed', 'over', 'perfect', ...TOP];
  const num = (n, most = 1e8) => typeof n === 'number' && n > 0 && n < most ? n : 0, int = n => Math.floor(num(n)), obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  /* saved as { since, old, sec, run, streak, best, lv: { easy: {...}, ... }, place: { park: [won, lost] }, foe: { nina: [won, lost] } }. Anything odd counts as nothing */
  const pairs = o => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => /^[a-z]{2,12}$/.test(k) && Array.isArray(v)).slice(0, 60).map(([k, v]) => [k, [int(v[0]), int(v[1])]]));
  function clean(r) { const o = obj(r), l = obj(o.lv); return { since: /^\d{4}-\d\d-\d\d$/.test(o.since) ? o.since : null, old: o.old === true, sec: num(o.sec), run: num(o.run), streak: int(o.streak), best: int(o.best), lv: Object.fromEntries(LV.map(k => [k, Object.fromEntries(KEYS.map(n => [n, int(obj(l[k])[n])]))])), place: pairs(o.place), foe: pairs(o.foe), pts: Object.fromEntries(LV.map(k => [k, Object.fromEntries(Object.entries(obj(obj(o.pts)[k])).filter(([n, v]) => /^[a-z0-9_]{2,16}$/.test(n) && int(v)).slice(0, 60).map(([n, v]) => [n, int(v)]))])) } }
  let D = clean(read('racket-stats')); /* someone who played before there were stats is told when the counting began */
  if (!D.since) { const d = new Date(), p = n => String(n).padStart(2, '0'); D.since = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; D.old = !!(read('racket-won') || read('racket-best-rally') || read('racket-open')) }
  const save = () => write('racket-stats', D), add = (lv, k, n = 1) => { if (n > 0) D.lv[lv][k] = TOP.includes(k) ? Math.max(D.lv[lv][k], n) : D.lv[lv][k] + n };
  /* how points went, with the names in server/setup.sql. Only the admin page shows them, and only for players with an account */
  const point = (lv, k, n) => { D.pts[lv][k] = (D.pts[lv][k] || 0) + n };
  /* a finished match. round is 0, 1 or 2 in a tournament and null outside one. g is the games as [yours, theirs] */
  function match({ lv, won, round, g, tb, back, place, foe }) {
    const e = won ? 'w' : 'l', count = (o, k) => { if (k) (Object.hasOwn(o, k) ? o[k] : o[k] = [0, 0])[won ? 0 : 1]++ }; add(lv, (round === null ? 'm' : 'q' + round) + e); if (tb) add(lv, 'tb' + e); if (won && !g[1]) add(lv, 'clean'); if (won && back) add(lv, 'back');
    count(D.place, place); count(D.foe, foe); D.streak = won ? D.streak + 1 : 0; D.best = Math.max(D.best, D.streak); save()
  }

  /* ---------- the same numbers as one flat list, for accounts ----------
     { 'easy.mw': 3, '^easy.rtop': 40, 'place.park.w': 1, 'p.easy.sw': 9 }. A name with ^ keeps the highest and the rest are added, so devices can be put together without knowing what anything means. since is negative, so the earliest wins */
  const flat = d => { const o = { sec: Math.round(d.sec), run: Math.round(d.run), '^best': d.best, '^old': d.old ? 1 : 0, '^-since': d.since ? -Number(d.since.replace(/-/g, '')) : 0 }; for (const l of LV) { for (const k of KEYS) o[(TOP.includes(k) ? '^' : '') + l + '.' + k] = d.lv[l][k]; for (const k in d.pts[l]) o[`p.${l}.${k}`] = d.pts[l][k] } for (const n of ['place', 'foe']) for (const k in d[n]) { o[`${n}.${k}.w`] = d[n][k][0]; o[`${n}.${k}.l`] = d[n][k][1] } return Object.fromEntries(Object.entries(o).filter(([, v]) => v)) };
  const join = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(obj(b))) if (typeof v === 'number' && Number.isFinite(v)) o[k] = !Object.hasOwn(o, k) ? v : k[0] === '^' ? Math.max(o[k], v) : o[k] + v; return o };
  function thick(f) { const o = { lv: { easy: {}, medium: {}, hard: {} }, pts: { easy: {}, medium: {}, hard: {} }, place: {}, foe: {} }; f = obj(f); o.sec = f.sec; o.run = f.run; o.best = f['^best']; o.old = !!f['^old']; const s = String(-f['^-since'] || ''); if (/^\d{8}$/.test(s)) o.since = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`;
    for (const [k, v] of Object.entries(f)) { const [a, b, c] = k.replace('^', '').split('.'); if (LV.includes(a) && KEYS.includes(b)) o.lv[a][b] = v; else if (a === 'p' && LV.includes(b) && c) o.pts[b][c] = v; else if ((a === 'place' || a === 'foe') && /^[a-z]{2,12}$/.test(b || '') && (c === 'w' || c === 'l')) (Object.hasOwn(o[a], b) ? o[a][b] : o[a][b] = [0, 0])[c === 'w' ? 0 : 1] = v } return clean(o) }
  /* everything, with what the other devices of this account counted */
  const total = () => { const r = read('racket-others'); if (!r || !Object.keys(obj(r)).length) return D; return { ...thick(join(flat(D), r)), streak: D.streak } };
  window.addEventListener('synced', () => { const r = clean(read('racket-stats')); if (!r.since) r.since = D.since; D = r });

  /* ---------- the page ---------- */
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–', big = n => n.toLocaleString('en-US'), sum = (o, ...k) => k.reduce((t, k) => t + o[k], 0), W = ['mw', 'q0w', 'q1w', 'q2w'], X = ['ml', 'q0l', 'q1l', 'q2l'], hits = ['normal', 'power', 'dropped', 'lobbed', 'over'];
  let V = D; /* whose numbers are being drawn */
  /* all three difficulties as one */
  const all = () => Object.fromEntries(KEYS.map(k => [k, LV.reduce((t, l) => TOP.includes(k) ? Math.max(t, V.lv[l][k]) : t + V.lv[l][k], 0)]));
  const table = rows => `<table><thead><tr><td></td>${[...LV.map(l => NAME[l]), 'All'].map(n => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, f]) => `<tr><th scope="row">${n}</th>${[...LV.map(l => V.lv[l]), all()].map(o => { const v = f(o); return `<td>${typeof v === 'number' ? big(v) : v}</td>` }).join('')}</tr>`).join('')}</tbody></table>`;
  const mph = k => o => o[k] ? `${o[k]} <small>mph</small>` : '–', list = rows => `<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const record = (o, names, none) => { const l = Object.entries(o).filter(([k]) => Object.hasOwn(names, k)).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]); return l.length ? `<table><thead><tr><td></td><th scope="col">Won</th><th scope="col">Lost</th><th scope="col">Win %</th></tr></thead><tbody>${l.map(([k, [w, x]]) => `<tr><th scope="row">${names[k]}</th><td>${w}</td><td>${x}</td><td>${pct(w, w + x)}</td></tr>`).join('')}</tbody></table>` : `<p>${none}</p>` };
  const time = s => { const m = Math.floor(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr ${m % 60} min` }, day = s => new Date(s + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  /* places and foes turn an id into a name. open says which parts are open, so drawing it again does not close them */
  function html({ places = {}, foes = {}, open = [], of: who = null } = {}) { /* who: someone else, for the admin page, as { stats, best, won } */
    V = who ? thick(who.stats) : total(); const have = who ? who.won : WINS.count; if (!V.since) V.since = D.since;
    const A = all(), won = sum(A, ...W), lost = sum(A, ...X), tw = sum(A, 'q0w', 'q1w', 'q2w'), tl = sum(A, 'q0l', 'q1l', 'q2l'), rally = Math.max(who ? int(who.best) : int(read('racket-best-rally')), A.rtop), tile = (n, v, t) => `<li><b>${v}</b><span>${n}</span><small>${t}</small></li>`, of = (n, one, more) => n ? `of ${big(n)} ${n === 1 ? one : more}` : 'none played yet';
    const swung = sum(A, ...hits), fav = hits.reduce((a, b) => A[b] > A[a] ? b : a), feet = V.run / .3048;
    const part = (k, n, body) => `<details class="fold" data-k="${k}" ${open.includes(k) ? 'open' : ''}><summary>${n}</summary>${body}</details>`;
    return `<h2>Stats</h2><ul class="tilesb">${tile('Matches won', big(won), of(won + lost, 'played', 'played'))}${tile('Win percentage', pct(won, won + lost), V.streak > 1 ? `${V.streak} wins in a row` : won + lost ? 'all matches' : 'none played yet')}${tile('Longest rally', big(rally), 'shots, in Rally')}${tile('Tournament matches won', big(tw), of(tw + tl, 'played', 'played'))}${tile('Tournaments won', big(A.q2w), of(sum(A, 'q0w', 'q0l'), 'entered', 'entered'))}${tile('Achievements', `${have}<i>/${WINS.LIST.length}</i>`, have === WINS.LIST.length ? 'all of them!' : `${WINS.LIST.length - have} to go`)}</ul>${V.old ? `<p class="small">Counting began on ${day(V.since)}, so earlier matches are not in here. ${who ? 'The' : 'Your'} longest rally and achievements are.</p>` : ''}
<div class="swrow"><h3>Advanced</h3>
${part('match', 'Matches', table([['Won', o => sum(o, ...W)], ['Lost', o => sum(o, ...X)], ['Win %', o => pct(sum(o, ...W), sum(o, ...W, ...X))], ['Games won', o => pct(o.gw, o.gw + o.gl)], ['Points won', o => pct(o.sw + o.rw, sum(o, 'sw', 'sl', 'rw', 'rl'))], ['when serving', o => pct(o.sw, o.sw + o.sl)], ['when returning', o => pct(o.rw, o.rw + o.rl)], ['Tiebreaks won', o => o.tbw + o.tbl ? `${o.tbw} of ${o.tbw + o.tbl}` : '–'], ['Won 4-0', o => o.clean], ['Won from 0-3', o => o.back]]))}
${part('tour', 'Tournaments', table([['Entered', o => sum(o, 'q0w', 'q0l')], ['Semifinals reached', o => o.q0w], ['Finals reached', o => o.q1w], ['Won', o => o.q2w], ['Lost in the final', o => o.q2l], ['Matches won', o => sum(o, 'q0w', 'q1w', 'q2w')], ['Match win %', o => pct(sum(o, 'q0w', 'q1w', 'q2w'), sum(o, 'q0w', 'q1w', 'q2w', 'q0l', 'q1l', 'q2l'))]]))}
${part('rally', 'Rallies', table([['Rallies played', o => o.rn], ['Longest', o => o.rtop], ['Average', o => o.rn ? Math.round(o.rs / o.rn) : '–'], ['Longest in a match', o => o.long]]))}
${part('shots', 'Shots', table([['Winners', o => o.win], ['Aces', o => o.ace], ['Double faults', o => o.dbl], ['Drop shot winners', o => o.drop], ['Lobs over them', o => o.lob], ['Points at the net', o => o.front], ['Lost in the net', o => o.net], ['Perfect timing', o => pct(o.perfect, sum(o, ...hits))], ['Fastest serve', mph('serve')], ['Fastest shot', mph('hot')]]))}
${part('foe', 'Tournament opponents', record(V.foe, foes, 'Play a tournament to start a record against each one.'))}
${part('place', 'Locations', record(V.place, places, 'Finish a match to start a record for each place.'))}
${part('odd', 'Odds and ends', list([['Time on court', time(V.sec)], ['Distance run', feet < 5280 ? `${big(Math.round(feet))} ft` : `${(feet / 5280).toFixed(1)} miles`], ['Balls hit', big(swung)], ['Favorite shot', swung ? { normal: 'Swing', power: 'Power', dropped: 'Drop shot', lobbed: 'Lob', over: 'Overhead' }[fav] + ` <small>${pct(A[fav], swung)}</small>` : '–'], ['Best winning streak', big(V.best)], ['Counting since', day(V.since)]]))}
</div>`
  }
  window.STATS = { get data() { return D }, add, match, point, save, html, clean, flat, join, thick, moved(m, s) { D.run += m; D.sec += s } };
})();
