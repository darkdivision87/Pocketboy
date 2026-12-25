// The 2D arcade version: fighters become cel-shaded pixel sprites with ink outlines, held animation frames and a
// 270-line picture, in front of painted backgrounds that scroll in layers.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
export const VH = 270, PPM = 74, GY = 240;   // picture height, pixels per metre, y of the ground line
const vsQ = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const SPR_VS = `
in float aK; out float vK; out vec3 vR; out vec3 vN; out vec3 vC; out float vZ;
#include <common>
#include <skinning_pars_vertex>
void main(){ vK = aK; vR = position; vC = color;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vN = normalize(mat3(modelMatrix) * objectNormal); vec4 w = modelMatrix * vec4(transformed, 1.); vZ = w.z; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SPR_FS = `precision highp float; in float vK; in vec3 vR, vN, vC; in float vZ; uniform float uFace, uFlash, uAlpha, uId, uT, uHX; uniform vec3 uFlashC, uL; uniform vec4 uTint; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
vec3 hue(vec3 c, float a){ const vec3 k = vec3(.57735); float cs = cos(a); return c * cs + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cs); }
float hn(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  if (uAlpha < .99 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard;
  vec3 c = pow(max(vC, 0.), vec3(1. / 2.2)); float K = floor(vK + .5), ax = abs(vR.x); bool sk = K < .5, paint = K > 4.5 && K < 5.5, fem = uFace > 1.5 && uFace < 2.5; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  if (K > .5 && K < 1.5 || K > 3.5 && K < 4.5) { c = max(hue(c, uTint.x), 0.); c = mix(vec3(dot(c, vec3(.3,.6,.1))), c, uTint.y); }
  if (sk && uTint.x > .1) c *= vec3(.86, .84, .9);
  c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.22); c = clamp(c * 1.12, 0., 1.);
  float d = dot(n, uL) * .5 + .5, t = 2.; if (d < .60) t = 1.; if (d < .37) t = 0.; vec3 h = normalize(uL + vec3(0., 0., 1.)); float sp = dot(n, h); if (sk && sp > .952 || K > 1.5 && K < 2.5 && sp > .90 || !sk && d > .93) t = 3.;
  vec3 r; if (sk) { r = t > 2.5 ? min(c * 1.22 + vec3(.12, .10, .06), 1.) : t > 1.5 ? c : t > .5 ? c * vec3(.76, .60, .56) : c * vec3(.47, .30, .34); } else { r = t > 2.5 ? min(c * 1.2 + .13, 1.) : t > 1.5 ? c : t > .5 ? c * vec3(.68, .62, .74) : c * vec3(.40, .34, .50); }
  if (sk && !fem && vR.y < 1.47 && vR.y > .96 && ax < .21) { float y = vR.y; bool fr = vR.z > .02; float l = 0.; if (fr) { if (abs(y - 1.262 - .035 * smoothstep(.02, .15, ax)) < .0075 && ax < .15) l = 1.; if (ax < .0065 && y < 1.40) l = 1.; if (ax < .062 && y < 1.24 && (abs(y - 1.195) < .0055 || abs(y - 1.140) < .0055 || abs(y - 1.085) < .0055)) l = .8; if (abs(ax - .070 - (1.2 - y) * .1) < .0060 && y < 1.24) l = .8; if (y > 1.27 && y < 1.36 && ax > .02 && ax < .12 && t > 1.5) r = min(c * 1.14 + .04, 1.); } else { if (ax < .0075) l = 1.; if (abs(y - 1.30 + ax * .5) < .007 && ax > .03 && ax < .15) l = .8; } if (l > 0.) r = mix(r, c * vec3(.50, .32, .34), l); }
  if (sk && ax > .20 && ax < .245 && abs(vR.y - 1.405) < .1 && abs(ax - .222) < .006) r = c * vec3(.56, .38, .38);
  if (paint && uFace > 2.5) { vec3 g = floor(vR * 26.), f = fract(vR * 26.) - .5; if (length(f) < .40 && hn(g) > .42) r *= vec3(.32, .24, .24); }
  if ((sk || paint) && vR.y > 1.5 && vR.z > .05) {
    vec3 ink = vec3(.09, .04, .07); float ey = vR.y - 1.640;
    if (uFace > .5 && uFace < 1.5) { vec3 b = t > 1.5 ? vec3(1., .97, .88) : t > .5 ? vec3(.80, .72, .74) : vec3(.48, .40, .52); r = b; float e = length(vec2(ax - .032, ey)); if (e < .030) r = vec3(.86, .08, .32); if (e < .0225) r = ink; if (ax < .010 && ey < -.018 && ey > -.040) r = ink; if (abs(ey + .062 - ax * ax * 4.) < .0055 && ax < .05) r = ink; if (abs(ey + .062) < .016 && ax < .046 && fract(ax * 44. + .25) < .36) r = ink; if (abs(ey - .055) < .012 && ax < .012) r = vec3(1., .5, .05); }
    else { if (sk && abs(ey - .031 - ax * .10) < .0075 && ax > .010 && ax < .056) r = ink; vec2 e = vec2(ax - .032, ey); if (abs(e.x) < .0205 && abs(e.y) < .0115) { r = vec3(1., .98, .94); if (abs(e.x + .003) < .0085) r = ink; if (e.y > .005) r = ink; } if (sk && abs(ey + .061) < .0062 && ax < .025) r = fem ? vec3(.80, .10, .18) : c * vec3(.48, .24, .24); }
  }
  if (K > 5.5) r = min(c * 1.6 + .2, 1.);
  r = mix(r, uFlashC, uFlash); o0 = vec4(r, 1.); o1 = vec4((vZ + 4.) / 8., (K * 16. + uId * 8. + 4.) / 255., t / 3., 1.); }`;
export class Arcade {
  constructor(R, o0 = {}) {
    this.VH = o0.VH || VH; this.PPM = o0.PPM || PPM; this.GY = o0.GY || GY; this.minW = o0.minW || 384; this.maxW = o0.maxW || 620; this.cy = 0; this.R = R; this.vw = 480; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40); this.cam.position.z = 12; this.cx = 0; this.held = [null, null];
    const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.spr = new THREE.WebGLRenderTarget(4, 4, { ...o, count: 2, type: THREE.UnsignedByteType }); this.out = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
    this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d', { willReadFrequently: false }); this.bg = document.createElement('canvas'); this.bgx = this.bg.getContext('2d'); const f = (v) => ({ value: v }); const T = (c) => { const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; return t; }; this.mkT = T; this.fxT = T(this.cv); this.bgT = T(this.bg);
    this.u = { b: f(this.bgT), s: f(this.spr.textures[0]), i: f(this.spr.textures[1]), f: f(this.fxT), px: f(new THREE.Vector2(480, this.VH)), dark: f(0), sh: f(new THREE.Vector2()), flash: f(0), amb: f(new THREE.Vector3(1, 1, 1)), lm: f(null), ul: f(0) };
    this.comp = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: vsQ, fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D b, s, i, f; uniform vec2 px, sh; uniform vec3 amb; uniform float dark, flash, ul; uniform sampler2D lm;
      void main(){ vec2 p = (floor(v * px) + .5) / px, e = 1. / px; vec3 c = texture2D(b, p + sh * e).rgb; c = mix(c, c * vec3(.16, .10, .34), dark); if (flash > .5) c = 1. - c * .5;
        vec2 q = p + sh * e; vec4 a = texture2D(s, q), m = texture2D(i, q); vec4 mu = texture2D(i, q + vec2(0., e.y)), md = texture2D(i, q - vec2(0., e.y)), ml = texture2D(i, q - vec2(e.x, 0.)), mr = texture2D(i, q + vec2(e.x, 0.)); vec3 ink = vec3(.07, .03, .08);
        if (a.a > .5) { vec3 k = a.rgb * amb; float z = m.r * 8.; vec4 zz = vec4(mu.r, md.r, ml.r, mr.r) * 8. - z; vec4 on = vec4(mu.a, md.a, ml.a, mr.a); vec4 near = step(vec4(.085), zz) * step(.5, on); float id = m.g; vec4 df = step(vec4(.02), abs(vec4(mu.g, md.g, ml.g, mr.g) - id)) * step(.5, on);
          if (dot(near, vec4(1.)) > .5) k = ink + k * .16; else if (df.x + df.w > .5) k *= vec3(.52, .44, .52); c = k; }
        else if (mu.a + md.a + ml.a + mr.a > .5) c = ink;
        if (ul > .5) { vec3 L = texture2D(lm, p).rgb * 1.7; vec2 bp = mod(floor(v * px), 4.); float by = mod(bp.x * 2. + bp.y * 3. + bp.x * bp.y, 4.) / 4. - .375; L = floor(L * 9. + .5 + by * .8) / 9.; c *= L; }
        c = floor(c * 15. + .5) / 15.; vec4 t = texture2D(f, p); if (t.a > .5) c = t.rgb / t.a; gl_FragColor = vec4(c, 1.); }` });
    this.uu = { t: f(this.out.texture), px: f(new THREE.Vector2(480, this.VH)), sc: f(4), scan: f(0) }; this.up = new THREE.ShaderMaterial({ uniforms: this.uu, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: vsQ, fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float sc, scan; void main(){ vec2 q = v * px - .5, i = floor(q), f = fract(q); f = clamp((f - .5) * sc + .5, 0., 1.); vec2 e = 1. / px, a = (i + .5) * e; vec3 c = mix(mix(texture2D(t, a).rgb, texture2D(t, a + vec2(e.x, 0.)).rgb, f.x), mix(texture2D(t, a + vec2(0., e.y)).rgb, texture2D(t, a + e).rgb, f.x), f.y); gl_FragColor = vec4(c, 1.); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp); q.frustumCulled = false; this.q = q; this.qs = new THREE.Scene(); this.qs.add(q); this.oc = new THREE.Camera(); this.L = new THREE.Vector3(-.42, .72, .55).normalize();
  }
  size(W, H, pr) { const asp = W / H; this.vw = Math.round(clamp(this.VH * asp, this.minW, this.maxW) / 2) * 2; const s = Math.min(W / this.vw, H / this.VH); this.vp = [0, 0, W, H]; const w = this.vw * s, h = this.VH * s; this.vp = [(W - w) / 2, asp < 1 ? H - h - Math.min(H * .10, 96) : (H - h) / 2, w, h]; this.spr.setSize(this.vw, this.VH); this.out.setSize(this.vw, this.VH); for (const c of [this.cv, this.bg]) { c.width = this.vw; c.height = this.VH; } this.fxT.dispose(); this.bgT.dispose(); this.u.px.value.set(this.vw, this.VH); this.uu.px.value.set(this.vw, this.VH); this.uu.sc.value = Math.max(1, s * pr); this.cam.left = -this.vw / 2 / this.PPM; this.cam.right = this.vw / 2 / this.PPM; this.cam.bottom = -(this.VH - this.GY) / this.PPM; this.cam.top = this.GY / this.PPM; this.cam.updateProjectionMatrix(); }
  // give a 3D body its sprite clothes: same skeleton and pose, different paint and proportions
  dress(b, id, k = 1) { const G = (v) => 1 + (v - 1) * k;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexColors: true, side: THREE.DoubleSide, vertexShader: SPR_VS, fragmentShader: SPR_FS, uniforms: { uFace: b.u.uFace, uFlash: b.u.uFlash, uFlashC: b.u.uFlashC, uAlpha: b.u.uAlpha, uTint: b.u.uTint, uT: b.u.uT, uId: { value: id }, uHX: { value: 0 }, uL: { value: this.L } } });
    b.mat3 = b.mesh.material; b.mesh.material = m; b.arc = m; const B = b.B; B.head.scale.setScalar(G(1.17)); for (const s of ['L', 'R']) { B['ha' + s].scale.setScalar(G(1.30)); B['fa' + s].scale.set(1, G(1.20), G(1.20)); B['ua' + s].scale.set(1, G(1.13), G(1.13)); B['ft' + s].scale.setScalar(G(1.24)); B['sh' + s].scale.set(G(1.10), 1, G(1.10)); }
    for (const r of b.ribbons) { const c = new THREE.Color(r.r.c).convertLinearToSRGB(); r.mesh.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { c: { value: c }, uId: { value: id }, uAlpha: b.u.uAlpha }, vertexShader: 'in vec3 position, normal; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out float z; out float n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); z = w.z; n = abs(normal.z); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'precision highp float; in float z, n; uniform vec3 c; uniform float uId, uAlpha; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b; void main(){ if (uAlpha < .99 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard; a = vec4(n > .5 ? c : c * .62, 1.); b = vec4((z + 4.) / 8., (112. + uId * 8. + 4.) / 255., .66, 1.); }' }); }
  }
  sx(x) { return Math.round((x - this.cx) * this.PPM + this.vw / 2); } sy(y) { return Math.round(this.GY - (y - this.cy) * this.PPM); }
  render(scene) {
    const R = this.R; R.setRenderTarget(this.spr); const c0 = new THREE.Color(); R.getClearColor(c0); const a0 = R.getClearAlpha(); R.setClearColor(0, 0); R.clear(); this.cam.position.x = this.cx; this.cam.position.y = this.cy; const bg = scene.background; scene.background = null; const keep = []; for (const o of scene.children) if (o.visible && !o.userData.spr) { o.visible = false; keep.push(o); } R.render(scene, this.cam); for (const o of keep) o.visible = true; scene.background = bg;
    this.fxT.needsUpdate = true; this.bgT.needsUpdate = true; this.q.material = this.comp; R.setRenderTarget(this.out); R.render(this.qs, this.oc); R.setRenderTarget(null); R.setClearColor('#0c0510', 1); R.clear(); const v = this.vp; R.setViewport(v[0], v[1], v[2], v[3]); this.q.material = this.up; R.render(this.qs, this.oc); const s = R.getSize(new THREE.Vector2()); R.setViewport(0, 0, s.x, s.y); R.setClearColor(c0, a0);
  }
}
