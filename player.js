// A tennis player: motion-captured legs, plus arms and torso solved every frame to reach the ball. figure.js models what it looks like.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';
import B from './body.js?v=dd6582104f';
import { racketMesh } from './court.js?v=69b5c05246';
import { figure, frame, materials, LEAN, REST, bubble, BUB, backOf } from './figure.js?v=69b5c05246';
const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const clips = {}; for (const k in B.clips) { const c = B.clips[k]; clips[k] = { d: c.d, f: c.f, t: Object.fromEntries(Object.entries(c.t).map(([n, v]) => [n, new Int16Array(raw(v))])) } }
const ID = Object.fromEntries(B.names.map((n, i) => [n, i]));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const m4 = new T.Matrix4(), qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), UP = V(0, 1, 0);
const basis = (d, n, out) => { const c = V().crossVectors(d, n); return out.setFromRotationMatrix(m4.makeBasis(d, n, c)) };

/* poses are in "facing the net" space: x to the player's right, -z toward the net */
const POSE = {
  ready: { h: V(.10, 1.03, -.42), d: V(-.42, .78, -.46), n: V(.9, .1, -.4), y: 0 },
  fback: { h: V(.62, 1.22, .22), d: V(.35, .80, .48), n: V(.8, -.2, -.5), y: -1.30 },
  fdrop: { h: V(.64, .84, .26), d: V(.24, -.34, .91), n: V(.7, -.6, -.4), y: -.92 },
  ffol: { h: V(-.42, 1.46, -.52), d: V(-.46, -.02, .88), n: V(-.8, .5, -.3), y: 1.02 },
  bback: { h: V(-.52, 1.12, .02), d: V(-.42, .66, .62), n: V(-.8, -.2, -.5), y: 1.16 },
  bdrop: { h: V(-.54, .84, -.02), d: V(-.30, -.28, .91), n: V(-.7, -.6, -.4), y: .84 },
  bfol: { h: V(.42, 1.54, -.36), d: V(.62, .20, .76), n: V(.8, .5, -.3), y: -.92 }
};
/* extra strokes: a sliced drop shot, a short volley punch, and an overhead */
Object.assign(POSE, {
  fslice: { h: V(.60, 1.38, .10), d: V(.40, .72, .30), n: V(.3, .5, -.8), y: -.75 }, fslfol: { h: V(.18, 1.02, -.58), d: V(.55, .30, -.62), n: V(0, .7, -.7), y: .20 },
  bslice: { h: V(-.48, 1.34, -.06), d: V(-.42, .70, .30), n: V(-.3, .5, -.8), y: .85 }, bslfol: { h: V(-.02, 1.02, -.58), d: V(-.55, .30, -.62), n: V(0, .7, -.7), y: -.10 },
  fpunch: { h: V(.50, 1.28, -.20), d: V(.45, .82, .05), n: V(.2, .1, -1), y: -.42 }, bpunch: { h: V(-.30, 1.26, -.20), d: V(-.50, .80, .05), n: V(-.2, .1, -1), y: .50 },
  sback: { h: V(.42, 1.66, .16), d: V(-.10, .92, .22), n: V(.8, .1, -.5), y: -.95 }, sdrop: { h: V(.55, 1.84, .40), d: V(-.10, -.86, .42), n: V(.9, 0, .2), y: -.55 },
  sfol: { h: V(-.24, .98, -.46), d: V(-.42, -.72, -.10), n: V(-.5, .1, -.8), y: .75 },
  /* the arm stays long in front before it comes across, or it folds over the face */ smid: { h: V(.12, 1.46, -.82), d: V(-.16, -.42, -.89), n: V(-.3, -.75, -.1), y: .55 },
  /* after a point */
  cheer: { h: V(.34, 1.95, -.16), d: V(.10, .97, -.12), n: V(.2, .1, -1), y: -.22 }, sulk: { h: V(.27, .78, -.12), d: V(.14, -.90, -.42), n: V(.9, .1, -.3), y: .10 },
  /* relaxed, for the Customize page: arms hanging, a slight bend at the elbow */
  stand: { h: V(.285, .80, -.10), d: V(.14, -.90, -.42), n: V(.9, .1, -.3), y: 0 }
});
const mixP = (a, b, t) => ({ h: a.h.clone().lerp(b.h, t), d: a.d.clone().lerp(b.d, t).normalize(), n: a.n.clone().lerp(b.n, t).normalize(), y: a.y + (b.y - a.y) * t });

const LOOK = { body: 'boy', skin: '#b98463', hair: '#2a1c14', style: 'short', shirt: '#f4f5f1', trim: '#e8472b', shorts: '#16305f', bottom: 'shorts', shoes: '#f4f5f1', hat: 'cap', hatColor: '#e8472b' };
/* the motion-capture hand has a very long thumb */ const THUMB = .74;
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'], roll = (q, a) => q.setFromAxisAngle(V(1, 0, 0), a);

