// Spray. The wave's own mist is a stateless GPU system (every particle is a function of time), the board's spray is simulated.
import * as THREE from 'three';
import { WAVE_GLSL } from './wave.js';
import { NOISE_GLSL } from './sky.js';

const FRAG = `precision highp float; varying vec2 vQ; varying float vA, vDrop, vSh; varying vec3 vW; uniform sampler2D tPuff; uniform vec3 uSun, uSunCol, uAmb, uFoamCol; uniform samplerCube env; uniform float uHaze;
  void main(){ vec3 t = texture2D(tPuff, vQ).xyz; float a = mix(t.x, t.z, vDrop) * vA; if (a < .012) discard; vec3 V = normalize(cameraPosition - vW); float vs = max(dot(-V, uSun), 0.);
    vec3 c = uFoamCol * (uAmb * (.85 + .3 * t.y) + uSunCol * vSh * (.28 + .42 * t.y + .75 * pow(vs, 5.) * (1. - .5 * a))); float d = length(cameraPosition - vW); c = mix(c, textureLod(env, vec3(-V.x, .03, -V.z), 4.).rgb, 1. - exp(-d / uHaze)); gl_FragColor = vec4(c, a); }`;

export class WaveSpray {
  constructor(scene, water, tex, n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    const a = new Float32Array(n * 4), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 4] = Math.random(); a[i * 4 + 1] = Math.random(); a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = Math.random(); b[i * 2] = i % 10 < 4 ? 0 : i % 10 < 8 ? 1 : 2; b[i * 2 + 1] = Math.random(); }
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(b, 2));
    const w = water.u; this.u = { tA: w.tA, tB: w.tB, uH: w.uH, uCurl: w.uCurl, uBend: w.uBend, uTime: w.uTime, uBarrel: w.uBarrel, uSun: w.uSun, uSunCol: w.uSunCol, uAmb: w.uAmb, uFoamCol: w.uFoamCol, env: w.env, uHaze: w.uHaze, tPuff: { value: tex.puff }, uCS: { value: 8 }, uHollow: { value: 1 }, uWind: { value: 1 }, uCam: { value: new THREE.Vector3() }, uAspect: { value: 1 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: FRAG,
      vertexShader: `precision highp float; attribute vec4 aR; attribute vec2 aK; varying vec2 vQ; varying float vA, vDrop, vSh; varying vec3 vW; uniform float uBarrel, uCS, uHollow, uWind; ${NOISE_GLSL} ${WAVE_GLSL.replace(/float ss\(.*\n/, '')}
      void main(){ float life = aK.x < .5 ? mix(.9, 1.7, aR.y) : aK.x < 1.5 ? mix(1.0, 2.4, aR.y) : mix(1.2, 2.6, aR.y); float sH = sqrt(uH / 3.); life *= sH;
        float ph = uTime / life + aR.x, cyc = floor(ph), t = fract(ph) * life, k = t / life; vec4 r = fract(aR * vec4(1., 7.13, 3.7, 5.3) + vec4(h11(cyc + aR.x * 91.), h11(cyc * 1.7 + aR.y * 57.), h11(cyc * 2.3 + aR.z * 33.), h11(cyc * 3.1 + aR.w * 71.)));
        float curl0 = uCurl - uCS * t; vec4 a; vec3 p, v; float sz, al; vDrop = 0.; vSh = 1.; float h3 = uH / 3.;
        if (aK.x < .5) { float d = -.75 - pow(r.x, 1.3) * (uBarrel + 2.6); float x = curl0 + d * uH; float u = mix(9.2, 6.1, uHollow) ; a = wfetch(tA, u, d); p = vec3(x, a.y * uH + .1, a.x * uH + wzoff(x) + .1 * uH * uHollow);
          float pw = smoothstep(-.7, -1.7, d); v = vec3((r.y - .35) * 3.2, 2.0 + 4.6 * r.z * r.z, .6 + 3.4 * r.w) * sH * mix(.5, 1., pw); p += v * t + vec3(0., -4.6, 0.) * t * t * .85; sz = mix(.22, .95, r.w) * h3 * (.55 + 1.5 * k); al = .62 * smoothstep(0., .08, k) * (1. - k) * pw; vDrop = step(.72, aR.z); vSh = .75; }
        else if (aK.x < 1.5) { float d = mix(3.2, -uBarrel - 2.5, pow(r.x, .8)); float x = curl0 + d * uH; a = wfetch(tA, mix(4.2, 5.6, r.y), d); p = vec3(x, a.y * uH, a.x * uH + wzoff(x)); v = vec3((r.w - .5) * 1.2, .9 + 2.4 * r.z, -(3.5 + 6.5 * r.y) * uWind) * sH; p += v * t * (1. - .25 * k) + vec3(0., -1.3, 0.) * t * t; sz = mix(.16, .8, r.z) * h3 * (.6 + 2.0 * k); al = .30 * smoothstep(0., .1, k) * (1. - k) * smoothstep(3.2, .8, d) * uWind; vDrop = step(.62, aR.z); al *= mix(1., 2., vDrop); }
        else { float d = -uBarrel - 1.2 - r.x * 12.; float x = curl0 + d * uH; a = wfetch(tA, mix(4., 9., r.y), d); p = vec3(x, a.y * uH, a.x * uH + wzoff(x)); v = vec3((r.w - .5) * 2.6, 1.2 + 3.6 * r.z, .2 + 2.5 * r.y) * sH; p += v * t + vec3(0., -2.6, 0.) * t * t; sz = mix(.35, 1.25, r.z) * h3 * (.6 + 1.3 * k); al = .46 * smoothstep(0., .1, k) * (1. - k) * (1. - r.x * .7); vDrop = step(.86, aR.z); }
        float rot = aR.w * 6.283 + (aR.z - .5) * 2. * t; vec2 q = position.xy; vec2 qr = vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot)); vec4 mv = viewMatrix * vec4(p, 1.); al *= smoothstep(.6, 2.6, -mv.z); mv.xy += qr * sz; vW = p; vQ = (q * .5 + .5) * .5 + vec2(step(.5, aR.y), step(.5, aR.w)) * .5; vA = al; gl_Position = projectionMatrix * mv; }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  setBeach(b) { this.u.uCS.value = b.wave.speed * .8; this.u.uHollow.value = b.wave.hollow; this.u.uWind.value = b.wind || 1; }
}

export class BoardSpray {
  constructor(scene, water, tex, cap) {
    this.cap = cap; this.i = 0; this.p = new Float32Array(cap * 3); this.v = new Float32Array(cap * 3); this.d = new Float32Array(cap * 4); this.l = new Float32Array(cap); this.m = new Float32Array(cap); this.s = new Float32Array(cap); this.g = new Float32Array(cap); this.al = new Float32Array(cap);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = cap;
    this.aP = new THREE.InstancedBufferAttribute(this.p, 3); this.aD = new THREE.InstancedBufferAttribute(this.d, 4); this.aV = new THREE.InstancedBufferAttribute(this.v, 3); this.aV.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aV', this.aV); this.aP.setUsage(THREE.DynamicDrawUsage); this.aD.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.aP); g.setAttribute('aD', this.aD);
    const w = water.u, m = new THREE.ShaderMaterial({ uniforms: { uSun: w.uSun, uSunCol: w.uSunCol, uAmb: w.uAmb, uFoamCol: w.uFoamCol, env: w.env, uHaze: w.uHaze, tPuff: { value: tex.puff }, uRef: this.ref = { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: FRAG,
      vertexShader: `precision highp float; attribute vec3 aP, aV; attribute vec4 aD; uniform vec3 uRef; varying vec2 vQ; varying float vA, vDrop, vSh; varying vec3 vW; void main(){ float r = aD.z, rot = r * 40.; vec2 q = position.xy; vec4 mv = viewMatrix * vec4(aP, 1.); vec2 sv = (viewMatrix * vec4(aV - uRef, 0.)).xy; float sl = length(sv); vec2 dr = sl > .01 ? sv / sl : vec2(1., 0.); float st = 1. + min(sl * .16, 1.7); vec2 rq = mix(vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot)), q, step(1.25, st)); mv.xy += (dr * rq.x * st + vec2(-dr.y, dr.x) * rq.y / sqrt(st)) * aD.x; vW = aP; vSh = 1.; vDrop = aD.w; vA = aD.y * smoothstep(.4, 1.6, -mv.z); vQ = (q * .5 + .5) * .5 + vec2(step(.5, fract(r * 7.)), step(.5, fract(r * 13.))) * .5; gl_Position = projectionMatrix * mv; }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, grav, alpha = .7, drop = 0) { const i = this.i; this.i = (i + 1) % this.cap; const k = i * 3; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz; this.l[i] = this.m[i] = life; this.s[i] = size; this.g[i] = grav; this.al[i] = alpha; this.d[i * 4 + 2] = Math.random(); this.d[i * 4 + 3] = drop; }
  update(dt, wind) { const { p, v, d, l, m, s, g, cap } = this, dr = Math.exp(-1.5 * dt); for (let i = 0; i < cap; i++) { if (l[i] <= 0) { d[i * 4 + 1] = 0; d[i * 4] = 0; continue; } l[i] -= dt; const k = i * 3; v[k + 1] -= g[i] * dt; v[k] *= dr; v[k + 1] *= Math.exp(-.5 * dt); v[k + 2] = v[k + 2] * dr - wind * dt; p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; const t = Math.max(0, l[i] / m[i]), q = 1 - t; d[i * 4] = s[i] * (.45 + 1.9 * Math.sqrt(q)); d[i * 4 + 1] = this.al[i] * Math.min(1, q * 7) * t * (.4 + .6 * t); } this.aP.needsUpdate = this.aD.needsUpdate = this.aV.needsUpdate = true; }
  clear() { this.l.fill(0); }
}

