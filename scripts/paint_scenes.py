#!/usr/bin/env python3
"""Paints Veyentra's scene pictures.

Every pixel comes from the code in this file: layered noise for sky, cloud, ridge and water, and
filled shapes for trees, the hiker and the lighthouse. No image model, no photograph and no tracing
is involved, so the pictures are original to this project and can ship with it.

    python3 scripts/paint_scenes.py                    # every scene, into public/scenes and mobile/assets/scenes
    python3 scripts/paint_scenes.py valley-golden --out /tmp/look --png

Needs numpy and opencv-python (pip install numpy opencv-python-headless).
"""
from __future__ import annotations

import argparse
import math
import os
import sys

import cv2
import numpy as np

W, H = 1600, 1000
F = np.float32
YY, XX = np.mgrid[0:H, 0:W].astype(F)


# ───────────────────────────── helpers ─────────────────────────────

def rgb(h):
    if not isinstance(h, str):
        return np.asarray(h, F)
    h = h.lstrip("#")
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)], F) / 255.0


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-9), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    t = np.asarray(t, F)
    if t.ndim == 2:
        t = t[..., None]
    return a + (b - a) * t


def screen(img, layer):
    return 1.0 - (1.0 - img) * (1.0 - np.clip(layer, 0.0, 1.0))


def norm(n):
    """Rescale noise so that 0.5 is the median-ish and about ±2.5 sigma spans 0..1."""
    return np.clip(0.5 + (n - n.mean()) / (n.std() * 5.0 + 1e-9), 0.0, 1.0).astype(F)


def fbm(seed, sx, sy=None, octaves=5, gain=0.5, lac=2.0, w=W, h=H, ridged=False):
    """Fractal value noise in 0..1. sx, sy: size in pixels of the largest features."""
    sy = sy or sx
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), F)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        f = lac**o
        gw, gh = int(w / sx * f) + 3, int(h / sy * f) + 3
        if gw > 2 * w or gh > 2 * h:
            break
        g = rng.random((gh, gw), dtype=F)
        layer = cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        if ridged:
            layer = 1.0 - np.abs(2.0 * layer - 1.0)
        out += amp * layer
        tot += amp
        amp *= gain
    return norm(out / tot)


def fbm1(seed, sx, octaves=5, gain=0.5, ridged=False, w=W):
    rng = np.random.default_rng(seed)
    out = np.zeros(w, F)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        gw = int(w / sx * 2**o) + 3
        if gw > 2 * w:
            break
        g = rng.random((1, gw), dtype=F)
        layer = cv2.resize(g, (w, 1), interpolation=cv2.INTER_CUBIC)[0]
        if ridged:
            layer = 1.0 - np.abs(2.0 * layer - 1.0)
        out += amp * layer
        tot += amp
        amp *= gain
    return norm(out / tot)


def vgrad(stops, blur=22.0):
    ys = np.array([p for p, _ in stops], F) * H
    cols = np.stack([rgb(c) for _, c in stops])
    y = np.arange(H, dtype=F)
    prof = np.stack([np.interp(y, ys, cols[:, k]) for k in range(3)], 1).astype(F)
    prof = cv2.GaussianBlur(prof.reshape(H, 1, 3), (1, 0), sigmaX=0.01, sigmaY=blur, borderType=cv2.BORDER_REPLICATE)
    return np.repeat(prof, W, 1).copy()


def dist(cx, cy, aspect=1.0):
    return np.sqrt((XX - cx) ** 2 + ((YY - cy) * aspect) ** 2)


def poly_mask(mask, pts):
    """Antialiased filled polygon onto a uint8 mask (kept as the maximum)."""
    cv2.fillPoly(mask, [np.round(np.asarray(pts, np.float64) * 16.0).astype(np.int32)], 255, cv2.LINE_AA, 4)


def fill(img, pts, color, alpha=1.0):
    """Antialiased filled polygon straight onto the float picture, inside its bounding box."""
    pts = np.asarray(pts, np.float64)
    x0, y0 = np.floor(pts.min(0)).astype(int) - 2
    x1, y1 = np.ceil(pts.max(0)).astype(int) + 3
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, img.shape[1]), min(y1, img.shape[0])
    if x1 <= x0 or y1 <= y0:
        return
    m = np.zeros((y1 - y0, x1 - x0), np.uint8)
    cv2.fillPoly(m, [np.round((pts - [x0, y0]) * 16.0).astype(np.int32)], 255, cv2.LINE_AA, 4)
    a = (m.astype(F) / 255.0 * alpha)[..., None]
    roi = img[y0:y1, x0:x1]
    roi[:] = roi * (1 - a) + rgb(color) * a


# ───────────────────────────── sky ─────────────────────────────

def add_glow(img, cx, cy, color, radius, strength, aspect=1.0):
    return screen(img, (np.exp(-dist(cx, cy, aspect) / radius) * strength)[..., None] * rgb(color))


def add_sun(img, cx, cy, r, color="#fff6d8", rays=0.0, ray_len=150.0):
    d = dist(cx, cy)
    if rays > 0:
        ang = np.arctan2(YY - cy, XX - cx)
        long_rays = np.abs(np.cos(ang * 2.0 + 0.35)) ** 90.0
        short_rays = np.abs(np.cos(ang * 2.0 + 0.35 + math.pi / 4)) ** 140.0
        burst = long_rays * np.exp(-d / ray_len) + 0.55 * short_rays * np.exp(-d / (ray_len * 0.55))
        img = screen(img, (burst * rays)[..., None] * rgb("#ffe9b0"))
    disc = smooth(r + 1.5, r - 1.5, d)
    return mix(img, rgb(color), disc)


def add_stars(img, seed, n, y_max, bright=1.0):
    rng = np.random.default_rng(seed)
    xs = rng.integers(0, W, n)
    ys = (rng.random(n) ** 1.25 * y_max).astype(int)
    mag = rng.random(n) ** 7.0
    pts = np.zeros((H, W), F)
    np.maximum.at(pts, (ys, xs), 0.22 + 0.78 * mag)
    halo = cv2.GaussianBlur(np.where(pts > 0.6, pts, 0).astype(F), (0, 0), 1.6) * 7.0
    layer = np.clip(np.maximum(pts, halo), 0, 1) * smooth(y_max, y_max * 0.45, YY)
    tint = mix(rgb("#cfe0ff"), rgb("#ffe8c4"), fbm(seed + 1, 30, octaves=1))
    return screen(img, layer[..., None] * tint * bright)


def add_milky_way(img, seed, strength=0.16):
    # a soft diagonal band of light with finer dust in it
    u = (XX - W * 0.15) * 0.52 + (YY - H * 0.02) * 0.86
    band = np.exp(-((u - 520.0) / 170.0) ** 2)
    dust = fbm(seed, 260, 120, 6)
    lane = smooth(0.35, 0.75, fbm(seed + 3, 200, 60, 5))
    glow = band * (0.35 + 0.9 * dust) * (0.55 + 0.45 * lane) * smooth(H * 0.6, H * 0.15, YY)
    return screen(img, (glow * strength)[..., None] * rgb("#b9c8f0"))


def add_moon(img, cx, cy, r, phase=0.32, color="#f4f1e2"):
    d = dist(cx, cy)
    disc = smooth(r + 1.2, r - 1.2, d)
    # the unlit part is a second disc slid across the first
    shadow = smooth(r * 1.02 + 1.2, r * 1.02 - 1.2, dist(cx - r * (1.9 * (0.5 - phase) + 0.55), cy - r * 0.12))
    lit = disc * (1.0 - shadow * (1.0 if phase < 0.45 else 0.0))
    maria = 1.0 - 0.16 * smooth(0.45, 0.8, fbm(77, 26, octaves=3))
    img = screen(img, (np.exp(-d / (r * 5.0)) * 0.30)[..., None] * rgb("#9db8e8"))
    img = screen(img, (np.exp(-d / (r * 1.6)) * 0.35)[..., None] * rgb("#dfe8ff"))
    img = mix(img, rgb(color) * maria[..., None], lit)
    return mix(img, rgb("#3a4a6a"), disc * shadow * 0.22 * (1.0 if phase < 0.45 else 0.0))


_CLOUD_TEX = {}


def cloud_tex(seed, base=230.0):
    if seed not in _CLOUD_TEX:
        _CLOUD_TEX[seed] = fbm(seed, base, base, 7, gain=0.55, w=3000, h=1800)
    return _CLOUD_TEX[seed]