export class Player {
  constructor(scene, { far = false, racket = '#e8472b', ...look } = {}) {
    this.s = far ? -1 : 1; this.pos = V(0, 0, 12.6 * this.s); this.vel = V(); this.yaw = 0; this.run = 0; this.ph = Math.random() * 2; this.idleT = Math.random() * 2; this.crouch = .06; this.swing = null; this.side = 0; this.want = POSE.ready; this.pose = mixP(POSE.ready, POSE.ready, 0);
    this.sway = V(); this.lean = V(); this.was = V(); this.hopT = 9; this.hold = 1; this.blink = 2; this.swish = [0, 0, 0, 0]; this.headAt = null; this.feet = { Left: { p: null, y: 0, t: 1 }, Right: { p: null, y: 0, t: 1 } }; this.shift = V(); this.roll = 0; this.eye = null;
    const bones = B.names.map((n, i) => { const b = new T.Bone(); b.name = n; b.position.fromArray(B.bp[i]); return b }); const root = new T.Group(); B.par.forEach((p, i) => p < 0 ? root.add(bones[i]) : bones[p].add(bones[i])); root.scale.setScalar(.01);
    this.b = Object.fromEntries(bones.map(b => [b.name, b])); const ib = new Float32Array(raw(B.ib)), inv = bones.map((_, i) => new T.Matrix4().fromArray(ib, (B.same[i] ?? i) * 16)); this.sk = new T.Skeleton(bones, inv);
    this.u = { cSkin: { value: new T.Color() }, cHair: { value: new T.Color() }, cTrim: { value: new T.Color() }, uBlink: { value: 0 }, uGirl: { value: 0 }, uPat: { value: 0 }, uKick: { value: 0 }, cKick: { value: new T.Color() }, uStep: { value: new T.Vector2() } }; this.root = new T.Group(); this.root.add(root); scene.add(this.root);
    const m = materials(this.u); this.parts = {}; for (const k of ['skin', 'cloth']) { const q = this.parts[k] = new T.SkinnedMesh(new T.BufferGeometry(), m[k]); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.bind(this.sk, new T.Matrix4()); this.root.add(q) } this.wear(look);
    this.racket = racketMesh(racket); scene.add(this.racket); this.sweet = V()
  }
  /* change body, hair, hat or clothes */
  wear(look) { const Q = frame(look); this.k = Q.k; this.b.Hips.parent.scale.setScalar(.01 * Q.k); for (const [n, d] of [['Left', 1], ['Right', -1]]) { /* half at the collarbone, half at the arm, so the shirt widens evenly */ this.b[n + 'Shoulder'].position.x = B.bp[ID[n + 'Shoulder']][0] + d * Q.out * 50; this.b[n + 'Arm'].position.x = this.b[n + 'ArmTop'].position.x = B.bp[ID[n + 'Arm']][0] + d * Q.out * 50 } for (const n of ['Left', 'Right']) this.b[n + 'HandThumb1'].scale.setScalar(THUMB); this.b.Head.position.y = B.bp[ID.Head][1] + Q.neck * 100;
    const f = figure(this.look_ = { ...LOOK, ...look, far: this.s < 0 }, this.u); for (const k of ['skin', 'cloth']) { this.parts[k].geometry.dispose(); this.parts[k].geometry = f[k] } if (this.head) { this.b.Head.remove(this.head); this.head.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }) } this.b.Head.add(this.head = f.head); this.tails = f.tails; this.whirl = f.spin; this.drops = f.drops;
    if (this.cape) { this.cape.g.removeFromParent(); this.cape.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); this.cape.sk.dispose(); this.cape.dark.dispose() } this.cape = f.cape; if (this.cape) { this.b.Spine2.add(this.cape.g); this.cape.back = backOf(f.cloth) } if (this.bubble) this.helmet(this.sealed) }
  setRacket(look, scene) { const r = racketMesh(look); r.position.copy(this.racket.position); r.quaternion.copy(this.racket.quaternion); this.racket.parent.add(r); this.racket.parent.remove(this.racket); this.racket.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose() }); this.racket = r }
  /* a glass bubble for places with no air */
  helmet(on) { this.sealed = on; if (on && !this.bubble) { this.bubble = new T.Group(); const g = bubble(); g.position.set(...BUB.map((v, i) => v - REST.Head[i])); this.bubble.add(g); this.bubble.scale.setScalar(100); this.b.Head.add(this.bubble) } if (this.bubble) this.bubble.visible = !!on && this.look_.hat !== 'space' /* one is enough */ }
  toWorld(v) { return V(this.pos.x + v.x * this.s, v.y, this.pos.z + v.z * this.s) }
  dirW(v) { return V(v.x * this.s, v.y, v.z * this.s) }
  local(w) { return V((w.x - this.pos.x) * this.s, w.y, (w.z - this.pos.z) * this.s) }
  /* side: 1 forehand, -1 backhand, 0 ready, 2 overhead */
  prep(side) { if (!this.swing) { this.side = side; this.want = side === 2 ? POSE.sback : side > 0 ? POSE.fback : side < 0 ? POSE.bback : POSE.ready } }
  /* a small hop as the other player hits, and how you take the end of a point */
  hop() { if (this.hopT > .5) this.hopT = 0 }
  mood(good) { if (!this.swing) { this.side = 3; this.want = this.stand ? this.look_.bottom === 'skirt' ? { ...POSE.stand, h: V(.335, .80, -.08) } : POSE.stand : good ? POSE.cheer : POSE.sulk } }
  /* style: drive, slice, lob, volley or smash */
  hit(side, ballWorld, D, style = 'drive', at = this.pos) { const q = V((ballWorld.x - at.x) * this.s, ballWorld.y, (ballWorld.z - at.z) * this.s), k = side > 0 ? 'f' : 'b'; this.at = V(at.x, 0, at.z); if (style === 'smash') { this.smash(q, D); return }
    /* the hand goes where an arm likes to be, and the racket points from there to the ball. A ball close to the body, or a high one, is met with the hand low and the racket up */
    const near = 1 - ease(.25, .70, side * q.x), low = 1 - ease(.35, .80, q.y), cozy = V(side * ((side > 0 ? .42 : .34) - .20 * low * (1 - near)), clamp(q.y - .06, .74, side > 0 ? 1.18 : 1.10) - .30 * near, -.42 + .14 * near), reach = q.clone().sub(cozy); if (reach.length() < .06) reach.set(side, .1, -.15); reach.normalize(); const h = q.clone().addScaledVector(reach, -.47); this.side = side;
    const con = { h, d: reach, n: V(0, .04, -1), y: side > 0 ? -.10 : .42 }, ext = { h: h.clone().add(V(-side * .10, .20, -.24)), d: V(side * .62, .42, -.66).normalize(), n: V(-side * .3, -.1, -1).normalize(), y: side > 0 ? .30 : -.12 };
    this.swing = { t: 0, D, hit: false, k: [[0, mixP(this.pose, this.pose, 0)], [Math.max(.02, D * .5), POSE[k + 'drop']], [D, con], [D + .07, ext], [D + .24, POSE[k + 'fol']], [D + .42, POSE[k + 'fol']]] };
    const K = this.swing.k; if (style === 'slice') { K[1][1] = POSE[k + 'slice']; con.n = V(0, .38, -1).normalize(); ext.h = h.clone().add(V(-side * .04, -.03, -.22)); ext.d = V(side * .9, clamp(reach.y, -.3, .4), -.42).normalize(); ext.n = V(0, .6, -.8); K[4][1] = K[5][1] = POSE[k + 'slfol'] }
    if (style === 'lob') { con.n = V(0, .55, -1).normalize(); ext.h = h.clone().add(V(-side * .06, .42, -.16)); ext.n = V(0, .8, -.7).normalize() }
    if (style === 'volley') { K[1][1] = POSE[k + 'punch']; con.n = V(0, .14, -1).normalize(); ext.h = h.clone().add(V(-side * .03, -.02, -.20)); ext.d = V(side * .85, clamp(reach.y + .1, -.3, .7), -.45).normalize(); ext.n = V(0, .2, -1).normalize(); K[4][1] = K[5][1] = mixP(ext, POSE.ready, .45) }
    /* across the front of the body with a long arm, not folded against the shoulder */
    if (style === 'drive' || style === 'lob') { const m = mixP(ext, POSE[k + 'fol'], .5); m.h.z -= .26; K.splice(4, 0, [D + .155, m]) } }
  smash(q, D) { const reach = V(clamp(q.x * .5, -.25, .35), 1, -.22).normalize(), h = q.clone().addScaledVector(reach, -.47); this.side = 1; this.hopH = clamp(q.y - 2.35, 0, .5);
    const con = { h, d: reach, n: V(0, -.18, -1).normalize(), y: .05 }, ext = { h: h.clone().add(V(-.10, -.16, -.24)), d: V(-.10, .25, -.95).normalize(), n: V(0, -.95, -.25).normalize(), y: .35 };
    this.swing = { t: 0, D, hit: false, smash: true, k: [[0, mixP(this.pose, this.pose, 0)], [Math.max(.02, D * .5), POSE.sdrop], [D, con], [D + .07, ext], [D + .15, POSE.smid], [D + .28, POSE.sfol], [D + .42, POSE.sfol]] } }
  sample(t) { const K = this.swing.k; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const p = K[Math.max(0, i - 1)][1], a = K[i][1], b = K[i + 1][1], c = K[Math.min(K.length - 1, i + 2)][1], u = clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), u2 = u * u, u3 = u2 * u, f = (P, A, Bb, C) => .5 * (2 * A + (Bb - P) * u + (2 * P - 5 * A + 4 * Bb - C) * u2 + (3 * A - P - 3 * Bb + C) * u3), v = k => V(f(p[k].x, a[k].x, b[k].x, c[k].x), f(p[k].y, a[k].y, b[k].y, c[k].y), f(p[k].z, a[k].z, b[k].z, c[k].z)); return { h: v('h'), d: v('d').normalize(), n: v('n').normalize(), y: f(p.y, a.y, b.y, c.y) } }

  update(dt) {
    dt = Math.max(0, dt); /* time running backwards, even for one frame, divides by zero in soft() and the arms vanish for good */
    const b = this.b, sp = Math.hypot(this.vel.x, this.vel.z); this.pos.addScaledVector(this.vel, dt);
    /* where the legs point: run forwards or sideways, backpedal when retreating */
    let tgt = 0, back = 1; if (sp > .35) { const vx = this.vel.x * this.s, vz = this.vel.z * this.s; if (vz > .25 * sp && vz > .6) { back = -1; tgt = Math.atan2(vx, vz) } else tgt = Math.atan2(-vx, -vz); tgt = clamp(tgt, -1.35, 1.35) } /* the hips turn first and pull the shoulders and the racket after them */
    const sw = this.swing, turn = sw ? this.sample(Math.min(sw.t + .07, sw.D + .42)).y * .58 : this.side && this.side !== 3 ? this.pose.y * .50 : 0; tgt = tgt * (sw ? .35 : 1) + turn * (1 - this.run * .5);
    this.yaw = damp(this.yaw, tgt, sw ? 20 : 11, dt); this.run = damp(this.run, clamp(sp / 2.6, 0, 1), 12, dt); this.idleT += dt;
    const C = clips.run, W = clips.idle; this.ph = (this.ph + dt * back * (.45 + sp / 4.6) * (this.run > .02 ? 1 : 0) + C.d * 4) % C.d;
    const set = (c, t, w, first) => { const x = (t % c.d) / c.d * (c.f - 1), i = Math.floor(x), f = x - i, j = Math.min(c.f - 1, i + 1); for (const n in c.t) { const a = c.t[n]; if (n === 'Hips.p') { const y = (a[i * 3 + 1] * (1 - f) + a[j * 3 + 1] * f) / 100; if (first) this.hy = y; else this.hy += (y - this.hy) * w; continue } qa.set(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]); qb.set(a[j * 4], a[j * 4 + 1], a[j * 4 + 2], a[j * 4 + 3]); qa.slerp(qb, f).normalize(); first ? b[n].quaternion.copy(qa) : b[n].quaternion.slerp(qa, w) } };
    set(W, this.idleT, 1, true); set(C, this.ph, this.run, false);
    /* swing or ready pose */
    if (this.swing) { const w = this.swing; w.t += dt; this.pose = this.sample(w.t); if (w.t > w.D + .42) { this.swing = null; this.want = POSE.ready; this.side = 0 } } else { const k = 1 - Math.exp(-9 * dt); this.pose = mixP(this.pose, this.want, k) }
    /* load the legs before the ball, push up through it */
    const low = this.stand ? .01 : this.side === 3 && !sw ? .025 /* standing up after a point */ : sw ? clamp((1.0 - sw.k[2][1].h.y) * .5, .03, .26) + .075 * (1 - ease(sw.D * .35, sw.D, sw.t)) + .03 * ease(sw.D + .12, sw.D + .30, sw.t) : this.side === 1 || this.side === -1 ? .135 : .10; this.crouch = damp(this.crouch, low * (1 - this.run * .45), sw ? 15 : 9, dt);
    this.breath = Math.sin(this.idleT * 1.7) * (1 - this.run);
    b.Hips.position.set(0, this.hy, 0); this.root.position.copy(this.pos); if (this.swing?.smash && this.hopH) this.root.position.y += this.hopH * Math.max(0, Math.cos(clamp((this.swing.t - this.swing.D) / .26, -1, 1) * Math.PI / 2));
    this.hopT += dt; let sink = 0; if (this.hopT < .24) this.root.position.y += .055 * Math.sin(this.hopT / .24 * Math.PI); else if (this.hopT < .60) sink = .05 * Math.sin((this.hopT - .24) / .36 * Math.PI);
    this.root.rotation.y = (this.s > 0 ? Math.PI : 0) + this.yaw; this.root.updateMatrixWorld(true);
    /* bent knees and a wide base, with feet kept on the ground */
    const wid = this.stand ? -.055 : .02, legs = ['Left', 'Right'].map(n => { const f = b[n + 'Foot'], p = f.getWorldPosition(V()), q = f.getWorldQuaternion(new T.Quaternion()); const o = V(n === 'Left' ? wid : -wid, 0, n === 'Left' ? wid * .3 : -wid * .3).applyAxisAngle(UP, this.root.rotation.y); return { n, p: p.add(o), q, y: this.root.rotation.y } }); if (!this.stand) this.step(legs, dt);
    /* running with nothing to hit: the hands come apart and pump, each one forward with the opposite leg. Turning to a ball stops it */
    { /* 3 is after a point: running then beats cheering or sulking */ const go = !sw && !this.stand && (this.side === 0 || this.side === 3) ? ease(.55, 1, this.run) : 0; this.pump = damp(this.pump || 0, go, go ? 7 : 12, dt); /* the free arm also swings on the way to a forehand, until the stroke starts */ const lo = !sw && !this.stand && (this.side === 0 || this.side === 1 || this.side === 3) ? ease(.55, 1, this.run) : 0; this.loose = damp(this.loose || 0, lo, lo ? 9 : 12, dt); const f = V(0, 0, 1).applyAxisAngle(UP, this.root.rotation.y), s = clamp(b.LeftLeg.getWorldPosition(V()).sub(b.RightLeg.getWorldPosition(V())).dot(f) / .42, -1, 1); this.arm = damp(this.arm || 0, s, 26, dt) }
    const pump = this.pump, arm = this.arm, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx, by = (r, y, f) => V(rx * r + fx * f, y, rz * r + fz * f), hold = pump < .01 ? this.pose : mixP(this.pose, { h: by(.28, 1.01 + .10 * arm, .14 + .23 * arm), d: by(.34, .34 + .12 * arm, .80).normalize(), n: by(.9, .1, -.3).normalize(), y: this.pose.y }, pump);
    /* weight moves over the feet toward a ball that is far away */
    const goal = this.clear(this.toWorld(hold.h).add(this.chase(dt))), sx = goal.x - this.pos.x, sz = goal.z - this.pos.z, sd = Math.hypot(sx, sz), far = this.swing ? clamp((sd - .40) * .8, 0, .20) / (sd || 1) : 0; this.sway.x = damp(this.sway.x, sx * far, 16, dt); this.sway.z = damp(this.sway.z, sz * far, 16, dt); { const o = this.sway.clone().add(this.shift).applyAxisAngle(UP, -this.root.rotation.y); b.Hips.position.x += o.x * 100; b.Hips.position.z += o.z * 100 }
    b.Hips.position.y -= (this.crouch + sink) * 100; const tw = this.pose.y * (1 - pump) + this.yaw * pump - this.yaw + pump * arm * .24, S = ['Spine', 'Spine1', 'Spine2']; b.Hips.updateMatrixWorld(true);
    for (const l of legs) { const fwd = V(0, 0, 1).applyAxisAngle(UP, l.y); this.ik(b[l.n + 'UpLeg'], b[l.n + 'Leg'], b[l.n + 'Foot'], l.p, fwd, V(0, -1, 0), V(1, 0, 0)); const f = b[l.n + 'Foot']; f.parent.getWorldQuaternion(qa); f.quaternion.copy(qa.invert().multiply(l.q)) }
    /* torso turns to the pose, leans over the ball, and leans into starts and stops */
    { const k = dt > 0 ? 1 / dt : 0, ax = clamp((this.vel.x - this.was.x) * k, -30, 30), az = clamp((this.vel.z - this.was.z) * k, -30, 30); this.was.copy(this.vel); this.lean.x = damp(this.lean.x, ax * .005 + this.vel.x * .012, 9, dt); this.lean.z = damp(this.lean.z, az * .005 + this.vel.z * .012, 9, dt) }
    const tip = V(this.lean.z + this.sway.z * .5, 0, -this.lean.x - this.sway.x * .5), ta = tip.length(), qt = new T.Quaternion(); if (ta > 1e-4) qt.setFromAxisAngle(tip.multiplyScalar(1 / ta), Math.min(ta, .30) / 3);
    { let to = 0; if (sw) { const t = sw.t, D = sw.D; to = sw.smash ? .26 * (1 - ease(D * .5, D, t)) - .30 * ease(D * .5, D, t) * (1 - ease(D + .08, D + .3, t)) : this.side * (.20 * ease(0, D * .5, t) * (1 - ease(D * .6, D + .10, t)) - .09 * ease(D, D + .16, t)) } else if (this.side === 2) to = .24; this.roll = damp(this.roll, to, 20, dt); const f = V(0, 0, 1).applyAxisAngle(UP, this.root.rotation.y + tw * .6); qt.premultiply(new T.Quaternion().setFromAxisAngle(f, this.roll / 3)) }
    for (const n of S) { const o = b[n]; o.parent.getWorldQuaternion(qa); qb.setFromAxisAngle(UP, clamp(tw, -2.1, 2.1) / 3); const side = V(1, 0, 0).applyAxisAngle(UP, this.root.rotation.y + tw); qc.setFromAxisAngle(side, .045 + this.crouch * .35 + pump * .05 - (n === 'Spine2' ? this.breath * .014 : 0)); const w = qa.clone().multiply(o.quaternion); w.premultiply(qb).premultiply(qc).premultiply(qt); o.quaternion.copy(qa.invert().multiply(w)); o.updateMatrixWorld(true) }
    /* eyes stay on the ball */
    if (this.look) { /* and hold where it was struck for a moment */ if (!this.eye) this.eye = this.look.clone(); if (!(sw && sw.t > sw.D - .01 && sw.t < sw.D + .13)) this.eye.lerp(this.look, 1 - Math.exp(-22 * dt)); const h = b.Head, p = h.getWorldPosition(V()), d = this.eye.clone().sub(p).normalize(); h.parent.getWorldQuaternion(qa); const cur = V(0, 0, 1).applyQuaternion(qa); qb.setFromUnitVectors(cur, d); const ang = 2 * Math.acos(clamp(Math.abs(qb.w), 0, 1)); if (ang > 1.0) qb.slerp(new T.Quaternion(), 1 - 1.0 / ang); h.quaternion.copy(qa.clone().invert().multiply(qb.multiply(qa))) }
    this.root.updateMatrixWorld(true);
    /* right hand closes around the handle, and the racket goes where the palm really is. If the wrist cannot turn that far, the racket turns less */
    const D = this.dirW(hold.d), H = this.soft('R', goal, dt, 13), two = this.side < 0 || (!this.side && !this.swing && pump < .12), rest = this.stand; const hp = this.grasp('Right', H, D, rest ? this.dirW(V(.55, -.3, 1).applyAxisAngle(UP, this.pose.y)) : null, 1, dt); D.copy(this.grip); this.curl('Right', 1);
    const N = this.dirW(hold.n); N.addScaledVector(D, -N.dot(D)).normalize(); const X = V().crossVectors(D, N); this.racket.quaternion.setFromRotationMatrix(m4.makeBasis(X, D, N)); this.racket.position.copy(hp).addScaledVector(D, .02); this.sweet.copy(hp).addScaledVector(D, .46);
    /* left hand: above the right one for backhands and while waiting, balancing on forehands */
    let lt; if (this.side === 2 || (this.swing?.smash && this.swing.t < this.swing.D * .7)) lt = this.reach(V(.03, .62, -.24)); /* the tossing arm reaches up, nearly straight */ else if (this.side === 3) lt = this.stand ? this.toWorld(V(-.275, .79, -.07)) : this.want === POSE.cheer ? this.tuck(.07, -.10, .30) /* a fist pump */ : this.reach(V(-.07, -.58, -.07)); else { const f = this.swing ? clamp((this.swing.t - this.swing.D * .3) / .25, 0, 1) : 0; lt = this.toWorld(V(.02, 1.24, -.50)).lerp(this.tuck(.07, -.24, .28), f) } if (this.loose > .01) lt.lerp(this.free(by, arm, clamp(pump / this.loose, 0, 1)), this.loose);
    this.lf = this.lf || lt.clone(); { /* the free hand travels with its shoulder, or it trails behind and the arm folds up */ const a = b.LeftArm.getWorldPosition(V()), d = a.clone().sub(this.sh || a); if (d.length() < .5) this.lf.add(d); else this.lf.copy(lt); this.sh = a } if (two && this.hold > .98) this.lf.copy(this.lh || lt); else this.lf.lerp(lt, 1 - Math.exp(-(12 + 22 * this.loose) * dt)); this.hold = clamp(this.hold + (two ? dt / .12 : -dt / .16), 0, 1); const g = this.hold * this.hold * (3 - 2 * this.hold), grip = hp.clone().addScaledVector(D, .098), aim = this.soft('L', this.clear(this.lf.clone().lerp(grip, g), g), dt, 13);
    this.lh = this.grasp('Left', aim, D, rest ? this.dirW(V(-.55, -.3, 1).applyAxisAngle(UP, this.pose.y)) : null, g, dt); this.curl('Left', Math.max(.30 + .70 * g, this.fist = damp(this.fist || 0, this.side === 3 && this.want === POSE.cheer ? 1 : 0, 9, dt)));
    /* blinking, and hair that swings */
    this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 3.4; this.u.uBlink.value = this.blink < .14 ? Math.sin(this.blink / .14 * Math.PI) : 0;
    if (this.tails && dt > 0) { const p = b.Head.getWorldPosition(V()), v = this.headAt ? p.clone().sub(this.headAt).divideScalar(dt) : V(); this.headAt = p; v.applyQuaternion(b.Head.getWorldQuaternion(qa).invert()); const w = this.swish, h = Math.min(dt, .03), f = (i, to) => { w[i + 2] += ((to - w[i]) * 130 - w[i + 2] * 11) * h; w[i] = clamp(w[i] + w[i + 2] * h, -.9, .9) }; f(0, clamp(v.z * .10 - v.y * .10, -.15, .7)); f(1, clamp(v.x * -.12, -.6, .6)); for (const t of this.tails) t.rotation.set(w[0], 0, w[1]) }
    if (dt > 0) this.extras(dt) }
  /* things you win that move: a propeller, drops of sweat, shoes that light up when a foot lands, and a cape */
  extras(dt) {
    const b = this.b, v = Math.hypot(this.vel.x, this.vel.z); this.clock = (this.clock || 0) + dt; if (this.whirl) this.whirl.rotation.y += dt * (2 + v * 7);
    if (this.drops) for (const d of this.drops) { const t = (this.clock * .55 + d.userData.ph) % 1, k = t < .25 ? t * 4 : t > .85 ? (1 - t) / .15 : 1; d.position.set(...d.userData.path(ease(.2, 1, t))); d.scale.set(.0078 * k, .0115 * k, .0078 * k) }
    if (this.u.uKick.value === 2) { const s = this.u.uStep.value; ['Left', 'Right'].forEach((n, i) => { const y = b[n + 'Foot'].getWorldPosition(V()).y - this.pos.y, k = i ? 'y' : 'x', down = this.stand ? (this.clock * .8 + i * .5) % 1 < .5 : y < .125 * this.k; this.was2 = this.was2 || [true, true]; if (down && !this.was2[i]) s[k] = 1; this.was2[i] = down || (!this.stand && y < .15 * this.k && this.was2[i]); s[k] *= Math.exp(-dt * 4.5) }) }
    if (this.cape) this.drape(dt)
  }
  /* The cape is a chain of links sewn to the shoulders. Each link eases toward hanging straight down, trailing behind when you move, and follows the link above it a little late.
     Then the chain is laid over the back and legs, so it can never pass through them or build up a wild swing */
  drape(dt) {
    const LIFT = .026, c = this.cape, b = this.b, N = c.links.length, seg = c.fall / (N - 1) * this.k; this.root.updateMatrixWorld(true); const top = c.hang.localToWorld(V()), axis = (n, v) => v.applyQuaternion(b[n].getWorldQuaternion(qa)), sides = [axis('Spine2', V(1, 0, 0))];
    const S = c.back.map(o => ({ p: b[o.n].localToWorld(o.at.clone()), n: axis(o.n, V(0, 0, -1)), x: axis(o.n, V(1, 0, 0)) })), behind = axis('Hips', V(0, 0, -1)).setY(0).normalize(), legs = ['Left', 'Right'].map(n => [b[n + 'UpLeg'].getWorldPosition(V()), b[n + 'Leg'].getWorldPosition(V())]), pad = (c.back[c.back.length - 1].d + .016) * this.k, sp = V(), sn = V(), d = V();
    if (!c.top) { c.top = top.clone(); c.go = V(); c.d = c.links.map(() => V(0, -1, 0)); c.w = c.links.map(() => V()) } /* moving more than this in one frame is being put somewhere else */ const v = top.clone().sub(c.top).divideScalar(dt); if (v.length() > 14) v.copy(c.go); c.top.copy(top); c.go.lerp(v, 1 - Math.exp(-12 * dt)); const T0 = V(0, -1, 0).addScaledVector(c.go.clone().setY(0).clampLength(0, 7), -.085).normalize();
    const n = Math.ceil(dt * 90), h = dt / n; for (let s = 0; s < n; s++) for (let i = 1; i < N; i++) { d.copy(T0); if (i > 1) d.lerp(c.d[i - 1], .7); c.w[i].addScaledVector(d.sub(c.d[i]), 170 * h).multiplyScalar(Math.exp(-17 * h)); c.d[i].addScaledVector(c.w[i], h).normalize() }
    /* an arm swung behind the back lifts the cloth instead of coming through it. c.up is how far, for each link */
    const arms = ['Left', 'Right'].flatMap(n => { const e = b[n + 'ForeArm'].getWorldPosition(V()), w = b[n + 'Hand'].getWorldPosition(V()); return [e, e.clone().lerp(w, .5), w] }), lift = i => { let m = 0; const y = top.y - seg * i; for (const a of arms) { let j = 0; while (j < S.length - 2 && a.y < S[j + 1].p.y) j++; d.subVectors(a, S[j].p); const out = d.dot(S[j].n) + .05, side = 1 - ease(.16, .34, Math.abs(d.dot(S[j].x))), near = 1 - ease(.10, .34, Math.abs(a.y - y)); m = Math.max(m, clamp(out, 0, .30) * side * near) } return m };
    c.up = c.up || c.links.map(() => 0); for (let i = 1; i < N; i++) c.up[i] = damp(c.up[i], lift(i), 30, dt);
    const P = [top]; for (let i = 1; i < N; i++) { const q = P[i - 1], p = q.clone().addScaledVector(c.d[i], seg); P.push(p); for (let r = 0; r < 3; r++) {
      /* outside the clothes at this height */
      let j = 0; while (j < S.length - 2 && p.y < S[j + 1].p.y) j++; const A = S[j], Z = S[j + 1], u = clamp((A.p.y - p.y) / Math.max(.01, A.p.y - Z.p.y), 0, 1); sp.lerpVectors(A.p, Z.p, u); sn.copy(A.n).lerp(Z.n, u).normalize(); sides[i] = A.x.clone().lerp(Z.x, u).normalize(); const gap = d.subVectors(p, sp).dot(sn); if (gap < LIFT + c.up[i]) p.addScaledVector(sn, LIFT + c.up[i] - gap);
      /* never far to one side */
      const across = d.subVectors(p, sp).dot(sides[i]), most = .02 + .15 * i / (N - 1); if (Math.abs(across) > most) p.addScaledVector(sides[i], Math.sign(across) * most - across);
      for (const [H, K] of legs) { const t = (H.y - p.y) / Math.max(.05, H.y - K.y); if (t < 0) continue; sp.lerpVectors(H, K, Math.min(1, t)); const g = d.subVectors(p, sp).dot(behind), need = pad * ease(-.1, .25, t); if (g < need) p.addScaledVector(behind, need - g) }
      p.sub(q).setLength(seg).add(q) } }
    c.hang.getWorldQuaternion(qc).invert(); const X = V(), Y = V(), Z = V();
    c.links.forEach((o, i) => { c.hang.worldToLocal(o.position.copy(P[i])); if (!i) { o.quaternion.identity(); return } Y.subVectors(P[i - 1], P[Math.min(N - 1, i + 1)]).normalize(); X.copy(sides[i]).addScaledVector(Y, -sides[i].dot(Y)).normalize(); Z.crossVectors(X, Y); o.quaternion.setFromRotationMatrix(m4.makeBasis(X, Y, Z)).premultiply(qc) })
  }
  /* Footwork. While standing or hitting, each foot stays planted on the court until the body needs it somewhere else, then it takes a real step.
     Running blends back to the motion-captured legs. fx, fz are in the player's own space: x to the right, -z toward the net */
  step(legs, dt) {
    const sw = this.swing, w = ease(.30, .75, this.run), s = this.side, hit = s === 1 || s === -1, g = s === -1 ? -1 : 1, t = sw ? sw.t : 0, D = sw ? sw.D : 1, air = Math.max(0, this.root.position.y), base = this.s > 0 ? Math.PI : 0; const want = {};
    for (const n of ['Left', 'Right']) { const q = n === 'Right' ? 1 : -1, lead = q !== g; let x = q * .23, z = q * .015, y = -q * .22, heel = 0;
      if (hit || sw?.smash || s === 2) { if (lead) { const go = sw ? 1 : 0; x = -g * (go ? .10 : .13); z = go ? -.33 : -.10; y = -g * (go ? .38 : .75); if (sw && t > D + .24) { x = -g * .20; z = -.18; y = -g * .2 } } else { x = g * .25; z = .17; y = -g * 1.0; if (sw) { heel = .75 * ease(D * .55, D + .10, t); if (t > D + .13) { x = g * .24; z = -.08; y = -g * .15; heel = .25 } } } }
      want[n] = { x, z, y, heel, lead } }
    for (const l of legs) { const f = this.feet[l.n], o = want[l.n], to = this.toWorld(V(o.x, 0, o.z)), ty = base + o.y, h = l.p.y - air; if (!f.p || f.p.distanceTo(this.pos) > 1.6) { f.p = l.p.clone().setY(0); f.y = l.y; f.t = 1; f.h = 0 }
      else if (w > .3) { /* running: follow the running legs, so stopping starts from where the foot really is */ const k = 1 - Math.exp(-9 * dt); f.p.x += (l.p.x - f.p.x) * k; f.p.z += (l.p.z - f.p.z) * k; f.y += (l.y - f.y) * k; f.t = 1; f.h = damp(f.h, 0, 24, dt) }
      else { /* steps are quick in a stroke, and otherwise one foot at a time */ const other = this.feet[l.n === 'Left' ? 'Right' : 'Left'], off = Math.hypot(to.x - f.p.x, to.z - f.p.z), far = off > (sw ? .07 : .12) || Math.abs(f.y - ty) > .45; if (f.t >= 1 && far && (sw || other.t > .8 || off > .45)) { f.t = 0; f.from = f.p.clone(); f.y0 = f.y; f.d = sw ? clamp(D * .85, .10, .19) : .20; f.up = .035 + Math.min(.05, off * .14) }
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.d); const k = f.t * f.t * (3 - 2 * f.t); f.p.lerpVectors(f.from, to, k).setY(0); f.y = f.y0 + (ty - f.y0) * k; f.h = Math.sin(f.t * Math.PI) * f.up } else f.h = 0 }
      f.heel = damp(f.heel || 0, o.heel, 16, dt); const pitch = f.heel + f.h * 3, p = f.p.clone(); p.y = h + air + f.h + Math.sin(pitch) * .115; p.add(V(0, 0, Math.sin(pitch) * .03).applyAxisAngle(UP, f.y)); if (air > .03 && sw?.smash && !o.lead) { const k = Math.min(1, air / .22); p.add(this.dirW(V(0, .22 * k, .26 * k))) }
      const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0).applyAxisAngle(UP, f.y), pitch * (1 - w)).multiply(qa.setFromAxisAngle(UP, f.y - l.y)).multiply(l.q); l.q.copy(q.slerp(l.q, w)); l.p.lerpVectors(p, l.p, w); l.y += (f.y - l.y) * .6 * (1 - w) }
    /* the weight starts over the back foot and moves onto the front one */
    const A = legs[0], C = legs[1], back = g > 0 ? C : A, front = g > 0 ? A : C, k = sw ? ease(D * .35, D + .10, t) : hit ? .22 : .5, m = back.p.clone().lerp(front.p, .15 + .72 * k).sub(this.pos).multiplyScalar(.62 * (1 - w)); this.shift.x = damp(this.shift.x, clamp(m.x, -.22, .22), 14, dt); this.shift.z = damp(this.shift.z, clamp(m.z, -.22, .22), 14, dt)
  }
  curl(S, k) { const q = S === 'Right' ? 1 : -1; for (const f of FINGERS) for (let i = 1; i < 4; i++) this.b[S + 'Hand' + f + i].rotation.z = q * k * (i === 1 ? .95 : 1.18); { /* open, the thumb rests beside the palm */ const o = 1 - k; this.b[S + 'HandThumb1'].rotation.set(.85 * k + .62 * o, -q * .28 * o, q * (.05 * k - .08 * o)) } this.b[S + 'HandThumb2'].rotation.set(0, q * .15 * k, -q * .45 * k); this.b[S + 'HandThumb3'].rotation.set(0, q * .2 * k, -q * .55 * k) }
  /* where the free hand is while running, measured from the real shoulder so the elbow always has room to stay low, bent about a right angle.
     With nothing to hit (open 1) it swings from beside the hip to in front of the ribs. On the way to a forehand (open 0) the shoulders are turned, so it hangs in front of the chest and swings less */
  free(by, arm, open) { return this.tuck(.06, -.29 - .05 * arm, .29 - .06 * arm).lerp(this.reach(by(-.01, -.35 - .07 * arm, .10 - .18 * arm)), open) }
  /* places for the free hand, always measured from its own shoulder, or the elbow has nowhere to go but out. tuck: outward, up and forward of a chest that may be turned. reach: in the player's own space */
  tuck(o, y, f) { const c = this.b.Spine2.getWorldQuaternion(new T.Quaternion()), z = V(0, 0, 1).applyQuaternion(c).setY(0).normalize(), x = V(1, 0, 0).applyQuaternion(c).setY(0).normalize(); return z.multiplyScalar(f).addScaledVector(x, o).setY(y).multiplyScalar(this.k).add(this.b.LeftArm.getWorldPosition(V())) }
  reach(v) { return this.dirW(v).multiplyScalar(this.k).add(this.b.LeftArm.getWorldPosition(V())) }
  /* if the body is not quite where the stroke expected it to be, the hand makes up the difference */
  chase(dt) { const w = this.swing, o = this.off_ || (this.off_ = V()), to = V(); if (w && this.at && w.t < w.D) { const left = w.D - w.t; to.set(this.at.x - this.pos.x - this.vel.x * left * .8, 0, this.at.z - this.pos.z - this.vel.z * left * .8).multiplyScalar(ease(w.D * .2, w.D * .9, w.t)); if (to.length() > .40) to.setLength(.40); o.copy(to) } else o.multiplyScalar(Math.exp(-9 * dt)); return o }
  /* hands go around the body, never through it */
  clear(p, g = 0) { const x = p.x - this.pos.x - this.sway.x, z = p.z - this.pos.z - this.sway.z, d = Math.hypot(x, z), m = (this.stand ? 0 : .30 - .06 * g) * (1 - ease(1.45, 1.75, p.y)); if (d < m) { const k = d > .02 ? m / d : 0; p.x += k ? x * (k - 1) : 0; p.z += k ? z * (k - 1) : -m * this.s } return p }
  /* a hand has a top speed */
  soft(k, p, dt, most) { const o = this.hands || (this.hands = {}), at = p.clone().sub(this.pos); if (!o[k] || this.stand || o[k].distanceTo(at) > 1.6) o[k] = at; else { const d = at.sub(o[k]), l = d.length(), m = most * dt; if (l > m) d.multiplyScalar(m / l); o[k].add(d) } return o[k].clone().add(this.pos) }
  /* Which way the elbow points, for a hand in direction d from the shoulder. Both are in the chest's own space: x outward, y up, z forward.
     Down, out and a little back at rest. Forward for a hand across the body, down for a hand behind it, and out for a hand overhead */
  elbow(d) { const p = V(.45, -.65, -.60).lerp(V(.30, -1, .10), ease(.05, .75, -d.z)).lerp(V(.60, -.72, .40), ease(-.05, .70, -d.x)).lerp(V(.95, -.20, .05), ease(.35, .9, d.y)); p.addScaledVector(d, -p.dot(d)); if (p.lengthSq() < 1e-3) p.set(1, 0, 0).addScaledVector(d, -d.x); return p.normalize() }
  /* put the palm on point P of a handle running along D. Returns where the palm ended up, and leaves the handle's real direction in this.grip.
     pole: a fixed way for the elbow to point, or null to work it out. g: 1 grips, 0 leaves the hand relaxed */
  grasp(S, P, D, pole, g = 1, dt = 0) {
    const q = S === 'Right' ? 1 : -1, b = this.b, up = b[S + 'Arm'], mid = b[S + 'ForeArm'], end = b[S + 'Hand'], sh = b[S + 'Shoulder'], mem = (this.arms || (this.arms = {}))[S] || (this.arms[S] = { el: null, tw: 0 });
    /* the shoulder blade lifts as the arm goes up, about a third of the way with it, as real ones do */
    { const a = up.getWorldPosition(V()), o = sh.getWorldPosition(V()), e = Math.asin(clamp(P.clone().sub(a).normalize().y, -1, 1)), k = .62 * ease(-.35, 1.25, e), s = a.sub(o).normalize(), x = V().crossVectors(s, UP); if (k > .001 && x.lengthSq() > 1e-4) { sh.parent.getWorldQuaternion(qa); const w = qa.clone().multiply(sh.quaternion).premultiply(qb.setFromAxisAngle(x.normalize(), k)); sh.quaternion.copy(qa.invert().multiply(w)); sh.updateMatrixWorld(true) } }
    /* the shoulder blade slides forward when the ball is a long reach away */
    { const a = up.getWorldPosition(V()), o = sh.getWorldPosition(V()), d = P.clone().sub(a), need = clamp((d.length() - .42) / .22, 0, 1), s = a.sub(o).normalize(); qb.setFromUnitVectors(s, d.normalize()); const ang = 2 * Math.acos(clamp(Math.abs(qb.w), 0, 1)), lim = .62 * need; if (ang > 1e-3 && lim > 0) { qc.identity().slerp(qb, Math.min(1, lim / ang)); sh.parent.getWorldQuaternion(qa); const w = qa.clone().multiply(sh.quaternion).premultiply(qc); sh.quaternion.copy(qa.invert().multiply(w)); sh.updateMatrixWorld(true) } }
    const palm = V(), A = up.getWorldPosition(V()), cq = b.Spine2.getWorldQuaternion(new T.Quaternion()), ci = cq.clone().invert(), own = v => { v.applyQuaternion(ci); v.x *= -q; return v }, back = v => { v.x *= -q; return v.applyQuaternion(cq) };
    /* a hand cannot go far behind its own shoulder, or far past the other one */
    if (!pole) { const v = own(P.clone().sub(A)), far = q > 0 ? -.34 : -.08; if (v.z < far) v.z = far + (v.z - far) * .15; if (v.x < -.42) v.x = -.42 + (v.x + .42) * .3; P = back(v).add(A) }
    const W = P.clone(); W.addScaledVector(A.clone().sub(P).normalize(), .07);
    /* the hand's turn on a forearm fw: L is the whole turn, a the part that is forearm twist (0 is a relaxed, thumb-up hand) */
    const turn = fw => { const fd = V(-q, 0, 0).applyQuaternion(fw), c = clamp(fd.dot(D), -1, 1), f = fd.clone().addScaledVector(D, -c); if (f.lengthSq() < .003) f.set(0, -1, 0).addScaledVector(D, D.y); f.normalize();
      /* the handle runs across the palm at a slant, so the wrist never has to bend a full right angle */
      const t = clamp(Math.asin(c), -.25, .62), F = f.clone().multiplyScalar(Math.cos(t)).addScaledVector(D, Math.sin(t)), z = D.clone().multiplyScalar(Math.cos(t)).addScaledVector(f, -Math.sin(t)), x = F.clone().multiplyScalar(-q), y = V().crossVectors(z, x), L = fw.clone().invert().multiply(new T.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, z))); if (g < 1) { if (L.w < 0) L.set(-L.x, -L.y, -L.z, -L.w); L.slerp(new T.Quaternion(), 1 - g) } let a = 2 * Math.atan2(L.x, L.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return { L, a, t } };
    /* try elbow positions around the natural one, and take the one that leaves the forearm least twisted and the elbow clear of the ribs */
    if (!pole) { const l1 = mid.position.length() * .01 * this.k, l2 = end.position.length() * .01 * this.k, d = W.clone().sub(A), len = clamp(d.length(), this.shut(l1, l2), (l1 + l2) * .995), rib = own(A.clone().sub(b.Spine2.getWorldPosition(V()))); d.normalize();
      const e0 = back(this.elbow(own(d.clone()))), h1 = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h2 = Math.sqrt(Math.max(0, l1 * l1 - h1 * h1)), r0 = basis(V(-q, 0, 0), V(0, q, 0), new T.Quaternion()).invert(); let best = 1e9, pick = e0;
      for (let i = -4; i <= 4; i++) { const p = e0.clone().applyAxisAngle(d, i * .26), E = d.clone().multiplyScalar(h1).addScaledVector(p, h2), F = d.clone().multiplyScalar(len).sub(E).normalize(), n = V().crossVectors(p, d).normalize(), fw = basis(F, n, new T.Quaternion()).multiply(r0), over = Math.max(0, Math.abs(turn(fw).a) - .9) / .45, u = own(E.clone()).normalize(), e = own(E).add(rib), out = u.y < .6 ? this.spin(u, own(F.clone())) : 0, sp = Math.max(0, out - 1.5, -1.2 - out) / .4, bk = Math.max(0, -.45 - u.z) / .2, in_ = Math.max(0, .23 - Math.hypot(e.x, e.z)) / .08; const c = over * over + (i * .26 / .8) ** 2 + in_ * in_ + sp * sp + bk * bk; if (c < best) { best = c; pick = p } }
      const to = own(pick.clone()); if (!mem.el || !dt) mem.el = to; else mem.el.lerp(to, 1 - Math.exp(-22 * dt)).normalize(); pole = back(mem.el.clone()) } else mem.el = null;
    let tw = null; const free = !!pole && !mem.el; /* the standing pose is set by hand and needs no limits */
    for (let k = 0; k < 4; k++) {
      this.ik(up, mid, end, W, pole, V(-q, 0, 0), V(0, q, 0)); const { L, a, t } = turn(mid.getWorldQuaternion(new T.Quaternion()));
      /* real limits: the forearm turns about 80 degrees each way, and the wrist bends about 50. It also takes time to turn */
      if (free) tw = mem.tw = a; else if (tw === null) { const to = clamp(a, -1.4, 1.4), m = 16 * dt; tw = dt ? mem.tw + clamp(to - mem.tw, -m, m) : to; mem.tw = tw }
      const bend = roll(new T.Quaternion(), -a).multiply(L); if (bend.w < 0) bend.set(-bend.x, -bend.y, -bend.z, -bend.w); const ba = 2 * Math.acos(clamp(bend.w, -1, 1)); if (!free && ba > .9) bend.slerp(new T.Quaternion(), 1 - .9 / ba);
      /* the forearm takes most of the twist, as real ones do */
      mid.quaternion.multiply(roll(qc, tw * .6)); end.quaternion.copy(roll(qc, tw * .4)).multiply(bend); mid.updateMatrixWorld(true);
      const hq = end.getWorldQuaternion(new T.Quaternion()); this.grip = V(0, 0, 1).applyQuaternion(hq).multiplyScalar(Math.cos(t)).addScaledVector(V(-q, 0, 0).applyQuaternion(hq), Math.sin(t)).normalize();
      palm.copy(end.getWorldPosition(V())).addScaledVector(V(-q, 0, 0).applyQuaternion(hq), .084).addScaledVector(V(0, -1, 0).applyQuaternion(hq), .032); if (k < 3) W.add(P).sub(palm)
    } return palm
  }
  /* how far the upper arm is rolled in its socket, for an upper arm u and forearm f in chest space. 0 has the forearm pointing forward, + is outward */
  spin(u, f) { const w = qa.setFromUnitVectors(V(0, -1, 0), u), a = V(0, 0, 1).applyQuaternion(w), g = f.addScaledVector(u, -f.dot(u)); if (g.lengthSq() < .02) return 0; g.normalize(); return Math.sign(-V().crossVectors(a, g).dot(u)) * a.angleTo(g) }
  /* the shortest shoulder-to-wrist distance: an elbow closes to about 138 degrees */
  shut(a, b) { return Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(.73)) }
  /* two-bone reach. dir0 / n0 describe the limb in its rest pose */
  ik(up, mid, end, target, pole, dir0, n0) {
    const A = up.getWorldPosition(V()), l1 = mid.position.length() * .01 * this.k, l2 = end.position.length() * .01 * this.k, d = target.clone().sub(A); let L = d.length(); const max = (l1 + l2) * .995; if (L > max) L = max; const min = up.name.endsWith('Arm') ? this.shut(l1, l2) : .08; if (L < min) L = min; d.normalize(); const p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-4) p.set(0, 1, 0).addScaledVector(d, -d.y); p.normalize();
    const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), E = d.clone().multiplyScalar(a).addScaledVector(p, h), F = d.clone().multiplyScalar(L).sub(E).normalize(), n = V().crossVectors(p, d).normalize(); E.normalize(); const r0 = basis(dir0, n0, new T.Quaternion()).invert();
    basis(E, n, qb).multiply(r0); up.parent.getWorldQuaternion(qa).invert(); up.quaternion.copy(qa.multiply(qb)); const top = this.b[up.name + 'Top']; if (top) { const hang = qc.setFromAxisAngle(V(0, 0, 1), -Math.sign(dir0.x) * LEAN), way = dir0.clone().applyQuaternion(hang); top.quaternion.setFromUnitVectors(way, dir0.clone().applyQuaternion(up.quaternion)).multiply(hang); /* and it lags a little behind a raised arm, which spreads the bend over the whole shoulder */ const lag = .30 * ease(.9, 2.1, top.quaternion.angleTo(hang)); if (lag > .001) top.quaternion.slerp(hang, lag); top.updateMatrixWorld(true) } const wu = qb.clone(); basis(F, n, qb).multiply(r0); mid.quaternion.copy(wu.invert().multiply(qb)); up.updateMatrixWorld(true)
  }
}
