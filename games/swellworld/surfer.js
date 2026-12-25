// The rider and board: a skinned body posed procedurally. Feet are pinned to the deck with two-bone IK, everything else blends between poses.
import * as THREE from 'three';
import DATA from './surfer_mesh.js';
import { damp, lerp, clamp } from './util.js';

const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), J = {}; for (const k in DATA.joints) J[k] = V(...DATA.joints[k]);
const mir = (v) => V(-v.x, v.y, v.z);
const REST = { hips: J.hips, spine: J.spine, chest: J.chest, neck: J.neck, head: J.head, uaL: J.shl, faL: J.ell, haL: J.wrl, uaR: mir(J.shl), faR: mir(J.ell), haR: mir(J.wrl), thL: J.hpl, shL: J.knl, ftL: J.anl, thR: mir(J.hpl), shR: mir(J.knl), ftR: mir(J.anl) };

export const RIDERS = [
  { id: 'kai', name: 'Kai', skin: '#9c6240', hair: '#1a120d', shorts: ['#d8412f', '#f4e6c8'], suit: ['#14161b', '#d8412f'] },
  { id: 'sol', name: 'Sol', skin: '#c98f66', hair: '#c79a55', shorts: ['#173a5e', '#f2b33d'], suit: ['#131a24', '#f2b33d'] },
  { id: 'nova', name: 'Nova', skin: '#e0a884', hair: '#7a3520', shorts: ['#0f7f7a', '#f7f3e8'], suit: ['#10181a', '#22b5aa'] },
  { id: 'zuri', name: 'Zuri', skin: '#5c3826', hair: '#120c0a', shorts: ['#f08a24', '#2a1a3c'], suit: ['#17131f', '#f08a24'] }
];
export const BOARDS = [
  { id: 'thruster', name: 'Thruster', blurb: 'Balanced and sharp', L: 1.86, W: .49, nose: .62, tail: .55, rock: .11, turn: 1, speed: 1, air: 1, cols: ['#fbfaf5', '#e2452f', '#16202c'] },
  { id: 'fish', name: 'Twin Fish', blurb: 'Quick and loose, big airs', L: 1.68, W: .53, nose: .72, tail: .72, rock: .075, turn: 1.16, speed: 1.02, air: 1.18, swallow: 1, cols: ['#f6d25a', '#137e86', '#fbf7ea'] },
  { id: 'gun', name: 'Big-Wave Gun', blurb: 'Fast and steady in heavy surf', L: 2.6, W: .47, nose: .34, tail: .36, rock: .14, turn: .82, speed: 1.12, air: .85, cols: ['#e8432f', '#fff4df', '#1a1a1a'] },
  { id: 'log', name: 'Longboard', blurb: 'Smooth, forgiving glide', L: 2.75, W: .57, nose: .86, tail: .62, rock: .085, turn: .74, speed: .95, air: .6, cols: ['#f3e3c2', '#7b3f24', '#d9762b'] }
];

