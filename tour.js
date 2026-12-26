// The tournament: seven bots, the bracket, simulated matches, and which locations are unlocked. No 3D in here.
import { PLACES } from './court.js?v=b0c9f037f1';
const { read, write } = window.GEAR, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;

/* Styles change how a bot plays, not how hard it is to beat: every strength is paid for with a weakness. mod multiplies the numbers in LEVEL */
export const BOTS = {
  nina: { n: 'Nina', s: 'Big server', t: 'Huge serves, slower feet.', mod: { sv: 1.10, run: .94 }, look: { body: 'girl', style: 'tail', hat: 'visor', hatColor: '#f4f0ff', bottom: 'skirt', shirt: '#7a2fb0', trim: '#f4f0ff', shorts: '#2a1740', skin: '#e0ac8a', hair: '#6b3d1e' } },
  marco: { n: 'Marco', s: 'Hard hitter', t: 'Hits everything fast and misses more.', mod: { v: 1.06, err: 1.35 }, look: { style: 'short', hat: 'none', shoes: '#c8281e', shirt: '#c8281e', trim: '#ffffff', shorts: '#1b1b1f', skin: '#c99470', hair: '#1a120d' } },
  kofi: { n: 'Kofi', s: 'Wall', t: 'Soft shots, but hardly ever misses.', mod: { v: .93, err: .9 }, look: { style: 'curly', hat: 'band', hatColor: '#12663a', shirt: '#f2b51d', trim: '#12663a', shorts: '#12663a', skin: '#4e3022', hair: '#0c0908' } },
  elsa: { n: 'Elsa', s: 'Drop shots', t: 'Loves the drop shot. Stay ready to run in.', mod: { drop: 3, v: .97 }, look: { body: 'girl', style: 'bun', hat: 'band', hatColor: '#ffffff', shoes: '#8fd3ee', shirt: '#8fd3ee', trim: '#ffffff', shorts: '#f3f5f7', skin: '#f0c8ad', hair: '#d9b36a' } },
  diego: { n: 'Diego', s: 'Wide angles', t: 'Runs you from side to side.', mod: { wide: 1.14, err: 1.12 }, look: { style: 'short', hat: 'back', hatColor: '#1c2c5c', shirt: '#f07818', trim: '#1c2c5c', shorts: '#1c2c5c', skin: '#a8724c', hair: '#15100c' } },
  yuki: { n: 'Yuki', s: 'Lobs', t: 'Come to the net and the ball goes over your head.', mod: { lob: 1.8, run: 1.04, v: .98 }, look: { body: 'girl', style: 'tail', hat: 'cap', hatColor: '#e0457b', bottom: 'skirt', shirt: '#f4f5f1', trim: '#e0457b', shorts: '#e0457b', skin: '#e6b894', hair: '#0e0c0c' } },
  bram: { n: 'Bram', s: 'All-rounder', t: 'No big weapon, no weak spot.', mod: {}, look: { style: 'short', hat: 'visor', hatColor: '#dff5ee', shirt: '#1d8a80', trim: '#dff5ee', shorts: '#16343a', skin: '#d9a585', hair: '#a8552a' } }
};
export const ROUNDS = ['quarterfinal', 'semifinal', 'final'];
/* where each round sits on the scale 0 = Easy, 1 = Medium, 2 = Hard. Below 0 is softer than Easy. Every row climbs, and rows overlap: the Easy final is
   as hard as the first round on Medium. MATCH is a single match on Easy, softer than the Easy that Rally uses */
export const MATCH = -.3, STEP = { easy: [-.4, 0, .5], medium: [.5, 1, 1.4], hard: [1.15, 1.7, 2.1] };
/* the numbers for one opponent: between two levels, then nudged by style */
export function strength(LEVEL, d, mod = {}) {
  const [a, b, k] = d < 1 ? [LEVEL.easy, LEVEL.medium, d] : [LEVEL.medium, LEVEL.hard, d - 1], mix = (x, y) => x + (y - x) * k, o = {};
  for (const f in a) { const m = mod[f] || 1; o[f] = Array.isArray(a[f]) ? a[f].map((x, i) => mix(x, b[f][i]) * m) : mix(a[f], b[f]) * m } /* softer than Easy: they also miss more, and your timing matters less, which is what new players need most */ if (d < 0) { o.err *= 1 - d * 1.6; o.win *= 1 - d * .5 } o.lob = Math.min(.8, .42 * (mod.lob || 1)); return o
}

