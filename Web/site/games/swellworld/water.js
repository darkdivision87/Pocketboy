// One mesh for the whole sea: the breaking wave profile in the middle, open ocean behind, flats to the beach in front.
import * as THREE from 'three';
import { WAVE_GLSL } from './wave.js';
import { NOISE_GLSL } from './sky.js';

// ---- tiling detail textures, drawn on the GPU at start-up
const PER = `
float ss(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t*t*(3. - 2.*t); }
vec2 hp(vec2 p, float n){ p = mod(p, n); vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float pn(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hp(i,n).x, hp(i+vec2(1,0),n).x, f.x), mix(hp(i+vec2(0,1),n).x, hp(i+vec2(1,1),n).x, f.x), f.y); }
float pf(vec2 u, float n){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * pn(u * n, n); n *= 2.; a *= .5; } return s; }
vec2 wor(vec2 p, float n){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g = vec2(x,y); vec2 o = hp(i+g, n); float d = length(g + .5 + .5*sin(6.283*o)*.9 - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }`;
function drawTex(r, size, body, type) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: type || THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; varying vec2 vUv;' + PER + body, depthTest: false, depthWrite: false, toneMapped: false });
  const s = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(null); m.dispose(); q.geometry.dispose(); return rt.texture;
}
export function makeTextures(r) {
  const chop = drawTex(r, 512, `
    float H(vec2 u){ float h = 0.; vec2 w = vec2(pf(u, 4.), pf(u + .37, 4.)) - .5;
      for (int i = 0; i < 26; i++) { float fi = float(i); vec2 rr = hp(vec2(fi, 7.), 97.); float k = floor(2. + fi * 1.15); float an = (rr.x - .5) * 2.3 + 1.57; vec2 kv = floor(vec2(cos(an), sin(an)) * k + .5); float ph = dot(kv, u + w * .05) * 6.28318 + rr.y * 6.283; h += pow(.5 + .5 * sin(ph), 1.8) / (k * .9 + 2.); }
      return h + pf(u, 16.) * .10; }
    void main(){ float e = 1. / 512.; float h = H(vUv); gl_FragColor = vec4((h - H(vUv + vec2(e,0.))) / e * .05, (h - H(vUv + vec2(0.,e))) / e * .05, h, 1.); }`);
  const foam = drawTex(r, 1024, `
    void main(){ vec2 u = vUv; vec2 w = (vec2(pf(u, 6.), pf(u + .5, 6.)) - .5) * .16; vec2 p = u + w;
      vec2 a = wor(p * 9., 9.), b = wor((p + w) * 21., 21.), c = wor(p * 47., 47.);
      float l = max(max(1. - ss(0., .30, a.y - a.x), .82 * (1. - ss(0., .34, b.y - b.x))), .5 * (1. - ss(0., .4, c.y - c.x)));
      float lace = clamp(l * (.55 + .75 * pf(u + .2, 8.)), 0., 1.);
      float bub = 1. - wor(u * 64., 64.).x * .8; float bil = 1. - abs(pf(u, 8.) * 2. - 1.); float low = pf(u + .7, 3.);
      gl_FragColor = vec4(lace, bub * .45 + bil * .55, low, 1.); }`, THREE.UnsignedByteType);
  const puff = drawTex(r, 512, `
    void main(){ vec2 c = floor(vUv * 2.), f = fract(vUv * 2.); vec2 p = f - .5; float s = c.x * 3.1 + c.y * 7.7; float r = length(p) * 2.;
      float n = pf(f * .5 + s, 6.), m = pf(f * .5 + s + .4, 22.); float d = ss(1., .1, r + (n - .5) * 1.5);
      float a = d * ss(.22, .75, n * .65 + m * .55 + d * .25); a = clamp(a * 1.25, 0., 1.) * ss(1., .75, r);
      float l = clamp(.55 + (pf(f * .5 + s + vec2(.0, .035), 6.) - n) * -4.5 + p.y * .5, 0., 1.);
      float dr = 0.; for (int i = 0; i < 26; i++) { vec2 o = hp(vec2(float(i), s + 3.), 97.) - .5; float q = .010 + .016 * fract(o.x * 91.); dr = max(dr, ss(q, q * .4, length(p - o * .85))); }
      gl_FragColor = vec4(a, l, dr * ss(1., .6, r), 1.); }`, THREE.UnsignedByteType);
  return { chop, foam, puff };
}

