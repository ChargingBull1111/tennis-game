// Shared by every location: court surface, net, sky, sun, fences, trees and props. Each location is a file in places/.
// Units are metres; +z is your end.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';
export const L = { half: 11.885, single: 4.115, double: 5.485, service: 6.4 };
export const netH = x => .914 + .156 * Math.min(1, Math.abs(x) / 6.4);
export const SUN = new T.Vector3(-.66, .66, .34).normalize();

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

export function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t }
export function merge(list) { // [{geometry, matrix?}] -> one indexed-free geometry
  const P = [], N = [], U = [];
  for (const { g, m } of list) { const q = (g.index ? g.toNonIndexed() : g.clone()); if (m) q.applyMatrix4(m); P.push(q.attributes.position.array); N.push(q.attributes.normal.array); U.push(q.attributes.uv.array) }
  const cat = a => { const o = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(cat(P), 3)); g.setAttribute('normal', new T.BufferAttribute(cat(N), 3)); g.setAttribute('uv', new T.BufferAttribute(cat(U), 2)); return g
}
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
export const box = (w, h, d, ...m) => ({ g: new T.BoxGeometry(w, h, d), m: M4(...m) });
export const cyl = (r, h, ...m) => ({ g: new T.CylinderGeometry(r, r, h, 12), m: M4(...m) });

/* a straight bar between two points, so legs, rungs and braces always meet */
export const bar = (a, b, w, d = w) => { const p = new T.Vector3(...a), q = new T.Vector3(...b), dir = q.clone().sub(p), len = dir.length(); return { g: new T.BoxGeometry(w, len, d), m: new T.Matrix4().compose(p.add(q).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()), new T.Vector3(1, 1, 1)) } };

/* more solids for merge(): a cone, a ball, a flat slab lying down (points are x, z), an upright plate (points are x, y), and a limb that swells and tapers along a curve */
export const cone = (r, h, x, y, z, n = 14, ...m) => ({ g: new T.ConeGeometry(r, h, n), m: M4(x, y, z, ...m) });
export const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, n = 16) => ({ g: new T.SphereGeometry(r, n, Math.round(n * .7)), m: M4(x, y, z, 0, 0, 0, sx, sy, sz) });
const shape = p => new T.Shape(p.map(q => new T.Vector2(...q)));
export const slab = (p, h, ...m) => ({ g: new T.ExtrudeGeometry(shape(p), { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2), m: M4(...(m.length ? m : [0, 0, 0])) });
export const plate = (p, d, ...m) => ({ g: new T.ExtrudeGeometry(shape(p), { depth: d, bevelEnabled: false }), m: M4(...(m.length ? m : [0, 0, 0])) });
export const limb = (pts, rad, n = 24, sides = 10, ...m) => { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, n, 1, sides), p = g.attributes.position, q = new T.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); const u = i / n * (rad.length - 1), a = Math.min(rad.length - 2, Math.floor(u)), f = u - a, k = f * f * (3 - 2 * f), w = rad[a] + (rad[a + 1] - rad[a]) * k; for (let j = 0; j <= sides; j++) { const o = i * (sides + 1) + j; p.setXYZ(o, q.x + (p.getX(o) - q.x) * w, q.y + (p.getY(o) - q.y) * w, q.z + (p.getZ(o) - q.z) * w) } } return { g, m: M4(...(m.length ? m : [0, 0, 0])) } };
/* many colors in one mesh: { '#rrggbb': [parts], ... } -> one geometry with vertex colors */
export const paint = list => { const e = Object.entries(list).filter(([, a]) => a.length), gs = e.map(([, a]) => merge(a)), n = gs.reduce((s, g) => s + g.attributes.position.count, 0), c = new Float32Array(n * 3), k = new T.Color(); let o = 0; gs.forEach((g, i) => { k.set(e[i][0]); for (let j = 0; j < g.attributes.position.count; j++, o += 3) { c[o] = k.r; c[o + 1] = k.g; c[o + 2] = k.b } }); const g = merge(gs.map(g => ({ g }))); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g };