/* ---------- the bracket ----------
   Saved as { level, order, res, cur }. order is the draw of eight. res[r][m] is { w: 0 or 1, g: [games, games] } for finished rounds.
   cur is your unfinished match. Everything else is worked out from those. */
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
export const draw = level => ({ level, order: shuffle(['you', ...Object.keys(BOTS)]), res: [], cur: null });
export function players(t, r) { let p = t.order; for (let i = 0; i < r; i++) p = t.res[i] ? t.res[i].map((m, k) => p[k * 2 + m.w]) : p.map(() => null).slice(0, p.length / 2); return p }
export const over = t => t.res.length === 3, champion = t => over(t) ? players(t, 3)[0] : null;
/* your next opponent's id, or null once the tournament is over */
export const foeOf = t => { if (over(t)) return null; const p = players(t, t.res.length), i = p.indexOf('you'); return p[i ^ 1] };
const sim = () => { const w = Math.random() < .5 ? 0 : 1, lose = [0, 1, 2, 2, 3, 3][Math.floor(Math.random() * 6)]; return { w, g: w ? [lose, 4] : [4, lose] } };
/* you finished a match: won, and the games as [yours, theirs]. The rest of the round is played out, and the rest of the tournament if you lost */
export function record(t, won, g) {
  const p = players(t, t.res.length), i = p.indexOf('you'), left = i % 2 === 0; t.cur = null;
  t.res.push(Array.from({ length: p.length / 2 }, (_, m) => m === i >> 1 ? { w: won === left ? 0 : 1, g: left ? [...g] : [g[1], g[0]] } : sim()));
  if (!won) while (!over(t)) t.res.push(Array.from({ length: 4 >> t.res.length }, sim)); return t
}
/* what a match counts for its summary and its prizes. Saved with an unfinished match, so a refresh forgets nothing. Whole numbers only */
const STATS = ['win', 'ace', 'fast', 'long', 'drop', 'lob', 'net', 'dbl', 'down', 'up', 'love', 'front', 'miss', 'serve', 'hot', 'outs', 'drops', 'other', 'soft'];
export const stats = (from = {}) => Object.fromEntries(STATS.map(k => [k, int(from?.[k], 0, 9999) ? from[k] : 0]));
const cleanCur = c => { if (!c || typeof c !== 'object' || !Array.isArray(c.pts) || !Array.isArray(c.games)) return null; const tb = c.tb === true, ok = [0, 1].every(i => int(c.pts[i], 0, tb ? 999 : 3) && int(c.games[i], 0, 3)) && (Math.max(...c.pts) < 7 || Math.abs(c.pts[0] - c.pts[1]) < 2) /* a tiebreak is won by 2 */ && tb === (c.games[0] === 3 && c.games[1] === 3) && int(c.srv, 0, 1) && int(c.fault, 0, 1); return ok ? { pts: [c.pts[0], c.pts[1]], games: [c.games[0], c.games[1]], srv: c.srv, fault: c.fault, tb, tbFirst: c.tbFirst === 1 ? 1 : 0, st: stats(c.st) } : null };
/* anything that does not add up is thrown away rather than repaired */
function clean(t) {
  try {
    if (!t || !own(STEP, t.level) || !Array.isArray(t.order) || !Array.isArray(t.res) || t.res.length > 3) return null; const all = ['you', ...Object.keys(BOTS)]; if (t.order.length !== 8 || !all.every(k => t.order.includes(k))) return null;
    for (let r = 0; r < t.res.length; r++) if (t.res[r].length !== 4 >> r || !t.res[r].every(m => int(m.w, 0, 1) && m.g.length === 2 && m.g[m.w] === 4 && int(m.g[1 - m.w], 0, 3))) return null;
    const o = { level: t.level, order: [...t.order], res: t.res.map(r => r.map(m => ({ w: m.w, g: [...m.g] }))), cur: null }; if (!over(o)) { if (!players(o, o.res.length).includes('you')) return null; o.cur = cleanCur(t.cur) } return o
  } catch (e) { return null }
}
export const load = () => clean(read('racket-tour')), save = t => write('racket-tour', t);