function grid(q) {
  const xs = [], R = q.cols, near = 46; const N = Math.floor(R * .74), F = R - N;
  for (let i = 0; i <= F / 2; i++) { const k = 1 - i / (F / 2); xs.push(-near - (Math.exp(k * 4.6) - 1) * 32); }
  for (let i = 1; i < N; i++) xs.push(-near + 2.35 * near * i / N);
  for (let i = 0; i <= F / 2; i++) { const k = i / (F / 2); xs.push(1.35 * near + (Math.exp(k * 4.6) - 1) * 32); }
  const rows = [], B = 54, P = q.rows, D = 44;
  for (let i = B; i > 0; i--) rows.push([0, -(Math.exp(i / B * 5.6) - 1) * 24]);
  for (let i = 0; i <= P; i++) { const t = i / P; rows.push([t < .16 ? t / .16 * 3 : t > .9 ? 12.6 + (t - .9) / .1 * 1.4 : 3 + (t - .16) / .74 * 9.6, 0]); }
  for (let i = 1; i <= D; i++) rows.push([14, (Math.exp(i / D * 4) - 1) * 13]);
  const nx = xs.length, ny = rows.length, pos = new Float32Array(nx * ny * 3), idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  let k = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { pos[k++] = xs[i]; pos[k++] = rows[j][0]; pos[k++] = rows[j][1]; }
  k = 0; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

export class Water {
  constructor(scene, wave, tex, envTex, q) {
    const f = (x) => ({ value: x }), v = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
    this.u = { tA: f(wave.tA), tB: f(wave.tB), uH: f(3), uCurl: f(0), uBend: f(.5), uTime: f(0), uCx: f(0), uXs: f(1), uFlow: f(0), tChop: f(tex.chop), tFoam: f(tex.foam), env: f(envTex),
      uSun: v(0, 1, 0), uSunCol: v(1, 1, 1), uAmb: v(), uDeep: v(), uScat: v(), uAbs: v(), uReef: v(), uFoamCol: v(), uDepth: f(6), uShore: f(200), uHaze: f(2500), uBarrel: f(2.6), uGloss: f(1), uAfter: f(1),
      uS0: v(0, -99, 0), uS1: v(0, -98, 0), uB0: v(0, -99, 0), uB1: v(0, -99, 0) };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `precision highp float; uniform float uCx, uXs, uFlow, uBarrel; uniform sampler2D tFoam;
        varying vec3 vP, vN, vTx, vTu; varying vec2 vM; varying vec4 vI, vL;
        ${WAVE_GLSL}
        void main(){
          float x = uCx + position.x * uXs, u = position.y, ext = position.z; vec4 a, t1, t2; vec3 p = wpos(x, u, ext, a);
          float hx = uH * .16 + abs(position.x) * .02;
          vec3 px0 = wpos(x - hx, u, ext, t1), px1 = wpos(x + hx, u, ext, t1); vec3 pu0, pu1;
          if (ext < 0.) { float e = 1.5 - ext * .04; pu0 = wpos(x, u, ext - e, t1); pu1 = wpos(x, u, ext + e, t1); }
          else if (ext > 0.) { float e = 1.2 + ext * .03; pu0 = wpos(x, u, ext - e, t1); pu1 = wpos(x, u, ext + e, t1); }
          else { pu0 = wpos(x, u - .13, 0., t1); pu1 = wpos(x, u + .13, 0., t2); }
          vec3 Tx = normalize(px1 - px0), Tu = normalize(pu0 - pu1); vec3 N = normalize(cross(Tx, Tu));
          float dh = (x - uCurl) / uH; vec4 b = wfetch(tB, u, dh); float arc = a.z * uH - ext;
          float foamy = b.z * ss(-.9, -uBarrel - 1.5, dh) * step(abs(ext), .001);
          if (foamy > .01) { vec2 q = vec2(x, arc + uFlow * .4) / uH; float n = textureLod(tFoam, q * .11 + uTime * .02, 2.).y * .7 + textureLod(tFoam, q * .29 - uTime * .05, 1.).y * .45 - .45; p += N * n * foamy * uH * .34; }
          vP = p; vN = N; vTx = Tx; vTu = Tu; vM = vec2(x, arc); vI = vec4(dh, u, ext, foamy); vL = vec4(a.w * uH, b.x, b.y, b.z);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `precision highp float; precision highp sampler2D;
        varying vec3 vP, vN, vTx, vTu; varying vec2 vM; varying vec4 vI, vL;
        uniform sampler2D tChop, tFoam; uniform samplerCube env; uniform float uH, uTime, uFlow, uDepth, uShore, uHaze, uBarrel, uGloss, uAfter;
        uniform vec3 uSun, uSunCol, uAmb, uDeep, uScat, uAbs, uReef, uFoamCol, uS0, uS1, uB0, uB1;
        ${NOISE_GLSL}
        vec3 sky(vec3 d, float l){ return textureLod(env, vec3(d.x, max(d.y, .015), d.z), l).rgb; }
        // distance between a ray and the surfer's body segment, used for the soft shadow and the reflection of the rider
        float segRay(vec3 o, vec3 d, vec3 a, vec3 b){ vec3 ab = b - a, ao = o - a; float e = dot(ab,ab), f = dot(ab,d), g = dot(ab,ao), h = dot(d,ao); float den = max(e - f*f, 1e-4); float t = max((f*g - e*h) / den, 0.); float s = clamp((g + t*f) / max(e, 1e-4), 0., 1.); t = max(dot(a + ab*s - o, d), 0.); return length(o + d*t - a - ab*s); }
        void main(){
          vec3 Vv = cameraPosition - vP; float dist = length(Vv); vec3 V = Vv / dist;
          vec3 N0 = normalize(vN), Tx = normalize(vTx), Tu = normalize(vTu); float under = 0.;
          if (dot(N0, V) < 0.) { N0 = normalize(N0 - V * dot(N0, V) * 1.02); }
          float face = ss(.15, .75, 1. - N0.y) * step(abs(vI.z), .001);
          vec2 m = vM + vec2(0., uFlow); float far = ss(40., 700., dist);
          // ripples: the water runs up the face as the wave moves in, so the pattern does too and gets drawn out into streaks
          vec2 st = mix(vec2(1.), vec2(1.25, .42), face);
          vec2 n1 = texture2D(tChop, m * st * .021 + vec2(uTime * .006, 0.)).xy, n2 = texture2D(tChop, m.yx * st.yx * .071 + vec2(0., uTime * .012)).yx, n3 = texture2D(tChop, m * st * .23 + uTime * .02).xy;
          vec2 dn = (n1 * .42 + n2 * .30 * (1. - far * .5) + n3 * .20 * (1. - far)) * mix(1., .40, face) * uGloss;
          dn = mix(dn, n1 * .34 + n2 * .2, far);
          vec3 N = normalize(N0 + Tx * dn.x + Tu * dn.y);
          float NV = max(dot(N, V), .02); if (dot(N, V) < .02) N = normalize(N + V * (.03 - dot(N, V)));
          float dh = vI.x, thick = vL.x, ao = vL.y, sunv = vL.z, crest = clamp(vP.y / uH, 0., 1.);

          // ---- foam coverage
          float cov = vL.w; float inside = step(abs(vI.z), .001);
          float lipz = ss(4.3, 5.1, vI.y) * (1. - ss(6.7, 7.5, vI.y)) * inside * ss(.6, -.3, dh); vec2 fm = m * mix(mix(vec2(1.), vec2(1.05, .55), face), vec2(1.7, .20), lipz); float low = texture2D(tFoam, m * .0085).z, low2 = texture2D(tFoam, m * vec2(.028, .017) + .3).z;
          float streak = ss(.52, .74, low * .55 + low2 * .5);
          float flatF = (1. - far * .55) * streak * uAfter * mix(.62, .5, face);                 // leftover foam from the last wave
          cov = max(cov, flatF * (.75 + .25 * step(0., vP.z)));
          float trail = ss(.5, -6., dh) * ss(-uH * 26., -uH * .5, vP.z) * (1. - ss(-uH * 1.2, 0., vP.z)); cov = max(cov, trail * (.42 + low2 * .4));
          float ins = ss(-2., -9., dh) * ss(uH * 1.2, uH * 2.5, vP.z) * (1. - ss(uH * 5., uH * 26., vP.z)); cov = max(cov, ins * .6);
          float sh = uShore - vP.z + 14. * sin(vP.x * .017) + 7. * sin(vP.x * .043 + 1.);           // lines of white water running up the beach
          float b1 = abs(fract(sh / 46. + uTime * .035 + low * .5) - .5) * 2.; cov = max(cov, ss(120., 40., sh) * ss(.55, 1., b1) * .95 * ss(-8., 6., sh)); cov = max(cov, ss(9., 0., sh) * .8);
          float lipE = ss(4.3, 5.2, vI.y) * (1. - ss(6.4, 7.6, vI.y)) * ss(1.8, .3, dh); cov = max(cov, lipE * .55); cov *= 1. - lipz * .30 * ss(-uBarrel - 2.2, -uBarrel, dh);
          // ---- lace pattern
          float fine = 1. - ss(30., 160., dist);
          vec3 fa = texture2D(tFoam, fm * .085).xyz, fb = texture2D(tFoam, fm * .27 + .4).xyz; vec3 fcz = texture2D(tFoam, fm * .021 + .15).xyz;
          float lace = mix(fcz.x * .7 + fa.x * .5, fa.x * .62 + fb.x * .48, fine);
          float solid = ss(.62, 1., cov); float fo = ss(1.02 - cov, 1.32 - cov * .9, lace + solid * .55 + (fb.y - .5) * .25 * fine); fo = clamp(fo, 0., 1.) * ss(.02, .16, cov);
          float under2 = ss(.0, .9, cov) * .5;                                                // bubbles below the surface lighten the water

          // ---- shadow and mirror image of the surfer
          float sd = min(segRay(vP, uSun, uS0, uS1) - .16, segRay(vP, uSun, uB0, uB1) - .24); float shd = ss(-.1, .34, sd); float sunL = sunv * mix(.12, 1., shd);
          vec3 R = reflect(-V, N); float ru = R.y; R.y = abs(R.y) + .01; R = normalize(R);
          float lod = 1.2 + far * 2.2 + (1. - fine) * .8; vec3 rc = sky(R, lod);
          float occ = mix(1., ao, .9) * mix(ss(-.55, .12, ru), 1., .25);
          float th = thick * min(1., 3.4 / uH) * .62; vec3 Tn = exp(-uAbs * (th * .75 + .45));

          // ---- light inside the water
          float vs = max(dot(-V, uSun), 0.); vec3 L = uSunCol;
          vec3 body = uDeep * (uAmb * (.35 + .65 * ao) + L * .16 * max(uSun.y, .05));
          float ph = .34 + 1.5 * pow(vs, 3.);
          float wall = ss(.12, .8, crest);
          vec3 trans = uScat * Tn * (uAmb * .72 + L * .40 * ph) * exp(-th * .30);                  // sun shining through the wave from behind
          vec3 up = uScat * (.055 + .13 * crest) * (uAmb + L * .35 * sunL) * (.4 + .6 * ao);
          vec3 col = body + up + trans * wall * 1.35;
          // caustic-like mottling where the back of the wave focuses light through the lip
          col += trans * wall * (texture2D(tFoam, m * vec2(.035, .012)).z * .9 + texture2D(tFoam, m * vec2(.16, .03) + .2).z * .7 - .82) * 1.1;
          // ---- sand and reef through the shallows
          float dep = uDepth * ss(-20., 90., sh) + max(vP.y, 0.) * 1.4 + .15 + ss(0., -uH * 9., vP.z) * 26.; float path = dep * (1. / max(.35, V.y * .7 + .35) + .6);
          vec2 bp = vP.xz - vec2(0., uFlow) - V.xz / max(V.y + .6, .5) * dep * .7 + N.xz * dep * .5; float rf = texture2D(tFoam, bp * .011).z * .7 + texture2D(tFoam, bp * .05).y * .3;
          vec3 bot = uReef * mix(.35, 1.15, ss(.38, .66, rf)); float ca = texture2D(tFoam, bp * .06 + uTime * .013).x * texture2D(tFoam, bp * .075 - uTime * .011).x; bot *= (uAmb * .6 + L * (.35 + 1.4 * ca) * sunL * max(uSun.y, .1));
          col += bot * exp(-uAbs * path * 1.35) * (1. - face);
          col = mix(col, uScat * (uAmb * .5 + L * .3 * (sunL * .7 + .3)) * .55, under2);

          float F = .02 + .98 * pow(1. - NV, 5.); F *= mix(1., .62, far);
          vec3 dark = body * .8 + trans * .25; col = mix(col, mix(dark, rc, occ), clamp(F * 1.05, 0., 1.));
          float rs = segRay(vP + N * .05, reflect(-V, normalize(N0 + (N - N0) * .5)), uS0, uS1); col *= 1. - .5 * (1. - ss(.12, .42, rs)) * ss(12., 5., length(vP - uS0)) ;
          // ---- sun glitter
          vec3 Hh = normalize(V + uSun); float al = mix(.075, .2, far) + fo * .3; float nh = max(dot(N, Hh), 0.), a2 = al*al*al*al + 1e-5; float dd = nh*nh*(a2 - 1.) + 1.; float D = a2 / (3.1416 * dd * dd);
          col += L * min(D, 60.) * .028 * ss(-.02, .12, dot(N0, uSun)) * sunL * (1. - fo) * (.1 + F * 3.2);

          // ---- foam lighting
          float hgt = fa.y * .6 + fb.y * .5; float e2 = .35; vec3 fnx = vec3(texture2D(tFoam, fm * .085 + vec2(.004, 0.)).y, texture2D(tFoam, fm * .085 + vec2(0., .004)).y, 0.) - fa.y;
          vec3 FN = normalize(N0 - (Tx * fnx.x + Tu * fnx.y) * (1.2 + 2.6 * vI.w + solid)); float wrap = clamp(dot(FN, uSun) * .6 + .4, 0., 1.);
          vec3 fcol = uFoamCol * (uAmb * (.8 + .35 * ao) * mix(.7, 1.1, hgt) + L * wrap * mix(.3, 1., sunL) * .85 + L * .16 * pow(vs, 3.)); fcol *= mix(.72, 1.05, ss(.2, .85, hgt)); fcol *= mix(1., .45 + .55 * ao, inside);
          col = mix(col, fcol, fo * mix(.86, .97, solid));

          // ---- haze, wet sand at the edge
          vec3 hz = sky(normalize(vec3(-V.x, .035, -V.z)), 4.); col = mix(col, hz, (1. - exp(-dist / uHaze)) * .94);
          gl_FragColor = vec4(col, 1.);
        }` });
    this.mesh = new THREE.Mesh(grid(q), this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  setBeach(b) {
    const u = this.u, w = b.water, set = (k, a) => u[k].value.set(a[0], a[1], a[2]);
    u.uH.value = b.wave.H; u.uBend.value = b.wave.bend; u.uBarrel.value = b.wave.barrel; u.uXs.value = Math.pow(b.wave.H / 4, .7);
    u.uSun.value.copy(b.sunDir); set('uSunCol', b.sunCol); set('uAmb', b.amb); set('uDeep', w.deep); set('uScat', w.scat); set('uAbs', w.abs); set('uReef', w.reef); set('uFoamCol', w.foam || [1, 1, 1]);
    u.uDepth.value = w.depth; u.uShore.value = b.shore; u.uHaze.value = b.haze; u.uGloss.value = w.chop || 1; u.uAfter.value = w.after === undefined ? 1 : w.after;
  }
}
