#!/usr/bin/env python3
"""Sculpts the Swell World surfer from smooth signed-distance shapes, meshes and skins it, and writes surfer_mesh.js.
Needs: numpy scikit-image fast-simplification.   Usage: python3 build_surfer.py ../../Web/site/games/swellworld/surfer_mesh.js"""
import sys, base64, json
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification as fs

V = lambda *a: np.array(a, np.float32)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def cone(p, a, b, r1, r2):
    ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (r1 + (r2 - r1) * t)
def ell(p, c, r, rot=0.):
    q = p - c
    if rot: ca, sa = np.cos(rot), np.sin(rot); q = np.stack([q[..., 0], q[..., 1] * ca - q[..., 2] * sa, q[..., 1] * sa + q[..., 2] * ca], -1)
    r = np.array(r, np.float32); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

J = dict(hips=V(0, .95, 0), spine=V(0, 1.08, 0), chest=V(0, 1.24, -.01), neck=V(0, 1.475, -.015), head=V(0, 1.56, .0),
         shl=V(.175, 1.405, -.01), ell=V(.455, 1.405, -.02), wrl=V(.705, 1.405, 0), hal=V(.86, 1.40, .0), hpl=V(.092, .915, 0), knl=V(.105, .49, .012), anl=V(.11, .085, -.02), tol=V(.125, .025, .13))

def body(p, shorts):
    m = p.copy(); m[..., 0] = np.abs(m[..., 0])
    d = ell(m, V(0, 1.27, -.005), (.158, .20, .108))                       # rib cage
    d = smin(d, ell(m, V(0, 1.09, .0), (.128, .16, .09)), .06)            # waist
    d = smin(d, ell(m, V(0, .95, -.005), (.152, .115, .105)), .06)        # pelvis
    d = smin(d, ell(m, V(.075, 1.325, .075), (.082, .06, .036)), .025)    # chest
    d = smin(d, ell(m, V(.10, 1.29, -.075), (.075, .13, .045)), .04)      # lats
    d = smin(d, ell(m, V(.07, .90, -.065), (.082, .09, .075)), .03)       # glutes
    d = smin(d, cone(m, V(0, 1.43, -.03), V(.16, 1.415, -.02), .058, .05), .05)  # traps
    d = smin(d, cone(m, V(0, 1.42, -.02), V(0, 1.56, .0), .062, .054), .035)
    for y in (1.05, 1.115, 1.18): d = smin(d, ell(m, V(.036, y, .083), (.031, .028, .014)), .012)
    # arm
    a = ell(m, V(.195, 1.408, -.012), (.074, .066, .064)); a = smin(a, cone(m, J['shl'], J['ell'], .05, .037), .03)
    a = smin(a, ell(m, V(.31, 1.418, .012), (.085, .038, .037)), .02); a = smin(a, ell(m, V(.32, 1.39, -.03), (.09, .036, .036)), .02)
    a = smin(a, cone(m, J['ell'], J['wrl'], .039, .024), .02); a = smin(a, ell(m, V(.53, 1.408, -.008), (.085, .037, .041)), .02)
    h = ell(m, V(.755, 1.403, .004), (.052, .016, .042)); 
    for i, (z, l) in enumerate(((.036, .072), (.014, .084), (-.009, .078), (-.031, .06))): h = smin(h, cone(m, V(.785, 1.403, z * .85), V(.795 + l, 1.397 - .004 * i, z * 1.25), .0098, .0072), .008)
    h = smin(h, cone(m, V(.735, 1.40, .034), V(.79, 1.392, .078), .0125, .009), .012); a = smin(a, h, .016); d = smin(d, a, .035)
    # leg
    l = cone(m, J['hpl'], J['knl'], .083, .05); l = smin(l, ell(m, V(.108, .72, .022), (.07, .17, .068)), .04); l = smin(l, ell(m, V(.10, .70, -.03), (.06, .16, .055)), .03)
    l = smin(l, ell(m, V(.106, .495, .028), (.043, .05, .036)), .02); l = smin(l, cone(m, J['knl'], J['anl'], .046, .029), .03); l = smin(l, ell(m, V(.108, .355, -.032), (.049, .115, .05)), .03)
    f = cone(m, V(.11, .045, -.045), V(.118, .035, .06), .036, .035); f = smin(f, ell(m, V(.123, .024, .115), (.043, .021, .06)), .03); f = np.maximum(f, .003 - m[..., 1])
    d = smin(d, smin(l, f, .025), .03)
    # head
    h = ell(m, V(0, 1.655, -.006), (.075, .094, .094)); h = smin(h, ell(m, V(0, 1.60, .028), (.054, .062, .062)), .03); h = smin(h, ell(m, V(0, 1.553, .062), (.026, .02, .02)), .025)
    h = smin(h, cone(m, V(0, 1.638, .092), V(0, 1.606, .108), .008, .0135), .012); h = smin(h, ell(m, V(.028, 1.66, .078), (.024, .007, .014)), .012)
    h = np.maximum(h, -ell(m, V(.030, 1.640, .098), (.017, .010, .014))) ; h = smin(h, ell(m, V(.0, 1.578, .087), (.024, .0085, .012)), .008)
    h = smin(h, ell(m, V(.079, 1.63, -.008), (.010, .029, .018), .2), .008); d = smin(d, h, .022)
    # hair: a tousled cap, kept off the face
    n = .006 * np.sin(p[..., 0] * 95 + p[..., 1] * 40) + .005 * np.sin(p[..., 2] * 88 + p[..., 0] * 60 + 1) + .004 * np.sin(p[..., 1] * 130)
    hr = ell(m, V(0, 1.668, -.018), (.090, .102, .108)) + n; hr = smin(hr, ell(m, V(0, 1.59, -.062), (.066, .065, .045)) + n, .03)
    hr = np.maximum(hr, (p[..., 2] - .052) * .8 - (p[..., 1] - 1.70) * .75); hr = np.maximum(hr, 1.545 - p[..., 1])
    if shorts:
        s = ell(m, V(0, .965, -.005), (.168, .10, .124)); s = smin(s, ell(m, V(.07, .90, -.066), (.098, .105, .092)), .03)
        s = smin(s, cone(m, V(.095, .90, -.004), V(.118, .60, .0), .104, .098), .03); s = np.maximum(np.maximum(s, m[..., 1] - 1.0), .575 - m[..., 1])
        s += .0035 * np.sin(m[..., 1] * 70 + m[..., 0] * 50) * np.clip((.95 - m[..., 1]) * 4, 0, 1)
        return d, hr, s
    return d, hr, None

BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR']
def seg(n):
    R = lambda v: v * V(-1, 1, 1); s = lambda a, b, r: (a, b, r)
    t = dict(hips=s(V(0, .90, 0), V(0, 1.0, 0), .13), spine=s(V(0, 1.06, 0), V(0, 1.17, 0), .12), chest=s(V(0, 1.24, 0), V(0, 1.39, -.01), .15), neck=s(J['neck'], V(0, 1.53, 0), .055), head=s(V(0, 1.6, 0), V(0, 1.70, 0), .09),
             uaL=s(J['shl'] + V(.03, 0, 0), J['ell'], .045), faL=s(J['ell'], J['wrl'], .035), haL=s(J['wrl'], J['hal'], .03), thL=s(J['hpl'] - V(0, .05, 0), J['knl'], .075), shL=s(J['knl'], J['anl'], .045), ftL=s(J['anl'], J['tol'], .035))
    if n in t: return t[n]
    a, b, r = t[n[:-1] + 'L']; return R(a), R(b), r
def weights(v):
    W = []
    for n in BONES:
        a, b, r = seg(n); ab = b - a; t = np.clip(((v - a) @ ab) / (ab @ ab), 0, 1); d = np.linalg.norm(v - a - t[:, None] * ab, axis=1); w = 1 / (np.maximum(d / r, .25) ** 7)
        if n[-1] in 'LR' and n not in (): w = w * ((v[:, 0] > -.012) if n[-1] == 'L' else (v[:, 0] < .012))
        W.append(w)
    W = np.stack(W, 1); W /= W.sum(1, keepdims=True); idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1); w /= w.sum(1, keepdims=True); return idx.astype(np.uint8), w

def mesh(shorts, tris):
    h = .0068; lo = V(-.93, -.012, -.16); hi = V(.93, 1.80, .20); n = np.ceil((hi - lo) / h).astype(int)
    ax = [lo[i] + h * np.arange(n[i], dtype=np.float32) for i in range(3)]; parts = [None, None, None]; out = [[], [], []]
    for i0 in range(0, n[0], 40):
        P = np.stack(np.meshgrid(ax[0][i0:i0 + 40], ax[1], ax[2], indexing='ij'), -1); r = body(P, shorts)
        for k in range(3):
            if r[k] is not None: out[k].append(r[k].astype(np.float32))
    vs, ns, fsx, reg, off = [], [], [], [], 0
    for k, share in ((0, .74), (1, .12), (2, .14)):
        if not out[k]: continue
        F = np.concatenate(out[k], 0); v, f, _, _ = marching_cubes(F, 0.0, spacing=(h, h, h)); v = v.astype(np.float32) + lo
        tgt = int(tris * share); v, f = fs.simplify(v, f.astype(np.int32), target_count=min(tgt, len(f) - 10), agg=3)
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); nn = np.zeros_like(v)
        for q in range(3): np.add.at(nn, f[:, q], fn)
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        c = v.mean(0); 
        if (fn * (v[f].mean(1) - V(0, 1, 0))).sum() < 0: f = f[:, ::-1]; nn = -nn
        vs.append(v); ns.append(nn); fsx.append(f + off); reg.append(np.full(len(v), k)); off += len(v)
    return np.concatenate(vs), np.concatenate(ns), np.concatenate(fsx), np.concatenate(reg)

def pack(shorts, tris):
    v, n, f, r = mesh(shorts, tris); wi, ww = weights(v); 
    wi[r == 1] = [4, 0, 0, 0]; ww[r == 1] = [1, 0, 0, 0]
    assert len(v) < 65536; w8 = np.round(ww * 255).astype(np.uint8); b = lambda a: base64.b64encode(a.tobytes()).decode()
    print('shorts' if shorts else 'suit', len(v), 'verts', len(f), 'tris')
    return dict(pos=b(np.round(v * 16000).astype(np.int16)), nor=b(np.round(n * 127).astype(np.int8)), idx=b(f.astype(np.uint16)), wi=b(wi), ww=b(w8), reg=b(r.astype(np.uint8)))

if __name__ == '__main__':
    out = dict(bones=BONES, joints={k: [round(float(x), 4) for x in v] for k, v in J.items()}, shorts=pack(True, 15000), suit=pack(False, 13000))
    open(sys.argv[1], 'w').write('// Generated by Tools/swellworld/build_surfer.py - do not edit by hand.\nexport default ' + json.dumps(out) + ';\n')
