// What a player looks like: body, hands, face, hair, hat and clothes, all modeled here from a look (see LOOK in gear.js).
// Everything is built in the skeleton's rest pose: metres, arms straight out along x, face toward +z. player.js moves it.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';
import B from './body.js';
import { ss, smin, table, oval, egg, hills, solid } from './shape.js';
const { clamp } = T.MathUtils, mix = (a, b, t) => a + (b - a) * t, gau = (x, w) => Math.exp(-(x * x) / (w * w)), TAU = Math.PI * 2;
/* A helper bone at the top of each arm. It points where the arm points but never twists, so turning the wrist cannot wring the shirt at the shoulder */
B.same = {}; for (const S of ['Left', 'Right']) { const i = B.names.indexOf(S + 'Arm'); B.same[B.names.length] = i; B.names.push(S + 'ArmTop'); B.bp.push([...B.bp[i]]); B.par.push(B.par[i]) }
/* where each bone sits in the rest pose */
export const REST = {}; B.names.forEach((n, i) => { const p = B.bp[i].map(v => v / 100), q = B.par[i] < 0 ? [0, 0, 0] : REST[B.names[B.par[i]]]; REST[n] = p.map((v, k) => v + q[k]) });
const ID = Object.fromEntries(B.names.map((n, i) => [n, i])), HEAD = REST.Head;

export const N3 = `float hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`;

/* a surface made of rings, each tied to up to four bones */
class Surface {
  P = []; N = []; Z = []; part = []; SI = []; SW = []; F = []; ix = [];
  /* ring: { c center, u, v axes, a, b radii, w weights, col part name, f folds, e squareness, z distance to a trim stripe, r(angle) or shape(angle) optional } */
  loft(rings, M = 24) { this.N.length = this.P.length;
    const o = this.P.length / 3, start = this.ix.length; rings.forEach((r, i) => { const { c, u = [1, 0, 0], v = [0, 0, 1], a, b, w, col, f = 0, e = 2, z: near = 9 } = r; for (let j = 0; j < M; j++) { const g = j / M * TAU, cs = Math.cos(g), sn = Math.sin(g), k = r.r ? r.r(g) : 1, own = r.shape?.(g), x = own ? own[0] * a : Math.sign(cs) * Math.abs(cs) ** (2 / e) * a * k, y = own ? own[1] : Math.sign(sn) * Math.abs(sn) ** (2 / e) * b * k; this.P.push(c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y, c[2] + u[2] * x + v[2] * y);
      this.part.push(typeof col === 'function' ? col(g) : col); this.Z.push(typeof near === 'function' ? near(g) : near); this.F.push(f); const W = typeof w === 'function' ? w(g) : w, I = [0, 0, 0, 0], K = [0, 0, 0, 0]; W.forEach(([n, k], z) => { I[z] = ID[n]; K[z] = k }); this.SI.push(...I); this.SW.push(...K);
      if (i < rings.length - 1) { const A = o + i * M + j, D = o + i * M + (j + 1) % M; this.ix.push(A, D, A + M, D, D + M, A + M) } } });
    /* triangles all face outward */
    const k = rings.length >> 1, c = rings[Math.max(0, k - 1)].c, v = i => new T.Vector3(...this.P.slice(i * 3, i * 3 + 3)), i0 = start + Math.max(0, k - 1) * M * 6, [a, b, d] = [0, 1, 2].map(i => v(this.ix[i0 + i])); if (b.sub(a).cross(d.sub(a)).dot(a.clone().sub(new T.Vector3(...c))) < 0) for (let i = start; i < this.ix.length; i += 3) [this.ix[i], this.ix[i + 1]] = [this.ix[i + 1], this.ix[i]]
  }
  /* normals for the ringed pieces. The solids bring their own */
  finish() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setIndex(this.ix); g.computeVertexNormals(); const n = g.attributes.normal.array; for (let i = 0; i < this.N.length; i++) if (this.N[i] !== undefined) n[i] = this.N[i]; this.arr = { position: [new Float32Array(this.P), 3], normal: [n, 3], skinWeight: [new Float32Array(this.SW), 4], fold: [new Float32Array(this.F), 1], zone: [new Float32Array(this.Z), 1], skinIndex: [new Uint16Array(this.SI), 4] }; this.ix = new Uint32Array(this.ix); this.P = this.N = this.SI = this.SW = this.F = this.Z = null; return this }
  geo(colors) { if (!this.arr) this.finish(); const g = new T.BufferGeometry(), C = new Float32Array(this.part.length * 3); this.part.forEach((p, i) => { const c = colors[p]; C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b }); for (const [k, [a, n]] of Object.entries(this.arr)) g.setAttribute(k, new T.BufferAttribute(a, n)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(this.ix, 1)); return g }
}
/* smooth in-between rows through a list of number rows */
const fine = (K, n = 3) => { const o = []; for (let i = 0; i < K.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, p = K[Math.max(0, i - 1)], a = K[i], b = K[i + 1], c = K[Math.min(K.length - 1, i + 2)]; o.push(a.map((A, z) => .5 * (2 * A + (b[z] - p[z]) * t + (2 * p[z] - 5 * A + 4 * b[z] - c[z]) * t * t + (3 * A - p[z] - 3 * b[z] + c[z]) * t * t * t))) } o.push(K[K.length - 1]); return o };
const two = (a, b, t) => t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]];
const armW = (S, x) => x < .20 ? (t => [['Spine2', (1 - t) * .5], [S + 'Shoulder', (1 - t) * .5], [S + 'ArmTop', t]])(clamp((x - .10) / .08, 0, 1)) : x < .37 ? two(S + 'ArmTop', S + 'Arm', ss(.215, .355, x)) : x < .55 ? two(S + 'Arm', S + 'ForeArm', ss(.375, .485, x)) : two(S + 'ForeArm', S + 'Hand', ss(.69, .735, x));
const legW = (S, y) => y > .3 ? two(S + 'UpLeg', S + 'Leg', ss(.60, .465, y)) : two(S + 'Leg', S + 'Foot', ss(.13, .07, y));
const CH = [['Hips', 1.02], ['Spine', 1.14], ['Spine1', 1.24], ['Spine2', 1.34]], spine = y => { for (let i = 0; i < 3; i++) if (y < CH[i + 1][1]) return two(CH[i][0], CH[i + 1][0], clamp((y - CH[i][1]) / (CH[i + 1][1] - CH[i][1]), 0, 1)); return [['Spine2', 1]] };

/* ---------- the two bodies ----------
   torso rows: height, half width, front depth, back depth, middle. The top rows are the neck, so shoulders and neck are one shape.
   arm rows: distance out, half height, half depth. leg rows: height, half width, half depth, how far out, how far forward. */
