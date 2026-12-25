// The breaking wave. A cross-section curve is swept along the crest and morphs with distance from the curl, from open
// shoulder to throwing lip to full barrel to whitewater. It is baked into two float textures that the water shader reads,
// and the same arrays drive the physics, so the surfer always stands exactly on the water you see.
//
// Axes: +z is toward the beach, +y up, the surfer rides toward +x. Lengths in the tables are in wave heights.
import * as THREE from 'three';
import { clamp, lerp, sstep } from './util.js';

export const NC = 15, SUB = 10, NS = (NC - 1) * SUB + 1, ND = 161, DMIN = -20, DSTEP = 0.25;
// control points: 0-3 back of the wave, 4 crest, 5 lip top, 6 lip tip, 7-8 ceiling, 9-11 wall, 12 trough, 13-14 flat water
const far = [[-9, 0], [-5.4, .03], [-3.3, .11], [-1.9, .22], [-.8, .29], [-.3, .3], [.05, .297], [.35, .287], [.65, .265], [1, .23], [1.45, .18], [2.1, .105], [3, .04], [5.4, 0], [9, 0]];
const shoulder = [[-9, 0], [-5, .05], [-2.8, .23], [-1.5, .47], [-.62, .6], [-.26, .622], [.0, .612], [.22, .58], [.42, .53], [.66, .44], [.95, .32], [1.4, .16], [2.1, .04], [4.4, 0], [9, 0]];
const steep = [[-9, 0], [-4.9, .06], [-2.6, .3], [-1.3, .66], [-.48, .87], [-.18, .9], [.03, .875], [.16, .81], [.26, .72], [.39, .57], [.58, .37], [.92, .15], [1.5, .015], [3.8, 0], [9, 0]];
const vert = [[-9, 0], [-4.9, .06], [-2.5, .32], [-1.2, .74], [-.36, .97], [-.08, 1.0], [.1, .955], [.15, .88], [.15, .77], [.17, .6], [.27, .38], [.52, .15], [1.05, -.01], [3.2, -.01], [9, 0]];
const pitch = [[-9, 0], [-4.9, .06], [-2.5, .33], [-1.15, .77], [-.26, 1.02], [.3, 1.0], [.8, .74], [.7, .73], [.36, .83], [.02, .72], [-.08, .45], [.13, .15], [.66, -.04], [2.6, -.02], [9, 0]];
const barrel = [[-9, 0], [-4.9, .06], [-2.4, .33], [-1.1, .78], [-.2, 1.03], [.66, .87], [1.27, .03], [1.13, .05], [.74, .7], [.06, .82], [-.2, .5], [-.02, .13], [.5, -.06], [2.1, -.02], [9, 0]];
const spillA = [[-9, 0], [-4.9, .06], [-2.5, .32], [-1.2, .72], [-.32, .95], [.06, .96], [.32, .85], [.33, .78], [.3, .68], [.33, .53], [.43, .34], [.68, .14], [1.2, 0], [3.2, -.01], [9, 0]];
const spillB = [[-9, 0], [-4.9, .06], [-2.4, .32], [-1.1, .69], [-.26, .87], [.2, .82], [.62, .56], [.72, .44], [.77, .34], [.83, .25], [.95, .16], [1.2, .06], [1.65, 0], [3.4, 0], [9, 0]];
const mound = [[-9, 0], [-4.9, .06], [-2.4, .27], [-1.1, .5], [-.22, .66], [.4, .63], [.98, .43], [1.18, .33], [1.32, .24], [1.45, .17], [1.6, .1], [1.85, .04], [2.3, .01], [4, 0], [9, 0]];
const spent = [[-9, 0], [-5, .05], [-2.6, .16], [-1.2, .27], [-.2, .33], [.5, .31], [1.1, .22], [1.35, .17], [1.55, .13], [1.75, .09], [2, .05], [2.4, .02], [3, 0], [5, 0], [9, 0]];
const fade = spent.map(([z, y]) => [z, y * .45]);
// foam amount painted on the same control points
const F0 = Array(15).fill(0);
const Fv = [0, 0, 0, .05, .12, .3, .42, .22, .05, 0, 0, 0, 0, 0, 0];
const Fp = [0, 0, 0, .06, .16, .4, .95, .7, .16, .03, 0, .02, .08, 0, 0];
const Fb = [0, .1, .16, .16, .2, .5, 1, 1, .28, .07, .05, .14, .8, .42, .06];
const Fb2 = [0, .2, .35, .4, .4, .7, 1, 1, .5, .26, .22, .5, 1, .6, .1];
const FsA = [0, 0, .02, .1, .4, .95, 1, .6, .18, .05, 0, 0, 0, 0, 0];
const FsB = [0, .1, .2, .35, .8, 1, 1, 1, .95, .8, .55, .25, .1, .02, 0];
const Fm = [.05, .3, .5, .7, .95, 1, 1, 1, 1, 1, 1, 1, .8, .25, .05];
const Fs = [.1, .4, .55, .6, .75, .9, 1, 1, 1, .95, .85, .7, .5, .15, .05];
const Ff = [.1, .3, .35, .35, .38, .4, .45, .45, .45, .4, .4, .35, .3, .1, .05];

