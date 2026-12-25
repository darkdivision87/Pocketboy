#!/usr/bin/env python3
"""Sculpts the Golpe Maestro fighters from signed-distance shapes, skins them and writes one binary model per fighter.
Needs numpy, scikit-image, fast-simplification.  Usage: python3 build_fighters.py ../../Web/site/games/golpemaestro/models [name ...]"""
import sys, os, json, struct
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification as fs
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../swellworld'))
from build_surfer import V, smin, cone, ell, J, BONES, seg
H = .0072
def box(p, c, r, k=.01): q = np.abs(p - c) - (np.array(r, np.float32) - k); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - k
def torus(p, c, R, r, ax=1):
    q = p - c; o = [i for i in range(3) if i != ax]; return np.hypot(np.hypot(q[..., o[0]], q[..., o[1]]) - R, q[..., ax]) - r
def shell(d, t): return np.abs(d) - t
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def body(m, b):
    """m: points with |x|.  b: build (chest, waist, hip, arm, leg, neck multipliers, bust, abs)"""
    B, W, HP, A, L, N = b['chest'], b['waist'], b['hip'], b['arm'], b['leg'], b['neck']
    d = ell(m, V(0, 1.27, -.005), (.158 * B, .20, .108 * B)); d = smin(d, ell(m, V(0, 1.09, 0), (.128 * W, .16, .09 * W)), .06); d = smin(d, ell(m, V(0, .95, -.005), (.152 * HP, .115, .105 * HP)), .06)
    if b['bust']: d = smin(d, ell(m, V(.068, 1.285, .085), (.062, .062, .055)), .025)
    else: d = smin(d, ell(m, V(.075 * B, 1.325, .075 * B), (.085 * B, .062, .038 * B)), .022)
    d = smin(d, ell(m, V(.10 * B, 1.29, -.075), (.075 * B, .13, .045)), .04); d = smin(d, ell(m, V(.07 * HP, .90, -.06), (.082 * HP, .09, .075 * HP)), .03)
    d = smin(d, cone(m, V(0, 1.43, -.03), V(.16, 1.415, -.02), .058 * N, .05 * B), .05); d = smin(d, cone(m, V(0, 1.42, -.02), V(0, 1.56, 0), .062 * N, .054 * N), .035)
    if b['abs']:
        for y in (1.05, 1.115, 1.18): d = smin(d, ell(m, V(.036 * W, y, .083 * W), (.031, .028, .014)), .012)
    a = ell(m, V(.195, 1.408, -.012), (.074 * A, .066 * A, .064 * A)); a = smin(a, cone(m, J['shl'], J['ell'], .05 * A, .037 * A), .03); a = smin(a, ell(m, V(.31, 1.418, .012), (.085, .038 * A, .037 * A)), .02); a = smin(a, ell(m, V(.32, 1.39, -.03), (.09, .036 * A, .036 * A)), .02)
    a = smin(a, cone(m, J['ell'], J['wrl'], .039 * A, .025 * A), .02); a = smin(a, ell(m, V(.53, 1.408, -.008), (.085, .037 * A, .041 * A)), .02)
    h = box(m, V(.768, 1.403, .002), (.046, .035, .043), .022)                                                      # closed fist
    for z in (.030, .010, -.010, -.029): h = smin(h, ell(m, V(.806, 1.408, z), (.018, .030, .0115)), .004)
    h = smin(h, cone(m, V(.74, 1.385, .035), V(.79, 1.378, .022), .014, .012), .006); a = smin(a, h * 1., .014); d = smin(d, a, .035)
    l = cone(m, J['hpl'], J['knl'], .083 * L, .05 * L); l = smin(l, ell(m, V(.108, .72, .022), (.07 * L, .17, .068 * L)), .04); l = smin(l, ell(m, V(.10, .70, -.03), (.06 * L, .16, .055 * L)), .03)
    l = smin(l, ell(m, V(.106, .495, .028), (.043 * L, .05, .036 * L)), .02); l = smin(l, cone(m, J['knl'], J['anl'], .046 * L, .029 * L), .03); l = smin(l, ell(m, V(.108, .355, -.032), (.049 * L, .115, .05 * L)), .03)
    f = cone(m, V(.11, .045, -.045), V(.118, .035, .06), .036, .035); f = smin(f, ell(m, V(.123, .024, .115), (.043, .021, .06)), .03); f = np.maximum(f, .003 - m[..., 1]); d = smin(d, smin(l, f, .025), .03); return d
def head(m, fem=0, jaw=1.):
    h = ell(m, V(0, 1.655, -.006), (.075, .094, .094)); h = smin(h, ell(m, V(0, 1.60, .028), (.054 * jaw, .062, .062)), .03); h = smin(h, ell(m, V(0, 1.553, .062), (.026 * jaw, .02, .02)), .025); h = smin(h, cone(m, V(0, 1.638, .092), V(0, 1.606, .106 if fem else .110), .008, .011 if fem else .0145), .012)
    h = smin(h, ell(m, V(.028, 1.66, .078), (.024, .007, .014)), .012); h = np.maximum(h, -ell(m, V(.030, 1.640, .098), (.017, .010, .014))); h = smin(h, ell(m, V(0, 1.578, .087), (.024, .0095 if fem else .0085, .012)), .008); return smin(h, ell(m, V(.079, 1.63, -.008), (.010, .029, .018), .2), .008)
def hairn(p, a=1.): return a * (.006 * np.sin(p[..., 0] * 95 + p[..., 1] * 40) + .005 * np.sin(p[..., 2] * 88 + p[..., 0] * 60 + 1) + .004 * np.sin(p[..., 1] * 130))
def cap(p, m, vol=1., n=1.): h = ell(m, V(0, 1.668, -.018), (.090 * vol, .102 * vol, .108 * vol)) + hairn(p, n); h = np.maximum(h, (p[..., 2] - .052) * .8 - (p[..., 1] - 1.70) * .75); return np.maximum(h, 1.555 - p[..., 1])
def grow(d, t, lo=None, hi=None, m=None, x0=None, x1=None):
    r = d - t
    if lo is not None: r = np.maximum(r, lo - m[..., 1])
    if hi is not None: r = np.maximum(r, m[..., 1] - hi)
    if x0 is not None: r = np.maximum(r, x0 - m[..., 0])
    if x1 is not None: r = np.maximum(r, m[..., 0] - x1)
    return r
def boots(m, bd, top, t=.012): b = grow(bd, t, None, top, m, None, .3); return np.minimum(b, np.maximum(box(m, V(.118, .012, .03), (.05, .016, .115), .012), -1))
def gloves(m, bd, x0, t=.010): return grow(bd, t, 1.2, 1.6, m, x0)
def pants(m, bd, lo, hi=1.0, t=.014, flare=0.):
    p = grow(bd, t, lo, hi, m, None, .32)
    if flare: p = smin(p, np.maximum(cone(m, V(.108, .45, -.005), V(.115, .10, .0), .062, .062 + flare), lo - m[..., 1]), .02)
    return p
def belt(m, bd, y, h, t=.022): return np.maximum(grow(bd, t, y - h, y + h, m, None, .32), 0 * m[..., 0] - 1)
def skirt(p, y0, y1, r0, r1, th=.006, wav=0.):
    q = np.hypot(p[..., 0] * .93, p[..., 2]); t = np.clip((y0 - p[..., 1]) / (y0 - y1), 0, 1); an = np.arctan2(p[..., 2], p[..., 0]); r = r0 + (r1 - r0) * t ** .8 + wav * t * np.sin(an * 11); d = np.abs(q - r) * .72 - th; return np.maximum(np.maximum(d, p[..., 1] - y0), y1 - p[..., 1])