// pose space: -x toward the nose, +x toward the tail, +z the way the chest faces, +y up. R arm leads, L arm trails.
const P = (o) => Object.assign({ h: .70, hx: .02, hz: -.06, pitch: .50, twist: .95, roll: 0, neck: -.2, look: .75, ru: [-.62, -.48, .62], rf: [-.84, .10, .52], lu: [.72, -.50, .42], lf: [.60, .12, .78], tuck: 0 }, o);
export const POSES = {
  trim: P({}),
  pump: P({ h: .82, pitch: .30, ru: [-.7, .1, .5], rf: [-.7, .4, .5], lu: [.7, .1, .35], lf: [.5, .5, .6] }),
  bottom: P({ h: .55, hz: -.20, pitch: .80, twist: 1.0, look: 1.0, ru: [-.55, -.15, .85], rf: [-.62, .25, .72], lu: [.52, -.72, .45], lf: [.25, -.80, .55] }),
  top: P({ h: .62, hz: .05, pitch: .45, twist: -.35, look: .1, ru: [-.5, .35, .75], rf: [-.1, .55, .8], lu: [.92, .30, .1], lf: [.88, .42, .2] }),
  cut: P({ h: .60, hz: .06, pitch: .50, twist: -.65, look: -.35, ru: [-.55, .1, .8], rf: [.05, .15, .98], lu: [.90, .05, -.25], lf: [.85, .30, .05] }),
  barrel: P({ h: .47, hx: .05, hz: -.12, pitch: .80, twist: .75, neck: -.45, look: 1.0, ru: [-.66, -.42, .55], rf: [-.90, .12, .35], lu: [.55, .25, .75], lf: [.45, .30, .84] }),
  stall: P({ h: .60, hx: .14, hz: -.10, pitch: .5, twist: .4, lu: [.62, -.35, .68], lf: [.5, -.35, .78] }),
  air: P({ h: .46, hz: -.10, pitch: .85, twist: .2, look: .7, ru: [-.75, .62, .1], rf: [-.55, .82, .1], lu: [.35, -.72, .55], lf: [.05, -.86, .45] }),
  grab: P({ h: .42, hz: -.05, pitch: 1.0, twist: -.1, look: .6, ru: [-.45, -.70, .5], rf: [-.15, -.85, .4], lu: [.8, .58, .0], lf: [.62, .78, .0] }),
  cheer: P({ h: .84, pitch: .05, twist: .2, neck: .1, look: .3, ru: [-.5, .85, .1], rf: [-.25, .96, .05], lu: [.5, .85, .1], lf: [.25, .96, .05] }),
  fall: P({ h: .70, pitch: .2, twist: .9, look: 0, ru: [-.7, .7, .1], rf: [-.4, .9, .2], lu: [.8, .55, -.2], lf: [.7, .7, .2] })
};

