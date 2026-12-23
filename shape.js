// Seamless bodies and clothes. Each one is a smooth solid described by a distance function, then turned into triangles.
// A shirt is one surface, body and sleeves together, so it hangs from the shoulders the way cloth does. No 3D library in here.
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t; export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4 };
/* rows of [position, value, value...] become a fast smooth lookup */
export function table(rows) {
  const n = rows[0].length - 1, lo = rows[0][0], hi = rows.at(-1)[0], N = 256, T = new Float32Array((N + 1) * n); let i = 0;
  for (let s = 0; s <= N; s++) { const x = mix(lo, hi, s / N); while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], p = rows[Math.max(0, i - 1)], q = rows[Math.min(rows.length - 1, i + 2)], w = b[0] - a[0], t = (x - a[0]) / w;
    for (let k = 1; k <= n; k++) { /* monotone tangents, so a shape never bulges between rows */ const d = (b[k] - a[k]) / w, d0 = a === p ? d : (a[k] - p[k]) / (a[0] - p[0]), d1 = b === q ? d : (q[k] - b[k]) / (q[0] - b[0]), m0 = d0 * d <= 0 ? 0 : 2 * d0 * d / (d0 + d), m1 = d1 * d <= 0 ? 0 : 2 * d1 * d / (d1 + d), t2 = t * t, t3 = t2 * t; T[s * n + k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * w * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * w * m1 } }
  return { lo, hi, at(x, k) { const u = clamp((x - lo) / (hi - lo), 0, 1) * N, i = Math.min(N - 1, u | 0), f = u - i; return T[i * n + k] * (1 - f) + T[(i + 1) * n + k] * f } }
}
/* distance to an oval a wide and b deep, at the point (x, y) from its middle. e above 2 is squarer */
export const oval = (x, y, a, b, e = 2) => { const r = Math.hypot(x, y); if (r < 1e-5) return -Math.min(a, b); const q = e === 2 ? Math.hypot(x / a, y / b) : (Math.abs(x / a) ** e + Math.abs(y / b) ** e) ** (1 / e); return r - r / q };
export const egg = (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c); return (k - 1) * Math.min(a, b, c) * (k < 1 ? 1 : .9) };
/* soft random hills, for folds */
const hash = (x, y, z) => { const s = Math.sin(x * 12.98 + y * 78.23 + z * 37.71) * 43758.5; return s - Math.floor(s) };
export const hills = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), r = (a, b) => mix(hash(X, Y + a, Z + b), hash(X + 1, Y + a, Z + b), u); return mix(mix(r(0, 0), r(1, 0), v), mix(r(0, 1), r(1, 1), v), w) };

/* f: distance function. box: [x0,y0,z0,x1,y1,z1]. h: grid size. keep(x,y,z): the part to keep is where this is above 0, and it is cut cleanly there.
   lip: how far the cut edge folds inward, so cloth has thickness. Returns points, normals, the keep value at each point, and triangles */
export function solid(f, box, h, keep, lip = 0) {
  const [x0, y0, z0] = box, n = [0, 1, 2].map(i => Math.ceil((box[i + 3] - box[i]) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), cell = new Int32Array(D.length).fill(-1), P = [];
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[q++] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], EG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], off = C.map(c => id(...c));
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const o = id(i, j, k); let m = 0; for (let c = 0; c < 8; c++) if (D[o + off[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue; let x = 0, y = 0, z = 0, w = 0; for (const [a, b] of EG) { if ((m >> a & 1) === (m >> b & 1)) continue; const A = D[o + off[a]], t = A / (A - D[o + off[b]]); x += mix(C[a][0], C[b][0], t); y += mix(C[a][1], C[b][1], t); z += mix(C[a][2], C[b][2], t); w++ } cell[o] = P.length / 3; P.push(x0 + (i + x / w) * h, y0 + (j + y / w) * h, z0 + (k + z / w) * h) }
  const N = new Array(P.length), e = 7e-4, grad = (x, y, z) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); return [(a - b - c + d) / (4 * e), (-a - b + c + d) / (4 * e), (-a + b - c + d) / (4 * e)] };
  /* slide every point onto the true surface */
  for (let i = 0; i < P.length; i += 3) for (let r = 0; r < 3; r++) { const g = grad(P[i], P[i + 1], P[i + 2]), l2 = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 || 1; if (r < 2) { const d = clamp(f(P[i], P[i + 1], P[i + 2]) / l2, -h, h); for (let z = 0; z < 3; z++) P[i + z] -= g[z] * d } else { const l = Math.sqrt(l2); for (let z = 0; z < 3; z++) N[i + z] = g[z] / l } }
  const E = []; for (let i = 0; i < P.length; i += 3) E.push(keep(P[i], P[i + 1], P[i + 2])); const ix = [], cut = new Map(), rim = [];
  const mid = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (cut.has(key)) return cut.get(key); const t = E[a] / (E[a] - E[b]), o = E.length; for (let z = 0; z < 3; z++) { P.push(mix(P[a * 3 + z], P[b * 3 + z], t)); N.push(mix(N[a * 3 + z], N[b * 3 + z], t)) } E.push(0); cut.set(key, o); return o };
  const tri = (a, b, c) => { const v = [a, b, c], q = v.map(i => E[i] > 0), k = q.filter(Boolean).length; if (!k) return; if (k === 3) { ix.push(a, b, c); return } const s = k === 1 ? q.indexOf(true) : q.indexOf(false), A = v[s], B = v[(s + 1) % 3], F = v[(s + 2) % 3], m = mid(A, B), p = mid(A, F); if (k === 1) { ix.push(A, m, p); rim.push([m, p]) } else { ix.push(m, B, F, m, F, p); rim.push([p, m]) } };
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? (tri(a, c, b), tri(b, c, d)) : (tri(a, b, c), tri(b, d, c)) };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = id(i, j, k), s = D[o] < 0, X = 1, Y = nx, Z = nx * ny; if (s !== D[o + X] < 0) quad(cell[o - Y - Z], cell[o - Z], cell[o - Y], cell[o], !s); if (s !== D[o + Y] < 0) quad(cell[o - X - Z], cell[o - X], cell[o - Z], cell[o], !s); if (s !== D[o + Z] < 0) quad(cell[o - X - Y], cell[o - Y], cell[o - X], cell[o], !s) }
  if (lip) { const inn = new Map(), get = i => { if (!inn.has(i)) { inn.set(i, E.length); for (let z = 0; z < 3; z++) { P.push(P[i * 3 + z] - N[i * 3 + z] * lip); N.push(N[i * 3 + z]) } E.push(0) } return inn.get(i) }; for (const [a, b] of rim) { const c = get(a), d = get(b); ix.push(a, c, b, b, c, d) } }
  /* drop the points that were cut away */
  const map = new Int32Array(E.length).fill(-1), out = { P: [], N: [], E: [], ix: [] }; for (const i of ix) { if (map[i] < 0) { map[i] = out.E.length; out.E.push(E[i]); out.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); out.N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) } out.ix.push(map[i]) } return out
}