def neckhole(d, p): return np.maximum(d, -np.maximum(np.hypot(p[..., 0], p[..., 2] + .02) - .088, 1.425 - p[..., 1]))
STD = dict(chest=1., waist=1., hip=1., arm=1., leg=1., neck=1., bust=0, abs=1)
def bld(**k): return dict(STD, **k)
# every fighter returns a list of parts: (kind, colour, sdf, bone override or None).  kind: 0 skin 1 cloth 2 metal 3 hair 4 leather 5 mask/face paint 6 glow
def rayo(p, m):
    b = body(m, bld(chest=1.12, arm=1.16, leg=1.08, neck=1.15)); h = head(m); mask = np.maximum(h - .006, -ell(m, V(.031, 1.640, .100), (.022, .013, .03))); mask = np.maximum(mask, -ell(m, V(0, 1.580, .10), (.026, .013, .03))); neck = grow(b, .006, 1.475, 1.6, m, None, .09)
    bolt = lambda c: np.minimum(cone(m, c + V(-.02, .05, 0), c + V(.012, .004, .006), .008, .008), cone(m, c + V(.012, .004, .006), c + V(-.008, -.05, .004), .008, .004))
    fin = np.maximum(np.abs(p[..., 0]) - .007, ell(p, V(0, 1.72, -.03), (.02, .075, .115)))
    return [(0, '#b27a50', smin(b, h, .022), 0), (5, '#1b49c9', np.minimum(mask, neck), 0), (5, '#f5c33b', fin, 'head'), (1, '#1b49c9', pants(m, b, .13, 1.0, .0105), 0), (2, '#f5c33b', belt(m, b, .985, .035, .016), 'hips'), (2, '#f5c33b', ell(p, V(0, .985, .125), (.07, .05, .014)), 'hips'), (4, '#f4f4f8', boots(m, b, .40), 0), (4, '#f4f4f8', gloves(m, b, .60), 0), (2, '#f5c33b', np.minimum(bolt(V(.165, .72, .045)), grow(b, .016, .385, .405, m, None, .3)), 0)]
def itzel(p, m):
    b = body(m, bld(chest=.90, waist=.84, hip=1.03, arm=.86, leg=1.02, neck=.84, bust=1, abs=0)); h = head(m, 1, .92); hr = smin(cap(p, m, 1.0, .5), ell(p, V(0, 1.70, -.115), (.045, .05, .05)) + hairn(p, .5), .02)
    fe = np.minimum.reduce([ell(p @ np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]], np.float32).T - V(0, 0, 0), V(1.72 * np.sin(-a) * 0 + 1.70 * np.sin(a) * 1., 1.70 * np.cos(a) + .12, -.05), (.016, .10, .008)) for a in np.radians([-9, -4.5, 0, 4.5, 9])])
    top = grow(b, .010, 1.19, 1.375, m, None, .185); yoke = np.maximum(shell(ell(m, V(0, .965, 0), (.20, .075, .15)), .022), np.abs(p[..., 1] - .965) - .05)
    return [(0, '#a06a44', smin(b, h, .022), 0), (3, '#17100c', hr, 'head'), (1, '#1fae9b', fe, 'head'), (2, '#e8b23a', np.maximum(shell(ell(m, V(0, 1.668, -.012), (.094, .104, .110)), .006), np.abs(p[..., 1] - 1.715) - .013), 'head'), (1, '#c4402b', top, 0), (4, '#7b4a2a', yoke, 'hips'), (1, '#f3ead6', skirt(p, .945, .70, .165, .215, .006, .008), None), (4, '#7b4a2a', grow(b, .013, .43, .56, m, None, .3), 0), (4, '#7b4a2a', grow(b, .011, 1.2, 1.6, m, .57, .70), 0), (4, '#8a5a34', np.minimum(grow(b, .007, None, .055, m), grow(b, .008, .10, .135, m, None, .3)), 0), (2, '#1fae9b', torus(m, V(0, 1.455, .012), .082, .013), 'chest')]
def ocelotl(p, m):
    b = body(m, bld(chest=1.18, arm=1.22, leg=1.16, neck=1.2)); h = head(m, 0, 1.08)
    hel = ell(m, V(0, 1.675, -.02), (.112, .118, .128)); hel = smin(hel, ell(m, V(0, 1.715, .085), (.066, .045, .075)), .03); hel = smin(hel, ell(m, V(.078, 1.785, -.03), (.030, .034, .016)), .016); hel = np.maximum(hel, -ell(m, V(0, 1.628, .10), (.066, .060, .12))); hel = np.maximum(hel, 1.50 - p[..., 1]); hel = smin(hel, ell(m, V(0, 1.55, -.09), (.10, .09, .04)), .03)
    teeth = np.minimum(cone(m, V(.040, 1.690, .135), V(.038, 1.655, .138), .008, .002), cone(m, V(.018, 1.690, .150), V(.018, 1.672, .152), .006, .002)); eye = ell(m, V(.040, 1.742, .118), (.013, .010, .010)); nose = ell(p, V(0, 1.722, .158), (.018, .012, .010))
    man = grow(b, .014, 1.27, 1.52, m, None, .25); return [(0, '#8d5a38', smin(b, h, .022), 0), (5, '#d9962f', np.minimum(hel, man), 0), (2, '#fff4d8', teeth, 'head'), (6, '#48e08a', eye, 'head'), (4, '#2a1a12', nose, 'head'), (1, '#f0e2c0', np.maximum(np.maximum(box(p, V(0, .80, .115), (.085, .17, .012), .008), -9), p[..., 1] - .97), 'hips'), (1, '#b3261e', grow(b, .014, .86, .965, m, None, .3), 0), (2, '#e3a92f', belt(m, b, .975, .022, .022), 'hips'), (4, '#d9962f', np.minimum(grow(b, .012, .16, .40, m, None, .3), grow(b, .012, 1.2, 1.6, m, .58, .71)), 0), (4, '#6b4326', np.minimum(grow(b, .007, None, .05, m), grow(b, .008, .09, .12, m, None, .3)), 0), (2, '#1fa38c', np.minimum(torus(m, V(0, 1.462, .02), .098, .015), ell(p, V(0, 1.375, .135), (.035, .035, .012))), 'chest')]
def valentina(p, m):
    b = body(m, bld(chest=.90, waist=.80, hip=1.02, arm=.84, leg=.98, neck=.82, bust=1, abs=0)); h = head(m, 1, .90); hr = cap(p, m, 1.0, .4)
    brim = np.maximum(np.abs(p[..., 1] - 1.735 - 1.4 * np.clip(np.hypot(p[..., 0], p[..., 2] + .01) - .15, 0, 1) ** 1.3) * .7 - .008, np.hypot(p[..., 0], p[..., 2] + .01) - .285); crown = smin(ell(p, V(0, 1.775, -.01), (.088, .10, .100)), cone(p, V(0, 1.76, -.01), V(0, 1.86, -.01), .085, .045), .02); crown = np.maximum(crown, 1.73 - p[..., 1])
    jac = neckhole(grow(b, .014, 1.09, 1.52, m, None, .69), p); jac = np.maximum(jac, -np.maximum(np.abs(p[..., 0]) - .035, .02 - p[..., 2])); bow = np.minimum(ell(m, V(.036, 1.435, .098), (.036, .022, .014)), ell(m, V(.022, 1.385, .112), (.014, .038, .008)))
    trim = np.minimum(torus(p, V(0, 1.735 + .100, -.01), .284, .010), torus(p, V(0, 1.752, -.01), .092, .008)); return [(0, '#c08a62', smin(b, h, .022), 0), (3, '#2a1710', hr, 'head'), (1, '#7a1230', np.minimum(brim, crown), 'head'), (2, '#e9c46a', trim, 'head'), (1, '#fbf3e4', grow(b, .008, 1.08, 1.44, m, None, .09), 0), (1, '#7a1230', jac, 0), (1, '#d92b4b', bow, 'chest'), (2, '#e9c46a', np.minimum(grow(b, .018, 1.2, 1.6, m, .655, .685), grow(b, .018, 1.095, 1.115, m, None, .2)), 0), (1, '#7a1230', skirt(p, 1.03, .40, .118, .315, .006, .022), None), (2, '#e9c46a', np.maximum(skirt(p, 1.03, .40, .125, .322, .007, .022), p[..., 1] - .435), None), (4, '#3a1c12', boots(m, b, .37, .012), 0), (1, '#2a1018', grow(b, .009, .35, .97, m, None, .3), 0)]