const BODY = {
  boy: {
    torso: [[.84, .160, .104, .118, -.004], [.93, .164, .108, .118, -.004], [1.02, .149, .104, .098, -.004], [1.12, .143, .101, .093, -.004], [1.22, .150, .110, .100, -.006], [1.32, .158, .118, .108, -.012], [1.39, .160, .110, .108, -.020], [1.44, .160, .088, .096, -.032], [1.475, .142, .070, .080, -.040], [1.500, .108, .062, .068, -.043], [1.525, .078, .057, .062, -.040], [1.565, .0605, .054, .060, -.033], [1.60, .0575, .054, .059, -.026], [1.64, .055, .051, .057, -.018], [1.68, .046, .044, .048, -.014]],
    arm: [[.12, .048, .054], [.165, .056, .060], [.21, .058, .059], [.26, .052, .054], [.31, .052, .056], [.37, .045, .047], [.42, .038, .042], [.46, .042, .046], [.52, .041, .045], [.58, .034, .038], [.64, .026, .031], [.70, .021, .029]],
    leg: [[.80, .080, .088, .092, .004], [.74, .082, .092, .092, .006], [.66, .074, .083, .089, .008], [.59, .062, .069, .086, .011], [.54, .057, .062, .083, .013], [.50, .053, .058, .082, .008], [.44, .055, .061, .082, -.006], [.37, .058, .065, .082, -.018], [.30, .049, .055, .082, -.021], [.22, .037, .042, .082, -.021], [.15, .031, .036, .082, -.022], [.09, .033, .040, .082, -.020]],
    chest: [.074, 1.352, .058, .082, .056, .046, .05], out: .010, k: 1, neck: 0
  },
  girl: {
    torso: [[.84, .166, .100, .132, -.004], [.90, .170, .102, .136, -.004], [.96, .160, .098, .122, -.004], [1.03, .134, .090, .096, -.004], [1.11, .111, .082, .080, -.004], [1.19, .116, .085, .082, -.006], [1.27, .128, .089, .088, -.010], [1.35, .135, .085, .090, -.018], [1.41, .130, .074, .087, -.028], [1.445, .118, .060, .076, -.036], [1.472, .098, .051, .063, -.042], [1.498, .072, .046, .053, -.043], [1.528, .054, .043, .048, -.040], [1.555, .0455, .042, .046, -.034], [1.59, .043, .042, .045, -.027], [1.64, .043, .043, .047, -.018], [1.68, .038, .038, .042, -.014]],
    arm: [[.12, .036, .042], [.165, .042, .046], [.21, .043, .046], [.26, .039, .042], [.31, .037, .040], [.37, .034, .036], [.42, .030, .033], [.46, .032, .036], [.52, .031, .035], [.58, .026, .030], [.64, .021, .026], [.70, .0185, .026]],
    leg: [[.80, .083, .092, .090, .000], [.74, .082, .091, .090, .002], [.66, .071, .079, .088, .006], [.59, .057, .063, .085, .010], [.54, .050, .054, .083, .012], [.50, .046, .050, .082, .008], [.44, .047, .053, .082, -.004], [.37, .050, .056, .082, -.015], [.30, .043, .048, .082, -.018], [.22, .032, .037, .082, -.021], [.15, .0265, .031, .082, -.022], [.09, .029, .036, .082, -.020]],
    chest: [.052, 1.305, .026, .066, .066, .066, .07], out: -.017, k: .955, neck: -.020
  }
};
/* what each body does to the skeleton: wider or narrower shoulders, and height */
export const frame = look => BODY[look.body === 'girl' ? 'girl' : 'boy'];
const AY = REST.LeftArm[1], AZ = REST.LeftArm[2];
/* Upper bodies are modeled with the arms hanging LEAN below straight out, because that is how they are seen most. Modeled with arms straight out, the
   cloth folds into the armpits when the arms come down. inArm turns a point into [distance out along the arm, height above its middle], and lift
   moves a finished point back to the skeleton's straight-armed pose, by exactly undoing what its bones will do. */
export const LEAN = .96; const LC = Math.cos(LEAN), LS = Math.sin(LEAN), JX = REST.LeftArm[0], inArm = (X, y) => { const dx = X - JX, dy = y - AY; return [JX + dx * LC - dy * LS, dx * LS + dy * LC] };
const lift = (p, n, w) => { let a = 0; for (const [b, k] of w) if (/Arm|Hand/.test(b)) a += k; if (a < .001) return; const q = p[0] < 0 ? -1 : 1, c = 1 - a + a * LC, s = a * LS, d = c * c + s * s, dx = p[0] * q - JX, dy = p[1] - AY, nx = n[0] * q; p[0] = q * (JX + (dx * c - dy * s) / d); p[1] = AY + (dx * s + dy * c) / d; n[0] = q * (nx * c - n[1] * s); n[1] = nx * s + n[1] * c; const l = Math.hypot(...n); for (let i = 0; i < 3; i++) n[i] /= l };
/* above 0 on the arm or sleeve, below 0 on the body */
const split = (ax, h) => h + .069 + Math.max(0, ax - .28) * .4, onArm = (X, y) => { const [ax, h] = inArm(X, y); return Math.min(ax - JX + .01, split(ax, h)) };
/* an upper body as a distance function. loose is how far cloth sits off the skin */
function upper(torso, arm, chest, k, end = 9) {
  const A = table(torso), R = table(arm); const [cx, cy, cz, ca, cb, cc, ck] = chest;
  return (x, y, z) => { const X = Math.abs(x), w = A.at(y, 0), zz = z - A.at(y, 3), b = zz > 0 ? A.at(y, 1) : A.at(y, 2), s = (A.at(y + .004, 0) - A.at(y - .004, 0)) / .008, c = X / (Math.hypot(X, zz) + 1e-6); let d = oval(X, zz, w, b, 2.25) / Math.sqrt(1 + s * s * c * c); if (y < A.lo) d = Math.max(d, A.lo - y); if (y > A.hi) d = Math.max(d, y - A.hi);
    if (y > 1.05 && y < 1.58) { d = smin(d, egg(X - cx, y - cy, z - cz, ca, cb, cc), ck) }
    const [al, ah] = inArm(X, y), ax = clamp(al, R.lo, end), r = oval(al < R.lo ? Math.hypot(ah, al - ax) : ah, z - AZ, R.at(ax, 0), R.at(ax, 1)); if (X > .03) d = smin(d, al > end ? Math.max(r, 0) + al - end : r, k); return d }
}
/* which bones move a point. Skin and every layer of cloth use the same answer, so a body can never push through its clothes */
let soft = .036; /* how gradually sleeve becomes body. Looser shirts need more */
const side = x => x < 0 ? 'Right' : 'Left';
function weights(x, y, z = AZ) {
  const X = Math.abs(x), S = side(x), [ax, ah] = inArm(X, y), top = ss(-.06, .08, ax - JX) * (w => ss(-w, w, split(ax, ah)))(mix(soft, .012, ss(.19, .32, ax))) * ss(.075 - soft * .4, .168, X) * (1 - .92 * ss(.040, .105, Math.abs(z - AZ)) * ss(.30, .22, ax));
  if (ax > .235 && top >= .999) return armW(S, ax); if (y > 1.55) return two('Neck', 'Head', ss(1.55, 1.635, y));
  if (y > .985 || top > .001) { const sp = spine(y), sh = 1.1 * top * (1 - top) + .30 * ss(.03, .10, X) * ss(1.41, 1.46, y) * (1 - top), arm = top * (1 - sh), nk = ss(1.478, 1.545, y) * (1 - ss(.076, .13, X)); const rest = 1 - Math.min(1, sh + arm), o = y > 1.478 ? [['Spine2', rest]] : sp.map(([n, k]) => [n, k * rest]); if (sh + arm > .001) o.push([S + 'Shoulder', sh], [S + 'ArmTop', arm * (1 - ss(.215, .355, ax))], [S + 'Arm', arm * ss(.215, .355, ax)]); if (nk > .001) { for (const q of o) q[1] *= 1 - nk; o.push(['Neck', nk]) } return o }
  const t = ss(.985, .80, y), l = ss(-.045, .045, x); if (y > .62) return [['Hips', 1 - t], ['LeftUpLeg', t * l], ['RightUpLeg', t * (1 - l)]]; return legW(S, y)
}
/* add a finished solid to a surface. part names its color, zone(x, y, z) says how near a point is to a contrast stripe */
Surface.prototype.solid = function (m, part, { f = 0, trim = 0, zone = null } = {}) {
  this.N.length = this.P.length; const o = this.P.length / 3; for (let i = 0; i < m.E.length; i++) { const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2]; this.part.push(part); this.F.push(f); this.Z.push(trim ? Math.min(m.E[i] - trim, zone ? zone(x, y, z) : 9) : 9);
    let w = weights(x, y, z).filter(q => q[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4); const t = w.reduce((a, q) => a + q[1], 0), I = [0, 0, 0, 0], K = [0, 0, 0, 0]; w.forEach(([n, k], j) => { I[j] = ID[n]; K[j] = k / t }); this.SI.push(...I); this.SW.push(...K); const p = [x, y, z], n = [m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]]; if (y > .985 || Math.abs(x) > .235) lift(p, n, w.map(([b, k]) => [b, k / t])); this.P.push(...p); this.N.push(...n) } for (const i of m.ix) this.ix.push(i + o)
};