/* ---------- locations: open holds the ones you have won, owed is how many you may still pick ---------- */
/* picks says how many each tournament win was worth, by its draw, so the same win from two devices counts once. owed is all of them minus the ones used */
const LOCKED = Object.keys(PLACES).filter(k => PLACES[k].lock), num = Math.random; export const vault = { open: [], owed: 0, picks: {} }; const left = () => LOCKED.filter(k => !vault.open.includes(k));
const owe = () => vault.owed = Math.max(0, Math.min(Object.values(vault.picks).reduce((a, b) => a + b, 0) - vault.open.length, left().length));
function unpack() {
  const raw = read('racket-open') || {}; vault.open = Array.isArray(raw.open) ? LOCKED.filter(k => raw.open.includes(k) || (k === 'theme' && raw.open.includes('disney')) /* its name before */) : [];
  if (raw.picks && typeof raw.picks === 'object' && !Array.isArray(raw.picks)) { vault.picks = Object.fromEntries(Object.entries(raw.picks).filter(([k, v]) => /^[a-z0-9:, -]{1,90}$/.test(k) && int(v, 1, 99)).slice(0, 80)); owe(); return }
  /* saved before picks were kept: what was opened and what was owed become one win. Easy used to need two wins, and one that was waiting now counts in full */
  const n = vault.open.length + Math.min((int(raw.owed, 0, 99) ? raw.owed : 0) + (raw.easy === 1 ? 1 : 0), left().length); vault.picks = n ? { ['old:' + num().toString(36).slice(2) + num().toString(36).slice(2)]: n } : {}; owe(); if (n) write('racket-open', vault)
}
unpack(); globalThis.addEventListener?.('synced', unpack);
/* the admin shortcut opens everything without touching what has been won */
export const admin = () => read('racket-admin') === true;
export const isOpen = k => own(PLACES, k) && (!PLACES[k].lock || admin() || vault.open.includes(k)), locked = left;
/* how many locations a tournament win is worth */
export const WORTH = { easy: 1, medium: 2, hard: 3 };
/* adds a win's picks, never more than are left. Returns the picks it earned */
export const drawId = t => `${t.level}:${t.order}`, earn = (level, id = 'win:' + num().toString(36).slice(2)) => { if (!left().length || own(vault.picks, id)) return 0; const n = Math.min(WORTH[level] || 1, left().length - vault.owed); if (n > 0) vault.picks[id] = n; owe(); write('racket-open', vault); return Math.max(0, n) };
export const unlock = k => { if (!vault.owed || !left().includes(k)) return false; vault.open.push(k); owe(); write('racket-open', vault); return true };

/* the bracket as a small table of columns, with you picked out */
const name = id => id === 'you' ? 'You' : id ? BOTS[id].n : '';
export function bracket(t) {
  return ROUNDS.map((title, r) => { const p = players(t, r), done = t.res[r]; return `<div><h3>${title[0].toUpperCase() + title.slice(1)}${r < 2 ? 's' : ''}</h3><div>` + Array.from({ length: 4 >> r }, (_, m) => { const f = done?.[m]; return '<p>' + [0, 1].map(s => { const id = p[m * 2 + s], now = !f && r === t.res.length; return `<span class="${id === 'you' ? 'me ' : ''}${f ? f.w === s ? 'won' : 'lost' : now ? '' : 'wait'}"><b>${name(id) || '&nbsp;'}</b>${f ? `<i>${f.g[s]}</i>` : ''}</span>` }).join('') + '</p>' }).join('') + '</div></div>' }).join('')
}