def tepito(p, m):
    b = body(m, bld(chest=1.02, waist=.95, arm=1.08, leg=.98, neck=1.05)); h = head(m, 0, 1.0); hr = np.maximum(cap(p, m, .985, .15), 1.63 - p[..., 1]); gl = ell(m, V(.782, 1.402, .004), (.092, .072, .080)); gl = smin(gl, ell(m, V(.76, 1.385, .062), (.045, .032, .03)), .015); gl = np.minimum(gl, grow(b, .016, 1.2, 1.6, m, .655, .715))
    sh = ell(m, V(0, .955, -.005), (.172, .11, .13)); sh = smin(sh, ell(m, V(.07, .90, -.066), (.102, .11, .095)), .03); sh = smin(sh, cone(m, V(.10, .90, -.004), V(.128, .585, 0), .108, .108), .03); sh = np.maximum(np.maximum(sh, m[..., 1] - 1.0), .565 - m[..., 1]); st = np.maximum(sh - .004, np.maximum(np.abs(p[..., 2] + .005) - .024, .12 - m[..., 0]))
    return [(0, '#a9713f', smin(b, h, .022), 0), (3, '#120d0b', hr, 'head'), (1, '#0f7a45', sh, 0), (1, '#fdfaf0', st, 0), (1, '#d52233', np.minimum(belt(m, b, 1.0, .03, .022), np.maximum(sh - .005, m[..., 1] - .59)), 0), (4, '#d52233', gl, 0), (1, '#fdfaf0', grow(b, .012, .22, .30, m, None, .3), 0), (4, '#101418', boots(m, b, .25, .009), 0)]
def catrina(p, m):
    b = body(m, bld(chest=.86, waist=.74, hip=.98, arm=.76, leg=.90, neck=.78, bust=1, abs=0)); h = head(m, 1, .88); hr = smin(cap(p, m, 1.02, .4), ell(p, V(0, 1.60, -.085), (.075, .10, .05)) + hairn(p, .5), .03)
    fl = []
    for i, a in enumerate(np.linspace(-1.35, 1.35, 7)):
        c = V(.105 * np.sin(a), 1.665 + .105 * np.cos(a), .0); q = p - c; an = np.arctan2(q[..., 1], q[..., 0]); fl.append(ell(p, c, (.040, .040, .026)) + .005 * np.sin(an * 7 + i) + .004 * np.sin(q[..., 2] * 160))
    f1, f2 = np.minimum.reduce(fl[::2]), np.minimum.reduce(fl[1::2]); bod = grow(b, .010, 1.02, 1.40, m, None, .19); slv = grow(b, .008, 1.2, 1.6, m, .17, .735); col = np.maximum(shell(cone(m, V(0, 1.44, -.02), V(0, 1.55, -.02), .10, .125), .007), np.maximum(p[..., 2] - .01, 1.45 - p[..., 1])); col = np.maximum(col, p[..., 1] - 1.55)
    ribs = np.minimum.reduce([np.maximum(grow(b, .015, y - .008, y + .008, m, None, .12), .02 - p[..., 2]) for y in (1.09, 1.13, 1.17, 1.21)]); return [(5, '#f4efe6', smin(b, h, .022), 0), (3, '#0c0a0c', hr, 'head'), (1, '#ff8a12', f1, 'head'), (1, '#c2185b', f2, 'head'), (1, '#1d1226', np.minimum(np.minimum(bod, slv), col), 0), (2, '#f4efe6', ribs, 'chest'), (1, '#1d1226', skirt(p, 1.04, .10, .108, .335, .006, .018), None), (1, '#c2185b', np.maximum(skirt(p, 1.04, .10, .115, .342, .007, .018), np.abs(p[..., 1] - .20) - .035), None), (1, '#ff8a12', np.maximum(skirt(p, 1.04, .10, .116, .343, .007, .018), p[..., 1] - .13), None), (4, '#1d1226', boots(m, b, .22, .010), 0), (1, '#1d1226', grow(b, .009, .20, .99, m, None, .3), 0)]
def tajin(p, m):
    b = body(m, bld(chest=.98, waist=.88, arm=.98, leg=.96, neck=.96)); h = head(m); hr = cap(p, m, .99, .5); fan = np.maximum(np.abs(p[..., 2] + .015) - .008, np.hypot(p[..., 0], p[..., 1] - 1.74) - .15 - .012 * np.cos(np.arctan2(p[..., 0], p[..., 1] - 1.74) * 14)); fan = np.maximum(fan, 1.735 - p[..., 1]); core = np.maximum(np.abs(p[..., 2] + .012) - .014, np.hypot(p[..., 0], p[..., 1] - 1.74) - .075); core = np.maximum(core, 1.735 - p[..., 1])
    capn = np.maximum(shell(ell(m, V(0, 1.668, -.012), (.096, .106, .112)), .008), np.abs(p[..., 1] - 1.725) - .020); sash = np.maximum(grow(b, .021, 1.0, 1.50, m, None, .22), np.abs((p[..., 0] * .72 + (p[..., 1] - 1.22) * .69)) - .055); shirt = neckhole(grow(b, .013, .99, 1.52, m, None, .62), p)
    return [(0, '#97643f', smin(b, h, .022), 0), (3, '#130d0a', hr, 'head'), (1, '#e5322d', fan, 'head'), (2, '#ffd23f', core, 'head'), (2, '#1aa6a0', capn, 'head'), (1, '#fbf8ef', shirt, 0), (1, '#e5322d', np.minimum(sash, grow(b, .020, .955, 1.01, m, None, .3)), 0), (1, '#e5322d', pants(m, b, .20, .99, .014, .012), 0), (2, '#ffd23f', np.minimum(np.maximum(pants(m, b, .20, .99, .018, .013), m[..., 1] - .235), np.maximum(sash - .003, np.abs(np.abs(p[..., 0] * .72 + (p[..., 1] - 1.22) * .69) - .050) - .007)), 0), (4, '#4a2c1b', boots(m, b, .15, .009), 0)]
def fierro(p, m):
    b = body(m, bld(chest=1.36, waist=1.38, hip=1.22, arm=1.44, leg=1.30, neck=1.42, abs=0)); b = smin(b, ell(m, V(0, 1.12, .045), (.165, .15, .12)), .05); h = head(m, 0, 1.16); beard = np.maximum(ell(m, V(0, 1.565, .045), (.068, .062, .062)) + hairn(p, .8), -ell(m, V(0, 1.581, .10), (.028, .010, .03))); beard = np.maximum(beard, p[..., 1] - 1.603); mus = smin(cone(m, V(.006, 1.597, .106), V(.045, 1.585, .082), .011, .006), cone(m, V(.045, 1.585, .082), V(.058, 1.60, .070), .006, .003), .004)
    ov = grow(b, .015, .12, 1.02, m, None, .34); bib = np.maximum(grow(b, .017, 1.0, 1.29, m, None, .125), .0 - p[..., 2]); strap = np.maximum(grow(b, .017, 1.0, 1.6, m, None, .3), np.abs(m[..., 0] - .115) - .022); helm = np.maximum(ell(m, V(0, 1.672, -.012), (.104, .120, .122)), 1.69 - p[..., 1]); helm = np.minimum(helm, np.maximum(ell(p, V(0, 1.70, .02), (.112, .012, .145)), -9)); vis = np.maximum(box(p, V(0, 1.742, .118), (.05, .026, .012), .01), -9)
    return [(0, '#a8714a', smin(b, h, .022), 0), (3, '#2b1c14', np.minimum(beard, mus), 'head'), (2, '#f0a017', helm, 'head'), (6, '#fff0b0', vis, 'head'), (1, '#33506e', np.minimum(np.minimum(ov, bib), strap), 0), (2, '#c9cfd6', ell(m, V(.115, 1.275, .165), (.016, .016, .008)), 'chest'), (4, '#5a3a22', gloves(m, b, .50, .014), 0), (4, '#2a1c14', boots(m, b, .30, .016), 0), (4, '#5a3a22', belt(m, b, 1.0, .028, .024), 'hips'), (2, '#c9cfd6', box(p, V(0, 1.0, .178), (.045, .034, .010), .008), 'hips')]