// Foam trail behind the board. Points are stored in water coordinates, so the trail is carried up the face as the wave moves in.
export class Trail {
  constructor(scene, water, tex, n = 90) {
    this.n = n; this.pts = []; const g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 9); this.uv = new Float32Array(n * 9); this.aP = new THREE.BufferAttribute(this.pos, 3); this.aU = new THREE.BufferAttribute(this.uv, 3); g.setAttribute('position', this.aP); g.setAttribute('aU', this.aU);
    const ix = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(ix); const w = water.u;
    const m = new THREE.ShaderMaterial({ uniforms: { uSunCol: w.uSunCol, uAmb: w.uAmb, uFoamCol: w.uFoamCol, tFoam: w.tFoam }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec3 aU; varying vec3 vU; varying vec3 vW; void main(){ vU = aU; vW = position; vec4 mv = viewMatrix * vec4(position, 1.); mv.z += .05; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'precision highp float; varying vec3 vU, vW; uniform sampler2D tFoam; uniform vec3 uSunCol, uAmb, uFoamCol; void main(){ float e = abs(vU.x), a = vU.z; vec3 f = texture2D(tFoam, vec2(vU.x * .13, vU.y * .13)).xyz, h = texture2D(tFoam, vec2(vU.x * .33 + .3, vU.y * .36)).xyz; float c = a * (1. - smoothstep(.2, 1., e)) * 1.12 + a * .4 * smoothstep(.5, .8, e) * (1. - smoothstep(.8, 1., e)); float k = smoothstep(1.02 - c, 1.38 - c, f.x * .6 + h.x * .45 + c * .45); if (k < .02) discard; gl_FragColor = vec4(uFoamCol * (uAmb * (.7 + .5 * h.y) + uSunCol * .5 * (.45 + .7 * f.y)), k * min(.85, a * 1.4)); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh); this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.dist = 0;
  }
  clear() { this.pts.length = 0; }
  // on = board touching water; (x,u) current contact point; rise = how fast water climbs the face
  update(dt, wave, x, u, on, width, strength, rise) {
    const P = this.pts, W = wave; const last = P[0]; if (last) { const d = Math.hypot(x - last.x, 0) + Math.abs(u - last.u) * .8; if (d > .28 || !last.on !== !on) { this.dist += d; P.unshift({ x, u, on, w: width, s: strength, age: 0, d: this.dist }); } else { last.x = x; last.u = u; last.w = width; last.s = Math.max(last.s * .98, strength); } } else P.unshift({ x, u, on, w: width, s: strength, age: 0, d: 0 }); if (P.length > this.n) P.length = this.n;
    const e = .15; for (const p of P) { if (p === P[0]) continue; p.age += dt; W.pos(p.x, p.u, this.v); W.pos(p.x, Math.max(0, p.u - e), this.w); const mpu = this.v.distanceTo(this.w) / e; p.u = Math.max(1, p.u - rise * dt / Math.max(mpu, .2)); }
    for (let i = 0; i < this.n; i++) { const p = P[Math.min(i, P.length - 1)], q = P[Math.min(i + 1, P.length - 1)], o = P[Math.max(0, Math.min(i, P.length - 1) - 1)]; const w = p.w * (1 + p.age * 1.5); W.pos(p.x, p.u, this.v); let dx = o.x - q.x, du = o.u - q.u; W.pos(p.x, Math.max(0, p.u - e), this.w); const mpu = Math.max(this.v.distanceTo(this.w) / e, .2); const dl = Math.hypot(dx, du * mpu) || 1; const nx = du * mpu / dl, nu = -dx / dl / mpu; const al = i < P.length && p.on ? p.s * Math.exp(-p.age * .95) * Math.min(1, (P.length - i) / 14) * Math.min(1, Math.max(0, i - 2) / 3) : 0;
      for (let j = 0; j < 3; j++) { const s = j - 1, k = i * 9 + j * 3; W.pos(p.x + nx * w * s, Math.max(0, Math.min(13.5, p.u + nu * w * s)), this.v); this.pos[k] = this.v.x; this.pos[k + 1] = this.v.y + .012; this.pos[k + 2] = this.v.z; this.uv[k] = s * w * 1.0; this.uv[k] = s; this.uv[k + 1] = p.d; this.uv[k + 2] = al; } }
    this.aP.needsUpdate = this.aU.needsUpdate = true;
  }
}