def add_clouds(img, sun, seed, cover, horizon, lit, shade, edge, far_lit=None, far_shade=None, opacity=1.0,
               scale=1.0, soft=0.14, top_fade=0.0, bottom_fade=70.0, drift=0.0, sun_reach=0.42, flat=0.0, hole=0.0):
    """A cloud deck seen in perspective: large shapes overhead, thin streaks toward the horizon."""
    tex = cloud_tex(seed)
    th, tw = tex.shape
    v = np.clip((horizon - YY) / horizon, 0.0, 1.0)
    depth = 1.0 / (v * (1.75 - flat) + 0.20)
    def fold(v, size):
        # mirror at the edges of the texture, so there is never a seam
        return np.abs(((v + size) % (2.0 * size)) - size)

    mx = fold((XX - W * 0.5) * depth * 0.30 * scale + tw * 0.5 + drift, tw - 2.0)
    my = fold(depth * 300.0 * scale + 40.0, th - 2.0)
    n = cv2.remap(tex, mx.astype(F), my.astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    # relief: compare with the density a little farther toward the light
    sx, sy = sun
    toward = np.sign(sx - XX) * 26.0
    n2 = cv2.remap(tex, fold(mx + toward * depth * 0.30 * scale, tw - 2.0).astype(F), fold(my + 28.0 * scale, th - 2.0).astype(F), cv2.INTER_LINEAR,
                   borderMode=cv2.BORDER_REFLECT)
    thr = 1.0 - cover
    a = smooth(thr - soft * 0.5, thr + soft, n)
    core = smooth(thr + soft * 0.4, thr + soft * 2.6, n)
    light = np.clip(0.5 + (n - n2) * 5.0, 0.0, 1.0)
    prox = np.exp(-dist(sx, sy) / (W * sun_reach))
    near = mix(mix(rgb(edge), rgb(lit), smooth(0.0, 0.8, core)), rgb(shade), core * (1.0 - 0.55 * light))
    far = mix(rgb(far_lit or lit), rgb(far_shade or shade), core * (1.0 - 0.4 * light))
    col = mix(far, near, prox)
    env = smooth(horizon, horizon - bottom_fade, YY) * (1.0 - hole * np.exp(-((dist(sx, sy) / 135.0) ** 2)))
    if top_fade:
        env = env * smooth(0.0, top_fade, YY)
    return mix(img, col, a * env * opacity)


# ───────────────────────────── land ─────────────────────────────

def ridge_line(seed, base, amp, scale, octaves=5, ridged=0.0, tilt=0.0, gain=0.5):
    n = fbm1(seed, scale, octaves, gain)
    if ridged:
        n = n * (1.0 - ridged) + fbm1(seed + 7, scale, octaves, gain, ridged=True) * ridged
    x = np.arange(W, dtype=F) / W
    return ((base - amp * (n - 0.5) * 2.0 - tilt * (x - 0.5)) * H).astype(F)


def add_trees(y, seed, h, w, spacing, jitter=0.6):
    """Conifer tips along a ridge line, as a height field (far and middle distance)."""
    rng = np.random.default_rng(seed)
    spike = np.zeros(W, F)
    xs = np.arange(W, dtype=F)
    x = rng.uniform(0, spacing)
    while x < W:
        th = h * rng.uniform(0.4, 1.0)
        tw = max(1.2, w * rng.uniform(0.75, 1.2) * (th / h) ** 0.7)
        lo, hi = int(max(0, x - tw - 1)), int(min(W, x + tw + 2))
        seg = xs[lo:hi]
        prof = th * np.clip(1.0 - np.abs(seg - x) / tw, 0.0, 1.0) ** 0.85
        spike[lo:hi] = np.maximum(spike[lo:hi], prof)
        x += spacing * rng.uniform(1.0 - jitter, 1.0 + jitter)
    return y - spike


def paint_ridge(img, y, color, mist, mist_px, mist_amt, sun=None, rim=None, rim_amt=0.0, rim_px=7.0, tex=0.0,
                tex_seed=1, ground=None, ground_y=None, rim_reach=0.30, base=None):
    a = np.clip(YY - y[None, :] + 0.5, 0.0, 1.0)
    d = YY - (y if base is None else base)[None, :]
    col = np.broadcast_to(rgb(color), img.shape).copy()
    if ground is not None and ground_y is not None:
        g = smooth(-2.0, 6.0, YY - ground_y[None, :]) * smooth(0.38, 0.62, fbm(tex_seed + 50, 210, 26, 5))
        col = mix(col, rgb(ground), g * 0.92)
    if tex:
        col *= (1.0 + (fbm(tex_seed, 150, 50, 5) - 0.5) * tex)[..., None]
    col = mix(col, rgb(mist), smooth(0.0, 1.0, np.maximum(d, 0.0) / mist_px) * mist_amt)
    if rim is not None and sun is not None and rim_amt:
        prox = np.exp(-np.abs(XX - sun[0]) / (W * rim_reach))
        col = screen(col, (np.exp(-np.abs(d) / rim_px) * prox * rim_amt)[..., None] * rgb(rim))
    return mix(img, col, a)


def add_mist(img, seed, y, thick, color, amount, sun=None, warm=None):
    """A bank of mist lying in a valley."""
    n = fbm(seed, 620, 46, 5)
    a = np.exp(-(((YY - y) / thick) ** 2)) * (0.30 + 0.70 * smooth(0.25, 0.8, n)) * amount
    col = np.broadcast_to(rgb(color), img.shape)
    if sun is not None and warm is not None:
        col = mix(col, rgb(warm), np.exp(-np.abs(XX - sun[0]) / (W * 0.22)) * 0.8)
    return mix(img, col, a)


def paint_peak(img, cx, top, base, half_w, seed, rock, rock_shade, snow_lit, snow_shade, snowline, mist, mist_amt,
               haze, haze_amt, sun_side=1.0, shoulder=0.13):
    """A lone snow-capped volcano: long concave flanks, a craggy rounded summit, ribs of light and shadow."""
    x = np.arange(W, dtype=F)
    left = np.clip(1.0 - (cx - x) / (half_w * 1.12), 0.0, 1.0)
    right = np.clip(1.0 - (x - cx) / (half_w * 0.94), 0.0, 1.0)
    t = np.where(x < cx, left, right)
    prof = t**1.55
    prof = 1.0 - np.sqrt((1.0 - prof) ** 2 + 0.0035) + 0.058          # round the very top
    prof += shoulder * np.exp(-(((x - (cx + half_w * 0.33)) / (half_w * 0.12)) ** 2)) * t
    prof += 0.06 * np.exp(-(((x - (cx - half_w * 0.46)) / (half_w * 0.09)) ** 2)) * t
    prof += 0.05 * (fbm1(seed, 40, 5) - 0.5) * 2.0 * smooth(0.05, 0.5, t)
    prof += 0.030 * (fbm1(seed + 2, 13, 3) - 0.5) * 2.0 * smooth(0.55, 0.95, t)
    y = (base - (base - top) * np.clip(prof, 0.0, 1.05)).astype(F)

    a = np.clip(YY - y[None, :] + 0.5, 0.0, 1.0)
    e = np.clip((base - YY) / (base - top), 0.0, 1.0)
    ang = np.arctan2(YY - (top - 46.0), XX - cx)
    ang_i = np.clip((ang / math.pi) * (W - 1), 0, W - 1).astype(np.int32)
    ribs = fbm1(seed + 5, 105, 6, gain=0.6)[ang_i]
    fine = fbm(seed + 9, 30, 70, 4)
    lateral = (XX - cx) / half_w * sun_side
    light = smooth(-0.16, 0.16, lateral * 0.85 + (ribs - 0.5) * 2.5 + (fine - 0.5) * 0.4)
    snow = smooth(-0.045, 0.045, e - snowline + (fine - 0.5) * 0.26 + (ribs - 0.5) * 0.42)
    col = mix(mix(rgb(rock_shade), rgb(rock), light), mix(rgb(snow_shade), rgb(snow_lit), light), snow)
    col = mix(col, rgb(haze), haze_amt)
    col = mix(col, rgb(mist), smooth(0.34, 0.0, e) * mist_amt)
    return mix(img, col, a)


def add_river(img, y0, y1, x0, x1, swing, turns, phase, w0, w1, far, near, glint=None, sun_x=None):
    rows = np.arange(H, dtype=F)
    t = np.clip((rows - y0) / (y1 - y0), 0.0, 1.0)
    xc = (x0 + (x1 - x0) * t**1.25) * W + swing * W * np.sin(2 * math.pi * (turns / (t + 0.22) + phase)) * (0.26 + 0.74 * t)
    dx = np.gradient(xc)
    half = np.minimum((w0 + (w1 - w0) * t**1.6) * np.sqrt(1.0 + dx * dx), 190.0 + 400.0 * t)
    inside = smooth(1.0, -1.0, np.abs(XX - xc[:, None]) - half[:, None]) * ((YY >= y0) & (YY <= y1))
    col = mix(rgb(far), rgb(near), np.broadcast_to(t[:, None], (H, W)))
    if glint is not None and sun_x is not None:
        col = mix(col, rgb(glint), np.exp(-np.abs(XX - sun_x) / (W * 0.16)) * 0.85)
    ripple = 1.0 + (fbm(5150, 90, 5, 3) - 0.5) * 0.16
    return mix(img, col * ripple[..., None], inside)


def add_lights(img, seed, n, cx, cy, sx, sy, color="#ffc56e", strength=1.0):
    rng = np.random.default_rng(seed)
    xs = np.clip(rng.normal(cx, sx, n), 2, W - 3).astype(int)
    ys = np.clip(rng.normal(cy, sy, n), 2, H - 3).astype(int)
    pts = np.zeros((H, W), F)
    np.maximum.at(pts, (ys, xs), rng.uniform(0.4, 1.0, n).astype(F))
    layer = pts * 1.0 + cv2.GaussianBlur(pts, (0, 0), 2.2) * 9.0 + cv2.GaussianBlur(pts, (0, 0), 16.0) * 60.0
    return screen(img, (np.clip(layer, 0, 1.4) * strength)[..., None] * rgb(color))


def pine_polys(cx, base_y, height, half_w, rng, lean=0.0, sparse=0.0):
    """Polygons for one conifer: a trunk and drooping boughs."""
    polys = []
    top = base_y - height
    tw = max(1.2, height * 0.011)
    tx = cx + lean * height
    polys.append([[cx - tw, base_y], [cx + tw, base_y], [tx + tw * 0.2, top], [tx - tw * 0.2, top]])
    n = max(7, int(height / max(4.5, height * 0.024)))
    for i in range(n):
        t = (i + rng.uniform(0.6, 1.4)) / n
        if t > 1.0 or rng.random() < sparse * t * t:
            continue
        y = top + t * height * 0.96
        xx = tx + (cx - tx) * t
        for sgn in (-1.0, 1.0):
            span = half_w * (0.05 + 0.95 * t**0.72) * rng.uniform(0.45, 1.12)
            droop = span * rng.uniform(0.18, 0.55)
            thick = max(1.0, height * 0.016 * rng.uniform(0.7, 1.5) * (0.45 + t))
            lift = thick * rng.uniform(0.6, 1.4)
            polys.append([
                [xx, y - lift],
                [xx + sgn * span * 0.35, y - lift * 0.4 + droop * 0.12],
                [xx + sgn * span * 0.75, y + droop * 0.52],
                [xx + sgn * span, y + droop],
                [xx + sgn * span * 0.82, y + droop * 0.86 + thick * 0.8],
                [xx + sgn * span * 0.55, y + droop * 0.42 + thick * 1.5],
                [xx + sgn * span * 0.25, y + droop * 0.10 + thick * 1.3],
                [xx, y + thick * 0.9],
            ])
            if height > 110:
                for _ in range(3):
                    k = rng.uniform(0.25, 0.95)
                    px, py = xx + sgn * span * k, y + droop * k * k + thick * 0.5
                    tuft = span * 0.13 * rng.uniform(0.6, 1.3)
                    polys.append([[px - tuft, py], [px + tuft, py], [px + sgn * tuft * 0.4, py + tuft * 1.7]])
    return polys


def row_specs(y, seed, h_lo, h_hi, spacing, sink=4.0, gap_seed=None):
    """Tree specs standing along a ridge line, in clumps with gaps."""
    rng = np.random.default_rng(seed)
    gaps = fbm1(gap_seed or seed + 1, 260, 3)
    out = []
    x = rng.uniform(-spacing, 0)
    while x < W + spacing:
        xi = int(np.clip(x, 0, W - 1))
        if gaps[xi] > 0.30 or rng.random() < 0.25:
            hh = rng.uniform(h_lo, h_hi) * (0.75 + 0.5 * gaps[xi])
            out.append((x, float(y[xi]) + sink, hh, hh * rng.uniform(0.16, 0.24), rng.uniform(-0.02, 0.02), 0.15))
        x += spacing * rng.uniform(0.45, 1.5)
    return out


def add_pines(img, specs, color, seed, rim=None, sun=None, rim_amt=0.0):
    """specs: (cx, base_y, height, half_w, lean, sparse)."""
    rng = np.random.default_rng(seed)
    mask = np.zeros((H, W), np.uint8)
    for cx, by, hh, hw, lean, sparse in specs:
        for p in pine_polys(cx, by, hh, hw, rng, lean, sparse):
            poly_mask(mask, p)
    a = mask.astype(F) / 255.0
    col = np.broadcast_to(rgb(color), img.shape).copy()
    if rim is not None and sun is not None and rim_amt:
        # light catches the edge that faces the sun
        shifted = np.roll(a, int(np.sign(sun[0] - W / 2) * 3) or 3, axis=1)
        edge = np.clip(a - shifted, 0.0, 1.0)
        col = screen(col, (edge * rim_amt)[..., None] * rgb(rim))
    return mix(img, col, a)


# ───────────────────────────── finishing ─────────────────────────────

def add_veils(img, seed, color, amount, y0, y1, slant=0.16):
    """Distant rain: soft slanted curtains hanging under the cloud."""
    n = fbm(seed, 130, 1400, 3)
    mx = np.clip(XX + (YY - y0) * slant, 0, W - 1)
    n = cv2.remap(n, mx.astype(F), YY, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    big = fbm(seed + 1, 560, 420, 3)
    a = smooth(0.5, 0.9, n) * smooth(0.25, 0.7, big) * smooth(y0, y0 + 160.0, YY) * smooth(y1, y1 - 220.0, YY)
    return mix(img, rgb(color), a * amount)


def add_streaks(img, seed, n, length, color, alpha, slant=0.2, y_min=0):
    """Near rain as short bright strokes."""
    rng = np.random.default_rng(seed)
    layer = np.zeros((H, W), np.uint8)
    for _ in range(n):
        x, y = rng.uniform(0, W), rng.uniform(y_min, H)
        ln = length * rng.uniform(0.5, 1.3)
        p0 = (int(x * 16), int(y * 16))
        p1 = (int((x - ln * slant) * 16), int((y + ln) * 16))
        cv2.line(layer, p0, p1, int(rng.uniform(90, 255)), 1, cv2.LINE_AA, 4)
    return screen(img, (layer.astype(F) / 255.0 * alpha)[..., None] * rgb(color))


def add_flakes(img, seed, n, color="#ffffff", alpha=0.9):
    rng = np.random.default_rng(seed)
    near = np.zeros((H, W), np.uint8)
    far = np.zeros((H, W), np.uint8)
    for i in range(n):
        x, y = int(rng.uniform(0, W)), int(rng.uniform(0, H))
        if i % 5 == 0:
            cv2.circle(near, (x, y), int(rng.uniform(3, 7)), int(rng.uniform(120, 255)), -1, cv2.LINE_AA)
        else:
            cv2.circle(far, (x, y), int(rng.uniform(1, 2.4)), int(rng.uniform(120, 255)), -1, cv2.LINE_AA)
    layer = cv2.GaussianBlur(near, (0, 0), 2.6).astype(F) * 0.55 + cv2.GaussianBlur(far, (0, 0), 0.8).astype(F)
    return screen(img, (np.clip(layer / 255.0, 0, 1) * alpha)[..., None] * rgb(color))


def finish(img, bloom=0.5, vignette=0.34, paint=0.6, grade=None, contrast=1.0, sat=1.0):
    img = np.clip(img, 0.0, 1.0)
    small = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    bright = np.clip(small - 0.6, 0.0, 1.0) * 1.7
    halo = cv2.resize(cv2.GaussianBlur(bright, (0, 0), 16), (W, H), interpolation=cv2.INTER_LINEAR)
    img = screen(img, halo * bloom)
    r2 = (XX / W - 0.5) ** 2 + ((YY / H - 0.5) ** 2) * 0.85
    img = img * (1.0 - vignette * smooth(0.10, 0.60, r2))[..., None]
    if grade is not None:
        shadows, highlights = rgb(grade[0]), rgb(grade[1])
        lum = img.mean(2, keepdims=True)
        img = img + (shadows - 0.5) * 0.16 * (1.0 - lum) + (highlights - 0.5) * 0.14 * lum
    if contrast != 1.0:
        img = (img - 0.5) * contrast + 0.5
    if sat != 1.0:
        lum = img @ np.array([0.299, 0.587, 0.114], F)
        img = lum[..., None] + (img - lum[..., None]) * sat
    u8 = (np.clip(img, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)
    if paint:
        oil = cv2.xphoto.oilPainting(u8, 3, 1) if hasattr(cv2, "xphoto") else cv2.edgePreservingFilter(u8, flags=1, sigma_s=30, sigma_r=0.2)
        u8 = cv2.addWeighted(u8, 1.0 - paint, oil, paint, 0)
    return u8


# ───────────────────────────── valley scenes ─────────────────────────────

VALLEY = {
    "valley-golden": dict(
        sky=[(0.0, "#16244a"), (0.16, "#2b3565"), (0.30, "#6b4a78"), (0.42, "#c96c5c"), (0.52, "#f29a52"), (0.60, "#fbc56c"), (0.70, "#fde09a")],
        sun=(0.69, 0.55), sun_r=17, rays=0.9, on_ridge=True, mist_warm="#ffe0a0", glow=[("#ffd98a", 80, 0.95), ("#ffac55", 260, 0.75), ("#ff8a4a", 620, 0.38)],
        clouds=[
            dict(seed=11, cover=0.50, lit="#ffb168", shade="#4d3f66", edge="#ffe9b4", far_lit="#b9839f", far_shade="#34325c", opacity=0.95),
            dict(seed=12, cover=0.36, lit="#ff9d63", shade="#6a4a6c", edge="#fff0c2", far_lit="#9c7aa0", far_shade="#2c2c56", opacity=0.8, scale=2.1, soft=0.10),
        ],
        far=("#8a6f93", "#f6b877"), peak=dict(rock="#6a5578", rock_shade="#3a3a62", snow_lit="#ffe1c2", snow_shade="#8a84bc", haze="#e89a72", haze_amt=0.10, mist="#f2b07a", mist_amt=0.88),
        ridges=[("#4a4570", "#f0a878", 0.95), ("#33405f", "#dd9a74", 0.9), ("#1f3550", "#b98368", 0.82), ("#122a3c", "#7a6660", 0.7), ("#0a1d2a", "#3a4048", 0.5)],
        rim="#ffc98a", river=("#ffe2a0", "#f2a765", "#fff2c8"), fg="#06141b", bloom=0.6, grade=("#2a3f7a", "#ffb060"), sat=1.08,
    ),
    "valley-day": dict(
        sky=[(0.0, "#2563ae"), (0.22, "#3f85cc"), (0.44, "#7fb7e3"), (0.58, "#bcdcf1"), (0.68, "#e3f1f8")],
        sun=(1.06, -0.12), sun_r=0, rays=0.0, glow=[("#ffffff", 520, 0.42), ("#fff4d0", 1200, 0.18)],
        clouds=[
            dict(seed=21, cover=0.34, lit="#ffffff", shade="#9fb3cc", edge="#ffffff", far_lit="#f4f8fb", far_shade="#b4c6da", opacity=0.96, soft=0.10, sun_reach=1.2),
            dict(seed=22, cover=0.22, lit="#ffffff", shade="#b3c4d8", edge="#ffffff", opacity=0.7, scale=2.4, soft=0.08, sun_reach=1.2),
        ],
        far=("#8fb1d0", "#d9eaf3"), peak=dict(rock="#6d7f98", rock_shade="#4b6185", snow_lit="#ffffff", snow_shade="#b3c9e6", haze="#b7d2e8", haze_amt=0.20, mist="#d3e6f1", mist_amt=0.85),
        ridges=[("#5f8ea3", "#cfe4ec", 0.9), ("#3d7480", "#b5d6da", 0.85), ("#2b6460", "#93c2b8", 0.75), ("#1c5246", "#5f9a84", 0.6), ("#123c33", "#2f6652", 0.45)],
        rim="#f6ffe8", river=("#d8eefa", "#8fc7e6", "#ffffff"), fg="#0b2a25", bloom=0.35, grade=("#1f4f8a", "#fff3d0"), sat=1.1, sun_side=1.0,
    ),
    "valley-cloudy": dict(
        sky=[(0.0, "#5d6f80"), (0.3, "#8494a1"), (0.52, "#aebbc2"), (0.66, "#cdd5d6")],
        sun=(0.6, 0.22), sun_r=0, rays=0.0, glow=[("#f4f6f2", 300, 0.30)],
        clouds=[
            dict(seed=31, cover=0.86, lit="#dfe5e6", shade="#5c6b7a", edge="#f3f5f2", far_lit="#c9d1d4", far_shade="#6f7d89", opacity=1.0, soft=0.2),
            dict(seed=32, cover=0.62, lit="#c9d2d6", shade="#51606f", edge="#e8ecea", opacity=0.75, scale=1.9, soft=0.18),
        ],
        far=("#8497a3", "#c7d0d2"), peak=dict(rock="#6c7b88", rock_shade="#55667a", snow_lit="#e6ebee", snow_shade="#a7b5c4", haze="#b5c0c6", haze_amt=0.45, mist="#c9d2d4", mist_amt=0.95),
        ridges=[("#6a808c", "#c3cdd0", 0.95), ("#4c6873", "#b1bfc2", 0.9), ("#365660", "#93a7aa", 0.8), ("#24454c", "#667f82", 0.65), ("#17343a", "#3a5558", 0.45)],
        rim="#eef2ee", river=("#d0d9da", "#9fb1b6", "#f2f5f2"), fg="#0c2226", bloom=0.25, grade=("#324a5c", "#e9efe6"), sat=0.95, cap_cloud=0.55,
    ),
    "valley-rain": dict(
        sky=[(0.0, "#37434f"), (0.3, "#566470"), (0.52, "#7b8a90"), (0.66, "#9aa6a6")],
        sun=(0.55, 0.2), sun_r=0, rays=0.0, glow=[("#c9d3d2", 340, 0.22)],
        clouds=[
            dict(seed=41, cover=0.95, lit="#93a0a6", shade="#2b3643", edge="#b9c3c4", far_lit="#8b989d", far_shade="#3a4753", opacity=1.0, soft=0.24),
            dict(seed=42, cover=0.7, lit="#7f8d95", shade="#27323e", edge="#a9b4b6", opacity=0.8, scale=1.8, soft=0.2),
        ],
        far=("#5f717c", "#94a1a3"), peak=None,
        ridges=[("#4f636e", "#909da0", 0.97), ("#3a515b", "#829194", 0.92), ("#2a424b", "#6c7e82", 0.85), ("#1c343b", "#4d6266", 0.7), ("#11262b", "#2c4144", 0.5)],
        rim="#b9c6c6", river=("#a9b6b8", "#7d9096", "#cfd8d6"), fg="#08181c", bloom=0.2, grade=("#22384a", "#c9d6d0"), sat=0.9, veils=0.34, streaks=700,
    ),
    "valley-night": dict(
        sky=[(0.0, "#020612"), (0.25, "#050f24"), (0.45, "#0a1d3a"), (0.58, "#12314f"), (0.68, "#1c4762")],
        moon=(0.74, 0.17, 30, 0.30), stars=2600, milky=0.2, glow=[],
        clouds=[dict(seed=51, cover=0.2, lit="#2b3f5e", shade="#0a1426", edge="#5f7aa3", far_lit="#16263f", far_shade="#070f1e", opacity=0.75, scale=1.6, soft=0.12, sun_reach=0.5)],
        far=("#12263f", "#1f4259"), peak=dict(rock="#17263f", rock_shade="#0d1830", snow_lit="#b4c7e6", snow_shade="#42577f", haze="#16304a", haze_amt=0.22, mist="#1d3f57", mist_amt=0.85),
        ridges=[("#10233a", "#1f4258", 0.9), ("#0c1c30", "#1a3a50", 0.85), ("#081627", "#143044", 0.75), ("#051020", "#0d2233", 0.6), ("#030b17", "#081a28", 0.45)],
        rim="#8fb0dd", river=("#5d86a8", "#2a4f70", "#cfe0f5"), fg="#02070e", bloom=0.7, grade=("#081a3c", "#9fc0ea"), lights=160, sat=1.05, sun_side=1.0,
    ),
    "valley-night-cloud": dict(
        sky=[(0.0, "#070f1f"), (0.3, "#0e1a30"), (0.5, "#1a2a42"), (0.62, "#33384a"), (0.7, "#4a4038")],
        moon=(0.70, 0.21, 26, 0.5), stars=0, milky=0.0, glow=[], moon_through=0.55,
        clouds=[
            dict(seed=61, cover=0.88, lit="#3f5273", shade="#0a1322", edge="#93a9cc", far_lit="#5a4c40", far_shade="#151c2a", opacity=1.0, soft=0.22, sun_reach=0.30),
            dict(seed=62, cover=0.60, lit="#31435f", shade="#0a1220", edge="#7890b6", far_lit="#66503c", far_shade="#121826", opacity=0.8, scale=1.9, soft=0.18, sun_reach=0.30),
        ],
        far=("#17243a", "#4a4240"), peak=dict(rock="#16223a", rock_shade="#0e182c", snow_lit="#8fa3c6", snow_shade="#35476a", haze="#1c2a44", haze_amt=0.35, mist="#3a3a44", mist_amt=0.9),
        ridges=[("#131f33", "#4a4038", 0.85), ("#0f1a2c", "#463a30", 0.8), ("#0b1524", "#33302e", 0.7), ("#080f1c", "#1c232e", 0.55), ("#04090f", "#0e1822", 0.4)],
        mist="#5a4a3c", rim="#8fa6c8", river=("#6a7482", "#35465a", "#b9c8dc"), fg="#02060b", bloom=0.8, grade=("#0a1a3c", "#e0b88a"), lights=260, sat=1.05, town_glow=0.62, cap_cloud=0.5,
    ),
    "valley-snow": dict(
        sky=[(0.0, "#8794a8"), (0.3, "#a9b4c2"), (0.52, "#c9d1da"), (0.66, "#e2e7ec")],
        sun=(0.6, 0.24), sun_r=0, rays=0.0, glow=[("#ffffff", 320, 0.30)],
        clouds=[dict(seed=71, cover=0.88, lit="#e6eaef", shade="#7d8a9c", edge="#f7f8fa", far_lit="#d6dce3", far_shade="#929eae", opacity=1.0, soft=0.22)],
        far=("#a3b0c0", "#dde3e9"), peak=dict(rock="#9aa8ba", rock_shade="#7f90a8", snow_lit="#f6f8fb", snow_shade="#b9c6d8", haze="#cfd7e0", haze_amt=0.5, mist="#dfe5ea", mist_amt=0.95, snowline=0.05),
        ridges=[("#7f93a3", "#dfe5ea", 0.95), ("#5c7686", "#d5dde3", 0.9), ("#3f5d6c", "#c7d2d9", 0.85), ("#2a4856", "#aebdc6", 0.75), ("#1a3542", "#8ea0aa", 0.6)],
        ground="#eef2f6", rim="#ffffff", river=("#b9c8d6", "#7f97aa", "#e9eef3"), fg="#12303c", bloom=0.3, grade=("#3a5578", "#f4f6f8"), flakes=520, sat=0.92,
    ),
    "valley-fog": dict(
        sky=[(0.0, "#9aa7ad"), (0.3, "#b6c0c3"), (0.55, "#d0d7d7"), (0.7, "#dfe4e2")],
        sun=(0.62, 0.3), sun_r=20, rays=0.0, glow=[("#fffbee", 70, 0.6), ("#f4f2e6", 380, 0.4)], sun_color="#fffdf2",
        clouds=[dict(seed=81, cover=0.7, lit="#d6dcdc", shade="#93a1a6", edge="#e8ecea", opacity=0.6, soft=0.3)],
        far=("#a9b6ba", "#d6dcdb"), peak=None,
        ridges=[("#8fa0a6", "#d8dedc", 0.98), ("#74888f", "#d2d9d7", 0.97), ("#566e76", "#c6cfce", 0.95), ("#3a555d", "#a9b6b6", 0.9), ("#243f46", "#7d8f90", 0.75)],
        rim="#f6f6ee", river=("#d3dad8", "#b4c0c0", "#eef0ea"), fg="#152c32", bloom=0.3, grade=("#4a6470", "#f2f0e4"), sat=0.85, fog=0.55,
    ),
    "valley-smoke": dict(
        sky=[(0.0, "#4a3026"), (0.2, "#6e4028"), (0.4, "#a55f2c"), (0.55, "#d08a3e"), (0.68, "#e2a55c")],
        sun=(0.64, 0.33), sun_r=24, rays=0.0, glow=[("#ff7a3a", 60, 0.9), ("#ff8f45", 240, 0.5)], sun_color="#ff6b3d",
        clouds=[
            dict(seed=91, cover=0.78, lit="#c98448", shade="#3b2a26", edge="#e8a862", far_lit="#b9793f", far_shade="#4a322a", opacity=0.9, soft=0.3, scale=0.8),
            dict(seed=92, cover=0.55, lit="#b87a45", shade="#33262a", edge="#dd9b58", opacity=0.7, scale=1.7, soft=0.26),
        ],
        far=("#9a6238", "#d6924c"), peak=None,
        ridges=[("#7d5234", "#d39048", 0.96), ("#5f4230", "#c5853f", 0.93), ("#45332c", "#a86f3a", 0.88), ("#2e2526", "#7a5434", 0.78), ("#1c181c", "#4a3626", 0.6)],
        rim="#ffb060", river=("#d99a55", "#a86f3c", "#ffc27a"), fg="#0f0c10", bloom=0.4, grade=("#3a2018", "#ffb060"), sat=1.0, fog=0.25,
    ),
    "trail": dict(
        sky=[(0.0, "#2a62ac"), (0.2, "#4b8bcf"), (0.40, "#93c2e6"), (0.54, "#e9dcc0"), (0.62, "#ffe6b0"), (0.70, "#fff0cc")],
        sun=(0.80, 0.5), sun_r=15, rays=0.8, on_ridge=True, glow=[("#fff0c0", 80, 0.9), ("#ffd98a", 260, 0.6), ("#ffc070", 640, 0.28)], mist_warm="#fff0c8",
        clouds=[
            dict(seed=26, cover=0.30, lit="#fff6e6", shade="#8fa6c6", edge="#ffffff", far_lit="#f4f8fb", far_shade="#a9bdd6", opacity=0.95, soft=0.10, sun_reach=0.7),
            dict(seed=27, cover=0.2, lit="#ffe9c8", shade="#a9b9d0", edge="#ffffff", opacity=0.7, scale=2.3, soft=0.08, sun_reach=0.7),
        ],
        far=("#8fa9c8", "#f1dfbb"), peak=dict(rock="#6f7d96", rock_shade="#4a5d82", snow_lit="#fff6e8", snow_shade="#a9bfe0", haze="#d9d6cf", haze_amt=0.18, mist="#f0e2c2", mist_amt=0.85),
        ridges=[("#5f8aa0", "#efe0bd", 0.9), ("#3f7480", "#d9d8b4", 0.85), ("#2f6558", "#b9c79a", 0.7), ("#1f5040", "#6f9a6a", 0.55), ("#143a30", "#335c44", 0.4)],
        rim="#fff2c8", river=("#e6f0f4", "#9fcbe0", "#ffffff"), fg="#0b2620", bloom=0.5, grade=("#1f4f8a", "#ffe0a0"), sat=1.12, sun_side=1.0,
        meadow=("#a8ac50", "#4a6a34", "#27452a"), path=("#f0dcae", "#b88f62"),
    ),
}


def paint_sky(s, horizon, rest=None):
    """Sky, sun or moon, and cloud. rest: row the low sun should sit on, per column."""
    img = vgrad(s["sky"])
    night = "moon" in s
    if night:
        light = (s["moon"][0] * W, s["moon"][1] * H)
        if s.get("stars"):
            if s.get("milky"):
                img = add_milky_way(img, 5, s["milky"])
            img = add_stars(img, 3, s["stars"], horizon)
        img = add_moon(img, light[0], light[1], s["moon"][2], s["moon"][3])
    else:
        light = [s["sun"][0] * W, s["sun"][1] * H]
        if s["sun_r"] and s.get("on_ridge") and rest is not None:
            light[1] = float(rest[int(light[0])]) - s["sun_r"] * 0.55
        light = tuple(light)
        for color, radius, strength in s["glow"]:
            img = add_glow(img, light[0], light[1], color, radius, strength)
    if s.get("town_glow"):
        img = add_glow(img, 0.56 * W, horizon + 0.10 * H, "#e0a05c", 420, s["town_glow"], aspect=2.4)
    for c in s["clouds"]:
        img = add_clouds(img, light, horizon=horizon, hole=0.92 if (not night and s["sun_r"]) else 0.0, **c)
    if night and s.get("moon_through"):
        img = add_glow(img, light[0], light[1], "#b9cdf2", 120, s["moon_through"])
        img = add_glow(img, light[0], light[1], "#e8f0ff", 34, s["moon_through"] * 0.9)
    if not night and s["sun_r"]:
        img = add_glow(img, light[0], light[1], s["glow"][0][0], 54, 0.9)
        img = add_sun(img, light[0], light[1], s["sun_r"], s.get("sun_color", "#fff6d8"), s["rays"])
    return img, light, night


def paint_valley(name):
    s = VALLEY[name]
    horizon = 0.615 * H
    y_far0 = ridge_line(100, 0.575, 0.020, 700, 4, ridged=0.4)
    y_far = ridge_line(101, 0.592, 0.028, 460, 5, ridged=0.5)
    img, light, night = paint_sky(s, horizon, np.minimum(y_far0, y_far))

    rim, side = s["rim"], s.get("sun_side", 1.0 if light[0] > 0.42 * W else -1.0)
    far_c, far_m = s["far"]
    img = paint_ridge(img, y_far0, mix(rgb(far_c), rgb(far_m), 0.45), far_m, 70, 0.9, light, rim, 0.2, 4)
    img = paint_ridge(img, y_far, far_c, far_m, 90, 0.9, light, rim, 0.3, 5)
    pk = s["peak"]
    if pk:
        img = paint_peak(img, 0.36 * W, 0.255 * H, 0.635 * H, 0.30 * W, 202, pk["rock"], pk["rock_shade"], pk["snow_lit"], pk["snow_shade"],
                         pk.get("snowline", 0.30), pk["mist"], pk["mist_amt"], pk["haze"], pk["haze_amt"], sun_side=side)
    if s.get("cap_cloud"):
        cap = smooth(0.52 * H, 0.30 * H, YY) * smooth(0.3, 0.75, fbm(808, 420, 130, 5))
        img = mix(img, rgb(s["clouds"][0]["lit"]), cap * s["cap_cloud"])

    r = s["ridges"]
    ground = s.get("ground")
    mist_c = s.get("mist", r[0][1])
    y1 = ridge_line(303, 0.645, 0.036, 430, 5, ridged=0.45, tilt=-0.02)
    img = paint_ridge(img, add_trees(y1, 13, 5, 2.4, 4.2), r[0][0], r[0][1], 100, r[0][2], light, rim, 0.6, 6, 0.10, 31, ground, y1 + 3, base=y1)
    img = add_mist(img, 21, 0.688 * H, 15, mist_c, 0.55, light, s.get("mist_warm"))
    y2 = ridge_line(404, 0.705, 0.044, 380, 5, ridged=0.3, tilt=0.05)
    img = paint_ridge(img, add_trees(y2, 14, 9, 3.6, 6.0), r[1][0], r[1][1], 110, r[1][2], light, rim, 0.55, 7, 0.12, 32, ground, y2 + 5, base=y2)
    img = add_mist(img, 22, 0.752 * H, 14, mist_c, 0.6, light, s.get("mist_warm"))

    # the valley floor, the river that crosses it, and any lights
    y3 = ridge_line(505, 0.768, 0.016, 600, 4, tilt=-0.01)
    img = paint_ridge(img, add_trees(y3, 15, 10, 4.0, 7.0), r[2][0], r[2][1], 170, r[2][2], light, rim, 0.45, 7, 0.14, 33, ground, y3 + 6, base=y3)
    rv = s["river"]
    img = add_river(img, 0.776 * H, 0.99 * H, 0.64, 0.50, 0.12, 0.33, 0.08, 2.5, 70.0, rv[0], rv[1], rv[2], light[0])
    if s.get("lights"):
        img = add_lights(img, 9, s["lights"], 0.60 * W, 0.795 * H, 150, 9, strength=1.0)
        img = add_lights(img, 10, s["lights"] // 3, 0.27 * W, 0.80 * H, 70, 6, strength=0.8)
    img = add_mist(img, 23, 0.86 * H, 18, mist_c, 0.28, light, s.get("mist_warm"))

    if s.get("meadow"):
        return paint_meadow(img, s, light, rim)

    y4 = ridge_line(606, 0.905, 0.040, 520, 5, tilt=0.17)
    img = paint_ridge(img, add_trees(y4, 16, 20, 7.0, 11.0), r[3][0], r[3][1], 170, r[3][2], light, rim, 0.4, 8, 0.16, 34, ground, y4 + 12, base=y4)
    y5 = ridge_line(707, 0.955, 0.036, 560, 5, tilt=-0.20)
    img = paint_ridge(img, y5, r[4][0], r[4][1], 190, r[4][2], light, rim, 0.0, 9, 0.16, 35, ground, y5 + 4)
    img = add_pines(img, row_specs(y5, 17, 46, 92, 30.0), r[4][0], 171, rim, light, 0.35 if not night else 0.15)

    if s.get("fog"):
        bank = smooth(0.35, 0.8, fbm(909, 700, 110, 5)) * smooth(0.52 * H, 0.70 * H, YY) * smooth(1.02 * H, 0.84 * H, YY)
        img = mix(img, rgb(s["far"][1]), bank * s["fog"])
    if s.get("veils"):
        img = add_veils(img, 77, s["clouds"][0]["shade"], s["veils"], 0.20 * H, 0.86 * H)

    # the nearest trees frame the view
    rng = np.random.default_rng(4242)
    specs = []
    for x in (-30, 58, 148):
        specs.append((x, H + 30, rng.uniform(470, 640), rng.uniform(100, 135), rng.uniform(-0.01, 0.02), 0.3))
    for x in (W - 20, W - 112):
        specs.append((x, H + 30, rng.uniform(400, 540), rng.uniform(95, 125), rng.uniform(-0.02, 0.01), 0.3))
    img = add_pines(img, specs, s["fg"], 99, rim, light, 0.45 if not night else 0.2)

    if s.get("streaks"):
        img = add_streaks(img, 55, s["streaks"], 34, "#dfe8ea", 0.20)
    if s.get("flakes"):
        img = add_flakes(img, 66, s["flakes"])
    return finish(img, bloom=s["bloom"], grade=s.get("grade"), sat=s.get("sat", 1.0))


def paint_meadow(img, s, light, rim):
    """A sunlit meadow with a path leading in, for the planner."""
    top_c, mid_c, low_c = (rgb(c) for c in s["meadow"])
    ym = ridge_line(808, 0.795, 0.016, 800, 3, tilt=0.03)
    d = YY - ym[None, :]
    a = np.clip(d + 0.5, 0, 1)
    depth = np.clip(d / (H - ym[None, :]), 0, 1)
    col = mix(mix(top_c, mid_c, smooth(0.0, 0.45, depth)), low_c, smooth(0.4, 1.0, depth))
    blades = fbm(809, 7, 60, 3)
    tufts = fbm(810, 150, 40, 4)
    col = col * (1.0 + (blades - 0.5) * 0.30 * (0.3 + depth) + (tufts - 0.5) * 0.30)[..., None]
    col = screen(col, (np.exp(-np.abs(XX - light[0]) / (W * 0.30)) * np.exp(-d / 60.0) * 0.45)[..., None] * rgb(rim))
    img = mix(img, col, a)
    # flowers, thicker toward the viewer
    rng = np.random.default_rng(811)
    for color, n in (("#fff3b0", 520), ("#ffffff", 380), ("#c9a8f0", 260)):
        ys = H - (rng.random(n) ** 1.8) * (H - 0.83 * H)
        xs = rng.uniform(0, W, n)
        for x, y in zip(xs, ys):
            r = 0.8 + 2.6 * (y - 0.83 * H) / (0.17 * H)
            cv2.circle(img, (int(x), int(y)), max(1, int(r)), tuple(float(v) for v in rgb(color)), -1, cv2.LINE_AA)
    p0, p1 = s["path"]
    img = add_river(img, 0.80 * H, 1.0 * H, 0.52, 0.44, 0.085, 0.26, 0.55, 3.0, 120.0, p0, p1)
    rng = np.random.default_rng(812)
    specs = []
    for x in (70, 190, 300, 395):
        specs.append((x, 0.80 * H + (400 - x) * 0.30 + 60, rng.uniform(250, 420), rng.uniform(52, 80), 0.0, 0.2))
    for x in (W - 60, W - 180, W - 290, W - 370):
        specs.append((x, 0.80 * H + (x - (W - 400)) * 0.30 + 60, rng.uniform(240, 400), rng.uniform(50, 78), 0.0, 0.2))
    img = add_pines(img, specs, s["ridges"][4][0], 813, rim, light, 0.5)
    big = [(-40, H + 30, 700, 150, 0.01, 0.3), (W + 30, H + 30, 640, 140, -0.01, 0.3)]
    img = add_pines(img, big, s["fg"], 814, rim, light, 0.45)
    return finish(img, bloom=s["bloom"], grade=s.get("grade"), sat=s.get("sat", 1.0))


# ───────────────────────────── the walker on the ledge ─────────────────────────────

def limb(p0, p1, w0, w1):
    p0, p1 = np.asarray(p0, F), np.asarray(p1, F)
    d = p1 - p0
    n = np.array([-d[1], d[0]], F) / (np.linalg.norm(d) + 1e-6)
    return [p0 + n * w0 / 2, p1 + n * w1 / 2, p1 - n * w1 / 2, p0 - n * w0 / 2]


def disc(c, r, n=28, ry=None):
    ry = ry or r
    return [[c[0] + r * math.cos(t), c[1] + ry * math.sin(t)] for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]


def paint_fore(name="fore"):
    """A rock ledge with a walker looking out, on a transparent ground. It lays over any valley scene."""
    img = np.zeros((H, W, 3), F)
    alpha = np.zeros((H, W), F)

    # the ledge, as a height field so its lit faces follow its slope
    xs = np.arange(W, dtype=F)
    pts = np.array([[0, 742], [130, 750], [250, 772], [340, 792], [520, 797], [585, 790], [628, 812], [660, 880], [690, 960], [712, 1010], [1600, 1010]], F)
    top = np.interp(xs, pts[:, 0], pts[:, 1]).astype(F) + (fbm1(601, 70, 4) - 0.5) * 16.0 * (xs < 700)
    slope = np.gradient(cv2.GaussianBlur(top.reshape(1, -1), (0, 0), 3).ravel())
    d = YY - top[None, :]
    a = np.clip(d + 0.5, 0, 1) * (XX < 716)
    rock = rgb("#15161f") * (1.0 + (fbm(602, 60, 90, 5) - 0.5) * 0.7)[..., None]
    lit = smooth(0.25, 1.4, slope)[None, :] * np.exp(-d / 150.0)
    strata = smooth(0.35, 0.7, fbm(603, 26, 120, 4))
    rock = mix(rock, rgb("#a06a48"), np.clip(lit * (0.45 + 0.55 * strata), 0, 1))
    rock = screen(rock, (np.exp(-np.abs(d) / 5.0) * 0.55 * smooth(200, 640, XX))[..., None] * rgb("#ffb878"))
    cracks = smooth(0.62, 0.7, fbm(604, 90, 30, 4, ridged=True)) * 0.35
    rock = rock * (1.0 - cracks)[..., None]
    img = mix(img, rock, a)
    alpha = np.maximum(alpha, a)

    # the walker: 250 px tall, feet on the ledge, facing the light
    S, ox, oy = 250.0, 452.0, 797.0
    def P(q):
        return [[ox + u * S, oy + v * S] for u, v in q]
    def put(q, color, al=1.0):
        fill(img, P(q), color, al)
        m = np.zeros((H, W), np.uint8)
        poly_mask(m, P(q))
        np.maximum(alpha, m.astype(F) / 255.0 * al, out=alpha)

    pants, pants_lit, boots = "#222a35", "#465261", "#1d1613"
    jacket, jacket_dark, jacket_lit = "#d9622b", "#a23f1c", "#ffa45a"
    pack, pack_dark, pack_lit = "#3d4b50", "#283236", "#6f8286"
    skin, hat = "#c89070", "#1b242c"

    put([(0.17, -0.555), (0.185, -0.555), (0.335, -0.02), (0.32, -0.02)], "#2a2f36")          # walking pole
    put(limb((-0.015, -0.50), (-0.03, -0.27), 0.092, 0.075), pants)                              # standing leg
    put(limb((-0.03, -0.27), (-0.045, -0.05), 0.072, 0.056), pants)
    put([(-0.085, -0.062), (-0.012, -0.062), (0.048, -0.014), (0.048, 0.004), (-0.09, 0.004)], boots)
    put([(0.115, -0.105), (0.29, -0.105), (0.30, -0.03), (0.11, -0.01)], "#191a22")              # the step under the raised foot
    put(limb((0.025, -0.49), (0.175, -0.365), 0.095, 0.078), pants)                              # raised leg
    put(limb((0.175, -0.365), (0.168, -0.14), 0.074, 0.056), pants)
    put(limb((0.20, -0.36), (0.19, -0.15), 0.018, 0.016), pants_lit)
    put([(0.132, -0.152), (0.205, -0.152), (0.262, -0.112), (0.262, -0.098), (0.127, -0.098)], boots)
    put([(-0.195, -0.79), (-0.168, -0.862), (-0.075, -0.878), (-0.04, -0.84), (-0.048, -0.52), (-0.078, -0.468), (-0.172, -0.478), (-0.205, -0.56)], pack)
    put([(-0.205, -0.67), (-0.242, -0.648), (-0.242, -0.535), (-0.198, -0.512)], pack_dark)      # side pocket
    put([(-0.19, -0.72), (-0.05, -0.735), (-0.05, -0.715), (-0.19, -0.70)], pack_dark)
    put(disc((-0.118, -0.905), 0.078, ry=0.034), "#c9a56c")                                      # bedroll
    put(disc((-0.118, -0.905), 0.03, ry=0.034), "#a3814e")
    put([(-0.052, -0.846), (0.062, -0.862), (0.102, -0.80), (0.108, -0.66), (0.088, -0.52), (0.078, -0.462), (-0.048, -0.462), (-0.062, -0.60)], jacket)
    put([(-0.052, -0.846), (-0.005, -0.853), (-0.012, -0.462), (-0.048, -0.462), (-0.062, -0.60)], jacket_dark)
    put([(0.086, -0.842), (0.102, -0.80), (0.108, -0.66), (0.09, -0.52), (0.074, -0.52), (0.092, -0.66), (0.084, -0.79)], jacket_lit)
    put([(-0.04, -0.84), (-0.022, -0.846), (0.02, -0.56), (0.0, -0.555)], pack_dark)             # shoulder strap
    put(limb((0.03, -0.825), (0.018, -0.665), 0.075, 0.064), jacket_dark)                        # arm
    put(limb((0.018, -0.665), (0.165, -0.575), 0.06, 0.048), jacket)
    put(limb((0.03, -0.69), (0.165, -0.60), 0.014, 0.012), jacket_lit)
    put(disc((0.178, -0.565), 0.024), skin)
    put(limb((0.022, -0.86), (0.032, -0.905), 0.055, 0.05), skin)
    put(disc((0.04, -0.948), 0.054), hat)
    put(disc((0.064, -0.936), 0.031, ry=0.038), skin)
    put([(0.0, -0.962), (0.098, -0.972), (0.118, -0.957), (0.0, -0.945)], hat)                   # cap brim
    put([(0.085, -0.985), (0.094, -0.96), (0.09, -0.91), (0.082, -0.935)], "#f0b88a", 0.8)       # light on the face

    u8 = (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)
    if hasattr(cv2, "xphoto"):
        u8 = cv2.addWeighted(u8, 0.6, cv2.xphoto.oilPainting(u8, 2, 1), 0.4, 0)
    return np.dstack([u8, (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)])


def paint_brand(name="brand"):
    """The golden valley with the walker in it: the picture that stands for the app."""
    back = paint_valley("valley-golden").astype(F) / 255.0
    fore = paint_fore().astype(F) / 255.0
    out = mix(back, fore[..., :3], fore[..., 3])
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


# ───────────────────────────── coast scenes ─────────────────────────────

COAST = {
    "coast-golden": dict(
        sky=[(0.0, "#172650"), (0.14, "#34386c"), (0.26, "#7a4d7a"), (0.36, "#d0705a"), (0.43, "#f6a255"), (0.49, "#fdcd78")],
        sun=(0.30, 0.44), sun_r=18, rays=0.9, on_ridge=True, glow=[("#ffd98a", 80, 0.95), ("#ffac55", 250, 0.75), ("#ff8a4a", 600, 0.36)],
        clouds=[
            dict(seed=13, cover=0.46, lit="#ffb168", shade="#4d3f66", edge="#ffe9b4", far_lit="#b9839f", far_shade="#34325c", opacity=0.95),
            dict(seed=14, cover=0.32, lit="#ff9d63", shade="#6a4a6c", edge="#fff0c2", far_lit="#9c7aa0", far_shade="#2c2c56", opacity=0.8, scale=2.1, soft=0.10),
        ],
        water=("#e0a070", "#3b6a86", "#123c50"), glint="#fff0c0", glint_amt=1.0, foam="#fff4e2", foam_shade="#e0b9a2",
        face=("#5fd0b4", "#1c7d80", "#0e4a58"), sand=("#8d6f66", "#e6a877"), rock="#1b1a2b", rock_rim="#ffb878",
        land=("#2a2540", "#15182a"), far_land="#6e5a82", bloom=0.6, grade=("#2a3f7a", "#ffb060"), sat=1.08,
    ),
    "coast-day": dict(
        sky=[(0.0, "#2563ae"), (0.18, "#3f85cc"), (0.34, "#7fb7e3"), (0.44, "#bcdcf1"), (0.50, "#dceef7")],
        sun=(0.2, -0.15), sun_r=0, rays=0.0, glow=[("#ffffff", 520, 0.40), ("#fff4d0", 1200, 0.18)],
        clouds=[
            dict(seed=23, cover=0.32, lit="#ffffff", shade="#9fb3cc", edge="#ffffff", far_lit="#f4f8fb", far_shade="#b4c6da", opacity=0.96, soft=0.10, sun_reach=1.2),
            dict(seed=24, cover=0.2, lit="#ffffff", shade="#b3c4d8", edge="#ffffff", opacity=0.7, scale=2.4, soft=0.08, sun_reach=1.2),
        ],
        water=("#a9d0e8", "#2f86ae", "#125f7e"), glint="#ffffff", glint_amt=0.35, foam="#ffffff", foam_shade="#a9c6d8",
        face=("#8cecd8", "#2aa39c", "#11667a"), sand=("#c9b592", "#dfeaf0"), rock="#2c3a3c", rock_rim="#e8f2ea",
        land=("#3f6a55", "#4a4f4c"), far_land="#8fb1d0", bloom=0.35, grade=("#1f4f8a", "#fff3d0"), sat=1.1,
    ),
    "coast-cloudy": dict(
        sky=[(0.0, "#4d5d6c"), (0.2, "#6f7f8c"), (0.38, "#98a6ae"), (0.5, "#b9c3c6")],
        sun=(0.4, 0.18), sun_r=0, rays=0.0, glow=[("#eef2ee", 300, 0.26)],
        clouds=[
            dict(seed=33, cover=0.9, lit="#c9d2d6", shade="#465563", edge="#e6ebea", far_lit="#aab6bb", far_shade="#586672", opacity=1.0, soft=0.22),
            dict(seed=34, cover=0.66, lit="#b3bec4", shade="#3d4b59", edge="#d6dddd", opacity=0.8, scale=1.9, soft=0.18),
        ],
        water=("#a3b0b5", "#4f6f78", "#27474f"), glint="#e9efee", glint_amt=0.25, foam="#f2f5f3", foam_shade="#93a5ab",
        face=("#8fc7bd", "#3d7c7a", "#234f55"), sand=("#7f7c74", "#b9c3c6"), rock="#1c282c", rock_rim="#c9d3d2",
        land=("#2c3f3e", "#2a3436"), far_land="#7f8f98", bloom=0.25, grade=("#324a5c", "#e9efe6"), sat=0.95, veils=0.25, spray=1.5,
    ),
    "coast-night": dict(
        sky=[(0.0, "#020612"), (0.18, "#050f24"), (0.34, "#0a1d3a"), (0.44, "#12314f"), (0.5, "#1c4762")],
        moon=(0.30, 0.16, 28, 0.30), stars=2400, milky=0.18, glow=[],
        clouds=[dict(seed=53, cover=0.22, lit="#2b3f5e", shade="#0a1426", edge="#5f7aa3", far_lit="#16263f", far_shade="#070f1e", opacity=0.75, scale=1.6, soft=0.12, sun_reach=0.5)],
        water=("#1f456a", "#0c2540", "#06121f"), glint="#dbe8ff", glint_amt=0.8, foam="#b7cae2", foam_shade="#3f5674",
        face=("#3f7f9a", "#123f5c", "#07182a"), sand=("#1a2636", "#2f4a66"), rock="#03070e", rock_rim="#7f9cc8",
        land=("#0a1524", "#050b14"), far_land="#12263f", bloom=0.7, grade=("#081a3c", "#9fc0ea"), sat=1.05, beam=1.0,
    ),
    "coast-night-cloud": dict(
        sky=[(0.0, "#070f1f"), (0.2, "#0e1a30"), (0.36, "#1a2a42"), (0.46, "#2a3348"), (0.5, "#343a4a")],
        moon=(0.30, 0.17, 26, 0.5), stars=0, milky=0.0, glow=[], moon_through=0.6,
        clouds=[
            dict(seed=63, cover=0.9, lit="#3f5273", shade="#0a1322", edge="#93a9cc", far_lit="#3a4660", far_shade="#121a2a", opacity=1.0, soft=0.22, sun_reach=0.30),
            dict(seed=64, cover=0.62, lit="#31435f", shade="#0a1220", edge="#7890b6", far_lit="#33405a", far_shade="#101826", opacity=0.8, scale=1.9, soft=0.18, sun_reach=0.30),
        ],
        water=("#33425c", "#12233a", "#070f1c"), glint="#c9d8f2", glint_amt=0.5, foam="#aebfd6", foam_shade="#40526e",
        face=("#3d6f86", "#143a52", "#081626"), sand=("#141c2a", "#2a3a52"), rock="#03060c", rock_rim="#7088ae",
        land=("#0a1320", "#050a12"), far_land="#16233a", bloom=0.8, grade=("#0a1a3c", "#b9c8e6"), sat=1.0, beam=1.0, veils=0.2, spray=1.5,
    ),
}


def stack_polys(cx, base, width, height, seed, spire=0.0):
    """Outline of a sea stack: a lumpy dome, or a leaning spire."""
    n = 60
    u = np.linspace(0.0, 1.0, n)
    lump = fbm1(seed, 240, 4, w=W)[:: W // n][:n]
    prof = (1.0 - np.abs(2.0 * u - 1.0) ** (2.6 - 1.2 * spire)) ** (0.75 + spire)
    prof = prof * (0.82 + 0.36 * lump)
    xs = cx - width / 2 + u * width
    ys = base - height * prof
    return np.concatenate([np.stack([xs, ys], 1), [[cx + width / 2, base + 8], [cx - width / 2, base + 8]]])


def paint_coast(name, hz_frac=0.47, breaker=None, lighthouse=True, far_scale=1.0):
    s = COAST[name]
    hz = hz_frac * H
    img, light, night = paint_sky(s, hz, np.full(W, hz, F))
    sky = img.copy()

    # a low far shore on the horizon gives the sea its distance
    yf = ridge_line(900, hz_frac - 0.006, 0.012, 520, 4, ridged=0.4) + smooth(0.0, 0.42 * W, XX[0]) * 60.0
    img = paint_ridge(img, yf, s["far_land"], s["water"][0], 40, 0.5)

    # ── the sea ──
    p = np.clip((YY - hz) / (H - hz), 0.0, 1.0)
    z = 1.0 / (p + 0.05)
    far, mid, near = (rgb(c) for c in s["water"])
    water = mix(mix(far, mid, smooth(0.0, 0.30, p)), near, smooth(0.25, 1.0, p))
    mirror_rows = np.clip((2 * hz - YY).astype(np.int32), 0, H - 1)
    mirror = cv2.GaussianBlur(sky, (0, 0), 9)[mirror_rows, XX.astype(np.int32)]
    water = mix(water, mirror, 0.78 * np.exp(-p * 6.0) + 0.10)
    warp = (fbm(910, 520, 60, 4) - 0.5) * 3.2
    phase = z * 5.2 + warp
    band = np.sin(phase)
    water = water * (1.0 + band * 0.11 * smooth(0.0, 0.25, p))[..., None]
    # light on the water under the sun or moon
    dash = fbm(911, 44, 3.5, 3)
    width = 26.0 + p * 300.0
    path = np.exp(-(((XX - light[0]) / width) ** 2)) * smooth(0.42, 0.78, dash + 0.25 * np.exp(-p * 3.0))
    water = screen(water, (path * s["glint_amt"] * (0.45 + 0.55 * np.exp(-p * 2.2)))[..., None] * rgb(s["glint"]))
    # white lines where the swell steepens
    gate = smooth(0.42, 0.62, fbm(912, 380, 16, 4))
    crest = smooth(0.90, 0.995, band) * gate * smooth(0.06, 0.42, p)
    foam_c, foam_s = rgb(s["foam"]), rgb(s["foam_shade"])
    water = mix(water, foam_c, crest * 0.9)
    img = mix(img, water, smooth(hz - 1.0, hz + 1.0, YY))

    rim = s["rock_rim"]
    side = 1.0 if light[0] > W / 2 else -1.0

    # ── the headland and its light ──
    x = XX[0]
    rise = smooth(0.56 * W, 0.86 * W, x) ** 0.85
    top = hz - rise * 0.175 * H * (0.9 + 0.2 * fbm1(920, 260, 4)) + 6.0
    top = np.where(x < 0.56 * W, H * 2.0, top)
    foot = hz + 0.045 * H + smooth(0.56 * W, W, x) * 0.07 * H
    cliff = (np.clip(YY - top[None, :] + 0.5, 0, 1) * np.clip(foot[None, :] - YY + 0.5, 0, 1))
    strata = 1.0 + (fbm(921, 30, 160, 4) - 0.5) * 0.35
    land_top, land_low = rgb(s["land"][0]), rgb(s["land"][1])
    d_top = YY - top[None, :]
    col = mix(land_top, land_low, smooth(4.0, 46.0, d_top)) * strata[..., None]
    col = screen(col, (np.exp(-np.abs(d_top) / 5.0) * 0.5 * (1.0 if side * 1.0 < 0 else 0.6))[..., None] * rgb(rim))
    col = mix(col, rgb(s["water"][0]), smooth(-46.0, 0.0, YY - foot[None, :]) * 0.28)
    img = mix(img, col, cliff)
    surf = np.exp(-(((YY - foot[None, :] - 2.0) / 4.0) ** 2)) * smooth(0.3, 0.65, fbm(923, 60, 8, 3)) * (x > 0.565 * W)
    img = mix(img, rgb(s["foam"]), np.clip(surf, 0, 1) * 0.9)
    trees = add_trees(top.astype(F), 922, 10, 3.6, 6.5)
    tree_m = np.clip(YY - trees[None, :] + 0.5, 0, 1) * np.clip(top[None, :] + 2.0 - YY, 0, 1) * (x > 0.60 * W)
    img = mix(img, land_top * 0.7, tree_m)
    if lighthouse:
        lx = 0.812 * W
        ly = float(top[int(lx)]) + 3.0
        hgt = 74.0 * far_scale
        wb, wt = 9.5 * far_scale, 6.5 * far_scale
        lit_c, shade_c = ("#f6f1e6", "#b9b4bc") if not night else ("#8494b0", "#3a4864")
        fill(img, [[lx - wb, ly], [lx + wb, ly], [lx + wt, ly - hgt], [lx - wt, ly - hgt]], shade_c if side > 0 else lit_c)
        if side < 0:
            fill(img, [[lx, ly], [lx + wb, ly], [lx + wt, ly - hgt], [lx, ly - hgt]], shade_c)
        else:
            fill(img, [[lx, ly], [lx + wb, ly], [lx + wt, ly - hgt], [lx, ly - hgt]], lit_c)
        fill(img, [[lx - wt - 3, ly - hgt], [lx + wt + 3, ly - hgt], [lx + wt + 3, ly - hgt - 3], [lx - wt - 3, ly - hgt - 3]], "#1c1c24")
        fill(img, [[lx - wt + 1, ly - hgt - 3], [lx + wt - 1, ly - hgt - 3], [lx + wt - 1, ly - hgt - 15], [lx - wt + 1, ly - hgt - 15]], "#ffe7a8" if night else "#2a2c34")
        fill(img, [[lx - wt - 1, ly - hgt - 15], [lx + wt + 1, ly - hgt - 15], [lx, ly - hgt - 25]], "#1c1c24")
        fill(img, [[lx + wb + 4, ly], [lx + wb + 34, ly], [lx + wb + 34, ly - 15], [lx + wb + 19, ly - 24], [lx + wb + 4, ly - 15]], "#d9d4cc" if not night else "#4a566e")
        if night or s.get("beam"):
            cy_l = ly - hgt - 9
            img = add_glow(img, lx, cy_l, "#ffe9a8", 14, 1.0)
            img = add_glow(img, lx, cy_l, "#ffd98a", 70, 0.55)
            ang = np.arctan2(YY - cy_l, XX - lx)
            beam = np.exp(-(((ang - (math.pi - 0.16)) / 0.045) ** 2)) + 0.5 * np.exp(-(((ang + 0.10) / 0.06) ** 2))
            img = screen(img, (beam * np.exp(-dist(lx, cy_l) / 620.0) * 0.5 * s.get("beam", 0.6))[..., None] * rgb("#fff0c0"))

    # ── sea stacks ──
    stacks = [(0.165 * W, hz + 0.125 * H, 150, 150, 931, 0.0), (0.262 * W, hz + 0.105 * H, 44, 92, 932, 0.9), (0.118 * W, hz + 0.150 * H, 60, 46, 933, 0.2),
              (0.565 * W, hz + 0.088 * H, 70, 30, 934, 0.0)]
    mask = np.zeros((H, W), np.uint8)
    for cx, base, wd, hg, seed, spire in stacks:
        poly_mask(mask, stack_polys(cx, base, wd * far_scale, hg * far_scale, seed, spire))
    sm = mask.astype(F) / 255.0
    rock_col = rgb(s["rock"]) * (1.0 + (fbm(935, 40, 70, 4) - 0.5) * 0.5)[..., None]
    edge = np.clip(sm - np.roll(sm, int(-side * 4), axis=1), 0, 1)
    rock_col = screen(rock_col, (edge * 0.55)[..., None] * rgb(rim))
    img = mix(img, rock_col, sm)
    for cx, base, wd, hg, seed, spire in stacks:
        ring = np.exp(-(((XX - cx) / (wd * 0.72)) ** 2) - (((YY - base - 4) / 7.0) ** 2)) * smooth(0.3, 0.7, fbm(seed + 3, 30, 8, 3))
        img = mix(img, foam_c, np.clip(ring * 1.5, 0, 1))

    # ── the breaking wave ──
    b = dict(y=0.655, h=92.0, x0=-0.05, x1=0.78, broken=0.30, lip=0.60)
    b.update(breaker or {})
    xn = x / W
    env = smooth(b["x0"], b["x0"] + 0.10, xn) * smooth(b["x1"], b["x1"] - 0.30, xn)
    yc = (b["y"] * H + 14.0 * np.sin(xn * 5.0 + 0.6) + (fbm1(940, 300, 4) - 0.5) * 16.0 + (1.0 - env) * b["h"] * 0.55).astype(F)
    hh = np.maximum(b["h"] * env, 1.0)
    rel = (YY - yc[None, :]) / hh[None, :]
    inside = smooth(-0.02, 0.03, rel) * smooth(1.12, 0.95, rel) * (env[None, :] > 0.02)
    glow_c, mid_c, deep_c = (rgb(c) for c in s["face"])
    streak = 1.0 + (fbm(941, 10, 220, 4) - 0.5) * 0.34
    face = mix(mix(glow_c, mid_c, smooth(0.0, 0.5, rel)), deep_c, smooth(0.4, 1.05, rel)) * streak[..., None]
    img = mix(img, face, inside)
    # the curtain: all white where it has broken, a falling lip farther along, a feathered crest on the shoulder
    along = (xn - b["x0"]) / (b["x1"] - b["x0"])
    fall = np.where(along < b["broken"], 1.1, np.interp(along, [b["broken"], b["lip"], 1.0], [1.1, 0.30, 0.03])).astype(F)
    ragged = fbm(942, 80, 70, 4)
    curtain = smooth(0.06, -0.06, rel - fall[None, :] * (0.55 + 0.9 * ragged)) * smooth(-0.10, 0.0, rel) * (env[None, :] > 0.02)
    body = fbm(943, 46, 30, 5)
    white = mix(foam_s, foam_c, smooth(0.02, 0.48, body + 0.30 * (1.0 - np.clip(rel, 0, 1))))
    img = mix(img, white, np.clip(curtain, 0, 1))
    # spray torn back off the crest
    up = (yc[None, :] - YY) / (hh[None, :] * 0.55 * s.get("spray", 1.0) + 1.0)
    sp_n = cv2.remap(fbm(944, 70, 46, 5), np.clip(XX + (yc[None, :] - YY) * 0.7 * side, 0, W - 1).astype(F), YY, cv2.INTER_LINEAR)
    spray = smooth(0.42, 0.86, sp_n) * np.exp(-np.maximum(up, 0.0) * 2.4) * (up > -0.05) * (env[None, :] ** 0.6) * np.interp(along, [0, b["lip"], 1.0], [1.0, 0.9, 0.2])[None, :]
    img = mix(img, foam_c, np.clip(spray * 0.95, 0, 1))

    # ── whitewater running up to the sand ──
    shore = ((0.915 + 0.012 * np.sin(xn * 4.3 + 1.0)) * H + (fbm1(950, 420, 3) - 0.5) * 22.0).astype(F)
    front = yc + hh * 1.02
    q = np.clip((YY - front[None, :]) / np.maximum(shore[None, :] - front[None, :], 1.0), 0.0, 1.0)
    lace = fbm(951, 150, 34, 5, ridged=True)
    lace2 = fbm(952, 60, 15, 4, ridged=True)
    pile = smooth(0.30, 0.0, q) * smooth(0.25, 0.6, body) * (along[None, :] < b["lip"] + 0.1)
    web = smooth(0.52, 0.74, lace) * (0.35 + 0.65 * smooth(0.3, 0.7, fbm(953, 300, 60, 3))) * smooth(0.0, 0.08, q)
    web = np.maximum(web, smooth(0.6, 0.8, lace2) * 0.5 * smooth(0.5, 1.0, q))
    wash = np.clip(pile + web * 0.9, 0, 1) * (YY > front[None, :]) * (YY < shore[None, :])
    img = mix(img, mix(foam_s, foam_c, smooth(0.3, 0.8, lace2 + 0.3)), wash)

    # ── wet sand, a mirror for the sky ──
    d_s = YY - shore[None, :]
    sand_a = np.clip(d_s + 0.5, 0, 1)
    refl = cv2.GaussianBlur(sky, (0, 0), 26)[np.clip((hz - (YY - shore[None, :]) * 2.4).astype(np.int32), 0, H - 1), XX.astype(np.int32)]
    sand_c = mix(rgb(s["sand"][0]), refl, 0.55 * np.exp(-np.maximum(d_s, 0) / 60.0) + 0.12)
    sand_c = sand_c * (1.0 + (fbm(954, 260, 12, 4) - 0.5) * 0.14)[..., None]
    img = mix(img, sand_c, sand_a)
    swash = np.exp(-((d_s + 3.0) / 5.0) ** 2) * smooth(0.25, 0.6, fbm(955, 50, 8, 3)) + 0.55 * np.exp(-((d_s - 34.0) / 3.0) ** 2) * smooth(0.45, 0.7, fbm(956, 90, 8, 3))
    img = mix(img, foam_c, np.clip(swash, 0, 1))

    if s.get("veils"):
        img = add_veils(img, 78, s["clouds"][0]["shade"], s["veils"], 0.12 * H, hz + 60)
    # spindrift haze over the surf line
    img = mix(img, rgb(s["water"][0]), np.exp(-(((YY - (hz + 0.07 * H)) / 40.0) ** 2)) * 0.22)
    return finish(img, bloom=s["bloom"], grade=s.get("grade"), sat=s.get("sat", 1.0))


def paint_wave(name):
    """A closer look at the surf, for the coast panels."""
    base = {"wave": "coast-golden", "wave-storm": "coast-cloudy"}[name]
    return paint_coast(base, hz_frac=0.30, breaker=dict(y=0.44, h=250.0, x0=-0.10, x1=0.96, broken=0.22, lip=0.66), lighthouse=False, far_scale=0.8)


SCENES = {name: paint_valley for name in VALLEY}
SCENES.update({name: paint_coast for name in COAST})
SCENES.update({"wave": paint_wave, "wave-storm": paint_wave, "trail": paint_valley, "fore": paint_fore, "brand": paint_brand})



def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="*")
    ap.add_argument("--out", default=None)
    ap.add_argument("--png", action="store_true")
    args = ap.parse_args()
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    names = args.names or list(SCENES)
    for name in names:
        u8 = SCENES[name](name)
        has_alpha = u8.shape[2] == 4
        bgr = cv2.cvtColor(u8, cv2.COLOR_RGBA2BGRA if has_alpha else cv2.COLOR_RGB2BGR)
        if args.out:
            os.makedirs(args.out, exist_ok=True)
            if has_alpha:
                cv2.imwrite(os.path.join(args.out, name + ".png"), bgr)
                flat = bgr[..., :3].astype(F) * (bgr[..., 3:4].astype(F) / 255.0) + 90.0 * (1.0 - bgr[..., 3:4].astype(F) / 255.0)
                cv2.imwrite(os.path.join(args.out, name + ".jpg"), flat.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
            else:
                cv2.imwrite(os.path.join(args.out, name + (".png" if args.png else ".jpg")), bgr, [] if args.png else [cv2.IMWRITE_JPEG_QUALITY, 90])
        else:
            web = os.path.join(root, "public", "scenes")
            app = os.path.join(root, "mobile", "assets", "scenes")
            os.makedirs(web, exist_ok=True)
            os.makedirs(app, exist_ok=True)
            cv2.imwrite(os.path.join(web, name + ".webp"), bgr, [cv2.IMWRITE_WEBP_QUALITY, 80])
            small = cv2.resize(bgr, (1280, 800), interpolation=cv2.INTER_AREA)
            if has_alpha:
                cv2.imwrite(os.path.join(app, name + ".png"), small)
            else:
                cv2.imwrite(os.path.join(app, name + ".jpg"), small, [cv2.IMWRITE_JPEG_QUALITY, 82])
        print("painted", name, file=sys.stderr)


if __name__ == "__main__":
    main()