CAST = dict(rayo=rayo, itzel=itzel, ocelotl=ocelotl, valentina=valentina, tepito=tepito, catrina=catrina, tajin=tajin, fierro=fierro); DROP = {}

def gabe(p, m):
    b = body(m, bld(chest=1.0, waist=.88, arm=1.0, leg=.98, neck=.98)); h = head(m, 0, .96); hr = cap(p, m, 1.05, 1.5); hr = smin(hr, ell(p, V(.02, 1.745, .045), (.065, .032, .055)) + hairn(p, 1.4), .02); hr = smin(hr, ell(p, V(0, 1.60, -.085), (.07, .07, .04)) + hairn(p, 1.4), .03)
    shirt = neckhole(grow(b, .015, .99, 1.52, m, None, .56), p); vest = np.maximum(neckhole(grow(b, .026, 1.03, 1.52, m, None, .185), p), np.where(p[..., 2] > 0, .058 - m[..., 0], -1)); sash = belt(m, b, 1.0, .045, .032); tr = pants(m, b, .30, 1.0, .030, .0); tr = smin(tr, np.maximum(cone(m, V(.105, .70, 0), V(.112, .42, -.01), .098, .080), .30 - m[..., 1]), .03)
    return [(0, '#c48a5e', smin(b, h, .022), 0), (3, '#7a3a1c', hr, 'head'), (1, '#f6ecd4', shirt, 0), (1, '#1d7f86', vest, 0), (1, '#c8283a', sash, 0), (1, '#33406e', tr, 0), (4, '#7a4626', boots(m, b, .34, .014), 0), (2, '#f0b840', grow(b, .013, 1.2, 1.6, m, .58, .70), 0), (2, '#f0b840', ell(p, V(0, 1.0, .125), (.035, .030, .014)), 'hips')]
def watch(p, m):
    b = body(m, bld(chest=1.12, waist=1.0, arm=1.10, leg=1.05, neck=1.1)); h = head(m, 0, 1.0); hel = ell(m, V(0, 1.678, -.012), (.104, .118, .120)); hel = smin(hel, cone(m, V(0, 1.77, -.01), V(0, 1.90, -.03), .045, .006), .05); hel = np.maximum(hel, -ell(m, V(0, 1.640, .12), (.070, .030, .07))); hel = np.maximum(hel, 1.555 - p[..., 1]); q = np.hypot(p[..., 0], p[..., 1] - 1.80); cres = np.maximum(np.maximum(np.abs(p[..., 2] - .10) - .010, q - .072), .058 - np.hypot(p[..., 0], p[..., 1] - 1.822))
    pl = smin(grow(b, .024, 1.16, 1.52, m, None, .20), ell(m, V(.205, 1.425, -.01), (.105, .070, .095)), .02); pl = neckhole(pl, p)
    return [(0, '#a06c48', smin(b, h, .022), 0), (2, '#6a7698', hel, 'head'), (2, '#ffd050', cres, 'head'), (1, '#4a2a6c', grow(b, .014, .98, 1.40, m, None, .60), 0), (2, '#7c88ac', pl, 0), (1, '#5c347e', skirt(p, 1.03, .62, .170, .235, .010, .010), None), (2, '#ffd050', belt(m, b, 1.02, .022, .038), 0), (1, '#2a2440', pants(m, b, .20, .99, .016, .0), 0), (4, '#2e2226', boots(m, b, .42, .016), 0), (4, '#3a2a30', gloves(m, b, .56, .014), 0)]
def regent(p, m):
    b = body(m, bld(chest=1.02, waist=.96, arm=.96, leg=1., neck=.95)); h = head(m, 0, .92); beard = ell(m, V(0, 1.548, .085), (.046, .050, .032)); beard = smin(beard, cone(p, V(0, 1.53, .09), V(0, 1.36, .115), .030, .006), .03) + hairn(p, .4); brow = cone(m, V(.012, 1.676, .098), V(.058, 1.694, .080), .008, .005)
    cr = np.maximum(shell(cone(p, V(0, 1.72, -.015), V(0, 1.86, -.02), .098, .118), .009), np.maximum(1.715 - p[..., 1], p[..., 1] - 1.775 - .055 * np.abs(np.cos(np.arctan2(p[..., 0], p[..., 2] + .015) * 4)))); col = np.maximum(shell(cone(m, V(0, 1.44, -.03), V(0, 1.74, -.10), .11, .20), .009), np.maximum(p[..., 2] + .02, 1.45 - p[..., 1])); col = np.maximum(col, p[..., 1] - 1.70)
    robe = neckhole(grow(b, .020, 1.0, 1.52, m, None, .60), p); sl = np.maximum(shell(cone(m, V(.42, 1.40, -.01), V(.70, 1.37, 0), .070, .125), .008), np.maximum(.40 - m[..., 0], m[..., 0] - .68)); trim = np.maximum(np.abs(p[..., 0]) - .030, np.maximum(robe - .012, -p[..., 2]))
    return [(0, '#c49a80', smin(b, h, .022), 0), (3, '#d8d4e4', np.minimum(beard, brow), 'head'), (2, '#ffc83a', cr, 'head'), (1, '#c02a5c', col, 'chest'), (1, '#2a1c5c', robe, 0), (1, '#2a1c5c', sl, 0), (2, '#ffc83a', trim, 0), (1, '#2a1c5c', skirt(p, 1.04, .10, .165, .33, .010, .014), None), (2, '#ffc83a', np.maximum(skirt(p, 1.04, .10, .165, .33, .013, .014), p[..., 1] - .15), None), (2, '#ffc83a', belt(m, b, 1.02, .03, .034), 0), (4, '#1c1430', boots(m, b, .25), 0)]
# ---- La Cuadrilla: friends of the house.  Stylised from hair, glasses, facial hair and clothes only.
def frames(m, y=1.640, w=.031, h=.021, z=.105, t=.0062, solid=0):
    """thick spectacle frames; solid=1 gives sunglasses"""
    q = np.stack([np.abs(m[..., 0] - .034) - (w - .012), np.abs(m[..., 1] - y) - (h - .012)], -1); r = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - .012; zc = z - 2.6 * np.maximum(m[..., 0] - .030, 0) ** 1.35
    rim = np.maximum((r - t * .4) if solid else np.abs(r) - t, np.abs(m[..., 2] - zc) - .0085); br = cone(m, V(0, y + .007, z + .004), V(.010, y + .006, z + .002), .0072, .0072); arm = cone(m, V(.070, y + .006, z - .050), V(.082, y + .004, -.01), .0072, .0066); return np.minimum(rim, br), arm
def fuzz(m, p, h, lo, hi, t=.0065, w=.2, mouth=1):
    """facial hair: a thin shell over the jaw between two heights, leaving the mouth clear"""
    d = np.maximum(np.maximum(h - t + hairn(p, .18), lo - m[..., 1]), np.maximum(m[..., 1] - hi, m[..., 0] - w)); d = np.maximum(d, -.012 - p[..., 2] - .2 * (m[..., 1] < 1.56)); d = np.maximum(d, -ell(m, V(0, 1.613, .118), (.021, .017, .030))); return np.maximum(d, -ell(m, V(0, 1.578, .10), (.029, .0105, .05))) if mouth else d