/* necklines, hems and sleeve ends. Above 0 is cloth */
const CUT = {
  boy: { neck: (x, y, z) => egg(x, y - 1.600, z + .033, .098, .096, .102), hem: .862, sleeve: .345, short: .565 },
  girl: { neck: (x, y, z) => egg(x, y - 1.548, z - .004, .083, .080, .094), hem: .955, sleeve: .268, short: .735 }
};
/* ---------- skin ---------- */
function skin(girl) {
  soft = girl ? .036 : .056; const s = new Surface(), Q = BODY[girl ? 'girl' : 'boy'], cut = CUT[girl ? 'girl' : 'boy'], A = girl ? .86 : 1.02, f = upper(Q.torso, Q.arm, Q.chest, girl ? .04 : .05);
  /* neck, shoulders and arms, only where clothes do not hide them */
  const bare = (x, y, z) => { const X = Math.abs(x), [ax] = inArm(X, y); return Math.min(Math.max(.022 - cut.neck(x, y, z), Math.min(ax - cut.sleeve + .035, onArm(X, y))), .685 - ax, 1.655 - y) };
  s.solid(solid(f, [-.56, 1.0, -.15, .56, 1.68, .09], .0095, bare), 'skin');
  for (const d of [-1, 1]) { const S = d < 0 ? 'Right' : 'Left', ay = AY, az = AZ;
    s.loft(fine([[.665, .0225, .030, 0], [.69, .0210, .029, 0], [.715, .0205, .030, 0], [.74, .0205, .035, -.001], [.77, .0200, .041, -.002], [.795, .0180, .0425, -.002], [.812, .0135, .040, -.003], [.821, .004, .030, -.004]], 3).map(r => ({ c: [d * r[0], ay + r[3], az - (r[0] > .73 ? .004 : 0)], u: [0, 1, 0], v: [0, 0, 1], a: r[1] * mix(A, 1, .5), b: r[2] * mix(A, 1, .5), e: r[0] > .74 ? 2.5 : 2, w: armW(S, r[0]), col: 'skin' })), 20);
    for (const [f, k] of [['Index', 1], ['Middle', 1.03], ['Ring', .98], ['Pinky', .84], ['Thumb', 1.16]]) {
      const J = [1, 2, 3, 4].map(i => REST[`${S}Hand${f}${i}`]), n = i => `${S}Hand${f}${i}`, R = [.0098, .0093, .0085, .0076].map(q => q * k * (girl ? .86 : 1.04)), rings = [], col = 'skin';
      for (let i = 0; i < 3; i++) { const a = J[i], b = J[i + 1], dir = b.map((v, z) => v - a[z]), len = Math.hypot(...dir), t = dir.map(v => v / len), V = f === 'Thumb' ? (q => q.map(v => v / Math.hypot(...q)))([-t[2], 0, t[0]]) : [0, 0, 1], U = f === 'Thumb' ? [V[1] * t[2] - V[2] * t[1], V[2] * t[0] - V[0] * t[2], V[0] * t[1] - V[1] * t[0]] : [0, 1, 0], at = (q, r, w) => rings.push({ c: a.map((v, z) => v + t[z] * q), u: U, v: V, a: r, b: r * 1.02, w, col }), up = i ? n(i) : S + 'Hand', me = n(i + 1);
        if (!i) at(f === 'Thumb' ? -.012 : -.016, R[0] * (f === 'Thumb' ? 1.25 : .9), [[up, 1]]); at(-.0045 * (i ? 1 : .5), R[i], two(up, me, .25)); at(0, R[i] * 1.03, two(up, me, .5)); at(.0045, R[i], two(up, me, .75)); at(len * .5, mix(R[i], R[i + 1], .5) * .98, [[me, 1]]);
        if (i === 2) { at(len * .86, R[3] * .96, [[me, 1]]); at(len * 1.02, R[3] * .74, [[me, 1]]); at(len * 1.1, R[3] * .35, [[me, 1]]); at(len * 1.12, .0004, [[me, 1]]) } }
      s.loft(rings, 10) }
    s.loft(fine(Q.leg, 3).map(r => ({ c: [d * r[3], r[0], r[4]], a: r[1], b: r[2], w: r[0] > .62 ? weights(d * r[3], r[0]) : legW(S, r[0]), col: 'skin', r: g => 1 + .05 * gau(r[0] - .515, .03) * Math.max(0, Math.sin(g)) /* kneecap */ + .07 * gau(r[0] - .37, .07) * Math.max(0, -Math.sin(g)) * Math.abs(Math.cos(g)) })), 28) }
  return s
}

