// Riding model. State lives on the wave surface as (x along the crest, u up the face) plus a heading; airs are ballistic.
import * as THREE from 'three';
import { newFrame } from './wave.js';
import { clamp, lerp, sstep, damp, angDiff } from './util.js';
const V = () => new THREE.Vector3(), G = 9.8;

export class Ride {
  constructor(wave) { this.wave = wave; this.F = newFrame(); this.p = V(); this.vel = V(); this.f = new THREE.Vector3(1, 0, 0); this.n = new THREE.Vector3(0, 1, 0); this.up = new THREE.Vector3(0, 1, 0); this.D = V(); this.S = V(); this.t1 = V(); this.t2 = V(); this.q = new THREE.Quaternion(); this.ev = []; }
  reset(b, board, chill) {
    this.b = b; this.bd = board; this.chill = chill; this.C = b.wave.speed; this.H = b.wave.H; this.wave.curl = 0; this.x = this.H * 1.9; this.u = 7.4; this.th = -.75; this.v = this.C * .75; this.air = false; this.t = 0; this.tube = 0; this.tubeT = 0; this.foamT = 0; this.dead = 0; this.done = false; this.turn = 0; this.steer = 0; this.load = 0; this.spin = 0; this.flip = 0; this.grabT = 0; this.airT = 0; this.maxTh = 0; this.snapCd = 0; this.lipT = 0; this.fade = 0; this.dist = 0; this.ev.length = 0; this.thHist = []; this.cs = this.C * .8; this.carve = 0; this.landT = 0; this.wave.pos(this.x, this.u, this.p); this.lean = 0; this.stallV = 0; this.pumpV = 0; this.yaw = 0; this.hollow = b.wave.hollow > .5;
  }
  get d() { return (this.x - this.wave.curl) / this.H; }
  emit(k, o) { this.ev.push(Object.assign({ k }, o)); }