def grin(m): return ell(m, V(0, 1.5775, .088), (.027, .0095, .0145))
def tee(p, m, b, t=.015, x1=.37): return neckhole(grow(b, t, .955, 1.52, m, None, x1), p)
def shoes(m, b): return boots(m, b, .105, .013)
def johnny(p, m):
    b = body(m, bld(chest=1.10, waist=1.0, arm=1.10, leg=1.04, neck=1.04)); h = head(m, 0, .98); fade = np.maximum(cap(p, m, .965, .1), 1.625 - p[..., 1]); top = smin(ell(p, V(.004, 1.735, -.006), (.082, .046, .096)), ell(p, V(-.022, 1.757, .046), (.055, .026, .040)), .025) + hairn(p, .55); top = np.maximum(top, 1.700 - p[..., 1])
    mus = np.maximum(fuzz(m, p, h, 1.586, 1.603, .0062, .036), -p[..., 2]); goat = np.maximum(fuzz(m, p, h, 1.535, 1.567, .0062, .017), -p[..., 2])
    hd = neckhole(grow(b, .027, .93, 1.52, m, None, .69), p); hd = smin(hd, np.maximum(cone(m, V(0, 1.36, .02), V(0, .97, .01), .158, .150), .93 - m[..., 1]), .03); hood = np.maximum(ell(p, V(0, 1.475, -.045), (.158, .070, .125)), -ell(p, V(0, 1.53, .0), (.090, .11, .100))); pouch = np.maximum(box(p, V(0, 1.055, .150), (.095, .055, .022), .016), -9); cord = np.minimum(cone(m, V(.040, 1.425, .128), V(.044, 1.27, .162), .0072, .0072), ell(m, V(.044, 1.262, .163), (.010, .014, .010)))
    return [(0, '#c08e68', smin(b, h, .022), 0), (3, '#4a3830', fade, 'head'), (3, '#17120f', top, 'head'), (3, '#2c1f1a', np.minimum(mus, goat), 'head'), (1, '#efe9da', hd, 0), (1, '#fbf7ec', hood, 'chest'), (1, '#d8cfba', pouch, 'hips'), (1, '#b9ad92', cord, 'chest'), (1, '#d8cfba', np.minimum(grow(b, .030, 1.2, 1.6, m, .655, .70), grow(b, .032, .925, .965, m, None, .32)), 0), (1, '#23262f', pants(m, b, .07, .97, .021, .004), 0), (4, '#f4f4f4', shoes(m, b), 0)]
def alex(p, m):
    b = body(m, bld(chest=1.10, waist=1.08, arm=1.06, leg=1.04, neck=1.06, abs=0)); h = head(m, 0, 1.05); hr = smin(cap(p, m, 1.05, .7), ell(p, V(.012, 1.752, .030), (.085, .034, .062)) + hairn(p, .7), .025); hr = smin(hr, cone(p, V(-.070, 1.742, .046), V(-.101, 1.615, .036), .030, .012) + hairn(p, .5), .02)
    be = fuzz(m, p, h, 1.50, 1.603, .0115); be = np.maximum(be, -np.maximum(np.maximum(1.592 - m[..., 1], m[..., 0] - .066), .036 - m[..., 0])); fr, ar = frames(m, h=.0185)
    jk = neckhole(grow(b, .029, .985, 1.52, m, None, .69), p); jk = np.maximum(jk, np.where(p[..., 2] > 0, .046 + .10 * np.clip(p[..., 1] - 1.28, 0, 1) - m[..., 0], -1)); col = np.maximum(shell(cone(m, V(0, 1.43, -.02), V(0, 1.535, -.035), .115, .128), .010), np.where(p[..., 2] > .02, .055 - m[..., 0], -1)); col = np.maximum(col, np.maximum(1.43 - p[..., 1], p[..., 1] - 1.53)); zp = np.maximum(jk - .006, np.maximum(m[..., 0] - .062 - .10 * np.clip(p[..., 1] - 1.28, 0, 1), .03 - p[..., 2]))
    return [(0, '#dcae90', smin(b, h, .022), 0), (3, '#1d1614', hr, 'head'), (3, '#38261d', be, 'head'), (4, '#15110f', fr, 'head'), (4, '#8a5520', ar, 'head'), (1, '#161a24', tee(p, m, b, .013, .20), 0), (4, '#77513a', jk, 0), (4, '#96694a', col, 'chest'), (2, '#c8b88c', zp, 0), (4, '#5a3b2a', np.minimum(grow(b, .033, 1.2, 1.6, m, .650, .70), grow(b, .034, .980, 1.025, m, .05, .32)), 0), (1, '#33415e', pants(m, b, .09, .99, .016, .003), 0), (4, '#3a261c', boots(m, b, .17, .017), 0)]
def izzy(p, m):
    b = body(m, bld(chest=1.10, waist=.94, arm=1.16, leg=1.04, neck=1.10)); h = head(m, 0, 1.03); hr = np.maximum(cap(p, m, .985, 1.9), 1.60 - p[..., 1]); hr = smin(hr, ell(p, V(0, 1.752, .030), (.074, .030, .060)) + hairn(p, 2.2), .02); st = np.maximum(fuzz(m, p, h, 1.505, 1.604, .0098), -np.maximum(np.maximum(1.589 - m[..., 1], m[..., 0] - .066), .040 - m[..., 0]))
    return [(0, '#b57b54', smin(b, h, .022), 0), (3, '#120e0d', hr, 'head'), (3, '#5d3f30', st, 'head'), (1, '#fffaf0', grin(m), 'head'), (1, '#f4f4f2', tee(p, m, b, .018), 0), (1, '#c4402f', np.maximum(box(p, V(.070, 1.315, .13), (.022, .016, .05), .006), grow(b, .0215)), 'chest'), (1, '#3c5e93', pants(m, b, .09, .985, .017, .003), 0), (4, '#6a4024', belt(m, b, .985, .020, .024), 'hips'), (2, '#d8dce4', box(p, V(0, .985, .140), (.026, .020, .010), .006), 'hips'), (2, '#d8dce4', grow(b, .010, 1.2, 1.6, m, .655, .685), 0), (4, '#d8402c', shoes(m, b), 0)]
def jaime(p, m):
    b = body(m, bld(chest=1.0, waist=.96, arm=.98, leg=1.0, neck=.98, abs=0)); h = head(m, 0, 1.03); curl = hairn(p, 2.6) + .006 * np.sin(p[..., 0] * 150) * np.sin(p[..., 1] * 140 + 1) ; hr = np.maximum(ell(m, V(0, 1.690, -.018), (.102, .098, .114)), np.maximum((p[..., 2] - .050) * .8 - (p[..., 1] - 1.705) * .75, 1.60 - p[..., 1])) + curl
    hr = smin(hr, ell(p, V(0, 1.722, .072), (.074, .026, .034)) + curl, .02); mul = smin(ell(p, V(0, 1.585, -.098), (.096, .105, .046)), ell(p, V(0, 1.49, -.108), (.105, .055, .040)), .03) + curl; hr = smin(hr, mul, .03)
    mus = np.maximum(smin(cone(m, V(0, 1.598, .104), V(.034, 1.594, .092), .0098, .0092), cone(m, V(.034, 1.594, .092), V(.047, 1.578, .078), .0092, .005), .006), -9); fr, ar = frames(m, h=.0205, w=.034, solid=1)
    sh = neckhole(grow(b, .019, .93, 1.52, m, None, .40), p); sh = smin(sh, np.maximum(cone(m, V(0, 1.30, .0), V(0, .95, .01), .135, .150), .93 - m[..., 1]), .03); col = np.maximum(shell(cone(m, V(0, 1.425, -.01), V(0, 1.495, -.03), .122, .104), .009), np.where(p[..., 2] > .04, .022 - m[..., 0], -1)); lap = np.maximum(box(m @ np.array([[.82, .57, 0], [-.57, .82, 0], [0, 0, 1]], np.float32).T - V(.0, .0, 0), V(.055 * .82 + 1.425 * .57, -.055 * .57 + 1.425 * .82, .118), (.036, .020, .012), .006), -9); btn = np.minimum.reduce([ell(p, V(0, y, z), (.0085, .0085, .012)) for y, z in ((1.36, .134), (1.28, .146), (1.20, .146), (1.12, .150), (1.04, .154))])
    return [(0, '#cc9670', smin(b, h, .022), 0), (3, '#1a1514', hr, 'head'), (3, '#1a1210', mus, 'head'), (1, '#fffaf0', grin(m), 'head'), (4, '#0c0c12', fr, 'head'), (2, '#d8b050', ar, 'head'), (1, '#1b1d2c', sh, 0), (1, '#2c3048', np.minimum(col, lap), 'chest'), (2, '#c8ccd8', btn, 'chest'), (1, '#6c2436', pants(m, b, .08, .965, .013, .012), 0), (4, '#15151c', boots(m, b, .16, .014), 0), (2, '#d8b050', grow(b, .010, 1.2, 1.6, m, .63, .665), 0)]