const mix2 = (a, b, t) => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);
const mix1 = (a, b, t) => a.map((p, i) => lerp(p, b[i], t));
const cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export class Wave {
  constructor() {
    this.A = new Float32Array(NS * ND * 4); this.B = new Float32Array(NS * ND * 4);
    const mk = (arr) => { const t = new THREE.DataTexture(arr, NS, ND, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
    this.tA = mk(this.A); this.tB = mk(this.B);
    this.H = 3; this.curl = 0; this.bend = .5; this.barrelLen = 2.6; this.t = 0; this.o = { z: 0, y: 0, arc: 0, thick: 0 };
  }

  // hollow: 0 = soft crumbling wave, 1 = slab. sunZ/sunY: sun direction in the cross-section plane.
  bake(b, sun) {
    const w = b.wave; this.H = w.H; this.bend = w.bend; this.hollow = w.hollow; this.barrelLen = w.barrel;
    const h = w.hollow, L = w.barrel;
    const kP = mix2(spillA, pitch, h), kB = mix2(spillB, barrel, h);
    const keys = [
      [-20, fade, Ff], [-9 - L, spent, Fs], [-2.5 - L, mound, Fm], [-1.0 - L, kB, mix1(Fm, Fb2, h)], [-1.0, kB, mix1(FsB, Fb, h)],
      [.15, kP, mix1(FsA, Fp, h)], [1.1, vert, Fv.map((v) => v * (.5 + .5 * h))], [2.8, steep, F0], [7, shoulder, F0], [20, far, F0]
    ];
    const { A, B } = this, n = keys.length, tmp = new Array(NC), ft = new Array(NC);
    const Z = new Float32Array(NS), Y = new Float32Array(NS);
    for (let j = 0; j < ND; j++) {
      const d = DMIN + j * DSTEP; let k = 0; while (k < n - 2 && d > keys[k + 1][0]) k++;
      const a = keys[Math.max(0, k - 1)], b0 = keys[k], c = keys[k + 1], e = keys[Math.min(n - 1, k + 2)];
      const span = c[0] - b0[0], t = (d - b0[0]) / span, t2 = t * t, t3 = t2 * t;
      // cubic hermite with slopes scaled for uneven key spacing (limited, so the long shoulder never overshoots)
      const tan = (p, q, r, dp, dr) => { const s1 = (q - p) / Math.max(dp, 1e-3), s2 = (r - q) / Math.max(dr, 1e-3); return s1 * s2 <= 0 ? 0 : 2 * s1 * s2 / (s1 + s2); };
      const herm = (p, q, r, s) => {
        const m0 = k === 0 ? (r - q) / span : tan(p, q, r, b0[0] - a[0], span), m1 = k === n - 2 ? (r - q) / span : tan(q, r, s, span, e[0] - c[0]);
        return (2 * t3 - 3 * t2 + 1) * q + (t3 - 2 * t2 + t) * span * m0 + (-2 * t3 + 3 * t2) * r + (t3 - t2) * span * m1;
      };
      for (let i = 0; i < NC; i++) { tmp[i] = [herm(a[1][i][0], b0[1][i][0], c[1][i][0], e[1][i][0]), herm(a[1][i][1], b0[1][i][1], c[1][i][1], e[1][i][1])]; ft[i] = herm(a[2][i], b0[2][i], c[2][i], e[2][i]); }
      for (let i = 0; i < NS; i++) {
        const u = i / SUB, q = Math.min(NC - 2, Math.floor(u)), s = u - q, g = (m) => clamp(m, 0, NC - 1);
        Z[i] = cr(tmp[g(q - 1)][0], tmp[q][0], tmp[q + 1][0], tmp[g(q + 2)][0], s);
        Y[i] = cr(tmp[g(q - 1)][1], tmp[q][1], tmp[q + 1][1], tmp[g(q + 2)][1], s);
        const o = (j * NS + i) * 4; A[o] = Z[i]; A[o + 1] = Y[i]; B[o + 2] = clamp(cr(ft[g(q - 1)], ft[q], ft[q + 1], ft[g(q + 2)], s), 0, 1);
      }
      // arc length measured from the trough: positive up the face, over the lip and down the back
      const mid = 12 * SUB; let acc = 0; A[(j * NS + mid) * 4 + 2] = 0;
      for (let i = mid - 1; i >= 0; i--) { acc += Math.hypot(Z[i] - Z[i + 1], Y[i] - Y[i + 1]); A[(j * NS + i) * 4 + 2] = acc; }
      acc = 0; for (let i = mid + 1; i < NS; i++) { acc += Math.hypot(Z[i] - Z[i - 1], Y[i] - Y[i - 1]); A[(j * NS + i) * 4 + 2] = -acc; }
      // rays in the cross-section: water thickness behind each point, open sky, and sun shadow
      const hit = (oz, oy, dz, dy, skip) => {
        let best = 1e9;
        for (let i = 0; i < NS - 1; i += 2) {
          if (Math.abs(i - skip) < 5) continue; const i2 = Math.min(NS - 1, i + 2);
          const ez = Z[i2] - Z[i], ey = Y[i2] - Y[i], den = dz * ey - dy * ez; if (Math.abs(den) < 1e-9) continue;
          const wz = Z[i] - oz, wy = Y[i] - oy, r = (wz * ey - wy * ez) / den, q = (wz * dy - wy * dz) / den;
          if (r > .02 && q >= 0 && q <= 1 && r < best) best = r;
        } return best;
      };
      const sl = Math.hypot(sun.z, sun.y) || 1, sz = sun.z / sl, sy = sun.y / sl;
      for (let i = 0; i < NS; i++) {
        const p = Math.max(0, i - 1), q = Math.min(NS - 1, i + 1); let tz = Z[q] - Z[p], ty = Y[q] - Y[p]; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l;
        const nz = -ty, ny = tz, o = (j * NS + i) * 4;   // outward normal (up on flat water)
        A[o + 3] = Math.min(4, hit(Z[i], Y[i], -nz, -ny, i));
        let open = 0, tot = 0;
        if (i > 3 * SUB && i < 14 * SUB) for (let r = -4; r <= 4; r++) { const an = r * .34, ca = Math.cos(an), sa = Math.sin(an), dz = nz * ca - ny * sa, dy = nz * sa + ny * ca; tot += ca; if (dy > -.05 && hit(Z[i], Y[i], dz, dy, i) > 8) open += ca; else if (dy <= -.05) open += ca * .5; }
        else { open = 1; tot = 1; }
        B[o] = open / tot;
        const nl = nz * sz + ny * sy; B[o + 1] = nl < -.05 ? 0 : (hit(Z[i], Y[i], sz, sy, i) > 20 ? 1 : 0);
      }
    }
    // soften the hard ray results
    for (const ch of [0, 1]) this._blur(B, ch, 3);
    this._blur(A, 3, 2);
    this.tA.needsUpdate = true; this.tB.needsUpdate = true;
  }
  _blur(arr, ch, times) {
    const tmp = new Float32Array(NS * ND);
    for (let k = 0; k < times; k++) {
      for (let j = 0; j < ND; j++) for (let i = 0; i < NS; i++) { const g = (a, b) => arr[(clamp(b, 0, ND - 1) * NS + clamp(a, 0, NS - 1)) * 4 + ch]; tmp[j * NS + i] = (g(i, j) * 2 + g(i - 1, j) + g(i + 1, j) + g(i, j - 1) + g(i, j + 1)) / 6; }
      for (let q = 0; q < NS * ND; q++) arr[q * 4 + ch] = tmp[q];
    }
  }

  sample(dh, u, out, arr = this.A) {
    const fx = clamp(u, 0, NC - 1) * SUB, fy = clamp((dh - DMIN) / DSTEP, 0, ND - 1.001), i = Math.min(NS - 2, fx | 0), j = fy | 0, s = fx - i, t = fy - j;
    const a = (j * NS + i) * 4, b = a + 4, c = a + NS * 4, d = c + 4, w0 = (1 - s) * (1 - t), w1 = s * (1 - t), w2 = (1 - s) * t, w3 = s * t;
    out[0] = arr[a] * w0 + arr[b] * w1 + arr[c] * w2 + arr[d] * w3; out[1] = arr[a + 1] * w0 + arr[b + 1] * w1 + arr[c + 1] * w2 + arr[d + 1] * w3;
    out[2] = arr[a + 2] * w0 + arr[b + 2] * w1 + arr[c + 2] * w2 + arr[d + 2] * w3; out[3] = arr[a + 3] * w0 + arr[b + 3] * w1 + arr[c + 3] * w2 + arr[d + 3] * w3; return out;
  }
  zoff(x) { const H = this.H, d = Math.max((x - this.curl) / H, 0) / 4; return -this.bend * H * (Math.sqrt(1 + d * d) - 1) * 4 + H * (.1 * Math.sin(x * .13 / H + 1.3) + .05 * Math.sin(x * .33 / H)); }
  // world position on the wave
  pos(x, u, v) { const q = this._q || (this._q = [0, 0, 0, 0]); this.sample((x - this.curl) / this.H, u, q); v.set(x, q[1] * this.H, q[0] * this.H + this.zoff(x)); v.arc = q[2] * this.H; return v; }
  // full frame: position, unit tangent up the face (Tu), unit tangent down the line (Tx), normal, metres per u
  frame(x, u, F) {
    const e = .12, h = this.H * .2; this.pos(x, u, F.p); this.pos(x, Math.max(0, u - e), F.a); this.pos(x, Math.min(NC - 1, u + e), F.b);
    F.Tu.subVectors(F.a, F.b); F.mpu = F.Tu.length() / (2 * e); F.Tu.normalize();
    this.pos(x - h, u, F.a); this.pos(x + h, u, F.b); F.Tx.subVectors(F.b, F.a).normalize();
    F.N.crossVectors(F.Tx, F.Tu).normalize(); F.Tx.crossVectors(F.Tu, F.N).normalize(); return F;
  }
}
export const newFrame = () => ({ p: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), Tu: new THREE.Vector3(), Tx: new THREE.Vector3(), N: new THREE.Vector3(), mpu: 1 });

export const WAVE_GLSL = `
float ss(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t*t*(3. - 2.*t); }
uniform sampler2D tA, tB; uniform float uH, uCurl, uBend, uTime;
vec4 wfetch(sampler2D t, float u, float dh){
  float fx = clamp(u, 0., ${NC - 1}.) * ${SUB}., fy = clamp((dh - (${DMIN}.)) * ${1 / DSTEP}., 0., ${ND - 1}. - .001);
  ivec2 i = ivec2(min(floor(fx), ${NS - 2}.), floor(fy)); vec2 f = vec2(fx, fy) - vec2(i);
  return mix(mix(texelFetch(t, i, 0), texelFetch(t, i + ivec2(1,0), 0), f.x), mix(texelFetch(t, i + ivec2(0,1), 0), texelFetch(t, i + ivec2(1,1), 0), f.x), f.y);
}
float wzoff(float x){ float d = max((x - uCurl) / uH, 0.) / 4.; return -uBend * uH * (sqrt(1. + d*d) - 1.) * 4. + uH * (.1 * sin(x * .13 / uH + 1.3) + .05 * sin(x * .33 / uH)); }
float ambient(float x, float z){
  float w = ss(4., 9., abs(z) / uH);
  float S = 26. * uH + 25., zz = z + 8. * sin(x * .008) , k = mod(zz + S * .35, S) - S * .5, q = k / (k > 0. ? 1.7 * uH : 3.6 * uH);
  float set = exp(-q*q) * (z < 0. ? ss(9., 16., -z / uH) * .5 * uH * (.75 + .25 * sin(x * .013 + zz * .01)) * (1. - .8 * ss(300., 1500., -z)) : 0.);
  float chop = .10 * sin(x * .31 + z * .22 + uTime * 1.1) + .07 * sin(x * -.17 + z * .47 + uTime * 1.5) + .05 * sin(x * .71 - z * .13 + uTime * 1.9);
  return w * (set + chop * min(uH / 3., 1.6));
}
vec3 wpos(float x, float u, float ext, out vec4 a){ a = wfetch(tA, u, (x - uCurl) / uH); vec3 p = vec3(x, a.y * uH, a.x * uH + wzoff(x) + ext); p.y += ambient(x, p.z); return p; }
`;