/* everything a location is built from. It all goes in one group, so leaving a location can free it */
export function makeKit(scene, renderer, uTime) {
  const g = new T.Group(), look = { env: null, power: 1, fog: null }; let envRT; const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4242), V3 = c => ({ value: Array.isArray(c) ? new T.Vector3(...c) : new T.Color(c) });
  const std = o => new T.MeshStandardMaterial({ roughness: .8, ...o }), add = (...o) => { g.add(...o); return o[0] };
  const put = (geo, m, cast = true, recv = true) => { const x = new T.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = recv; return add(x) };
  const K = { g, std, add, put, rnd, uTime, scene, ticks: [] };

  K.sky = ({ top = [.13, .32, .68], low = [.62, .76, .90], haze = [.93, .86, .74], under = [.16, .20, .13], clouds = .88, frag = '', dir = SUN, color = '#ffe3bd', power = 4.3, env = .85, bounce = [.16, .22, .27], ring = [.05, .09, .035], fog = ['#b9cbdd', 45, 260] } = {}) => {
  /* sky with soft cumulus */
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: dir }, t: uTime, top: V3(top), low: V3(low), haze: V3(haze), under: V3(under), cloud: { value: clouds } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun,top,low,haze,under;uniform float t,cloud;${NOISE}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);float s=max(dot(v,sun),0.);
    vec3 c=mix(low,top,pow(y,.52));c=mix(c,haze,.42*exp(-y*7.)*(.35+.65*s));
    c+=vec3(1.,.82,.55)*(pow(s,9.)*.16+pow(s,900.)*22.);
    vec2 p=v.xz/(y+.16)*1.25+vec2(t*.004,0.);float n=fbm(p),e=fbm(p+sun.xz*.16);float m=smoothstep(.50,.74,n)*smoothstep(.02,.16,y);
    vec3 cl=mix(vec3(1.05,1.0,.95),vec3(.60,.66,.76),clamp((e-.42)*2.1,0.,1.));c=mix(c,cl,m*cloud);
    ${frag}
    if(v.y<0.)c=mix(c,under,min(1.,-v.y*14.));
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const sky = new T.Mesh(new T.SphereGeometry(260, 32, 20), skyMat); sky.frustumCulled = false; add(sky);

  /* reflections and bounce light come from this same sky and court */
  { const e = new T.Scene(), s2 = skyMat.clone(); s2.uniforms.sun.value = dir; s2.fragmentShader = s2.fragmentShader.replace('pow(s,900.)*22.', '0.').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
    e.add(new T.Mesh(new T.SphereGeometry(100, 32, 16), s2)); const f = new T.Mesh(new T.CircleGeometry(60, 32), new T.MeshBasicMaterial({ color: new T.Color(...bounce) })); f.rotation.x = -Math.PI / 2; f.position.y = -1.2; e.add(f);
    const tr = new T.Mesh(new T.CylinderGeometry(40, 40, 11, 32, 1, true), new T.MeshBasicMaterial({ color: new T.Color(...ring), side: 2 })); tr.position.y = 3; e.add(tr);
    const g = new T.PMREMGenerator(renderer); envRT = g.fromScene(e, .02); look.env = envRT.texture; look.power = env; g.dispose(); e.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }) }
  look.fog = fog ? new T.Fog(...fog) : null;

  const sun = new T.DirectionalLight(color, power); sun.position.copy(dir).multiplyScalar(60); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 21, bottom: -21, near: 5, far: 120 }); sun.shadow.bias = -.0002; sun.shadow.normalBias = .02; sun.shadow.radius = 2.2; add(sun, sun.target); K.sun = sun;

  };

  K.surface = ({ inside = [.030, .112, .335], outside = [.040, .150, .085], line = [.80, .80, .76], w = 19.6, d = 39.4, rough = .86, under = '', over = '' } = {}) => {
  /* playing surface: painted acrylic over asphalt, lines drawn exactly to ITF dimensions */
  const court = std({ roughness: rough }); court.envMapIntensity = .8;
  court.onBeforeCompile = s => { s.uniforms.cIn = V3(inside); s.uniforms.cOut = V3(outside); s.uniforms.cLine = V3(line); s.uniforms.uT = uTime;
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;uniform vec3 cIn,cOut,cLine;uniform float uT;\n' + NOISE + `
    float ln(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
    float seg(float v,float a,float b,float e){return smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v));}
    float grit(vec2 p){return vn(p*210.)*.6+vn(p*95.)*.4;}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 P=vW.xz;float fw=max(length(fwidth(P)),.0015);float ax=max(fwidth(P.x),.0015),az=max(fwidth(P.y),.0015);
      vec2 A=abs(P);float in1=(1.-smoothstep(5.485-ax,5.485+ax,A.x))*(1.-smoothstep(11.885-az,11.885+az,A.y));
      vec3 col=mix(cOut,cIn,in1);
      float big=fbm(P*.35+3.),mid=fbm(P*2.3);float fine=mix(grit(P),.5,smoothstep(.004,.03,fw));
      col*=.86+.24*big+.10*(mid-.5);col*=.80+.40*fine;
      float wear=exp(-pow((A.y-12.1)/.75,2.)-pow(P.x/2.6,2.))*(.35+.65*vn(P*3.));col=mix(col,col*1.25+vec3(.022),wear*.65);
      float mk=0.;for(int i=0;i<3;i++){vec2 q=P*(.55+.21*float(i))+float(i)*7.7;vec2 c=floor(q);vec2 o=vec2(h21(c),h21(c+3.3))*.7+.15;mk+=(1.-smoothstep(.02,.045,length((fract(q)-o)*vec2(1.6,1.))))*step(.62,h21(c+9.));}col=mix(col,vec3(.17,.22,.20),clamp(mk,0.,1.)*.22);
      float w=.025;float m=0.;
      m=max(m,ln(A.x-4.115+.025,w,ax)*seg(A.y,-1.,11.885,az));m=max(m,ln(A.x-5.485+.025,w,ax)*seg(A.y,-1.,11.885,az));
      m=max(m,ln(A.y-11.885+.05,.05,az)*seg(A.x,-1.,5.485,ax));m=max(m,ln(A.y-6.4+.025,w,az)*seg(A.x,-1.,4.115,ax));
      m=max(m,ln(P.x,w,ax)*seg(A.y,-1.,6.4,az));m=max(m,ln(P.x,w,ax)*seg(A.y,11.70,11.885,az));
      ${under}
      vec3 white=cLine*(.86+.18*mid)*(.90+.18*fine);col=mix(col,white,m*(.93-.25*wear));
      ${over}
      diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness-.16*big+.10*fine;')
      .replace('#include <normal_fragment_maps>', `float nk=(1.-smoothstep(.003,.02,fw))*.32;float e0=.0035;vec2 gr=vec2(grit(P+vec2(e0,0.))-grit(P-vec2(e0,0.)),grit(P+vec2(0.,e0))-grit(P-vec2(0.,e0)))*nk;normal=normalize(normal+(viewMatrix*vec4(-gr.x,0.,-gr.y,0.)).xyz);`)
  };
  const ground = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), court); ground.receiveShadow = true; add(ground); K.ground = ground;
  court.customProgramCacheKey = () => 'court' + under + over;
  };
  K.grass = (color = '#41592a') => {
  const grass = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), std({ color: color, roughness: 1 })); grass.position.y = -.05; grass.receiveShadow = true; add(grass);
  };

  K.net = ({ mesh: mesh_ = '#15181a', tape = '#e9e8e2', post = '#1d3a2b' } = {}) => {
  /* net */
  { const X = 6.4, n = 64, P = [], U = [], ix = [], bandP = [], bi = []; for (let i = 0; i <= n; i++) { const x = -X + 2 * X * i / n, h = netH(x) - .03; P.push(x, .02, 0, x, h, 0); U.push(x / .0457 / 8, 0, x / .0457 / 8, h / .0457 / 8); if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals();
    const tx = canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.strokeStyle = mesh_; c.lineWidth = 5; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 256); c.moveTo(0, i * 32); c.lineTo(256, i * 32); c.stroke() } }); tx.wrapS = tx.wrapT = T.RepeatWrapping;
    const mesh = put(g, std({ map: tx, transparent: true, side: 2, roughness: 1, depthWrite: false }), false, true); mesh.renderOrder = 2;
    const sh = put(g, new T.MeshBasicMaterial({ map: tx, alphaTest: .25, side: 2, colorWrite: false, depthWrite: false }), true, false); sh.renderOrder = -1;
    const parts = []; for (let i = 0; i < n; i++) { const x0 = -X + 2 * X * i / n, x1 = -X + 2 * X * (i + 1) / n, h0 = netH(x0), h1 = netH(x1); parts.push(box(Math.hypot(x1 - x0, h1 - h0) + .004, .064, .026, (x0 + x1) / 2, (h0 + h1) / 2 - .032, 0, 0, 0, Math.atan2(h1 - h0, x1 - x0))) }
    parts.push(box(.05, .90, .012, 0, .45, 0)); put(merge(parts), std({ color: tape, roughness: .75 }));
    put(merge([cyl(.04, 1.10, -X, .55, 0), cyl(.04, 1.10, X, .55, 0), cyl(.05, .03, -X, 1.11, 0), cyl(.05, .03, X, 1.11, 0)]), std({ color: post, roughness: .4, metalness: .5 })) }
  };

  K.fence = ({ screen = '#123c2a', wire = '#6f7a76', frame = '#2b3a34' } = {}) => {
  /* fence: windscreen below, chain link above */
  { const W = 9.75, D = 19.6, scr = canvas(512, 256, (c, w, h) => { c.fillStyle = screen; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.05)'; c.fillRect(rnd() * w, rnd() * h, 2, 2) } const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++)g.addColorStop(i / 8, i % 2 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.05)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5) });
    scr.wrapS = T.RepeatWrapping; const link = canvas(128, 128, c => { c.strokeStyle = wire; c.lineWidth = 5; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 128, 128); c.moveTo(i * 32 + 128 - 128, 128); c.lineTo(i * 32 + 128, 0); c.stroke() } }); link.wrapS = link.wrapT = T.RepeatWrapping;
    const walls = [[2 * W, 0, -D, 0], [2 * D, -W, 0, Math.PI / 2], [2 * D, W, 0, -Math.PI / 2]];
    for (const [len, x, z, r] of walls) { const a = scr.clone(); a.repeat.set(len / 3, 1); const m = put(new T.PlaneGeometry(len, 2.1), std({ map: a, side: 2, roughness: .95 })); m.position.set(x, 1.1, z); m.rotation.y = r;
      const b = link.clone(); b.repeat.set(len / .26, 1.3 / .26); const k = put(new T.PlaneGeometry(len, 1.35), std({ map: b, transparent: true, side: 2, metalness: .3, roughness: .5, depthWrite: false }), false, false); k.position.set(x, 2.83, z); k.rotation.y = r }
    const posts = []; for (let i = 0; i <= 6; i++)posts.push(cyl(.035, 3.55, -W + i * W / 3, 1.77, -D - .04)); for (let i = 0; i <= 13; i++)for (const s of [-1, 1]) posts.push(cyl(.035, 3.55, s * (W + .04), 1.77, -D + i * D / 6.5));
    posts.push({ g: new T.CylinderGeometry(.028, .028, 2 * W, 8), m: M4(0, 3.53, -D - .04, 0, 0, Math.PI / 2) }); for (const s of [-1, 1]) posts.push({ g: new T.CylinderGeometry(.028, .028, 2 * D, 8), m: M4(s * (W + .04), 3.53, 0, Math.PI / 2) }); put(merge(posts), std({ color: frame, roughness: .45, metalness: .6 })) }
  };

  /* court furniture */
  const wood = std({ color: '#a4774a', roughness: .7 }), dark = std({ color: '#23302b', roughness: .5, metalness: .4 }), wt = std({ color: '#e7e8e4', roughness: .6 });
  K.benches = (zs = [-3, 3.4]) => {
    const bench = z => { const w = [], back = y => -8.86 - .16 * y; for (let i = 0; i < 4; i++)w.push(box(.09, .035, 1.9, -8.75 + i * .11, .46, z)); for (let i = 0; i < 3; i++) { const y = .60 + i * .13; w.push(box(.03, .09, 1.9, back(y) + .033, y, z, 0, 0, .16)) } put(merge(w), wood);
      put(merge([-.75, .75].flatMap(k => [box(.56, .04, .05, -8.66, .425, z + k), bar([-8.42, 0, z + k], [-8.42, .44, z + k], .04, .05), bar([back(0), 0, z + k], [back(.92), .92, z + k], .04, .05)])), dark) }; for (const z of zs) bench(z);
  };
  K.bag = () => {
    /* sports bag and water bottles */
    { const bx = -8.60, bz = 3.0, r = .15, y = .4775 + r, strap = []; put(merge([{ g: new T.CapsuleGeometry(r, .46, 6, 18), m: M4(bx, y, bz, Math.PI / 2) }]), std({ color: '#b8361f', roughness: .75 }));
      for (const k of [-.15, .15]) strap.push({ g: new T.TorusGeometry(r + .006, .009, 6, 28), m: M4(bx, y, bz + k, 0, 0, 0, 1, 1, 2.4) }); for (const s of [-1, 1]) strap.push({ g: new T.TorusGeometry(.15, .011, 6, 18, Math.PI), m: M4(bx + s * .045, y + r - .02, bz, 0, Math.PI / 2, 0, 1, .55, 1) }); strap.push(box(.012, .008, .44, bx, y + r, bz)); put(merge(strap), std({ color: '#1d1f22', roughness: .8 }));
      const bt = [[-8.55, 3.75], [-8.62, 3.95]]; put(merge(bt.flatMap(([x, z]) => [cyl(.036, .20, x, .58, z), { g: new T.CylinderGeometry(.016, .036, .035, 12), m: M4(x, .697, z) }])), std({ color: '#7fc4e8', roughness: .15, transparent: true, opacity: .8 })); put(merge(bt.map(([x, z]) => cyl(.018, .025, x, .727, z))), wt) }
  };
  K.chair = () => {
    /* umpire's chair: legs spread at the floor and meet the seat, rungs run leg to leg */
    { const X0 = 7.75, top = 1.84, leg = (a, b, y) => { const u = y / top; return [X0 + a * (.42 - .18 * u), y, b * (.44 - .17 * u)] }, c = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) c.push(bar(leg(a, b, 0), leg(a, b, top), .05));
      for (let i = 1; i < 6; i++)c.push(bar(leg(-1, -1, i * .3), leg(-1, 1, i * .3), .045, .035)); for (const y of [.45, 1.2]) { c.push(bar(leg(1, -1, y), leg(1, 1, y), .035)); for (const b of [-1, 1]) c.push(bar(leg(-1, b, y), leg(1, b, y), .035)) } put(merge(c), wt);
      const seat = [box(.56, .05, .62, X0, top + .02, 0), box(.05, .56, .62, X0 + .27, top + .32, 0, 0, 0, -.08), box(.26, .035, .56, X0 - .36, 1.40, 0)]; for (const s of [-1, 1]) seat.push(box(.5, .04, .06, X0 + .02, top + .28, s * .29), box(.04, .26, .05, X0 - .2, top + .14, s * .29), bar([X0 - .24, 1.40, s * .24], [X0 - .24, top, s * .24], .035)); put(merge(seat), std({ color: '#184f38', roughness: .6 })) }
  };
  K.lamps = (at = [[-10.6, -10], [10.6, -10], [-10.6, 8], [10.6, 8]]) => {
    for (const [x, z] of at) { put(merge([cyl(.09, 9, x, 4.5, z), box(1.5, .06, .06, x - Math.sign(x) * .5, 9, z), box(.5, .16, .75, x - Math.sign(x) * 1.2, 9, z), box(.5, .16, .75, x - Math.sign(x) * .3, 9, z)]), std({ color: '#5a6664', roughness: .4, metalness: .7 })) }
  };

  K.trees = where => {
  /* trees: leaf cards lit as if each crown were one rounded volume */
  { const leaf = canvas(512, 512, (c, w) => { c.clearRect(0, 0, w, w); for (let i = 0; i < 230; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 205, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, l = 15 + rnd() * 17; c.save(); c.translate(x, y); c.rotate(rnd() * 6.283); const g = 88 + rnd() * 75; c.fillStyle = `rgb(${g * .72 | 0},${g * .95 | 0},${g * .40 | 0})`; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -l * .62, l, 0); c.quadraticCurveTo(0, l * .62, -l, 0); c.fill(); c.strokeStyle = 'rgba(30,50,12,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); c.restore() } });
    const lm = new T.MeshStandardMaterial({ map: leaf, alphaTest: .42, side: 2, roughness: .85, envMapIntensity: 1.15 });
    lm.onBeforeCompile = s => { s.uniforms.uT = uTime; s.vertexShader = 'uniform float uT;varying vec3 vN2;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph=instanceMatrix[3][0]*1.7+instanceMatrix[3][2];transformed.xz+=.035*position.y*.25*vec2(sin(uT*1.1+ph+position.y),cos(uT*.9+ph+position.x*2.));`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\nnormal=normalize(vNormal);`) };
    /* Leaf cards are the slowest thing in a leafy location, because dozens overlap in every pixel. So cards buried deep inside another
       part of the crown are left out, and only SHADE of the rest cast shadows. They are shuffled evenly, so the first part is a fair sample */
    const SHADE = .35, crown = (seed, lobes) => { const cards = [], a = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
      for (const [cx, cy, cz, r, n] of lobes) for (let i = 0; i < n; i++) { const u = rnd() * 2 - 1, th = rnd() * 6.283, k = Math.sqrt(1 - u * u), rr = r * (.62 + .42 * rnd()); a.set(k * Math.cos(th), u * .86, k * Math.sin(th)); const nn = a.clone().normalize(); const c = a.multiplyScalar(rr).add(v.set(cx, cy, cz)); e.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3); q.setFromEuler(e); const s = .52 + rnd() * .38, card = [[], [], []], [P, N, U] = card;
        if (!lobes.some(l => (l[0] !== cx || l[1] !== cy) && Math.hypot(c.x - l[0], (c.y - l[1]) / .86, c.z - l[2]) < l[3] * .75)) cards.push(card);
        const on = c.clone().sub(new T.Vector3(0, 4.6, 0)).normalize().multiplyScalar(.6).add(nn).normalize(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * s, y * s, 0).applyQuaternion(q).add(c); P.push(v.x, v.y, v.z); N.push(on.x, on.y, on.z); U.push((x + 1) / 2, (y + 1) / 2) } }
      const even = cards.map((c, i) => [i * .618034 % 1, c]).sort((a, b) => a[0] - b[0]), all = k => even.flatMap(([, c]) => c[k]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(all(0), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(all(1), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(all(2), 2)); g.userData.shade = Math.floor(cards.length * SHADE) * 6; return g };
    const kinds = [crown(1, [[0, 5.2, 0, 2.1, 190], [1.5, 4.3, .3, 1.5, 110], [-1.4, 4.5, -.4, 1.6, 120], [.2, 6.7, .2, 1.4, 90], [.3, 4.1, 1.4, 1.3, 80]]), crown(2, [[0, 4.3, 0, 1.9, 170], [.2, 6.2, 0, 1.7, 140], [0, 7.8, .1, 1.2, 80], [1.1, 3.6, -.9, 1.2, 70], [-1.2, 3.7, .7, 1.2, 70]])];
    const trunk = merge([{ g: new T.CylinderGeometry(.13, .24, 4.4, 9), m: M4(0, 2.1, 0) }, { g: new T.CylinderGeometry(.05, .1, 2.4, 6), m: M4(.6, 4, .1, 0, 0, -.65) }, { g: new T.CylinderGeometry(.05, .1, 2.4, 6), m: M4(-.6, 4, -.1, .1, 0, .65) }]);
    const spots = where();
    const col = new T.Color(); for (let k = 0; k < 2; k++) { const s = spots.filter((_, i) => i % 2 === k), im = new T.InstancedMesh(kinds[k], lm, s.length), it = new T.InstancedMesh(trunk, std({ color: '#4b3b2c', roughness: 1 }), s.length);
      s.forEach(([x, z], i) => { const sc = .92 + rnd() * .5, m = M4(x, 0, z, 0, rnd() * 6.28, 0, sc, sc * (.92 + rnd() * .22), sc); im.setMatrixAt(i, m); it.setMatrixAt(i, m); im.setColorAt(i, col.setHSL(.24 + rnd() * .05, .35, .62 + rnd() * .22)) }); im.castShadow = it.castShadow = im.receiveShadow = true; im.onBeforeShadow = () => im.geometry.setDrawRange(0, im.geometry.userData.shade); im.onAfterShadow = () => im.geometry.setDrawRange(0, Infinity); im.frustumCulled = it.frustumCulled = false; add(im, it) } }
  };
  K.hills = list => {
    /* far woodland and hills */
    const hill = (r, base, amp, c, s) => { const P = [], ix = [], n = 220; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI * 1.3 - Math.PI * .15, h = base + amp * (Math.sin(a * 5 + s) * .5 + Math.sin(a * 11 + s * 2) * .25 + Math.sin(a * 47 + s) * .08 + rnd() * .06); P.push(Math.cos(a) * r, -1, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r); if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); add(new T.Mesh(g, new T.MeshBasicMaterial({ color: c, side: 2, fog: false }))) };
    for (const h of list) hill(...h)
  };

  /* flat art on the ground or a wall, and big painted lettering */
  K.decal = (map, w, h, at, rot = [-Math.PI / 2, 0, 0], o = {}) => { const m = put(new T.PlaneGeometry(w, h), std({ map, transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...o }), false, true); m.position.set(...at); m.rotation.set(...rot); return m };
  K.text = (t, color = '#ffffff', font = '800 150px "Barlow Semi Condensed","Arial Narrow",sans-serif', w = 1024, h = 200) => canvas(w, h, c => { c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(t, w / 2, h / 2 + 8, w - 30) });
  /* a building front: rows of windows, a few of them lit */
  K.facade = ({ wall = '#8a4f3c', glass = '#26323c', lit = '#ffdf9a', chance = .12, cols = 6, rows = 5, trim = '#d8d0c0', brick = true } = {}) => canvas(512, 512, (c, w, h) => { c.fillStyle = wall; c.fillRect(0, 0, w, h); if (brick) for (let y = 0; y < h; y += 8) for (let x = (y / 8 % 2) * 10; x < w; x += 20) { c.fillStyle = `rgba(${rnd() > .5 ? '255,235,215' : '0,0,0'},${rnd() * .10})`; c.fillRect(x, y, 19, 7) } const a = w / cols, b = h / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = i * a + a * .24, y = j * b + b * .2, q = a * .52, r = b * .58; c.fillStyle = trim; c.fillRect(x - 4, y - 4, q + 8, r + 10); c.fillStyle = rnd() < chance ? lit : glass; c.fillRect(x, y, q, r); c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(x, y, q, r * .35); c.fillStyle = trim; c.fillRect(x + q / 2 - 1.5, y, 3, r); c.fillRect(x, y + r / 2 - 1.5, q, 3) } });
  K.block = (x, z, w, h, d, map, roof = '#4a4743', o = {}) => { const side = std({ map, roughness: .9, ...o }), top = std({ color: roof, roughness: 1 }); return add(Object.assign(new T.Mesh(new T.BoxGeometry(w, h, d), [side, side, top, top, side, side]), { castShadow: true, receiveShadow: true })).position.set(x, h / 2, z) };
  /* a parked or moving car, about 15 feet long, nose toward -z */
  K.car = (color, x, z, ry = 0) => { const c = new T.Group(), mesh = (g, m) => { const q = new T.Mesh(g, m); q.castShadow = true; q.receiveShadow = true; c.add(q) }, w = []; mesh(merge([box(1.76, .56, 4.4, 0, .62, 0), box(1.66, .10, 4.2, 0, .93, 0)]), std({ color, roughness: .3, metalness: .4 })); mesh(merge([box(1.5, .5, 2.1, 0, 1.2, .25)]), std({ color: '#141a20', roughness: .1, metalness: .5 })); mesh(merge([box(1.44, .06, 1.8, 0, 1.47, .25)]), std({ color, roughness: .3, metalness: .4 })); for (const a of [-1, 1]) for (const b of [-1.35, 1.4]) w.push({ g: new T.CylinderGeometry(.34, .34, .22, 16), m: M4(a * .80, .34, b, 0, 0, Math.PI / 2) }); mesh(merge(w), std({ color: '#17181a', roughness: .9 })); mesh(merge([box(.34, .14, .04, -.6, .72, -2.2), box(.34, .14, .04, .6, .72, -2.2)]), new T.MeshBasicMaterial({ color: '#fff6d8' })); mesh(merge([box(.34, .12, .04, -.6, .72, 2.2), box(.34, .12, .04, .6, .72, 2.2)]), new T.MeshBasicMaterial({ color: '#c01c18' })); c.position.set(x, 0, z); c.rotation.y = ry; return add(c) };
  /* a small perched or pecking bird, and a flock that circles overhead */
  K.bird = (color, x, y, z, s = 1, crest = false) => { const c = new T.Group(), m = std({ color, roughness: .9 }), q = (g, mm = m) => { const o = new T.Mesh(g, mm); o.castShadow = true; c.add(o); return o }; q(new T.SphereGeometry(.07, 14, 10)).scale.set(.85, .9, 1.35); const h = new T.Group(); h.position.set(0, .085, -.07); c.add(h); const hd = new T.Mesh(new T.SphereGeometry(.042, 12, 9), m), bk = new T.Mesh(new T.ConeGeometry(.013, .045, 7).rotateX(-Math.PI / 2), std({ color: '#e8902a' })); bk.position.z = -.055; h.add(hd, bk); if (crest) { const k = new T.Mesh(new T.ConeGeometry(.02, .07, 8), m); k.position.set(0, .05, .012); k.rotation.x = .5; h.add(k); const f = new T.Mesh(new T.SphereGeometry(.026, 10, 8), std({ color: '#17120f' })); f.position.set(0, -.006, -.026); h.add(f) } for (const e of [-1, 1]) { const i = new T.Mesh(new T.SphereGeometry(.007, 6, 5), std({ color: '#0a0a0a', roughness: .2 })); i.position.set(e * .03, .012, -.026); h.add(i) } const t = q(new T.BoxGeometry(.05, .012, .13)); t.position.set(0, .0, .13); t.rotation.x = -.2; c.add(new T.Mesh(merge([cyl(.004, .07, -.02, -.085, 0), cyl(.004, .07, .02, -.085, 0)]), std({ color: '#7a5a3a' }))); c.position.set(x, y + .12 * s, z); c.scale.setScalar(s); c.head = h; return add(c) };
  K.flock = (n, color, { r = 26, y = 15, z = -14, size = 1, speed = .22 } = {}) => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.16, 0, 0, .14, -.55, .02, .06, 0, 0, -.16, .55, .02, .06, 0, 0, .14], 3)); const im = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color, side: 2, fog: false }), n); im.frustumCulled = false; const s = Array.from({ length: n }, () => [rnd() * 6.28, r * (.6 + rnd() * .6), y + rnd() * 6, .8 + rnd() * .4]), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), k = new T.Vector3(); K.ticks.push((dt, t) => { s.forEach(([a, rr, h, v], i) => { const g = a + t * speed * v; p.set(Math.cos(g) * rr, h + Math.sin(t * .7 + a) * .8, z + Math.sin(g) * rr * .6); e.set(0, -g + Math.PI, Math.sin(t * 9 * v + a) * .35 + .15); q.setFromEuler(e); k.set(size, size * (1 + 6 * Math.sin(t * 9 * v + a)), size); im.setMatrixAt(i, m.compose(p, q, k)) }); im.instanceMatrix.needsUpdate = true }); return add(im) };
  K.paint = (list, o = {}, cast = true) => put(paint(list), std({ vertexColors: true, ...o }), cast);
  K.glow = (color, o = {}) => new T.MeshBasicMaterial({ color, ...o });
  K.group = (...o) => { const c = add(new T.Group()); c.add(...o); return c };
  /* rolling ground from a height function, always flat under the court. Returns the function, so things can stand on it. frag may change diffuseColor or add to glow, using vW */
  K.land = (h, { color = '#888', frag = '', near = 60, far = 150, n = 200, y0 = -.06, edge = 3, o = {} } = {}) => {
    const at = (x, z) => { const k = Math.min(1, Math.hypot(Math.max(0, Math.abs(x) - 10.6), Math.max(0, Math.abs(z) - 20.6)) / edge); return y0 + (h(x, z) - y0) * k * k * (3 - 2 * k) }, P = [], ix = [], f = u => Math.sign(u) * (Math.abs(u) * near + Math.abs(u) ** 3 * far);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = f(i / n * 2 - 1), z = f(j / n * 2 - 1); P.push(x, at(x, z), z); if (i < n && j < n) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = std({ color, roughness: 1, ...o });
    m.onBeforeCompile = s => { s.uniforms.uT = uTime; s.vertexShader = 'varying vec3 vW,vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vG=normal;'); s.fragmentShader = 'varying vec3 vW,vG;uniform float uT;\n' + NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nvec3 glow=vec3(0.);diffuseColor.rgb*=.72+.38*fbm(vW.xz*.45)+.18*vn(vW.xz*6.);' + frag).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;') }; m.customProgramCacheKey = () => 'land' + frag; const q = put(g, m); q.position.y = -.04; return at };
  /* open water with waves, glints and foam around whatever floats at the middle */
  K.sea = ({ y = -.85, top = [.10, .24, .55], low = [.95, .63, .45], haze = low, deep = [.004, .07, .11], mid = [.01, .22, .25], dir = SUN, glint = [1, .72, .42], foam = [9.9, 19.8], swell = 1, fade = [120, 400] } = {}) => {
    const n = 170, P = [], ix = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const f = u => Math.sign(u) * (Math.abs(u) * 90 + Math.abs(u) ** 4 * 420); P.push(f(i / n * 2 - 1), 0, f(j / n * 2 - 1)); if (i < n && j < n) { const a = j * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix);
    const m = new T.ShaderMaterial({ uniforms: { t: uTime, sun: { value: dir }, top: V3(top), low: V3(low), haze: V3(haze), deep: V3(deep), mid: V3(mid), gl: V3(glint), fm: { value: new T.Vector2(...foam) }, fd: { value: new T.Vector2(...fade) }, sw: { value: swell } }, vertexShader: 'uniform float t,sw;varying vec3 w;void main(){vec3 p=position;float k=sw*(1.-smoothstep(60.,240.,length(p.xz)));p.y+=k*(.20*sin(p.x*.32+t*1.1)+.16*sin(p.z*.41-t*1.3+p.x*.12)+.10*sin((p.x+p.z)*.8+t*1.9));w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec3 w;uniform vec3 sun,top,low,haze,deep,mid,gl;uniform vec2 fm,fd;uniform float t;${NOISE}
      float hgt(vec2 p){return vn(p*.55+vec2(t*.35,t*.2))*.9+vn(p*1.3-vec2(t*.5,t*.1))*.45+vn(p*3.1+vec2(t*.2,-t*.7))*.18;}
      void main(){vec3 v=normalize(cameraPosition-w);float d=length(cameraPosition-w),e=.06+d*.004,b=1.1/(1.+d*.035);float h=hgt(w.xz);vec3 n=normalize(vec3((h-hgt(w.xz+vec2(e,0.)))/e*b,1.6,(h-hgt(w.xz+vec2(0.,e)))/e*b));
      float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 c=mix(mix(deep,mid,smoothstep(.6,1.4,h)),mix(low,top,pow(r.y,.5)),min(1.,f*1.1));c+=gl*(pow(max(dot(r,sun),0.),220.)*7.+pow(max(dot(r,sun),0.),24.)*.22);
      vec2 q=abs(w.xz)-fm;float edge=length(max(q,0.));c=mix(c,mix(vec3(.85,.93,.92),low,.25),smoothstep(1.6,.1,edge+.6*vn(w.xz*2.+t*.6))*.7);c+=.35*low*smoothstep(1.28,1.45,h)*(1.-smoothstep(20.,90.,d));c=mix(c,haze,smoothstep(fd.x,fd.y,d)*.85);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); const s = put(g, m, false, false); s.position.y = y; s.frustumCulled = false; return s };
  /* small drifting things: snow, embers, dust, leaves. They wrap around inside a box */
  K.motes = (n, { size = .12, box: b = [60, 24, 70], at = [0, 12, -10], v = [0, -1, 0], sway = .6, color = '#ffffff', alpha = .9, bright = 1, add: glow = false } = {}) => { const P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = rnd(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? T.AdditiveBlending : T.NormalBlending, uniforms: { t: uTime, b: V3(b), at: V3(at), v: V3(v), c: V3(color), k: { value: new T.Vector4(size, sway, alpha, bright) } }, vertexShader: 'uniform float t;uniform vec3 b,at,v;uniform vec4 k;varying float a;void main(){vec3 q=position;float h=fract(q.x*91.7+q.z*37.1);vec3 u=fract(q+v*t*(.6+.8*h)/b);a=k.z*smoothstep(0.,.12,u.y)*smoothstep(1.,.85,u.y);vec3 p=at+(u-.5)*b;p.xz+=k.y*vec2(sin(t*(.6+h)+h*40.),cos(t*(.5+h)+h*70.));vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(k.x*(.6+.8*h)*900./-e.z,1.,60.);}', fragmentShader: 'uniform vec3 c;uniform vec4 k;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(c*k.w,a*smoothstep(.5,.15,r));\n#include <colorspace_fragment>\n}' }); const o = new T.Points(g, m); o.frustumCulled = false; return add(o) };
  /* fires: each [x, y, z, size] is one licking flame, all in one mesh */
  K.flames = (list, { hot = [1, .85, .35], cool = [1, .22, .03] } = {}) => { const g = merge(list.map(([x, y, z, s]) => { const q = new T.SphereGeometry(1, 14, 14), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const h = (p.getY(i) + 1) / 2, k = .32 * (h < .3 ? 1 : 1 - ((h - .3) / .7) ** 1.3 * .95); p.setXYZ(i, p.getX(i) * k, h, p.getZ(i) * k) } return { g: q, m: M4(x, y, z, 0, x * 3 + z, 0, s) } })), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: uTime, hot: V3(hot), cool: V3(cool) }, vertexShader: 'uniform float t;varying float h;varying vec3 n,e;void main(){h=uv.y;vec3 p=position;float a=p.x*2.+p.z*3.-h*4.;p.xz+=h*h*.14*vec2(sin(t*9.+a),cos(t*7.3+a*1.3));p.y+=h*h*.12*sin(t*11.+a);vec4 q=modelViewMatrix*vec4(p,1.);n=normalize(normalMatrix*normal);e=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 hot,cool;varying float h;varying vec3 n,e;void main(){float f=pow(abs(dot(n,e)),1.6);gl_FragColor=vec4(mix(hot,cool,smoothstep(.15,.9,h+.35*(1.-f)))*1.5,f*(1.-h*.75));\n#include <colorspace_fragment>\n}' }); return put(g, m, false, false) };
  /* people in seats: [x, y, z, turn]. Now and then a few stand and cheer, and a wave goes round */
  K.crowd = (seats, { colors = ['#d94f3d', '#e9e6dc', '#2f5fa8', '#f0c23a', '#3a3f4a', '#6aa36f', '#c98ab0', '#8fb7d8'], wave = true } = {}) => { const skin = ['#f0c8a4', '#d9a577', '#a8714a', '#6f452b', '#4a2d1d'], body = merge([{ g: new T.CylinderGeometry(.185, .145, .42, 6, 1, true), m: M4(0, .33, 0, 0, .5, 0, 1.12, 1, .8) }, { g: new T.CylinderGeometry(.05, .185, .10, 6, 1, true), m: M4(0, .59, 0, 0, .5, 0, 1.12, 1, .8) }]), head = new T.SphereGeometry(.115, 6, 3).translate(0, .73, 0), c = new T.Color(), pick = a => a[Math.floor(rnd() * a.length)], ms = [[body, colors], [head, skin]].map(([g, a]) => { const m = std({ roughness: .9 }); m.onBeforeCompile = s => { s.uniforms.uT = uTime; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 o=instanceMatrix[3].xyz;float h=fract(sin(dot(o.xz,vec2(12.98,78.2)))*43758.5);transformed.y+=.05*abs(sin(uT*(2.+h*2.)+h*50.))*step(.7,h)+.22*step(.93,fract(h*7.+uT*.07))*abs(sin(uT*7.+h*9.))${wave ? '+.45*pow(max(0.,sin(atan(o.z,o.x)-uT*.55)),60.)' : ''};`) }; m.customProgramCacheKey = () => 'crowd' + wave; const im = new T.InstancedMesh(g, m, seats.length); im.frustumCulled = false; add(im); seats.forEach((s, i) => im.setColorAt(i, c.set(pick(a)).multiplyScalar(.75 + rnd() * .35))); return im }); const m = new T.Matrix4(); seats.forEach(([x, y, z, r = 0], i) => { m.copy(M4(x, y, z, 0, r, 0, .92 + rnd() * .2)); for (const q of ms) q.setMatrixAt(i, m) }) };
  /* add to a sky: stars, brighter as f goes up */
  K.stars = (f = 1, n = 170) => `{vec3 q=v*${n}.,i=floor(q);float h=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453);float r=length(fract(q)-.5);c+=${f.toFixed(2)}*step(.985,h)*smoothstep(.42,.0,r)*(.35+1.6*fract(h*571.))*smoothstep(-.02,.1,v.y);}`;
  /* a live scoreboard. draw(c, w, h, s) paints it, and runs again only when the score changes. s comes from boards() in play.js */
  const live = []; K.board = (w, h, draw) => { const t = canvas(w, h, () => { }), b = { t, w, h, draw, was: '' }; live.push(b); return t };
  K.score = s => { const k = JSON.stringify(s); for (const b of live) if (b.was !== k) { b.was = k; const c = b.t.image.getContext('2d'); c.clearRect(0, 0, b.w, b.h); b.draw(c, b.w, b.h, s); b.t.needsUpdate = true } };
  /* the usual layout: two names, two big numbers, and the points under them. In Rally, the count and your best */
  K.tally = (c, w, h, s, { ink = '#ffffff', num = '#ffc93a' } = {}) => { const F = (k, n) => { c.font = `${k} ${Math.round(h * n)}px "Barlow Semi Condensed","Arial Narrow",sans-serif` }, put = (t, x, y, most = .34) => c.fillText(t, w * x, h * y, w * most), [a, b] = s.rally ? [['RALLY', s.n], ['BEST', s.best]] : [0, 1].map(i => [s.names[i].toUpperCase(), s.games[i]]); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; F(700, .19); put(a[0], .25, .15); put(b[0], .75, .15); c.fillStyle = num; F(800, s.rally ? .62 : .48); put(a[1], .25, s.rally ? .62 : .48); put(b[1], .75, s.rally ? .62 : .48); if (s.rally) return; c.fillStyle = ink; F(700, .25); put(s.pts[0], .25, .85); put(s.pts[1], .75, .85); F(600, .10); put('GAMES', .5, .48, .2); if (s.mp) { c.fillStyle = '#ff5a3c'; F(800, .13); const [x, y] = s.mp.toUpperCase().split(' '); put(x, .5, .79, .27); put(y, .5, .92, .27) } else put('POINTS', .5, .85, .2) };
  K.dispose = () => { scene.remove(g); g.traverse(o => { o.geometry?.dispose(); o.dispose?.(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose() } o.shadow?.map?.dispose() }); envRT?.dispose(); if (scene.environment === look.env) scene.environment = null; if (scene.fog === look.fog) scene.fog = null };
  /* nothing reaches the scene until the place is finished and still wanted, so a slow one can never spoil the one on screen */
  K.show = () => { scene.environment = look.env; scene.environmentIntensity = look.power; scene.fog = look.fog; scene.add(g) };
  return K
}

/* every location. Each file is fetched only when picked */
/* lock: has to be won in a tournament */
export const PLACES = { park: { n: 'Park' }, school: { n: 'School' }, street: { n: 'Street' }, moon: { n: 'Moon', lock: true }, ocean: { n: 'Ocean', lock: true }, under: { n: 'Underwater', lock: true }, roof: { n: 'Skyscraper', lock: true }, house: { n: 'Giant House', lock: true }, cave: { n: 'Cave', lock: true }, theme: { n: 'Theme Park', lock: true }, white: { n: 'White House', lock: true }, volcano: { n: 'Volcano', lock: true }, pirate: { n: 'Pirate Ship', lock: true }, stadium: { n: 'Night Stadium', lock: true }, carrier: { n: 'Aircraft Carrier', lock: true }, sky: { n: 'Sky Islands', lock: true }, haunt: { n: 'Haunted Mansion', lock: true }, dino: { n: 'Dinosaur Valley', lock: true }, snow: { n: 'Snowy Peak', lock: true }, west: { n: 'Wild West', lock: true }, candy: { n: 'Candy Land', lock: true } };
export async function loadPlace(id, scene, renderer, uTime, wanted = () => true) { const m = await import(`./places/${id}.js?v=33087f72ac`); if (!wanted()) return null; const K = makeKit(scene, renderer, uTime); K.id = id; K.gravity = 9.81; try { await m.default(K) } catch (e) { K.dispose(); throw e } return K }

/* racket, metres. Grip at origin, tip toward +y, strings face z. look holds a hex color for every part (see GEAR.PARTS) and a dampener type; a plain color makes a simple one */
export function racketMesh(look = {}) {
  const base = typeof look === 'string' ? { sides: look, throat: look } : look, { tip = '#f3f4f0', sides = '#e8472b', low = tip, throat = sides, lines = '#1b2230', mains = '#f4efd8', cross = mains, guard = '#1d2a44', grip = '#1b1c1f', cap = '#16305f', badge = sides, damp = 'none', dampColor = '#dcf02a', dampTrim = '#ffffff' } = base;
  const g = new T.Group(), v = (x, y) => new T.Vector3(x, y, 0), put = (q, m) => { const o = new T.Mesh(q, m); o.castShadow = true; g.add(o); return o }, col = Object.fromEntries(Object.entries({ tip, sides, low, throat, lines }).map(([k, c]) => [k, new T.Color(c)])), paint = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .8, clearcoatRoughness: .15 }), fin = window.GEAR.finish; if ([sides, low, throat].some(c => fin(c) === 'metal')) { paint.metalness = .5; paint.roughness = .22 }
  /* one tube, painted along its length by pick(0 to 1) */
  const tube = (p, n, r, closed, sz, pick, m = paint) => { const q = new T.TubeGeometry(new T.CatmullRomCurve3(p, closed), n, r, 8, closed), c = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= 8; j++) { const k = col[pick(i / n)]; c.push(k.r, k.g, k.b) } q.setAttribute('color', new T.Float32BufferAttribute(c, 3)); put(q, m).scale.z = sz };
  const hoop = []; for (let i = 0; i < 64; i++) { const a = i / 64 * 6.28318; hoop.push(v(Math.sin(a) * .131, .44 + Math.cos(a) * .172)) }
  tube(hoop, 160, .0088, true, 1.6, t => { const d = Math.min(t, 1 - t) * 2; return d < .13 ? 'tip' : d < .15 ? 'lines' : d < .44 ? 'sides' : d < .46 ? 'lines' : 'low' });
  for (const s of [-1, 1]) tube([v(s * .112, .35), v(s * .085, .29), v(s * .045, .215), v(s * .013, .155), v(s * .008, .12)], 48, .0086, false, 1.5, t => t < .34 ? 'low' : t < .38 ? 'lines' : 'throat');
  { const p = []; for (let i = 0; i <= 14; i++) { const a = -1.05 + i / 14 * 2.1; p.push(v(Math.sin(a) * .1375, .44 + Math.cos(a) * .1785)) } put(new T.TubeGeometry(new T.CatmullRomCurve3(p), 30, .0045, 6), new T.MeshStandardMaterial({ color: guard, roughness: .7 })).scale.z = 2.3 }
  /* the grip, long enough for two hands, with the turns of the wrap showing */
  const cane = fin(grip) === 'cane', wrap = canvas(cane ? 64 : 8, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); if (cane) { c.fillStyle = '#d8231c'; for (let i = -1; i < 7; i++) { c.beginPath(); c.moveTo(0, i * h / 6); c.lineTo(w, (i + 1) * h / 6); c.lineTo(w, (i + 1.5) * h / 6); c.lineTo(0, (i + .5) * h / 6); c.fill() } return } for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(0,0,0,.30)'; c.fillRect(0, i * h / 9, w, 3); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, i * h / 9 + 3, w, 6) } });
  put(new T.CylinderGeometry(.0158, .0165, .232, 8).translate(0, .026, 0), new T.MeshStandardMaterial({ color: grip, map: wrap, roughness: .85 }));
  put(new T.CylinderGeometry(.0172, .0195, .016, 8).translate(0, -.094, 0), new T.MeshStandardMaterial({ color: cap, roughness: .45 })); put(new T.CylinderGeometry(.011, .011, .002, 16).translate(0, -.1025, 0), new T.MeshStandardMaterial({ color: badge, roughness: .5 }));
  const tx = canvas(256, 256, c => { c.clearRect(0, 0, 256, 256); c.lineWidth = 3.4; c.strokeStyle = cross; for (let i = 0; i < 16; i++) { const p = 8 + i * 16; c.beginPath(); c.moveTo(0, p); c.lineTo(256, p); c.stroke() } c.strokeStyle = mains; for (let i = 0; i < 16; i++) { const p = 8 + i * 16; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 256); c.stroke() } });
  const d = new T.CircleGeometry(1, 40); d.scale(.127, .168, 1); d.translate(0, .44, 0); const shine = fin(mains) || fin(cross); g.add(new T.Mesh(d, new T.MeshStandardMaterial({ map: tx, transparent: true, side: 2, roughness: .5, depthWrite: false, ...(shine ? { emissiveMap: tx, emissive: '#ffffff', emissiveIntensity: shine === 'glow' ? 1.1 : .25 } : {}) })));
  const sh = new T.Mesh(d, new T.MeshBasicMaterial({ map: tx, alphaTest: .4, side: 2, colorWrite: false, depthWrite: false })); sh.castShadow = true; g.add(sh);
  if (WINS.CHARM[damp]) for (const [q, c] of WINS.charm(T, damp, .0165)) { const m = new T.Mesh(q, new T.MeshStandardMaterial({ color: c, roughness: .6 })); m.position.y = .290; g.add(m) }
  else if (damp !== 'none') { const dm = new T.MeshStandardMaterial({ color: dampColor, roughness: .7 }); let q; if (damp === 'worm') q = new T.CapsuleGeometry(.0045, .085, 4, 8).rotateZ(Math.PI / 2); else if (damp === 'star') { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .008 : .017; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r) } q = new T.ExtrudeGeometry(s, { depth: .008, bevelEnabled: false }).translate(0, 0, -.004) } else { q = new T.CylinderGeometry(.013, .013, .010, 18).rotateX(Math.PI / 2); for (const e of [-1, 1]) { const t = new T.Mesh(new T.TorusGeometry(.0085, .0011, 6, 20), new T.MeshStandardMaterial({ color: dampTrim, roughness: .7 })); t.position.set(0, .290, e * .0052); g.add(t) } } const m = new T.Mesh(q, dm); m.position.y = .290; g.add(m) } return g
}