def santi(p, m):
    b = body(m, bld(chest=.98, waist=.90, arm=.98, leg=.98, neck=.98)); h = head(m, 0, 1.02); fade = np.maximum(cap(p, m, .968, .1), 1.60 - p[..., 1]); top = smin(ell(p, V(.008, 1.742, -.012), (.084, .050, .106)), ell(p, V(.026, 1.772, .046), (.060, .030, .044)), .03) + hairn(p, .28); top = np.maximum(top, 1.698 - p[..., 1] - .22 * np.maximum(p[..., 0], 0)); fr, ar = frames(m, w=.034, h=.0235, t=.0078)
    return [(0, '#d0a07c', smin(b, h, .022), 0), (3, '#6a564a', fade, 'head'), (3, '#110e10', top, 'head'), (4, '#0c0c10', fr, 'head'), (1, '#f8f8fa', ar, 'head'), (1, '#191b26', tee(p, m, b, .017), 0), (1, '#7d8494', pants(m, b, .10, .985, .015, .0), 0), (4, '#ffd23a', belt(m, b, .985, .020, .022), 'hips'), (4, '#f4f4f4', shoes(m, b), 0), (1, '#ffd23a', grow(b, .011, .125, .165, m, None, .3), 0), (4, '#22242e', grow(b, .010, 1.2, 1.6, m, .64, .675), 0)]
CAST.update(johnny=johnny, alex=alex, izzy=izzy, jaime=jaime, santi=santi)
def apron(p, m, b, lo=.62, t=.032, w=.125):
    """a cook's apron: bib, waist and a hanging front panel"""
    bib = np.maximum(grow(b, t, .93, 1.36, m, None, .30), np.maximum(np.where(p[..., 2] > 0, m[..., 0] - w + .25 * np.clip(p[..., 1] - 1.2, 0, 1), 1), -9)); low = np.maximum(np.abs(np.hypot(p[..., 0] * .92, p[..., 2] + .02) - .178) - .008, np.maximum(np.maximum(lo - p[..., 1], p[..., 1] - 1.0), np.where(p[..., 2] > .02, m[..., 0] - .165, 1)))
    return smin(bib, low, .012), np.maximum(grow(b, t + .004, .985, 1.02, m, None, .32), -9)
def short(p, m, b, t=.020, x1=.40): return smin(neckhole(grow(b, t, .93, 1.52, m, None, x1), p), np.maximum(cone(m, V(0, 1.28, .0), V(0, .95, .01), .135, .152), .93 - m[..., 1]), .03)
def tache(m, w=.050, r=.0115, dy=0.): return smin(cone(m, V(0, 1.600, .106), V(.032, 1.596 + dy, .094), r, r), cone(m, V(.032, 1.596 + dy, .094), V(w, 1.582 + dy * 3, .076), r, .004), .006)
def wide(m, lo, hi=.985): return np.maximum(np.maximum(smin(cone(m, V(.085, .92, -.01), V(.125, .55, 0), .112, .104), cone(m, V(.125, .55, 0), V(.128, .16, 0), .104, .060), .03), lo - m[..., 1]), m[..., 1] - hi)
def pibe(p, m):
    b = body(m, bld(chest=.98, waist=.90, arm=.96, leg=.97, neck=.98, abs=0)); h = head(m, 0, .98); hr = np.maximum(cap(p, m, 1.02, .5), -9); back = smin(ell(m, V(.045, 1.58, -.085), (.062, .13, .040)), ell(m, V(.055, 1.43, -.112), (.066, .11, .032)), .03) + hairn(p, 1.); hr = smin(hr, back, .02); fr = cone(m, V(.080, 1.70, .046), V(.092, 1.575, .046), .016, .009) + hairn(p, .4); hr = np.minimum(hr, fr); tip = np.maximum(hr - .003, m[..., 1] - 1.475)
    hat = np.maximum(np.maximum(ell(p, V(0, 1.700, -.012), (.106, .088, .118)), 1.700 - p[..., 1]), -9); bill = np.maximum(ell(p, V(0, 1.708, .135), (.082, .011, .080)), -9); tr = neckhole(grow(b, .025, .93, 1.52, m, None, .69), p); tr = smin(tr, np.maximum(cone(m, V(0, 1.30, .0), V(0, .95, .01), .138, .150), .93 - m[..., 1]), .03); col = np.maximum(shell(cone(m, V(0, 1.425, -.02), V(0, 1.500, -.03), .118, .098), .009), np.where(p[..., 2] > .04, .018 - m[..., 0], -1)); pt = grow(b, .024, .08, .96, m, None, .3); band = np.maximum(tr - .004, np.maximum(1.245 - p[..., 1], p[..., 1] - 1.325)); zipp = np.maximum(tr - .006, np.maximum(m[..., 0] - .006, .02 - p[..., 2]))
    q = p - V(-.03, 1.22, -.215); q[..., 2] = q[..., 2] - .16 * q[..., 1]; a = 1.12; u = q[..., 0] * np.cos(a) + q[..., 1] * np.sin(a); v = -q[..., 0] * np.sin(a) + q[..., 1] * np.cos(a); k = np.stack([u, v, q[..., 2]], -1); kt = np.minimum(box(k, V(-.05, 0, 0), (.27, .088, .024), .018), box(k, V(.33, .02, 0), (.15, .026, .017), .012)); wh = box(k, V(-.05, -.022, -.020), (.245, .056, .012), .004); bl = np.maximum(box(k, V(-.05, .006, -.031), (.235, .030, .010), .004), .010 - np.abs(((u + .05) / .034 + .5) % 1 - .5) * .034); st = np.maximum(grow(b, .031, 1.0, 1.5, m, None, .22), np.abs((p[..., 0] * .80 + (p[..., 1] - 1.25) * .60)) - .020)
    return [(0, '#c69068', smin(b, h, .022), 0), (3, '#1c1310', hr, 'head'), (3, '#e8b850', tip, 'head'), (1, '#f6f8fc', np.minimum(hat, bill), 'head'), (1, '#6cc4f0', np.maximum(hat - .004, np.maximum(p[..., 1] - 1.728, 1.708 - p[..., 1])), 'head'), (1, '#6cc4f0', tr, 0), (1, '#fbfcff', np.minimum(band, col), 'chest'), (2, '#d8dce6', zipp, 'chest'), (1, '#fbfcff', np.maximum(pt - .004, np.maximum(np.abs(p[..., 2] + .004) - .020, .12 - m[..., 0])), 0), (1, '#3f9ad8', pt, 0), (2, '#ffcf3a', torus(p, V(0, 1.405, .035), .098, .0075), 'chest'), (2, '#e02a5a', kt, 'chest'), (1, '#fdfdf6', wh, 'chest'), (4, '#15121a', np.minimum(bl, st), 'chest'), (4, '#fafafa', shoes(m, b), 0)]