/* ---------- clothes: shirt, shorts or skirt, socks, shoes, wristbands ---------- */
function cloth(girl, skirt) {
  soft = girl ? .036 : .056; const s = new Surface(), Q = BODY[girl ? 'girl' : 'boy'], cut = CUT[girl ? 'girl' : 'boy'], tuck = girl || skirt, hem = tuck ? .994 : cut.hem;
  /* a loose shirt falls straight from the chest. A fitted one follows the waist */
  const torso = girl ? Q.torso.map(([y, a, f, b, z]) => { const g = .0065 + .008 * ss(1.24, 1.12, y) * ss(.98, 1.06, y); return [y, a + g, f + g, b + g, z] })
    : [[.80, .190, .140, .148, -.004], [.90, .187, .138, .145, -.004], [1.02, .176, .132, .128, -.005], [1.14, .167, .130, .120, -.006], [1.24, .167, .131, .119, -.008], [1.33, .168, .129, .120, -.013], [1.40, .168, .119, .118, -.022], [1.445, .166, .097, .105, -.033], [1.482, .145, .079, .089, -.041], [1.510, .110, .071, .077, -.043], [1.54, .080, .067, .071, -.040], [1.60, .070, .064, .068, -.030]];
  if (!girl && tuck) for (const r of torso) { const t = ss(1.12, .98, r[0]) * .024; r[1] -= t; r[2] -= t; r[3] -= t }
  const arm = Q.arm.filter(r => r[0] < .4).map(([x, a, b]) => girl ? [x, a + .008, b + .008] : [x, Math.max(a + .007, .054 + .070 * (x - .12)), Math.max(b + .008, .058 + .066 * (x - .12))]), [cx, cy, cz, ca, cb, cc, ck] = Q.chest, body = upper(Q.torso, Q.arm, Q.chest, .05), shell = upper(torso, arm, girl ? [cx, cy - .004, cz, ca + .008, cb + .008, cc + .007, .11] : [cx, cy, cz, ca + .014, cb + .014, cc + .016, .07], girl ? .035 : .055);
  /* folds: pulls from the armpit, soft bunching above the waist, and drape toward the hem */
  const amp = girl ? .0022 : .0040, fold = (x, y, z) => { const X = Math.abs(x), n = hills(x * 9 + 40, y * 9, z * 9 + 7) * 5, pit = ss(1.16, 1.33, y) * ss(1.43, 1.36, y) * ss(.05, .13, X) * ss(.21, .17, X), waist = ss(1.24, 1.08, y) * ss(tuck ? .955 : .93, 1.04, y), low = tuck ? 0 : ss(1.06, .90, y), [ax, ah] = inArm(X, y), slv = ss(.19, .25, ax) * ss(-.09, -.07, ah); return amp * (pit * .55 * Math.sin(y * 78 - X * 95 + n) + waist * .8 * Math.sin(y * 72 + X * 26 * (z > 0 ? 1 : -1) + n * 1.5) + low * .9 * Math.sin(Math.atan2(z, x) * 9 + n) + slv * .55 * Math.sin(ax * 95 + z * 40 + n)) };
  const shirt = (x, y, z) => { const d = shell(x, y, z), g = Math.abs(d) < .03 ? d + fold(x, y, z) : d; return Math.min(tuck ? g : smin(g, pants(x, y, z) - .006 + Math.max(ss(.87, 1.0, y) * .055, (y - 1) * .8), .025), body(x, y, z) - .004) };
  /* shorts: hips and two legs as one piece */
  const end = skirt ? .775 : cut.short, hi = tuck ? 1.012 : .955, P = table(tuck && !girl ? [[.80, .160, .110, .122], [.93, .172, .117, .128], [1.0, .157, .112, .109], [1.05, .15, .11, .10]] : girl ? [[.80, .160, .100, .128], [.90, .180, .111, .146], [.96, .170, .107, .131], [1.012, .146, .100, .108], [1.05, .13, .095, .095]] : [[.80, .164, .112, .124], [.93, .176, .122, .130], [1.0, .165, .118, .112]]), G = table(skirt ? [[end - .02, .086, .094, .089], [.86, .080, .090, .084]] : girl ? [[end - .02, .094, .108, .099], [.82, .090, .106, .095], [.88, .088, .10, .090]] : [[end - .02, .096, .108, .103], [.66, .094, .109, .101], [.78, .092, .110, .097], [.88, .090, .106, .092]]);
  if (skirt) { /* slimmer under a skirt */ const at = P.at; P.at = (y, k) => at(y, k) - .017 }
  const pants = (x, y, z) => { const d = slacks(x, y, z); return tuck && !skirt && y > .93 ? smin(d, Math.max(shell(x, y, z) - .005, .95 - y), .02) : d }, slacks = (x, y, z) => { const w = P.at(y, 0), b = z + .004 > 0 ? P.at(y, 1) : P.at(y, 2); let d = Math.max(oval(x, z + .004, w, b, 2.3), .835 - y); const leg = X => Math.max(oval(X - G.at(y, 2), z - .001, G.at(y, 0), G.at(y, 1), 2.2), y - .90), l = leg(x), r = leg(-x); d = smin(d, smin(l, r, .012), .035); if (!skirt && Math.abs(d) < .03) { const n = hills(x * 8 + 9, y * 7, z * 8) * 5, X = Math.abs(x); d += (girl ? .0022 : .0045) * (ss(.86, .72, y) * Math.sin(Math.atan2(z, X - .09) * 5 + n + 2) + ss(.95, .90, y) * ss(.80, .87, y) * ss(.02, .06, z) * Math.sin(y * 60 + X * 55 + n)) } return d };
  s.solid(solid(shirt, [-.38, hem - .03, -.19, .38, 1.56, .19], .0098, (x, y, z) => { const X = Math.abs(x), [ax] = inArm(X, y); return Math.min(cut.neck(x, y, z), y - hem, Math.max(cut.sleeve - ax, -5 * onArm(X, y))) }, .006), 'shirt', { f: 1, trim: girl ? .0095 : .0135, zone: (x, y, z) => Math.abs(x) < .1 || y > 1.33 || onArm(Math.abs(x), y) > -.02 ? 9 : Math.abs(z + .008) - (girl ? .010 : .013) });
  s.solid(solid(pants, [-.23, end - .03, -.18, .23, hi + .03, .17], .0105, (x, y) => Math.min(y - end, hi - y), .006), 'shorts', { f: .8, trim: skirt ? 0 : .011, zone: skirt ? null : (x, y, z) => Math.abs(x) < .12 || y > hi - .02 ? 9 : Math.abs(z) - .012 });
  if (skirt) { /* a pleated skirt with a waistband, over short shorts */
    const w0 = girl ? .157 : .174, L = fine([[1.016, w0, .110, .118], [.985, w0 + .006, .114, .126], [.93, w0 + .025, .128, .153], [.85, w0 + .049, .149, .176], [.77, w0 + .068, .174, .195], [.705, w0 + .083, .193, .210]], 5), n = L.length;
    s.loft(L.map((r, i) => ({ c: [0, r[0], -.004], a: r[1], b: 1, w: g => { const x = Math.cos(g), l = ss(-.55, .55, x), t = ss(.96, .74, r[0]) * .84; return [['Hips', 1 - t], ['LeftUpLeg', t * l], ['RightUpLeg', t * (1 - l)]] }, f: .25, v: [0, 0, 1], shape: g => { const p = ss(.985, .80, r[0]), saw = ((g / TAU * 26) % 1 + 1) % 1, k = 1 + .046 * p * (saw < .8 ? saw / .8 - .5 : (1 - saw) / .2 - .5), sn = Math.sin(g); return [Math.cos(g) * k, sn * k * (sn > 0 ? r[2] : r[3])] }, z: Math.min(r[0] - .705 - .010, 1.016 - r[0] - .022), col: 'shorts' })), 208) }
  for (const d of [-1, 1]) { const S = side(d), wr = girl ? .84 : 1.03, w = REST[S + 'Foot'][0], fw = z => two(S + 'Foot', S + 'ToeBase', ss(.055, .10, z)), kf = girl ? .88 : 1.02;
    s.loft([[.652, .0300, .0350], [.654, .0335, .0385], [.660, .0350, .0400], [.686, .0340, .0395], [.692, .0325, .0380], [.694, .0285, .0340]].map(r => ({ c: [d * r[0], AY, AZ], u: [0, 1, 0], a: r[1] * wr, b: r[2] * wr, w: [[S + 'ForeArm', 1]], col: d < 0 ? 'trim' : 'white' })), 24);
    s.loft(fine([[girl ? .165 : .215, .0375, .042, -.0215], [girl ? .160 : .208, .0400, .0445, -.0215], [.15, .0365, .0415, -.022], [.10, .037, .044, -.021], [.06, .038, .048, -.016]], 4).map((r, i) => ({ c: [w, r[0], r[3]], a: r[1] * kf, b: r[2] * kf, f: .25, w: legW(S, r[0]), z: Math.abs((girl ? .150 : .190) - r[0]) - .0045, col: 'socks' })), 24);
    const shoe = [[-.077, .012, .040], [-.071, .027, .066], [-.055, .035, .083], [-.030, .0375, .090], [-.004, .0375, .088], [.022, .0385, .079], [.048, .0415, .066], [.075, .0450, .055], [.105, .0465, .048], [.135, .0430, .042], [.160, .0330, .036], [.176, .0180, .030], [.181, .003, .024]], base = -.004;
    s.loft(fine(shoe, 4).map(r => ({ c: [w, base + .010 + r[2] / 2, r[0]], u: [1, 0, 0], v: [0, 1, 0], a: Math.max(.002, r[1] * kf), b: r[2] / 2 - .002, e: 2.7, w: fw(r[0]), z: g => { const up = Math.sin(g); return Math.abs(Math.cos(g)) > .6 ? Math.abs(r[0] - .012 - up * .02) - .009 : r[0] < -.055 && up > .2 ? -.01 : 9 }, col: g => Math.sin(g) > .55 && r[0] > .02 && r[0] < .085 ? 'white' : 'shoes' })), 36);
    s.loft(fine(shoe, 3).map(r => ({ c: [w, base + .012, r[0] * 1.02], u: [1, 0, 0], v: [0, 1, 0], a: Math.max(.002, r[1] * kf + .0035), b: .0125, e: 4, w: fw(r[0]), col: 'white' })), 24);
    for (const z of [.032, .048, .064, .080]) { const h = base + .010 + mix(.074, .052, (z - .032) / .048) - .001, q = [-1, -.6, 0, .6, 1]; s.loft(q.map(x => ({ c: [w + x * .021 * kf, h - x * x * .006, z], u: [0, 1, 0], v: [0, 0, 1], a: .0024, b: .0034, w: fw(z), col: 'trim' })), 6) } }
  return s
}
/* shapes are kept, so changing a color is instant */
const made = {}, shape = (k, f) => made[k] ||= f();

