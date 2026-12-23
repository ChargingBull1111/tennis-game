// Blue school courts.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';
import { box, cyl, bar, merge, M4, canvas } from '../court.js';
const LOGO = null;
export default async K => {
  const { rnd, std, put, add } = K;
  K.sky({ top: [.10, .33, .74], low: [.60, .78, .94], clouds: .8 }); K.surface({ inside: [.022, .095, .36], outside: [.05, .19, .47] }); K.grass('#4c6a2e'); K.net({ post: '#16263f' }); K.fence({ screen: '#10284f', frame: '#20252c' }); K.benches(); K.bag(); K.chair();
  K.lamps([[-10.6, -11], [10.6, -11], [-10.6, 9], [10.6, 9]]);
  /* the logo goes where courts usually carry one: behind each baseline and on the windscreens */
  let art = null, ratio = 1; if (LOGO) { art = await new T.TextureLoader().loadAsync(new URL(LOGO, import.meta.url).href); art.colorSpace = T.SRGBColorSpace; art.anisotropy = 8; ratio = art.image.width / art.image.height }
  const name = K.text('HOME OF THE ACES'), tennis = K.text('TENNIS'), mark = (h, at, rot) => art ? K.decal(art, h * ratio, h, at, rot) : K.decal(name, h * 5.12, h, at, rot), flat = [-Math.PI / 2, 0, 0];
  mark(art ? 2.6 : 1.7, [0, .006, -15.6], flat); mark(art ? 2.2 : 1.5, [0, .006, 15.4], flat);
  if (art) { K.decal(name, 6.1, 1.2, [-5.4, 1.12, -19.55], [0, 0, 0]); K.decal(tennis, 6.1, 1.2, [5.4, 1.12, -19.55], [0, 0, 0]); mark(1.7, [0, 1.12, -19.55], [0, 0, 0]) } else { K.decal(name, 6.6, 1.29, [-4.6, 1.12, -19.55], [0, 0, 0]); K.decal(tennis, 6.6, 1.29, [4.6, 1.12, -19.55], [0, 0, 0]) }
  for (const s of [-1, 1]) for (const z of [-11, 9]) mark(art ? 1.7 : 1.25, [s * 9.70, 1.12, z], [0, -s * Math.PI / 2, 0]);
  /* school building behind the far fence */
  const brick = K.facade({ wall: '#a9714f', trim: '#e9e3d5', cols: 9, rows: 2, chance: .25 }), side = brick.clone(); side.wrapS = T.RepeatWrapping; side.repeat.set(2, 1);
  K.block(-15, -48, 44, 9, 12, side, '#6a6660'); K.block(23, -46, 26, 12.5, 16, K.facade({ wall: '#b98262', trim: '#e9e3d5', cols: 4, rows: 2 }), '#6a6660');
  put(merge([box(9, .5, 3.4, -4, 4.2, -40.6), ...[-7.8, -5.3, -2.7, -.2].map(x => cyl(.2, 4, x, 2, -39.4))]), std({ color: '#e9e3d5' })); put(new T.BoxGeometry(6.4, 3.4, .2).translate(-4, 1.7, -41.95), std({ color: '#22303b', roughness: .15, metalness: .4 }));
  /* flag pole, waving */
  put(merge([cyl(.06, 9, 6.6, 4.5, -36), { g: new T.SphereGeometry(.11, 12, 8), m: M4(6.6, 9.05, -36) }]), std({ color: '#cfd3d6', metalness: .7, roughness: .35 }));
  { const tx = canvas(380, 200, (c, w, h) => { for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#fff' : '#b22234'; c.fillRect(0, i * h / 13, w, h / 13 + 1) } c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, w * .4, h * 7 / 13); c.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let q = 0; q < (r % 2 ? 5 : 6); q++) { c.beginPath(); c.arc(w * .4 * (q * 2 + (r % 2 ? 2 : 1)) / 12, h * 7 / 13 * (r + 1) / 10, 3.2, 0, 7); c.fill() } }), g = new T.PlaneGeometry(3, 1.58, 18, 4).translate(1.5, 0, 0), f = put(g, std({ map: tx, side: 2 })), p = g.attributes.position; f.position.set(6.66, 8.1, -36); K.ticks.push((dt, t) => { for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.4 - t * 4.2) * .16 * x / 1.5) } p.needsUpdate = true }) }
  /* bleachers along the left side, and a scoreboard */
  { const seats = [], legs = []; for (let i = 0; i < 5; i++) { seats.push(box(.32, .05, 11, -11.6 - i * .75, .75 + i * .42, -3), box(.4, .04, 11, -11.95 - i * .75, .42 + i * .42, -3)); for (const z of [-8, -4.6, -1.4, 2]) legs.push(bar([-11.6 - i * .75, 0, z], [-11.6 - i * .75, .74 + i * .42, z], .05)) } put(merge(seats), std({ color: '#c3c8cc', metalness: .6, roughness: .35 })); put(merge(legs), std({ color: '#4a5156', metalness: .5 })) }
  { put(merge([box(5, 2.3, .25, 12.6, 5.0, -21.5, 0, -.35), cyl(.1, 4.4, 10.9, 2.2, -21.0), cyl(.1, 4.4, 14.3, 2.2, -22.1)]), std({ color: '#0e2346', roughness: .5 })); const t = canvas(512, 230, (c, w, h) => { c.fillStyle = '#0e2346'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '700 44px "Barlow Semi Condensed",sans-serif'; c.textAlign = 'center'; c.fillText('HOME', 130, 62); c.fillText('GUEST', 382, 62); c.fillStyle = '#ffc93a'; c.font = '800 118px "Barlow Semi Condensed",sans-serif'; c.fillText('4', 130, 180); c.fillText('2', 382, 180) }); const m = put(new T.PlaneGeometry(4.8, 2.15), new T.MeshBasicMaterial({ map: t }), false, false); m.position.set(12.555, 5, -21.36); m.rotation.y = -.35 }
  /* a school bus in the lot, and cardinals on the fence */
  { const b = add(new T.Group()), m = (g, c, o = {}) => { const q = new T.Mesh(g, std({ color: c, roughness: .4, ...o })); q.castShadow = true; b.add(q) }; m(merge([box(8.4, 2.1, 2.4, 0, 1.75, 0), box(1.7, 1.2, 2.2, -5, 1.3, 0)]), '#f0ae1c'); m(merge([box(7.6, .7, 2.44, .2, 2.2, 0), box(.06, .8, 2.0, -4.22, 2.25, 0)]), '#1a2229', { roughness: .1 }); m(merge([box(8.4, .08, 2.46, 0, 1.55, 0), box(8.4, .08, 2.46, 0, 1.1, 0)]), '#1b1b1b'); m(merge([-4.9, 2.6].flatMap(x => [-1, 1].map(s => ({ g: new T.CylinderGeometry(.5, .5, .3, 18), m: M4(x, .5, s * 1.08, Math.PI / 2) })))), '#151515'); b.position.set(-19, 0, -31); b.rotation.y = .12 }
  K.car('#7a8793', 15, -31, 1.57); K.car('#b33a2e', 21, -31.4, 1.6);
  const birds = [[-3.1, -19.64], [-2.55, -19.64], [6.7, -19.64]].map(([x, z]) => { const b = K.bird('#c8202a', x, 3.55, z, 1.9, true); b.rotation.y = Math.PI; return b }); K.ticks.push((dt, t) => birds.forEach((b, i) => { b.head.rotation.y = Math.sin(t * .8 + i * 2) > .2 ? .8 * Math.sin(t * .5 + i) : -.4; b.position.y = 3.78 + Math.max(0, Math.sin(t * 1.3 + i * 2.1) - .93) * 2.4 }));
  K.trees(() => { const s = []; for (let i = 0; i < 9; i++) if (i !== 4 && i !== 5) s.push([-26 + i * 6.3 + rnd() * 2, -26.5 - rnd() * 2]); for (let i = 0; i < 6; i++) { s.push([-21 - rnd() * 4, -16 + i * 6 + rnd() * 2]); s.push([15 + rnd() * 4, -14 + i * 6 + rnd() * 2]) } return s }); K.hills([[210, 18, 7, '#86a0b6', 2]])
};