def panadero(p, m):
    b = body(m, bld(chest=1.10, waist=1.30, arm=1.12, leg=1.06, hip=1.06, neck=1.12, abs=0)); h = head(m, 0, 1.10); side = np.maximum(cap(p, m, .975, .2), 1.60 - p[..., 1]); hat = np.maximum(shell(cone(p, V(0, 1.70, -.018), V(0, 1.80, -.020), .100, .104), .012), np.maximum(1.695 - p[..., 1], p[..., 1] - 1.81)); hat = smin(np.minimum(hat, np.maximum(ell(p, V(0, 1.73, -.018), (.104, .06, .112)), 1.70 - p[..., 1])), np.minimum.reduce([ell(p, V(.074 * np.cos(t), 1.865 + .012 * np.sin(t * 3), -.02 + .074 * np.sin(t)), (.072, .066, .072)) for t in np.arange(6) * 1.0472] + [ell(p, V(0, 1.885, -.02), (.095, .070, .095))]), .018)
    sh = short(p, m, b, .021, .44); ap, st = apron(p, m, b, .56, .034, .150); pin = np.minimum(cone(p, V(-.17, 1.06, -.205), V(.17, 1.42, -.185), .034, .034), cone(p, V(-.24, .985, -.208), V(.24, 1.495, -.182), .014, .014))
    return [(0, '#d29a74', smin(b, h, .022), 0), (3, '#3a2820', side, 'head'), (3, '#2c1c16', tache(m, .062, .0145, .003), 'head'), (1, '#ffffff', hat, 'head'), (1, '#f4ecdc', sh, 0), (1, '#e8842c', np.minimum(np.maximum(np.minimum(ell(p, V(0, 1.445, .085), (.075, .034, .045)), ell(p, V(.0, 1.395, .128), (.026, .045, .016))), -9), -9 + 0 * p[..., 0] + 99), 'chest'), (1, '#ffffff', ap, 0), (1, '#e8842c', st, 'hips'), (1, '#8a96b4', pants(m, b, .10, .985, .020, .004), 0), (4, '#c88a4c', pin, 'chest'), (4, '#2a2024', shoes(m, b), 0)]
def taquero(p, m):
    b = body(m, bld(chest=1.12, waist=1.12, arm=1.14, leg=1.03, neck=1.12, abs=0)); h = head(m, 0, 1.06); hr = np.maximum(cap(p, m, .99, .4), 1.58 - p[..., 1]); hat = np.maximum(box(p, V(0, 1.775, -.012), (.060, .062, .128), .035), -9); brim = np.maximum(shell(ell(p, V(0, 1.722, -.014), (.106, .30, .124)), .008), np.maximum(1.705 - p[..., 1], p[..., 1] - 1.765)); go = np.maximum(fuzz(m, p, h, 1.515, 1.568, .009, .030), -p[..., 2])
    ap, st = apron(p, m, b, .60, .030, .140); tw = np.maximum(ell(p, V(.150, 1.475, -.005), (.050, .030, .115)), -9); tw = np.minimum(tw, box(p, V(.150, 1.36, .135), (.042, .105, .010), .008)); lime = np.minimum.reduce([ell(p, V(x, y, .190), (.013, .013, .010)) for x, y in ((.05, 1.10), (.0, 1.13), (-.05, 1.10))])
    return [(0, '#a86c42', smin(b, h, .022), 0), (3, '#130d0c', hr, 'head'), (3, '#130d0c', np.minimum(tache(m, .060, .0125, -.006), go), 'head'), (1, '#fffdf4', np.minimum(hat, brim), 'head'), (1, '#d8302a', np.maximum(brim - .003, np.maximum(p[..., 1] - 1.742, 1.722 - p[..., 1])), 'head'), (1, '#1c1c24', tee(p, m, b, .018, .39), 0), (1, '#c4261f', ap, 0), (1, '#ffd23a', st, 'hips'), (1, '#8ad04a', lime, 'hips'), (1, '#fff6e0', tw, 'chest'), (1, '#2f4470', pants(m, b, .09, .985, .016, .003), 0), (4, '#f0f0f0', shoes(m, b), 0), (4, '#d8302a', grow(b, .010, 1.2, 1.6, m, .64, .68), 0)]
def asador(p, m):
    b = body(m, bld(chest=1.18, waist=1.20, arm=1.16, leg=1.06, neck=1.18, abs=0)); h = head(m, 0, 1.10); hr = np.maximum(cap(p, m, 1.0, .5), 1.575 - p[..., 1]); be = fuzz(m, p, h, 1.48, 1.606, .019); be = np.maximum(be, -np.maximum(np.maximum(1.600 - m[..., 1], m[..., 0] - .064), .044 - m[..., 0])); boi = smin(ell(p, V(.018, 1.755, -.018), (.142, .036, .140)), ell(p, V(0, 1.725, -.012), (.106, .040, .116)), .02); boi = np.minimum(boi, ell(p, V(.02, 1.795, -.02), (.010, .014, .010)))
    sh = short(p, m, b, .022, .42); vs = np.maximum(neckhole(grow(b, .032, .98, 1.50, m, None, .205), p), np.where(p[..., 2] > 0, .070 - m[..., 0], -1)); sc = np.minimum(smin(torus(p, V(0, 1.445, .012), .100, .024), ell(p, V(0, 1.405, .118), (.034, .028, .022)), .02), np.minimum(cone(p, V(0, 1.40, .130), V(-.045, 1.29, .160), .018, .024), cone(p, V(0, 1.40, .130), V(.040, 1.305, .160), .018, .022))); ras = np.minimum.reduce([ell(m, V(x, 1.0, z), (.021, .021, .012)) for x, z in ((0, .196), (.055, .186), (.105, .158))])
    return [(0, '#cf9068', smin(b, h, .022), 0), (3, '#6a625e', hr, 'head'), (3, '#98908a', be, 'head'), (1, '#26262e', boi, 'head'), (1, '#f6f0e2', sh, 0), (4, '#6e4228', vs, 'chest'), (1, '#c8262c', sc, 'chest'), (4, '#4a2a1a', belt(m, b, 1.0, .036, .030), 'hips'), (2, '#f0e4b8', ras, 'hips'), (1, '#4c5a48', smin(wide(m, .15), pants(m, b, .15, .985, .020, .006), .03), 0), (1, '#f0e8d4', grow(b, .013, .10, .20, m, None, .3), 0), (4, '#26262e', shoes(m, b), 0)]
def craque(p, m):
    b = body(m, bld(chest=1.0, waist=.90, arm=.99, leg=1.10, neck=1.0)); h = head(m, 0, .98); crl = hairn(p, 1.8) + .005 * np.sin(p[..., 0] * 160) * np.sin(p[..., 2] * 150); fade = np.maximum(cap(p, m, .968, .1), 1.615 - p[..., 1]); top = np.maximum(smin(ell(p, V(0, 1.735, -.012), (.094, .042, .112)), ell(p, V(0, 1.750, .050), (.066, .026, .044)), .02) + crl * .7, 1.700 - p[..., 1]); hb = np.maximum(cap(p, m, 1.02, 0) - .006, np.maximum(1.684 - p[..., 1], p[..., 1] - 1.702)); hb = np.minimum(hb, np.maximum(ell(p, V(0, 1.668, -.010), (.092, .112, .110)), np.maximum(1.684 - p[..., 1], p[..., 1] - 1.702)))
    js = short(p, m, b, .017, .39); gr = np.minimum(np.maximum(grow(b, .021, 1.2, 1.6, m, .355, .395), -9), np.maximum(torus(p, V(0, 1.462, -.012), .094, .013), -9)); stp = np.maximum(js - .003, np.maximum(np.abs(m[..., 0] - .125) - .010, np.maximum(p[..., 1] - 1.36, .95 - p[..., 1])))
    sh = smin(ell(m, V(0, .945, -.005), (.166, .10, .13)), cone(m, V(.095, .90, -.004), V(.125, .655, 0), .104, .106), .03); sh = np.maximum(np.maximum(smin(sh, ell(m, V(.07, .90, -.066), (.102, .11, .095)), .03), m[..., 1] - .985), .640 - m[..., 1])
    sh = smin(sh, np.maximum(grow(b, .024, .66, .985, m, None, .3), -9), .03)
    return [(0, '#8a5636', smin(b, h, .022), 0), (3, '#2a1a14', fade, 'head'), (3, '#f0cc5c', top, 'head'), (1, '#1c9a4c', hb, 'head'), (1, '#fffaf0', grin(m), 'head'), (1, '#ffd818', js, 0), (1, '#1c9a4c', np.minimum(gr, stp), 0), (1, '#2456c8', sh, 0), (1, '#ffffff', np.maximum(sh - .004, np.maximum(np.abs(p[..., 2] + .005) - .016, .12 - m[..., 0])), 0), (1, '#fbfbff', grow(b, .013, .10, .46, m, None, .3), 0), (1, '#1c9a4c', grow(b, .017, .425, .455, m, None, .3), 0), (4, '#ff4a2a', shoes(m, b), 0)]
