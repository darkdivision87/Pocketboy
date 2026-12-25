// Sky: gradient, sun and ray-marched cumulus, rendered once per beach into a cube map. The dome, the water's reflections
// and the light on the surfer all read the same cube, so everything agrees and it costs almost nothing per frame.
import * as THREE from 'three';

export const NOISE_GLSL = `
float ss(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t*t*(3. - 2.*t); }
float h11(float n){ return fract(sin(n) * 43758.5453); }
float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn2(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;

const FRAG = `precision highp float; varying vec3 vD;
uniform vec3 uSun, uSunCol, uZen, uHor, uGlow, uCloudLit, uCloudDark; uniform float uCover, uCloudH, uCirrus, uAurora, uStars, uSeed, uSteps;
${NOISE_GLSL}
vec3 base(vec3 d){
  float y = max(d.y, 0.); vec3 c = mix(uHor, uZen, 1. - exp(-y * 3.6)); float s = max(dot(d, uSun), 0.);
  c += uGlow * (pow(s, 5.) * .32 + pow(s, 28.) * .55 + pow(s, 260.) * 1.4) + uHor * .28 * exp(-y * 12.);
  return c; }
float dens(vec3 p, float lod){
  float h = (p.y - 900.) / uCloudH; if (h < 0. || h > 1.) return 0.;
  vec2 q = p.xz * .00050 + uSeed; q += (vec2(vn2(q * 1.7 + 4.), vn2(q * 1.7 + 31.)) - .5) * 1.1; q = mat2(.8, .6, -.6, .8) * q; float cov = vn2(q) * .5 + vn2(q * 2.3 + 9.) * .5;
  float cell = ss(1. - uCover, 1. - uCover + .20, cov);
  float shape = cell * ss(0., .07, h) * (1. - ss(.25, 1., h / (.35 + .65 * cell)));
  if (shape < .01) return 0.;
  vec3 r = p * .0030; float b1 = 1. - abs(vn3(r) * 2. - 1.), b2 = 1. - abs(vn3(r * 2.4 + 3.) * 2. - 1.); float n = b1 * .46 + b2 * .28 + vn3(r * 5.6 + 7.) * .18 + (lod > .5 ? .035 : vn3(r * 11.) * .07);
  return clamp((shape * 1.12 - (1. - n) * 1.0) * 2.3, 0., 1.); }
void main(){
  vec3 d = normalize(vD); vec3 rd = vec3(d.x, max(d.y, -.02), d.z); vec3 c = base(rd);
  if (uStars > 0.) { vec3 g = floor(d * 170.); float st = step(.9965, h31(g + 5.)); vec3 f = fract(d * 170.) - .5; c += uStars * st * ss(.4, .0, length(f)) * vec3(.8,.9,1.) * ss(.02,.3,d.y); }
  if (uAurora > 0. && d.y > .02) { vec3 a = vec3(0.); float jit = h31(d * 900.);
    for (int i = 0; i < 26; i++) { float hh = 1. + (float(i) + jit) * .055; vec2 p = d.xz / (d.y + .18) * hh; float w = fbm2(p * .55 + 3.); float r = abs(sin((p.x * .55 + p.y * .28 + w * 3.4) * 1.6)); float b = pow(1. - r, 9.) * (.4 + .9 * vn2(p * vec2(5., 5.)));
      vec3 col = mix(vec3(.08, 1., .42), vec3(.55, .16, .9), ss(1.35, 2.3, hh)); a += col * b * exp(-(hh - 1.) * 1.7); }
    c += a * uAurora * .12 * ss(.03, .22, d.y); }
  if (uCirrus > 0. && d.y > .02) { vec2 p = d.xz / (d.y + .12); float n = fbm2(p * vec2(.7, 2.3) + fbm2(p * 1.1) * 1.8 + uSeed); float k = ss(.5, .95, n) * ss(.04, .3, d.y); c = mix(c, uCloudLit * .92, k * uCirrus * .6); }
  if (d.y > .008 && uCover > .01) {
    float t0 = 900. / d.y, t1 = min((900. + uCloudH) / d.y, t0 + 9000.); if (t0 < 60000.) {
      float N = uSteps, st = (t1 - t0) / N, T = 1.; vec3 acc = vec3(0.); float t = t0 + st * h31(d * 731.); float mu = dot(d, uSun);
      float ph = .86 + .7 * pow(max(mu, 0.), 6.) + 1.6 * pow(max(mu, 0.), 40.);
      for (int i = 0; i < 64; i++) { if (float(i) >= N || T < .03) break; vec3 p = d * t; float de = dens(p, 0.);
        if (de > .01) { float sh = 0.; for (int k = 1; k <= 4; k++) sh += dens(p + uSun * float(k * k) * 38., 1.) * float(k);
          float li = exp(-sh * .27), pw = 1. - exp(-de * 4.); float hh = (p.y - 900.) / uCloudH; vec3 col = mix(uCloudDark * (1.05 + .55 * hh), uCloudLit * ph, li * mix(1., pw, .45));
          float a = 1. - exp(-de * st * .016); acc += T * a * col; T *= 1. - a; }
        t += st; }
      float fog = exp(-t0 * .000045); acc = mix(base(rd) * (1. - T), acc, fog); c = c * T + acc; } }
  gl_FragColor = vec4(min(c, vec3(24.)), 1.);
}`;

export class Sky {
  constructor(renderer, scene, quality) {
    this.r = renderer; const size = quality.sky;
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.cam = new THREE.CubeCamera(.1, 10, this.rt); this.bakeScene = new THREE.Scene();
    const v3 = () => ({ value: new THREE.Vector3() }), f = (x) => ({ value: x });
    this.u = { uSun: v3(), uSunCol: v3(), uZen: v3(), uHor: v3(), uGlow: v3(), uCloudLit: v3(), uCloudDark: v3(), uCover: f(.5), uCloudH: f(1500), uCirrus: f(.5), uAurora: f(0), uStars: f(0), uSeed: f(0), uSteps: f(quality.cloudSteps) };
    const box = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: FRAG }));
    this.bakeScene.add(box);
    this.domeU = { env: { value: this.rt.texture }, uSun: this.u.uSun, uDisc: v3() };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: this.domeU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
      fragmentShader: 'precision highp float; varying vec3 vD; uniform samplerCube env; uniform vec3 uSun, uDisc; void main(){ vec3 d = normalize(vD); vec3 c = textureLod(env, vec3(d.x, max(d.y, .0), d.z), 0.).rgb; float s = dot(d, uSun); c += uDisc * smoothstep(.99982, .99993, s) * clamp(1.6 - dot(c, vec3(.1)), .15, 1.); gl_FragColor = vec4(c, 1.); }' }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.pm = new THREE.PMREMGenerator(renderer);
  }
  bake(b) {
    const s = b.sky, u = this.u, set = (k, a) => u[k].value.set(a[0], a[1], a[2]);
    u.uSun.value.copy(b.sunDir); set('uZen', s.zen); set('uHor', s.hor); set('uGlow', s.glow); set('uCloudLit', s.lit); set('uCloudDark', s.dark);
    u.uCover.value = s.cover; u.uCloudH.value = s.cloudH || 1500; u.uCirrus.value = s.cirrus || 0; u.uAurora.value = s.aurora || 0; u.uStars.value = s.stars || 0; u.uSeed.value = s.seed || 0;
    this.domeU.uDisc.value.set(...s.disc);
    const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.cam.update(this.r, this.bakeScene); this.r.toneMapping = tm;
    if (this.env) this.env.dispose(); this.env = this.pm.fromCubemap(this.rt.texture); return this.env.texture;
  }
}