  // i: steer (-1 down the face .. +1 up the face), pump, stall, jump (held), jumpUp (released), grab
  step(dt, i) {
    const W = this.wave, F = this.F, H = this.H, C = this.C, L = this.b.wave.barrel; this.t += dt; this.snapCd -= dt; this.landT -= dt;
    // the curl peels down the line and keeps the rider company
    const d = this.d; let want = C * (.84 + .06 * Math.sin(this.t * .37) + .05 * Math.sin(this.t * .83)); want *= lerp(1, 1.75, sstep(1.5, 5.5, d)) * lerp(1, this.chill ? .72 : .86, sstep(-.4, -L * .9, d)); if (this.finish) want = C * 1.7; this.cs = damp(this.cs, want, 1.6, dt); W.curl += this.cs * dt;
    this.steer = damp(this.steer, i.steer, 9, dt); this.stallV = damp(this.stallV, i.stall ? 1 : 0, 6, dt); this.pumpV = damp(this.pumpV, i.pump ? 1 : 0, 6, dt);
    if (this.dead) return this.stepDead(dt); if (this.air) return this.stepAir(dt, i);

    W.frame(this.x, this.u, F); const steep = clamp(F.Tu.y, 0, 1), s = Math.sin(this.th), c = Math.cos(this.th); const vf = clamp(this.v / C, .35, 1.3);
    // carving
    const rate = this.steer * 2.75 * this.bd.turn * lerp(.75, 1.12, clamp(vf, 0, 1)); let dth = rate;
    const top = this.hollow && d < .35 ? 9.15 : 7.15, height = clamp((12.4 - this.u) / (12.4 - 7), 0, 1);
    if (Math.abs(i.steer) < .12) { const drift = -.10 - .10 * steep; const hold = clamp((height - (d < .4 && this.hollow ? .34 : .5)) * -1.4, -.8, .8) + drift; dth += angDiff(hold, this.th) * (this.chill ? 2.9 : 1.7); }
    else if (this.chill && Math.abs(this.th) > 2.0 && Math.sign(this.th) === Math.sign(this.steer)) dth *= .25;
    if (this.u < top + .9 && this.th > 0) dth -= (2.2 + 3.5 * sstep(top + .9, top, this.u)) * (i.steer > .3 && d > .4 ? .22 : 1);   // the lip pushes the nose back down
    this.th += dth * dt; if (this.th > Math.PI) this.th -= 6.2832; if (this.th < -Math.PI) this.th += 6.2832; this.turn = damp(this.turn, dth, 10, dt);
    // speed: gravity down the face, lift from water drawn up the wall, drag that sets the trim speed
    this.D.copy(F.Tx).multiplyScalar(c).addScaledVector(F.Tu, s); const vm = C * 1.42 * this.bd.speed;
    let a = -G * this.D.y * .9 + C * (.50 * steep + .10) * (.45 + .55 * c) + this.pumpV * C * .32 * (.3 + steep) - (this.v * this.v) / (vm * vm) * C * .62 - this.stallV * this.v * .75 - Math.abs(this.turn) * this.v * .055; if (this.u > 12.2) a -= this.v * .10 * (this.u - 12.2);
    if (d < -.2 && !this.hollow) a += C * .3; if (this.chill && d < -.5) a += C * .35 * sstep(-.5, -L, d) * (1 - this.stallV);
    this.v = clamp(this.v + a * dt, C * .28, C * 1.75);
    const rise = C * (.085 + .10 * steep) * (1 - .8 * sstep(top + 1, top, this.u)); const da = (this.v * s + rise) * dt; this.x += this.v * c * F.Tx.x * dt; this.u -= da / Math.max(F.mpu, .15); this.dist += this.v * dt;
    if (this.u > 13.1) this.u = 13.1;
    // off the top
    const vUp = this.v * s;
    if (this.u < top) {
      if (!this.hollow || d > .35) { if (vUp > C * .30 && d > -.6) return this.launch(1, vUp); this.u = top; this.lipT += dt; if (this.th > 0) this.th = damp(this.th, -.5, 7, dt); }
      else { this.u = top; if (this.th > .1) { this.th = damp(this.th, -.35, 9, dt); if (!this.chill && vUp > C * .55) return this.wipe('ceiling'); } }
    }
    // jumping: hold to load, release to pop
    if (i.jump) this.load = Math.min(1, this.load + dt * 2.6); else if (this.load > 0) { const p = this.load; this.load = 0; if (!(this.hollow && d < .1)) return this.launch(0, Math.max(0, vUp), p); }
    this.wave.pos(this.x, this.u, this.p); W.frame(this.x, this.u, F); this.D.copy(F.Tx).multiplyScalar(Math.cos(this.th)).addScaledVector(F.Tu, Math.sin(this.th)).normalize();
    // turns worth points
    const hs = this.thHist; hs.push([this.t, this.th, height]); while (hs.length && hs[0][0] < this.t - .75) hs.shift(); const swing = hs[0][1] - this.th; this.maxTh = Math.max(this.maxTh * Math.exp(-dt * .5), Math.abs(this.th));
    if (this.snapCd < 0 && height > .62 && swing > 1.05 && hs[0][1] > .35 && this.th < .1) { this.snapCd = 1.1; this.emit('snap', { power: clamp(swing * vf / 1.9, .5, 1.6), late: d < .6 }); this.maxTh = 0; }
    else if (this.snapCd < 0 && this.maxTh > 1.75 && Math.abs(this.th) < .9) { this.snapCd = 1.1; this.emit('cutback', { power: clamp(this.maxTh / 2.1, .8, 1.5) }); this.maxTh = 0; }
    this.carve = damp(this.carve, clamp(Math.abs(this.turn) / 2.6, 0, 1) * clamp(vf, 0, 1.2), 12, dt);
    // tube riding
    const inT = this.hollow && d < -.12 && d > -L - .95 && this.u > 8.6; this.tube = damp(this.tube, inT ? 1 : 0, inT ? 5 : 7, dt);
    if (inT) { this.tubeT += dt; this.emit('tube', { t: this.tubeT, dt, deep: clamp(-d / L, 0, 1) }); } else if (this.tubeT > 0 && d > .1) { if (this.tubeT > .7) this.emit('tubeEnd', { t: this.tubeT }); this.tubeT = 0; }
    // caught by the whitewater
    const lim = this.hollow ? -L - .8 : -1.7; if (d < lim) { this.foamT += dt * (this.chill ? .8 : 1.5); if (this.foamT > 1.15) return this.wipe('foam'); } else this.foamT = Math.max(0, this.foamT - dt * .7);
    this.orient(dt);
  }
  orient(dt) {
    this.f.lerp(this.D, 1 - Math.exp(-18 * dt)).normalize(); const bank = clamp(this.turn * .30, -.85, .85); const F = this.F; this.t1.crossVectors(this.f, F.N).normalize(); this.t2.crossVectors(this.t1, this.f).normalize();   // deck normal
    this.n.copy(this.t2).multiplyScalar(Math.cos(bank)).addScaledVector(this.t1, -Math.sin(bank)).normalize();   // t1 points down the face when trimming: a turn up the face rolls the deck uphill
    const lean = clamp(this.turn * .22, -.75, .75); this.lean = damp(this.lean, lean, 9, dt); this.S.copy(this.n).multiplyScalar(.62); this.S.y += .62; this.S.addScaledVector(this.t1, -this.lean); this.up.lerp(this.S.normalize(), 1 - Math.exp(-14 * dt)).normalize();
  }
  launch(lip, vUp, load = 0) {
    this.air = true; this.airT = 0; this.spin = 0; this.flip = 0; this.grabT = 0; this.load = 0; const k = this.bd.air * Math.sqrt(this.H / 5) ** .7; this.vel.copy(this.D).multiplyScalar(this.v); const boost = lip ? 3.4 + vUp * .30 : 3.4 + 3.2 * load + (this.u < 9 ? 1.4 : 0) + vUp * .25;
    this.vel.y = Math.max(this.vel.y * (lip ? .62 : .5), 0) + boost * k; this.vel.y = Math.min(this.vel.y, Math.sqrt(2 * G * Math.min(9.5, 1.35 * this.H + 1))); this.vel.x = Math.max(this.vel.x, this.C * .72); this.yaw = Math.atan2(this.f.z, this.f.x); this.yaw0 = this.yaw; this.lipAir = lip; this.air0 = this.p.y; this.top = this.p.y; this.emit('launch', { lip });
  }
  surfaceY(x, z) { // highest rideable water at (x, z): returns [y, u]
    let by = -1e9, bu = 12.5, pz = 0, py = 0; const a = this.t1; for (let k = 0; k <= 44; k++) { const u = 13.6 - k * .2; this.wave.pos(x, u, a); if (k && ((pz >= z && a.z <= z) || (pz <= z && a.z >= z))) { const t = (z - pz) / ((a.z - pz) || 1e-6), y = py + (a.y - py) * t; if (y > by) { by = y; bu = u + .2 - .2 * t; } } pz = a.z; py = a.y; } return [by, bu];
  }
  stepAir(dt, i) {
    this.airT += dt; const g = G * .92; this.vel.y -= g * dt; const v = this.vel; this.p.addScaledVector(v, dt); this.top = Math.max(this.top, this.p.y); this.dist += this.v * dt;
    // steer the landing back onto the face
    const W = this.wave, tu = this.lipAir ? 9.7 : 10.4; W.pos(this.p.x, tu, this.t2); const tl = Math.max(.12, (v.y + Math.sqrt(Math.max(0, v.y * v.y + 2 * g * Math.max(0, this.p.y - this.t2.y)))) / g); v.z = damp(v.z, clamp((this.t2.z - this.p.z) / tl, -9, 9), 3.5, dt); v.x = damp(v.x, clamp(this.cs * 1.05 + (this.d < .8 ? 2 : 0), 4, 40), .8, dt);
    this.x = this.p.x; const w = 6.6 * this.bd.air ** .5; if (Math.abs(i.steer) > .15) this.spin += i.steer * w * dt; else { const near = Math.round(this.spin / Math.PI) * Math.PI; if (this.chill || this.airT > .5) this.spin = damp(this.spin, near, this.chill ? 5 : 2.2, dt); }
    if (i.pump || i.stall) this.flip += (i.pump ? 1 : -1) * 5.6 * dt; else { const nf = Math.round(this.flip / 6.2832) * 6.2832; this.flip = damp(this.flip, nf, this.chill ? 5 : 2.4, dt); }
    if (i.jump) this.grabT += dt;
    const base = lerp(this.yaw, 0, Math.min(1, this.airT * 1.2)), y = base - this.spin; this.f.set(Math.cos(y), clamp(v.y * .045, -.45, .45), Math.sin(y)).normalize(); this.t1.crossVectors(this.f, this.t2.set(0, 1, 0)).normalize(); this.n.crossVectors(this.t1, this.f).normalize();
    if (this.flip) { this.q.setFromAxisAngle(this.t1, this.flip); this.f.applyQuaternion(this.q); this.n.applyQuaternion(this.q); } this.up.lerp(this.n, 1 - Math.exp(-16 * dt)).normalize(); this.tube = damp(this.tube, 0, 6, dt); this.carve = 0;
    const [sy, su] = this.surfaceY(this.p.x, this.p.z);
    if (this.p.y <= sy && v.y < 0 && this.airT > .15) {
      const se = Math.abs(this.spin / Math.PI - Math.round(this.spin / Math.PI)) * 180, fe = Math.abs(this.flip / 6.2832 - Math.round(this.flip / 6.2832)) * 360, half = Math.round(Math.abs(this.spin) / Math.PI), flips = Math.round(Math.abs(this.flip) / 6.2832); const lim = this.chill ? 80 : 46;
      this.u = clamp(su, this.hollow && this.d < .3 ? 9.3 : 7.5, 13); W.pos(this.p.x, this.u, this.p); this.air = false; if (se > lim || fe > lim * 1.35) return this.wipe('landing'); this.th = -.55; this.v = clamp(Math.hypot(v.x, v.y * .55), this.C * .7, this.C * 1.35); this.landT = .5; this.thHist.length = 0; W.frame(this.x, this.u, this.F); this.D.copy(this.F.Tx).multiplyScalar(Math.cos(this.th)).addScaledVector(this.F.Tu, Math.sin(this.th)).normalize(); this.turn = 0;
      this.emit('land', { t: this.airT, deg: half * 180, flips, grab: this.grabT > .22, clean: se < 18 && fe < 25, height: this.top - this.air0, lip: this.lipAir });
    }
  }
  wipe(why) { this.dead = .001; this.air = false; this.vel.set(this.v * .55, 3.2, 1.5); this.tubeT = 0; this.emit('wipe', { why }); }
  stepDead(dt) { this.dead += dt; this.vel.y -= G * dt; this.vel.x = damp(this.vel.x, this.cs * .5, 1.5, dt); this.vel.z = damp(this.vel.z, 1, 2, dt); this.p.addScaledVector(this.vel, dt); this.x = this.p.x; const [sy] = this.surfaceY(this.p.x, this.p.z); const fl = Math.max(sy, -.5) - .55 + .25 * Math.sin(this.dead * 5); if (this.p.y < fl) { this.p.y = damp(this.p.y, fl, 12, dt); this.vel.y = Math.max(this.vel.y, 0); } this.q.setFromAxisAngle(this.t1.set(.4, .5, .75).normalize(), dt * 6.5 * Math.exp(-this.dead * .7)); this.f.applyQuaternion(this.q).normalize(); this.n.applyQuaternion(this.q).normalize(); this.up.applyQuaternion(this.q).normalize(); this.tube = damp(this.tube, 0, 5, dt); this.carve = 0; }
}
// A competent surfer for the title screen and for automated play-testing.
export function autopilot(r, t) {
  const H = r.H, d = r.d, i = { steer: 0, pump: false, stall: false, jump: false }; if (r.air) { i.steer = r.airT < .9 && r.lipAir ? 1 : 0; i.jump = r.airT > .15 && r.airT < .7; return i; }
  const h = (12.4 - r.u) / 5.4, ph = t % 17; if (r.hollow && ph > 9.5 && ph < 15) { i.stall = d > -.75; i.steer = clamp((.36 - h) * 2.2 - r.th * 1.4, -1, 1) * .7; return i; }
  if (r._go === undefined) r._go = 1; if (h > .82) r._go = -1; if (h < .16) r._go = 1; if (d < -.2) { i.steer = clamp((.3 - h) - r.th, -1, 1); i.pump = true; return i; }
  const tgt = r._go > 0 ? (d > 2.6 ? 2.1 : 1.0) : -.8; i.steer = clamp(angDiff(tgt, r.th) * 1.9, -1, 1); i.pump = r._go < 0; if (ph > 7 && ph < 7.3) i.jump = true; return i;
}