def lumbre(p, m):
    b = body(m, bld(chest=1.14, waist=1.30, arm=1.12, leg=1.03, hip=1.04, neck=1.16, abs=0)); h = head(m, 0, 1.10); fade = np.maximum(cap(p, m, .985, .2), 1.585 - p[..., 1]); pom = smin(ell(p, V(0, 1.752, .000), (.088, .046, .104)), ell(p, V(0, 1.778, .066), (.068, .040, .046)), .03) + hairn(p, .6); pom = np.maximum(pom, 1.70 - p[..., 1])
    sh = short(p, m, b, .024, .42); pan = np.maximum(sh - .004, np.maximum(np.abs(m[..., 0] - .092) - .026, -9)); pan = np.maximum(pan, p[..., 1] - 1.45); mit = smin(ell(m, V(.785, 1.402, .004), (.098, .066, .056)), ell(m, V(.755, 1.385, .066), (.046, .030, .034)), .015); mit = np.minimum(mit, grow(b, .022, 1.2, 1.6, m, .60, .715)); ban = np.minimum(smin(torus(p, V(0, 1.45, .010), .103, .020), np.maximum(ell(p, V(0, 1.405, .100), (.080, .055, .034)), -9), .02), 9)
    chi = np.minimum.reduce([cone(p, V(x, y, z), V(x + .022, y - .042, z + .004), .012, .003) for x, y, z in ((.02, 1.33, .160), (-.045, 1.24, .178), (.038, 1.15, .190), (-.03, 1.06, .192))])
    return [(0, '#bd8258', smin(b, h, .022), 0), (3, '#5a5660', fade, 'head'), (3, '#c8c8d2', pom, 'head'), (3, '#1a1312', tache(m, .068, .0165, -.004), 'head'), (1, '#fffaf0', grin(m), 'head'), (1, '#241c2c', sh, 0), (1, '#ff7a1c', pan, 'chest'), (1, '#f03020', chi, 'chest'), (1, '#e02a2a', ban, 'chest'), (1, '#ff9a24', mit, 0), (1, '#fff2c8', grow(b, .028, 1.2, 1.6, m, .585, .615), 0), (1, '#2c3c64', pants(m, b, .09, .985, .017, .004), 0), (4, '#d8262a', shoes(m, b), 0)]
CAST.update(pibe=pibe, panadero=panadero, taquero=taquero, asador=asador, craque=craque, lumbre=lumbre)
GABE = dict(gabe=gabe, watch=watch, regent=regent)   # Gabe of Galandria uses the same body
def weights(v):
    W = []
    for n in BONES:
        a, b, r = seg(n); ab = b - a; t = np.clip(((v - a) @ ab) / (ab @ ab), 0, 1); d = np.linalg.norm(v - a - t[:, None] * ab, axis=1); w = 1 / (np.maximum(d / r, .25) ** 7)
        if n[-1] in 'LR': w = w * ((v[:, 0] > -.012) if n[-1] == 'L' else (v[:, 0] < .012))
        W.append(w)
    return np.stack(W, 1)
def top4(W): W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); return i.astype(np.uint8), w / w.sum(1, keepdims=True)
def skirtw(v):
    W = np.zeros((len(v), len(BONES)), np.float32); t = np.clip((1.0 - v[:, 1]) / .75, 0, 1); s = np.clip(v[:, 0] / .16 * .5 + .5, 0, 1); W[:, 0] = 1 - t * .72; W[:, BONES.index('thL')] = t * .72 * s; W[:, BONES.index('thR')] = t * .72 * (1 - s); return W
def make(name, out):
    lo = V(-.90, -.012, -.36); hi = V(.90, 1.96, .36); n = np.ceil((hi - lo) / H).astype(int); ax = [lo[i] + H * np.arange(n[i], dtype=np.float32) for i in range(3)]; F = None
    for i0 in range(0, n[0], 24):
        P = np.stack(np.meshgrid(ax[0][i0:i0 + 24], ax[1], ax[2], indexing='ij'), -1).astype(np.float32); m = P.copy(); m[..., 0] = np.abs(m[..., 0]); r = {**CAST, **GABE}[name](P, m)
        if F is None: F = [[] for _ in r]; meta = [(x[0], x[1], x[3]) for x in r]
        for k, x in enumerate(r): F[k].append(np.asarray(x[2], np.float32))
    F = [np.concatenate(x, 0) for x in F]; hide = DROP.get(name)
    vs, ns, ix, col, kd, wi, ww, off = [], [], [], [], [], [], [], 0
    for k, (kind, c, bone) in enumerate(meta):
        f3 = F[k]
        if f3.min() > 0: print('  empty part', k); continue
        v, f, _, _ = marching_cubes(f3, 0., spacing=(H, H, H)); v = v.astype(np.float32) + lo; raw = len(f); tgt = max(260, int(raw * (.115 if kind == 0 and k == 0 else .10))); tgt = min(max(tgt, 400), 8200)
        if raw > tgt: v, f = fs.simplify(v, f.astype(np.int32), target_count=tgt, agg=3)
        if k == 0:   # drop skin that clothing covers, so it can never poke through when a limb bends
            g = np.clip(np.round((v - lo) / H).astype(int), 0, np.array(F[0].shape) - 1); cov = np.zeros(len(v), bool)
            for q in range(1, len(F)): cov |= F[q][g[:, 0], g[:, 1], g[:, 2]] < -.0045
            if hide: cov |= (v[:, 1] > hide[0]) & (v[:, 1] < hide[1]) & (np.abs(v[:, 0]) < .3)
            f = f[~cov[f].all(1)]; used = np.unique(f); mp = np.full(len(v), -1); mp[used] = np.arange(len(used)); v = v[used]; f = mp[f].astype(np.int32)
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); nn = np.zeros_like(v)
        for q in range(3): np.add.at(nn, f[:, q], fn)
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        vol = (v[f[:, 0]] * fn).sum()
        if vol < 0: f = f[:, ::-1]; nn = -nn
        if bone is None: W = skirtw(v)
        elif bone == 0: W = weights(v)
        else: W = np.zeros((len(v), len(BONES)), np.float32); W[:, BONES.index(bone)] = 1
        a, w = top4(W); vs.append(v); ns.append(nn); ix.append(f + off); col.append(np.tile(np.array(hexc(c), np.uint8), (len(v), 1))); kd.append(np.full(len(v), kind, np.uint8)); wi.append(a); ww.append(w); off += len(v)
    v, nn, f = np.concatenate(vs), np.concatenate(ns), np.concatenate(ix); assert off < 65536
    blob = [np.round(v * 16000).astype(np.int16), np.round(nn * 127).astype(np.int8), np.concatenate(wi), np.round(np.concatenate(ww) * 255).astype(np.uint8), np.concatenate(col), np.concatenate(kd), f.astype(np.uint16)]
    with open(f'{out}/{name}.bin', 'wb') as o:
        o.write(struct.pack('<II', len(v), f.size))
        for b in blob:
            o.write(b.tobytes()); o.write(b'\0' * (-o.tell() % 4))
    print(name, len(v), 'verts', len(f), 'tris', os.path.getsize(f'{out}/{name}.bin') // 1024, 'KB')
if __name__ == '__main__':
    for n in (sys.argv[2:] or CAST): make(n, sys.argv[1])
