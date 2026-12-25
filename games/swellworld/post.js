// Final image: bloom, motion blur from camera movement, sun shafts, water on the lens, film grade. Right-hand waves are mirrored here.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const FRAG = `precision highp float; varying vec2 vUv; uniform sampler2D tC, tD, tFoam; uniform mat4 uInv, uPrev; uniform vec3 uShift; uniform vec2 uSunUV, uMe; uniform vec4 uFade;
uniform float uFlip, uBlur, uRays, uAsp, uWet, uTime, uExp, uSpeed, uUnder, uMeR; uniform vec3 uTint;
float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 aces(vec3 v){ v = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777) * v; vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081; v = a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * v, 0., 1.); }
void main(){
  vec2 uv = vUv; if (uFlip > .5) uv.x = 1. - uv.x; vec2 off = vec2(0.); float drop = 0.;
  if (uWet > .01) { for (int k = 0; k < 2; k++) { float sc = k == 0 ? 7. : 15.; vec2 g = vec2(uv.x * uAsp, uv.y + uTime * (k == 0 ? .035 : .012)) * sc; vec2 id = floor(g), f = fract(g) - .5; float r = hh(id + float(k) * 17.); vec2 c = vec2(hh(id + 3.) - .5, hh(id + 8.) - .5) * .6; float R = (.10 + .26 * r) * step(1. - uWet * .32, hh(id + 5.)); vec2 d = f - c; d.y *= .8; float l = length(d); if (l < R) { float q = l / R; off -= d * (1. - q * q) * .15 * (k == 0 ? 1. : .6); drop = max(drop, ss_(q)); } } }
  uv = clamp(uv + off, .002, .998);
  vec3 c = texture2D(tC, uv).rgb;
  if (uBlur > .001) { float z = texture2D(tD, uv).x; vec4 w = uInv * vec4(uv * 2. - 1., z * 2. - 1., 1.); w /= w.w; vec4 p = uPrev * vec4(w.xyz + uShift, 1.); vec2 v = (uv - (p.xy / p.w * .5 + .5)) * uBlur; float vl = length(v); v *= min(1., .055 / max(vl, 1e-5));
    float me = smoothstep(uMeR, uMeR * 1.7, length((uv - uMe) * vec2(uAsp, 1.))); v *= me; float j = hh(gl_FragCoord.xy) - .5; vec3 s = c; float n = 1.; for (int i = 0; i < 9; i++) { vec2 q = uv + v * ((float(i) + j) / 9. - .5); s += min(texture2D(tC, clamp(q, .001, .999)).rgb, vec3(6.)); n += 1.; } c = mix(c, s / n, min(1., vl * 900.)); }
  if (uRays > .001) { vec2 d = (uSunUV - uv); vec2 st = d / 18.; vec2 p = uv + st * hh(gl_FragCoord.xy + 7.); vec3 a = vec3(0.); float w = 1.; for (int i = 0; i < 16; i++) { p += st; vec3 s = min(texture2D(tC, clamp(p, 0., 1.)).rgb, vec3(3.)); a += max(s - 1.1, 0.) * w; w *= .91; } c += a * uRays * .035 / (1. + 1.6 * length(d * vec2(uAsp, 1.))); }
  c = mix(c, uTint * (.4 + .6 * dot(c, vec3(.4))), uUnder);
  vec2 q = vUv - .5; c *= 1. - .42 * smoothstep(.32, .95, length(q * vec2(uAsp * .55 + .45, 1.)));
  c = aces(c * uExp); c = pow(c, vec3(1. / 2.2)); c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.13); c = mix(c, c * c * (3. - 2. * c), .24); c += (hh(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .014; c += drop * .018;
  gl_FragColor = vec4(mix(c, uFade.rgb, uFade.a), 1.);
}`.replace('void main(){', 'float ss_(float q){ return smoothstep(.55, 1., q) * (1. - smoothstep(.97, 1., q)); }\nvoid main(){');

export class Post {
  constructor(r, scene, cam, q) {
    this.r = r; this.scene = scene; this.cam = cam; this.q = q; const f = (x) => ({ value: x });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .30, .62, 1.25);
    this.u = { tC: f(this.rt.texture), tD: f(this.rt.depthTexture), tFoam: f(null), uInv: f(new THREE.Matrix4()), uPrev: f(new THREE.Matrix4()), uShift: f(new THREE.Vector3()), uSunUV: f(new THREE.Vector2()), uMe: f(new THREE.Vector2(.5, .5)), uMeR: f(.12), uFade: f(new THREE.Vector4(0, 0, 0, 0)),
      uFlip: f(0), uBlur: f(0), uRays: f(0), uAsp: f(1), uWet: f(0), uTime: f(0), uExp: f(.8), uSpeed: f(0), uUnder: f(0), uTint: f(new THREE.Vector3(.1, .5, .55)) };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false });
    this.qs = new THREE.Scene(); const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); m.frustumCulled = false; this.qs.add(m); this.oc = new THREE.Camera(); this.vp = new THREE.Matrix4(); this.has = false; this.v = new THREE.Vector3();
  }
  setSize(w, h) { this.rt.setSize(w, h); this.bloom.setSize(w / 2, h / 2); this.u.uAsp.value = w / h; }
  render(sun, dt, flow) {
    const { r, cam, u } = this; cam.updateMatrixWorld(); this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (!this.has) { u.uPrev.value.copy(this.vp); this.has = true; }
    u.uInv.value.copy(this.vp).invert(); u.uShift.value.set(0, 0, flow * dt);
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, cam);
    if (this.q.bloom) this.bloom.render(r, null, this.rt, dt, false);
    this.v.copy(cam.position).addScaledVector(sun, 5000).project(cam); const on = this.v.z < 1 && Math.abs(this.v.x) < 1.5 && Math.abs(this.v.y) < 1.5; u.uSunUV.value.set(this.v.x * .5 + .5, this.v.y * .5 + .5); u.uRays.value = on && this.q.rays ? 1 : 0;
    r.setRenderTarget(null); r.render(this.qs, this.oc); u.uPrev.value.copy(this.vp);
  }
}