/* ---------- head ----------
   az runs around from the nose (0) to the back (pi), dy from chin (-1) to crown (1), out pushes the surface outward */
function face(az, dy, out = 0, bare = false, girl = false) {
  const low = ss(.05, -.95, dy), n = dy < 0 ? girl ? 2.35 : 3.0 : 2.1, h = Math.max(0, 1 - Math.abs(dy) ** n) ** (1 / n), sa = Math.sin(az), ca = Math.cos(az), q = 2.15, R = 1 / (Math.abs(sa) ** q + Math.abs(ca) ** q) ** (1 / q);
  let y = 1.684 + dy * (dy > 0 ? .112 : girl ? .108 : .118), x = sa * R * h * (girl ? .0745 : .0775) * (1 - (girl ? .32 : .17) * low), z = ca * R * h * (ca > 0 ? .094 : .104 * (1 - .42 * low)) - .012 + (ca > 0 ? .006 * low : .014 * low);
  if (ca > 0 && !bare) { const X = Math.abs(x), k = girl ? .72 : 1.08;
    z += .0165 * k * ss(1.688, 1.650, y) * ss(1.636, 1.645, y) * gau(x, .0072 + .0042 * ss(1.67, 1.645, y)); z -= .0065 * gau(X - .030, .0135) * gau(y - 1.669, .0105); z += (girl ? .0012 : .0044) * gau(X - .028, .020) * gau(y - 1.688, .0065); z += (girl ? .0058 : .0040) * gau(x, .018) * gau(y - 1.6165, .0075); z += .0065 * k * gau(x, .020) * gau(y - 1.583, .013); z += (girl ? .0042 : .0020) * gau(X - .043, .015) * gau(y - 1.644, .015) }
  if (out) { const nx = x / .0765, ny = (y - 1.684) / .112, nz = (z + .012) / .098, l = Math.hypot(nx, ny, nz) || 1; x += nx / l * out; y += ny / l * out; z += nz / l * out }
  return [x, y, z]
}
/* a grid of points turned into a surface */
function sheet(nu, nv, f) { const P = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; ix.push(a, b, a + 1, a + 1, b, b + 1) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals();
  return g }