function makeBody(d, rider) {
  const g = new THREE.BufferGeometry(), p16 = dec(d.pos, Int16Array), n8 = dec(d.nor, Int8Array), pos = Float32Array.from(p16, (v) => v / 16000), nor = Float32Array.from(n8, (v) => v / 127);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(dec(d.wi, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec(d.ww, Uint8Array), 4, true)); g.setAttribute('aReg', new THREE.BufferAttribute(Float32Array.from(dec(d.reg, Uint8Array)), 1)); g.setIndex(new THREE.BufferAttribute(dec(d.idx, Uint16Array), 1)); return g;
}
function boardGeo(b) {
  const nl = 56, nw = 14, pos = [], uv = [], idx = [], out = (t) => { const a = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t < .54 ? (.54 - t) / .54 : (t - .54) / .46), t < .54 ? 2.1 + b.tail * 1.6 : 1.7 + b.nose * 1.3)), t < .54 ? .62 - b.tail * .28 : .72 - b.nose * .26); return a * b.W / 2; };
  for (let s = 0; s < 2; s++) for (let i = 0; i <= nl; i++) { const t = .5 - .5 * Math.cos(Math.PI * i / nl), w = out(t), x = (t - .5) * b.L, rk = b.rock * (Math.pow(Math.max(0, (t - .5) * 2), 2.6) + .45 * Math.pow(Math.max(0, (.5 - t) * 2), 2.4));
    for (let j = 0; j <= nw; j++) { const q = -Math.cos(Math.PI * j / nw), th = .031 * Math.pow(Math.max(0, 1 - q * q), .42) * Math.min(1, w / .07); let xx = x; if (b.swallow && t < .12) xx = x + (1 - Math.abs(q)) * .13 * (1 - t / .12); pos.push(xx, rk + (s ? -th * .9 : th), q * w); uv.push(t, s ? .5 + (q * w / b.W + .5) * .5 : (q * w / b.W + .5) * .5); } }
  const row = nw + 1, half = (nl + 1) * row; for (let s = 0; s < 2; s++) for (let i = 0; i < nl; i++) for (let j = 0; j < nw; j++) { const a = s * half + i * row + j, c = a + row; s ? idx.push(a, c, a + 1, a + 1, c, c + 1) : idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function boardTex(b) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), [a, d, e] = b.cols; g.fillStyle = a; g.fillRect(0, 0, 1024, 512);
  for (const y0 of [0, 256]) { g.save(); g.beginPath(); g.rect(0, y0, 1024, 256); g.clip();
    g.fillStyle = d; if (b.id === 'log') { for (const y of [22, 40, 206, 224]) g.fillRect(0, y0 + y, 1024, 10); g.fillStyle = e; g.fillRect(620, y0, 46, 256); g.fillRect(684, y0, 14, 256); } else if (b.id === 'gun') { g.beginPath(); g.moveTo(520, y0); g.lineTo(1024, y0 + 90); g.lineTo(1024, y0 + 166); g.lineTo(520, y0 + 256); g.lineTo(640, y0 + 128); g.fill(); } else { g.beginPath(); g.moveTo(590, y0); g.lineTo(780, y0); g.lineTo(690, y0 + 256); g.lineTo(500, y0 + 256); g.fill(); g.fillStyle = e; g.beginPath(); g.moveTo(800, y0); g.lineTo(830, y0); g.lineTo(740, y0 + 256); g.lineTo(710, y0 + 256); g.fill(); }
    g.fillStyle = 'rgba(60,40,25,.55)'; g.fillRect(0, y0 + 126.5, 1024, 3); g.restore(); }
  g.fillStyle = '#23262b'; g.fillRect(40, 60, 190, 136); g.fillStyle = '#343840'; for (let i = 0; i < 18; i++) for (let j = 0; j < 13; j++) g.fillRect(44 + i * 10.4, 64 + j * 10.2, 6, 6);
  g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 1300; i++) { const x = 260 + Math.random() * 480, y = 30 + Math.random() * 196; g.fillRect(x, y, 2 + Math.random() * 3, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const tq = new THREE.Matrix4(), bx = V(0, 0, 0), by = V(0, 0, 0), bz = V(0, 0, 0);
const basis = (d, p, q) => { bx.copy(d).normalize(); bz.crossVectors(bx, p).normalize(); by.crossVectors(bz, bx); return q.setFromRotationMatrix(tq.makeBasis(bx, by, bz)); };
const rests = {}; const restQ = (k, d, p) => { rests[k] = basis(d, p, new THREE.Quaternion()).invert(); };
restQ('aL', V(1, 0, 0), V(0, 0, 1)); restQ('aR', V(-1, 0, 0), V(0, 0, 1)); restQ('leg', V(0, -1, 0), V(0, 0, 1)); restQ('foot', V(0, 0, 1), V(0, 1, 0));

export class Surfer {
  constructor(scene) {
    this.root = new THREE.Group(); this.board = new THREE.Group(); scene.add(this.root, this.board); this.bones = DATA.bones.map((n) => { const b = new THREE.Bone(); b.name = n; b.position.copy(REST[n]); return b; }); this.B = {}; this.bones.forEach((b) => { this.B[b.name] = b; this.root.add(b); });
    this.skel = new THREE.Skeleton(this.bones, DATA.bones.map((n) => new THREE.Matrix4().makeTranslation(-REST[n].x, -REST[n].y, -REST[n].z)));
    this.u = { cSkin: { value: new THREE.Color() }, cHair: { value: new THREE.Color() }, cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, uSuit: { value: 0 }, uRim: { value: new THREE.Vector3() }, uSunV: { value: new THREE.Vector3() } };
    this.mat = new THREE.MeshPhysicalMaterial({ roughness: .5, clearcoat: .35, clearcoatRoughness: .28, envMapIntensity: 1 });
    this.mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aReg; varying vec3 vRest; varying float vReg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vReg = aReg;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 cSkin, cHair, cA, cB, uRim, uSunV; uniform float uSuit; varying vec3 vRest; varying float vReg; float gSkin;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 r = vRest; float ax = abs(r.x); if (uSuit < .5 && vReg < .5 && r.y > .60 && r.y < .985 && ax < .27) discard; vec3 c = cSkin; gSkin = 1.;
        c *= 1. - .16 * smoothstep(.02, .0, abs(r.x)) * step(.11 - .04, r.z) * step(1.02, r.y) * step(r.y, 1.36);
        c = mix(c, cSkin * vec3(1.05,.72,.68), smoothstep(.011, .004, abs(r.y - 1.578)) * step(ax, .023) * step(.07, r.z) * step(1.5, r.y));
        vec2 e = (vec2(ax - .030, r.y - 1.6395)) * vec2(1., 1.7); if (r.z > .066 && r.y > 1.6 && length(e) < .0135) { c = mix(vec3(.82), vec3(.03), smoothstep(.0068, .0052, length(e))); }
        c = mix(c, cHair, .75 * smoothstep(.0045, .002, abs(r.y - 1.664 - ax * .06)) * step(.014, ax) * step(ax, .05) * step(.06, r.z));
        if (uSuit > .5) { float on = step(r.y, 1.505); if (uSuit > 1.5) on *= step(ax, .40) * step(.70, r.y); else on *= step(ax, .715) * step(.075, r.y);
          vec3 sc = cA; sc = mix(sc, cB, step(abs(r.y - 1.30 + ax * .5), .022) * step(ax, .19)); sc = mix(sc, cB, step(abs(ax - .118 - (1.0 - r.y) * .0), .010) * step(r.y, .95) * step(-.03, r.z) * step(r.z, .03)); sc *= 1. - .35 * smoothstep(.004, .001, abs(abs(r.x) - .135)) * step(1., r.y); c = mix(c, sc, on); gSkin = 1. - on; }
        if (vReg > 1.5) { c = cA; float w = .5 + .5 * sin(r.x * 38. + sin(r.y * 26.) * 1.6 + r.z * 14.); c = mix(c, cB, smoothstep(.80, .84, w) * .9); c = mix(c, cB, step(.965, r.y)); gSkin = 0.; }
        else if (vReg > .5) { c = cHair * (.7 + .6 * fract(sin(floor(r.x * 260.) * 12.98 + floor(r.z * 200.) * 3.1) * 437.5)); gSkin = 0.; }
        diffuseColor.rgb = c;`)
        .replace('#include <opaque_fragment>', `float rm = pow(1. - max(dot(normalize(normal), normalize(vViewPosition)), 0.), 3.); outgoingLight += uRim * rm * (.25 + .75 * max(dot(-normalize(vViewPosition), uSunV), 0.)) * mix(vec3(.35), diffuseColor.rgb + .1, .7) + gSkin * diffuseColor.rgb * vec3(.10, .03, .015) * uRim;
        #include <opaque_fragment>`); };
    this.geo = { shorts: makeBody(DATA.shorts), suit: makeBody(DATA.suit) };
    this.body = new THREE.SkinnedMesh(this.geo.shorts, this.mat); this.body.frustumCulled = false; this.root.add(this.body); this.body.bind(this.skel, new THREE.Matrix4());
    this.bmat = new THREE.MeshPhysicalMaterial({ roughness: .32, clearcoat: 1, clearcoatRoughness: .07, side: THREE.DoubleSide }); this.finMat = new THREE.MeshPhysicalMaterial({ color: 0x20262c, roughness: .3, clearcoat: 1, side: THREE.DoubleSide });
    this.pose = JSON.parse(JSON.stringify(POSES.trim)); this.q = {}; for (const n of DATA.bones) this.q[n] = new THREE.Quaternion(); this.inv = new THREE.Matrix4(); this.sway = 0;
    this.setBoard(BOARDS[0]); this.setRider(RIDERS[0], 'boardies');
  }
  setRider(r, suit) { const u = this.u, col = suit === 'boardies' ? r.shorts : r.suit; u.cSkin.value.set(r.skin); u.cHair.value.set(r.hair); u.cA.value.set(col[0]); u.cB.value.set(col[1]); u.uSuit.value = suit === 'boardies' ? 0 : suit === 'springsuit' ? 2 : 1; this.body.geometry = suit === 'boardies' ? this.geo.shorts : this.geo.suit; }
  setBoard(b) {
    this.bd = b; this.board.clear(); if (this.bmat.map) this.bmat.map.dispose(); this.bmat.map = boardTex(b); this.bmat.needsUpdate = true; this.board.add(new THREE.Mesh(boardGeo(b), this.bmat));
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(-.05, -.07, -.115, -.105); sh.quadraticCurveTo(-.10, -.05, -.105, 0); const fg = new THREE.ExtrudeGeometry(sh, { depth: .006, bevelEnabled: false }); const T = -b.L / 2;
    const fins = b.id === 'log' ? [[.2, 0, 1.6]] : b.swallow ? [[.36, .17, 1.15], [.36, -.17, 1.15]] : [[.20, 0, 1], [.40, .13, 1], [.40, -.13, 1]]; for (const [x, z, s] of fins) { const m = new THREE.Mesh(fg, this.finMat); m.position.set(T + x, b.rock * .45 * Math.pow(1 - 2 * x / b.L, 2.4) - .012, z); m.scale.setScalar(s); m.rotation.x = z * 1.2; this.board.add(m); }
  }
  // f: board direction, n: deck normal, up: body lean direction (unit vectors)
  update(dt, pos, f, n, up, target, k = 9, detach = 0) {
    const p = this.pose, a = 1 - Math.exp(-k * dt); for (const key in p) { if (Array.isArray(p[key])) for (let i = 0; i < 3; i++) p[key][i] = lerp(p[key][i], target[key][i], a); else p[key] = lerp(p[key], target[key], a); }
    this.sway += dt; const w = this.w || (this.w = { r: V(0, 0, 0), X: V(0, 0, 0), Y: V(0, 0, 0), Z: V(0, 0, 0), m: new THREE.Matrix4(), t: V(0, 0, 0), hip: V(0, 0, 0), foot: V(0, 0, 0), d: V(0, 0, 0), pol: V(0, 0, 0), kn: V(0, 0, 0), q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), e: new THREE.Euler(), fd: V(0, 0, 0), fu: V(0, 0, 0) });
    w.r.crossVectors(f, n).normalize(); this.board.position.copy(pos); this.board.quaternion.setFromRotationMatrix(w.m.makeBasis(f, n, w.r)); this.board.updateMatrixWorld(true);
    w.X.copy(f).negate(); w.Y.copy(up); w.Z.crossVectors(w.X, w.Y).normalize(); w.X.crossVectors(w.Y, w.Z).normalize(); this.root.quaternion.setFromRotationMatrix(w.m.makeBasis(w.X, w.Y, w.Z)); this.root.position.copy(pos).addScaledVector(n, .03); this.root.updateMatrix(); this.root.matrixWorld.copy(this.root.matrix); this.inv.copy(this.root.matrixWorld).invert();
    const B = this.B, Q = this.q, br = Math.sin(this.sway * 2.1) * .012, E = (x, y, z, q) => q.setFromEuler(w.e.set(x, y, z, 'YXZ'));
    B.hips.position.set(p.hx, p.h + br, p.hz); E(p.pitch * .45, p.twist * -.35, p.roll, Q.hips);
    const chain = (par, me, x, y, z) => { w.t.copy(REST[me]).sub(REST[par]).applyQuaternion(Q[par]); B[me].position.copy(B[par].position).add(w.t); Q[me].copy(Q[par]).multiply(E(x, y, z, w.q1)); };
    chain('hips', 'spine', p.pitch * .30, p.twist * -.35, 0); chain('spine', 'chest', p.pitch * .25, p.twist * -.45, 0); chain('chest', 'neck', p.neck * .5 - p.pitch * .28, p.look * -.35, 0); chain('neck', 'head', p.neck * .5 - p.pitch * .30, p.look * -.45, 0);
    for (const [s, U, F] of [['R', p.ru, p.rf], ['L', p.lu, p.lf]]) { const sg = Math.sin(this.sway * 1.7 + (s === 'L' ? 2 : 0)) * .035;
      w.t.copy(REST['ua' + s]).sub(REST.chest).applyQuaternion(Q.chest); B['ua' + s].position.copy(B.chest.position).add(w.t);
      w.d.set(U[0], U[1] + sg, U[2]); w.pol.set(0, .25, 1); basis(w.d, w.pol, Q['ua' + s]).multiply(rests['a' + s]); w.t.copy(REST['fa' + s]).sub(REST['ua' + s]).applyQuaternion(Q['ua' + s]); B['fa' + s].position.copy(B['ua' + s].position).add(w.t);
      w.d.set(F[0], F[1] + sg * 1.4, F[2]); basis(w.d, w.pol, Q['fa' + s]).multiply(rests['a' + s]); w.t.copy(REST['ha' + s]).sub(REST['fa' + s]).applyQuaternion(Q['fa' + s]); B['ha' + s].position.copy(B['fa' + s].position).add(w.t); Q['ha' + s].copy(Q['fa' + s]); }
    const L1 = .425, L2 = .405, st = this.bd.L > 2.3 ? .06 : 0;
    for (const [s, fx, ang] of [['R', .27 + st, .38], ['L', -.40 + st * .5, -.08]]) {
      w.t.copy(REST['th' + s]).sub(REST.hips).applyQuaternion(Q.hips); w.hip.copy(B.hips.position).add(w.t); B['th' + s].position.copy(w.hip);
      w.foot.set(fx, .032, -.02).applyMatrix4(this.board.matrixWorld).applyMatrix4(this.inv); w.fd.set(Math.sin(ang), 0, -Math.cos(ang)).transformDirection(this.board.matrixWorld).transformDirection(this.inv); w.fu.set(0, 1, 0).transformDirection(this.board.matrixWorld).transformDirection(this.inv);
      if (detach) { w.foot.lerp(w.t.set(s === 'R' ? -.25 : .3, .1 + .25 * Math.sin(this.sway * 7 + fx * 9), .15), detach); }
      w.foot.addScaledVector(w.fd, -.045).addScaledVector(w.fu, .078); w.d.copy(w.foot).sub(w.hip); let D = w.d.length(); const mx = (L1 + L2) * .995; if (D > mx) { w.foot.copy(w.hip).addScaledVector(w.d, mx / D); D = mx; } w.d.divideScalar(D);
      const ca = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca); w.pol.set(s === 'R' ? -.42 : .10, .15, 1); w.pol.addScaledVector(w.d, -w.pol.dot(w.d)).normalize();
      w.kn.copy(w.hip).addScaledVector(w.d, L1 * ca).addScaledVector(w.pol, L1 * sa); B['sh' + s].position.copy(w.kn); w.t.copy(w.kn).sub(w.hip); basis(w.t, w.pol, Q['th' + s]).multiply(rests.leg); w.t.copy(w.foot).sub(w.kn); basis(w.t, w.pol, Q['sh' + s]).multiply(rests.leg);
      B['ft' + s].position.copy(w.foot); basis(w.fd, w.fu, Q['ft' + s]).multiply(rests.foot); }
    for (const n of DATA.bones) { B[n].quaternion.copy(Q[n]); }
    this.root.updateMatrixWorld(true);
  }
  visible(v) { this.root.visible = this.board.visible = v; }
}