/* sheets that wrap all the way around share a seam: make both sides of it shade the same */
function weld(g, nu, nv) { const n = g.attributes.normal, a = new T.Vector3(), b = new T.Vector3(); for (let j = 0; j <= nv; j++) { const p = j * (nu + 1), q = p + nu; a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize(); n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z) } return g }
const around = u => { const s = u * 2 - 1; return Math.PI * (s - .11 * Math.sin(Math.PI * s)) };
const polar = v => Math.cos(Math.PI * v);
const wob = (a, b, c) => Math.sin(a * 3.1 + b * 1.7) * Math.cos(b * 2.9 - c * 2.3) * Math.sin(c * 3.7 + a * 1.3);
/* the hairline: how low hair comes at each angle around the head */
const LINE = [[0, 1.738], [.55, 1.735], [.95, 1.715], [1.2, 1.680], [1.38, 1.655], [1.52, 1.690], [1.9, 1.690], [2.15, 1.625], [3.15, 1.605]];
const hairline = az => { const a = Math.abs(az); for (let i = 1; i < LINE.length; i++) if (a <= LINE[i][0]) return mix(LINE[i - 1][1], LINE[i][1], ss(LINE[i - 1][0], LINE[i][0], a)); return LINE.at(-1)[1] };

function head(look, girl, u) {
  const g = new T.Group(), tail = new T.Group(), mesh = (geo, m, to = g) => { const x = new T.Mesh(geo, m); x.castShadow = true; x.receiveShadow = true; to.add(x); return x }, std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .85, side: 2, shadowSide: T.BackSide, ...o });
  const sk = new T.MeshStandardMaterial({ color: '#fff', roughness: .55 }); sk.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
    s.fragmentShader = 'varying vec3 vB;uniform vec3 cSkin,cHair;uniform float uBlink,uGirl;\n' + N3 + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 c=cSkin*(.95+.09*n3(vB*30.));if(vB.z>.02){float x=abs(vB.x),y=vB.y;vec3 lip=mix(cSkin*vec3(.84,.58,.55),cSkin*.62+vec3(.36,.06,.10),uGirl*.85);
      c=mix(c,cSkin*vec3(1.05,.80,.76),(.22+.26*uGirl)*exp(-pow((x-.043)/.014,2.)-pow((y-1.642)/.012,2.)));
      c*=1.-.16*exp(-pow((x-.030)/.017,2.)-pow((y-1.671)/.011,2.));
      float ex=(x-.0310)/(.0160+.0018*uGirl),ey=y-1.6680-.0012*uGirl*ex,k=max(0.,1.-ex*ex),up=(.0092+.0036*uGirl)*k*(1.-uBlink)-.0046*k*uBlink,dn=-(.0054+.0008*uGirl)*k;
      float e=.0007;float in1=smoothstep(-e,e,up-ey)*smoothstep(-e,e,ey-dn)*step(abs(ex),1.);
      float ir=length(vec2(x-.0305,ey-.0016))/(1.14+.26*uGirl);vec3 eye=vec3(.93,.93,.91);eye=mix(vec3(.16,.09,.05),eye,smoothstep(.0054,.0062,ir));eye=mix(vec3(.01),eye,smoothstep(.0022,.0030,ir));eye+=vec3(.8)*(1.-smoothstep(.0008,.0016,length(vec2(vB.x-sign(vB.x)*.0300-.0016,ey-.0034))));eye*=.72+.28*smoothstep(.0,.004,up-ey);
      c=mix(c,eye,in1);float lash=exp(-pow((ey-up)/(.0011+.0011*uGirl),2.))*step(abs(ex),1.02)*step(ex,1.02);{float wx=ex-1.,wl=smoothstep(.0,.05,wx)*(1.-smoothstep(.16,.30,wx));lash=max(lash,uGirl*(1.-uBlink)*wl*exp(-pow((ey-.0010-wx*.012)/.0011,2.)));};c=mix(c,vec3(.035,.022,.018),lash*.92);
      float bx=(x-.0310)/.0195,by=y-(1.6872+.0026*uGirl-(.0028+.0030*uGirl)*bx*bx+(.0006+.0016*uGirl)*bx);c=mix(c,cHair*.75,(1.-smoothstep(.0027-.0014*uGirl,.0043-.0015*uGirl,abs(by)+.0010*max(bx,0.)))*(1.-smoothstep(.85,1.02,abs(bx))));
      float mw=.0225-.0022*uGirl,mx=x/mw,my=y-1.6163-.0030*mx*mx,mk=max(0.,1.-mx*mx);c=mix(c,lip,(.50+.45*uGirl)*smoothstep(-.0005,.0008,(.0048+.0026*uGirl)*mk-abs(my))*step(mx,1.));c=mix(c,cSkin*vec3(.34,.17,.15),exp(-pow(my/.0010,2.))*step(mx,1.02));
      c=mix(c,cSkin*.42,(.7-.35*uGirl)*(1.-smoothstep(.0014,.0030,length(vec2(x-.0068,(y-1.6418)*1.3)))));}
      diffuseColor.rgb=c;`) }; sk.customProgramCacheKey = () => 'face3';
  mesh(weld(sheet(96, 72, (a, b) => face(around(a), polar(b * .985 + .0075), 0, false, girl)), 96, 72), sk);
  const flesh = std(look.skin, { roughness: .6 }); for (const s of [-1, 1]) { const e = mesh(new T.SphereGeometry(1, 16, 12), flesh); e.scale.set(.0085, .026, .0165); e.position.set(s * .0765, 1.664, -.016); e.rotation.set(-.15, s * .38, s * -.10); const i = mesh(new T.SphereGeometry(1, 10, 8), std(new T.Color(look.skin).multiplyScalar(.72))); i.scale.set(.004, .013, .008); i.position.set(s * .0835, 1.665, -.012); i.rotation.y = s * .38 }

  /* hair: a shell that sinks under the skin below the hairline */
  const hat = look.hat, st = look.style, under = hat === 'cap' || hat === 'back' || hat === 'bucket', ring = hat === 'visor' || hat === 'band', hm = std(look.hair, { roughness: .62 }); hm.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;'); s.fragmentShader = 'varying vec3 vB;\n' + N3 + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat an=atan(vB.x,vB.z+.03);diffuseColor.rgb*=.66+.62*n3(vec3(an*26.,vB.y*14.,length(vB.xz)*60.));') }; hm.customProgramCacheKey = () => 'hair2';
  if (st !== 'bald') { const thick = { short: .014, curly: .026, tail: .0085, bun: .0085, long: .013 }[st] ?? .014;
    const f = (a, b) => { const az = around(a), dy = polar(b * .80), y = 1.684 + dy * (dy > 0 ? .112 : .114), m = ss(-.003, .013, y - hairline(az)); let t = thick * (.75 + .25 * ss(1.70, 1.78, y)); if (st === 'short') t = t * (.45 + .55 * ss(1.63, 1.735, y)) + .006 * ss(1.74, 1.78, y) * ss(2.2, 0, Math.abs(az)) + .0018 * Math.sin(az * 17 + y * 60) * ss(1.68, 1.74, y); if (st === 'curly') t += .0085 * wob(az * 4.2, y * 90, Math.cos(az) * 5) + .004; if (st === 'tail' || st === 'bun') t += .0010 * Math.sin(y * 420 + Math.cos(az) * 9); if (under && y > 1.690) t = Math.min(t, .0045); if (ring) t *= 1 - .55 * gau(y - 1.730, .020); return face(az, dy, mix(-.008, t, m), true, girl) };
    mesh(weld(sheet(112, 60, f), 112, 60), hm);
    const tube = (pts, rad, to, flat = 1) => mesh(sheet(14, 22, (a, b) => { const x = b * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), t = x - i, p = [0, 1, 2].map(z => { const P = pts[Math.max(0, i - 1)][z], A = pts[i][z], Bb = pts[i + 1][z], C = pts[Math.min(pts.length - 1, i + 2)][z]; return .5 * (2 * A + (Bb - P) * t + (2 * P - 5 * A + 4 * Bb - C) * t * t + (3 * A - P - 3 * Bb + C) * t * t * t) }), r = mix(rad[i], rad[i + 1], t), q = pts[i + 1].map((v, z) => v - pts[i][z]), l = Math.hypot(...q), n = [0, -q[2] / l, q[1] / l], w = a * TAU; return [p[0] + Math.cos(w) * r * flat, p[1] + n[1] * Math.sin(w) * r, p[2] + n[2] * Math.sin(w) * r] }), hm, to);
    /* strands laid over the scalp. Each runs from one spot to another (angle around the head, height), arched by lift */
    const LP = [], LI = [], rnd = (q => () => (q = (q * 16807) % 2147483647) / 2147483647)(91), strand = (a0, y0, a1, y1, w, lift, { end = .25, out = .008, drop = 0, h = .0042, curl = 0 } = {}) => { const NU = 7, NV = 12, o = LP.length / 3, at = v => { const az = mix(a0, a1, v) + curl * Math.sin(v * 7) * .02, y = mix(y0, y1, v), p = face(az, clamp((y - 1.684) / .112, -.98, .985), out + lift * Math.sin(Math.PI * Math.min(1, v * .85 + .12)), true, girl); p[1] -= drop * v * v; return p };
      for (let j = 0; j <= NV; j++) { const v = j / NV, p = at(v), q = at(Math.min(1, v + .04)), q0 = at(Math.max(0, v - .04)), d = q.map((x, i) => x - q0[i]), l = Math.hypot(...d) || 1, up = [p[0], p[1] - 1.69, p[2] + .012], ul = Math.hypot(...up) || 1, n = up.map(x => x / ul), t = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]].map(x => x / l), wd = w * (v < .3 ? mix(.55, 1, v / .3) : mix(1, end, ((v - .3) / .7) ** 1.6)); for (let i = 0; i <= NU; i++) { const g = i / NU * TAU, c = Math.cos(g) * wd, k = Math.sin(g) * h * (.4 + .6 * wd / w); for (let z = 0; z < 3; z++) LP.push(p[z] + t[z] * c + n[z] * k); if (i < NU && j < NV) { const A = o + j * (NU + 1) + i, C = A + NU + 1; LI.push(A, C, A + 1, A + 1, C, C + 1) } } } };
    const free = !under, jit = k => (rnd() - .5) * k;
    if (st === 'short') { for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const a = s * mix(1.05, 3.05, i / 25) + jit(.06), top = under ? 1.700 : 1.748 + jit(.014), low = hairline(a) + .006 + jit(.008); if (top > low + .012) strand(a - s * .10, top, a + s * .05, low, .0085, .003, { out: under ? .002 : .009, end: .3 }) }
      if (free && !ring) { for (let k = 0; k < 3; k++) for (let i = 0; i < 11; i++) { const a = mix(-1.0, 1.0, i / 10) + jit(.10); strand(a * 1.5 + .3, 1.780 - k * .004, a * .82 - .10, [1.742, 1.752, 1.764][k] + jit(.006), .0125, .012 - k * .002 + jit(.004), { out: .010 + k * .004, end: .2, h: .0055 }) } for (let i = 0; i < 16; i++) { const a = Math.PI + mix(-1.7, 1.7, i / 15); strand(a + jit(.1), 1.786, a + jit(.12), 1.742 + jit(.01), .012, .004, { out: .012 }) } }
      if (free && ring) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; strand(a + .5, 1.790, a + jit(.1), 1.752 + jit(.006), .012, .005, { out: .011 }) } }
    if (girl && (st === 'tail' || st === 'bun' || st === 'long')) { /* face-framing strands, and a side part when there is no cap */
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) strand(s * (.86 + i * .11), under ? 1.712 : ring ? 1.716 : 1.752, s * (1.22 + i * .05), 1.600 - i * .010 + jit(.01), under ? .0100 : .0062, .009 - i * .001, { out: .006, end: .12, drop: .004, curl: 2 });
      if (free && !ring) for (let i = 0; i < 9; i++) { const t = i / 8; strand(-.55 + t * .1, 1.779 - t * .004, mix(-.72, 1.18, t), mix(1.732, 1.700, t) - Math.abs(t - .4) * .016, .0120, .010, { out: .007, end: .25, h: .005 }) ; if (i < 5) strand(-.55, 1.778, mix(-.75, -1.25, t), 1.722 - t * .03, .011, .008, { out: .007, end: .25 }) } }
    if (LP.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(LP, 3)); g.setIndex(LI); g.computeVertexNormals(); mesh(g, hm) }
    if (st === 'tail') { tail.position.set(0, under ? 1.700 : 1.742, under ? -.112 : -.108); tube([[0, 0, .006], [0, .012, -.028], [0, -.016, -.062], [0, -.085, -.078], [.006, -.165, -.066], [.004, -.250, -.046]], [.012, .023, .032, .032, .023, .002], tail, 1.15); for (const [x, z, l] of [[-.016, -.010, .20], [.017, -.006, .22], [-.008, -.022, .235], [.010, -.020, .19]]) tube([[x * .3, .004, -.010], [x, .004, -.034 + z], [x * 1.4, -.070, -.074 + z], [x * 1.5, -l * .75, -.064 + z], [x * 1.1, -l, -.040 + z]], [.006, .012, .014, .011, .001], tail, 1.1); const tie = mesh(new T.TorusGeometry(.0165, .0065, 8, 18), std(look.trim), tail); tie.position.set(0, .006, -.012); g.add(tail) }
    if (st === 'bun') { const b = mesh(weld(sheet(28, 18, (a, b) => { const w = a * TAU, p = Math.PI * b, r = .037 * (1 + .07 * Math.sin(w * 3 + p * 6)); return [Math.sin(p) * Math.cos(w) * r, Math.sin(p) * Math.sin(w) * r, Math.cos(p) * r * .8] }), 28, 18), hm); b.position.set(0, under ? 1.690 : 1.765, under ? -.140 : -.115); const tie = mesh(new T.TorusGeometry(.024, .006, 8, 20), std(look.trim)); tie.position.set(0, under ? 1.692 : 1.755, under ? -.116 : -.096); tie.rotation.x = .3 }
    if (st === 'long') { tail.position.set(0, 1.69, -.05); const len = girl ? .285 : .150; mesh(sheet(56, 28, (a, b) => { const w = mix(-2.12, 2.12, a), r = .80 + .30 * ss(0, .40, b) - .10 * ss(.75, 1, b), wave = girl ? .007 * Math.sin(b * 13 + Math.abs(w) * 1.5) * b : 0; return [Math.sin(w) * (.090 * r + wave) + .0022 * Math.sin(w * 21), .02 - b * (len + .016 * Math.cos(w * 9)), -Math.cos(w) * (.080 * r + wave) - .010 - .006 * b + .0022 * Math.cos(w * 17)] }), hm, tail);
      if (girl) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (.074 + i * .004), z = .046 - i * .016; tube([[x * .96, .030, z - .010], [x * 1.10, -.040, z], [x * 1.04, -.110, z + .006], [x * 1.16, -.180, z + .012], [x * .98, -.250 + i * .012, z + .010]], [.009, .015, .016, .013, .001], tail, 1) } g.add(tail) } }

  /* hats sit on the same head shape */
  if (hat && hat !== 'none') { const hc = look.hatColor, m = std(hc, { roughness: .9 }), tm = std(look.trim, { roughness: .9 }), back = hat === 'back' ? Math.PI : 0, rim = az => 1.722 + (hat === 'bucket' ? -.006 : 0) - .022 * ss(.9, 2.6, Math.abs(Math.atan2(Math.sin(az + back), Math.cos(az + back)))), dyAt = y => (y - 1.684) / .112, off = .0125;
    if (under) { mesh(weld(sheet(72, 24, (a, b) => { const az = around(a), t = dyAt(rim(az)), dy = Math.cos(b * Math.acos(clamp(t, -1, 1))), p = face(az, dy, off + .003 * ss(.9, .4, b), true); return p }), 72, 24), m); const k = mesh(new T.SphereGeometry(.0065, 10, 6), hat === 'bucket' ? m : tm); k.position.set(0, 1.8095, -.012); k.scale.y = .6; mesh(weld(sheet(72, 2, (a, b) => face(around(a), dyAt(rim(around(a)) + .012 * b - .001), off + .0008, true)), 72, 2), hat === 'bucket' ? tm : m) }
    if (ring) mesh(weld(sheet(72, 4, (a, b) => face(around(a), dyAt(rim(around(a)) - .004 + (hat === 'band' ? .030 : .028) * b), off - .002 + .0012 * Math.sin(b * Math.PI), true)), 72, 4), m);
    if (hat === 'bucket') mesh(weld(sheet(72, 6, (a, b) => { const az = around(a), p = face(az, dyAt(rim(az)), off, true); return [p[0] + Math.sin(az) * .046 * b, p[1] - .030 * b, p[2] + Math.cos(az) * .046 * b] }), 72, 6), m);
    if (hat === 'cap' || hat === 'visor' || hat === 'back') { const s = back ? -1 : 1, bill = (lift, mt) => mesh(sheet(28, 10, (a, b) => { const w = mix(-.92, .92, a), p = face(w + back, dyAt(rim(w + back)), off - .001, true), len = .076 * Math.sqrt(Math.max(0, 1 - (w / .925) ** 2)); return [p[0] * (1 + .05 * b), p[1] + lift - .010 * b - 2.4 * p[0] * p[0] * (.3 + .7 * b), p[2] + s * len * b] }), mt); bill(0, m); bill(-.0032, tm) } }
  return { g, tail: st === 'tail' || st === 'long' ? tail : null }
}

/* cloth with a fine weave and soft creases, and crisp contrast trim; skin is plain */
export function materials(u) {
  const c = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: 2, shadowSide: T.DoubleSide }); c.onBeforeCompile = s => { Object.assign(s.uniforms, { cTrim: u.cTrim }); s.vertexShader = 'attribute float fold,zone;varying float vF,vZ;varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;vF=fold;vZ=zone;'); s.fragmentShader = 'uniform vec3 cTrim;varying float vF,vZ;varying vec3 vB;\n' + N3 + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float tw=max(fwidth(vZ),1e-5);diffuseColor.rgb=mix(diffuseColor.rgb,cTrim,1.-smoothstep(-tw*.6,tw*.6,vZ));diffuseColor.rgb*=1.-.16*vF*(1.-smoothstep(.0004,.0016,abs(vZ-.0016)));if(!gl_FrontFacing)diffuseColor.rgb*=.55;`).replace('#include <normal_fragment_maps>', `if(vF>.01){vec3 q=vB*vec3(17.,8.,17.);float e=.09;
      float a0=n3(q)+.5*n3(q*2.1);vec3 g=vec3(n3(q+vec3(e,0,0))+.5*n3((q+vec3(e,0,0))*2.1)-a0,n3(q+vec3(0,e,0))+.5*n3((q+vec3(0,e,0))*2.1)-a0,n3(q+vec3(0,0,e))+.5*n3((q+vec3(0,0,e))*2.1)-a0)/e;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*.085*vF);}`) }; c.customProgramCacheKey = () => 'cloth3';
  const s = new T.MeshStandardMaterial({ vertexColors: true, roughness: .58 }); return { cloth: c, skin: s }
}
export function figure(look, u) {
  const girl = look.body === 'girl', skirt = look.bottom === 'skirt', col = c => new T.Color(c), C = { skin: col(look.skin), shirt: col(look.shirt), trim: col(look.trim), shorts: col(look.shorts), socks: col(look.socks || '#f1f2ef'), shoes: col(look.shoes), white: col('#f1f2ef') };
  u.cSkin.value.set(look.skin); u.cHair.value.set(look.hair); u.cTrim.value.set(look.trim); u.uGirl.value = girl ? 1 : 0; const h = head(look, girl, u); /* the head hangs from its bone, which works in centimetres */ h.g.scale.setScalar(100); h.g.position.set(-HEAD[0] * 100, -HEAD[1] * 100, -HEAD[2] * 100);
  return { skin: shape('skin' + girl, () => skin(girl)).geo(C), cloth: shape('cloth' + girl + skirt, () => cloth(girl, skirt)).geo(C), head: h.g, tail: h.tail }
}
