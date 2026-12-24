#!/usr/bin/env python3
"""Builds the app's pictures from the owner's design boards.

The four boards in design/reference/ are the owner's own generated concept art. This script cuts the
artwork out of them (never the mock screens, whose numbers are invented), enlarges each cut-out four
times, and writes the results where the web app and the phone app pick them up.

    python3 scripts/build_reference_art.py                       # plain Lanczos enlargement
    python3 scripts/build_reference_art.py --realsr /path/models-DF2K_JPEG   # RealSR, much sharper

The pictures in the repository were made with the second form: the RealSR x4 model
(github.com/nihui/realsr-ncnn-vulkan, models/models-DF2K_JPEG) run on the CPU through the `ncnn`
Python package. Needs numpy and opencv-python; `ncnn` only for --realsr.
"""
from __future__ import annotations

import argparse
import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, "design", "reference")
BOARDS = {"A": "board-a-explore-guard-nav.png", "B": "board-b-identity.png", "C": "board-c-everyday.png", "D": "board-d-wellness.png"}

# name: (board, x0, y0, x1, y1) in board pixels, then trims in enlarged pixels (left, top, right, bottom)
CUTS = {
    "hiker-ridge": ("A", 0, 301, 356, 598, (0, 0, 0, 0)),
    "hiker-hood": ("B", 0, 540, 350, 812, (0, 0, 0, 0)),
    "hiker-tall": ("D", 0, 640, 330, 1024, (0, 250, 120, 0)),
    "sunset-hood": ("B", 397, 101, 633, 180, (0, 40, 0, 0)),
    "trail-peak": ("A", 751, 615, 993, 734, (0, 0, 0, 0)),
    "wave-curl": ("A", 1012, 615, 1252, 734, (0, 0, 0, 0)),
    "wave-rocks": ("B", 826, 541, 1108, 673, (0, 0, 0, 0)),
    "smoke-forest": ("A", 1269, 615, 1511, 734, (0, 0, 0, 0)),
    "smoke-ridge": ("B", 752, 678, 1050, 812, (24, 16, 0, 0)),
    "icon": ("A", 316, 630, 482, 797, (0, 0, 0, 0)),
    "mark": ("D", 92, 14, 352, 104, (0, 0, 0, 0)),
}


# Views cut from an enlarged picture above, so the same scenery can stand alone without the hiker.
# name: (picture, x0, y0, x1, y1) in that picture's enlarged pixels
VIEWS = {
    "vista-river": ("hiker-ridge", 690, 120, 1424, 600),
    "hood-mist": ("hiker-hood", 690, 220, 1400, 600),
}

# The boards' small illustrated pieces, lifted off their grounds so they can sit on any card.
# name: (board, kind, x0, y0, x1, y1). A badge is a glossy disc, an item is a painted object on a dark
# row, a glyph is gold line art inside a tile.
ELEMENTS = {
    "badge-plan": ("D", "badge", 1171, 800, 1247, 876),
    "badge-health": ("D", "badge", 584, 800, 660, 876),
    "badge-guard": ("D", "badge", 784, 800, 860, 876),
    "badge-navigate": ("D", "badge", 967, 800, 1043, 876),
    "badge-guide": ("D", "badge", 382, 800, 458, 876),
    "badge-help": ("D", "badge", 1369, 800, 1445, 876),
    "item-wear": ("A", "item", 384, 320, 432, 368),
    "item-umbrella": ("A", "item", 384, 366, 432, 414),
    "item-shoes": ("A", "item", 380, 414, 434, 456),
    "item-carry": ("A", "item", 386, 462, 430, 508),
    "glyph-coat": ("B", "glyph", 361, 858, 431, 929),
    "glyph-umbrella": ("B", "glyph", 441, 858, 511, 929),
    "glyph-sunglasses": ("B", "glyph", 521, 858, 591, 929),
    "glyph-bottle": ("B", "glyph", 602, 858, 672, 929),
    "glyph-compass": ("B", "glyph", 683, 858, 753, 929),
    "glyph-lifejacket": ("B", "glyph", 763, 858, 833, 929),
}


def realsr(model_dir):
    import ncnn

    net = ncnn.Net()
    net.opt.use_vulkan_compute = False
    net.opt.num_threads = os.cpu_count() or 2
    net.load_param(os.path.join(model_dir, "x4.param"))
    net.load_model(os.path.join(model_dir, "x4.bin"))

    def tile(bgr):
        h, w = bgr.shape[:2]
        mat = ncnn.Mat.from_pixels(np.ascontiguousarray(bgr), ncnn.Mat.PixelType.PIXEL_BGR2RGB, w, h)
        mat.substract_mean_normalize([], [1 / 255.0] * 3)
        ex = net.create_extractor()
        ex.input("data", mat)
        _, out = ex.extract("output")
        return np.clip(np.array(out) * 255.0 + 0.5, 0, 255).astype(np.uint8).transpose(1, 2, 0)[..., ::-1]

    def run(img, pad=10, size=160):
        h, w = img.shape[:2]
        src = cv2.copyMakeBorder(img, pad, pad, pad, pad, cv2.BORDER_REFLECT_101)
        out = np.zeros((h * 4, w * 4, 3), np.uint8)
        for y in range(0, h, size):
            for x in range(0, w, size):
                th, tw = min(size, h - y), min(size, w - x)
                up = tile(src[y : y + th + 2 * pad, x : x + tw + 2 * pad])
                out[y * 4 : (y + th) * 4, x * 4 : (x + tw) * 4] = up[pad * 4 : (pad + th) * 4, pad * 4 : (pad + tw) * 4]
        return out

    return run


def square_icon(img):
    """The icon is drawn as a rounded tile on a dark ground. Fill the corners from the tile so it can be a full square."""
    h, w = img.shape[:2]
    inset, radius = int(w * 0.035), int(w * 0.21)
    keep = np.zeros((h, w), np.uint8)
    cv2.rectangle(keep, (inset + radius, inset), (w - inset - radius, h - inset), 255, -1)
    cv2.rectangle(keep, (inset, inset + radius), (w - inset, h - inset - radius), 255, -1)
    for cx in (inset + radius, w - inset - radius):
        for cy in (inset + radius, h - inset - radius):
            cv2.circle(keep, (cx, cy), radius, 255, -1)
    filled = cv2.inpaint(img, cv2.bitwise_not(keep), 9, cv2.INPAINT_TELEA)
    side = min(h, w)
    return filled[:side, :side]


def lift_mark(img):
    """The logo mark sits on a smooth dark ground. Estimate that ground, keep what is brighter, and crop to it."""
    im = img.astype(np.float32)
    lum = im.max(2)
    ground = cv2.GaussianBlur(cv2.erode(lum, np.ones((61, 61), np.uint8)), (0, 0), 40)
    alpha = cv2.GaussianBlur(np.clip((lum - ground - 18.0) / 70.0, 0.0, 1.0), (0, 0), 0.8)
    ys, xs = np.where(alpha > 0.12)
    y0, y1, x0, x1 = max(ys.min() - 6, 0), ys.max() + 7, max(xs.min() - 6, 0), xs.max() + 7
    return np.dstack([img, (alpha * 255).astype(np.uint8)])[y0:y1, x0:x1]


def lift(img, kind):
    """Give one of the boards' small pieces a clear ground, and crop to it."""
    h, w = img.shape[:2]
    if kind == "badge":
        lit = (cv2.GaussianBlur(img.max(2), (0, 0), 3) > 70).astype(np.uint8)
        rim = max(cv2.findContours(lit, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
        (cx, cy), r = cv2.minEnclosingCircle(rim)
        yy, xx = np.mgrid[0:h, 0:w]
        alpha = np.clip((r - 1.5 - np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)) / 2.5, 0.0, 1.0)
    else:
        lum = img.max(2).astype(np.float32)
        if kind == "item":
            alpha = np.clip((lum - np.percentile(lum, 12) - 22.0) / 60.0, 0.0, 1.0)
        else:  # keep the bright drawn lines; drop the tile's own lit edge, which is whatever bright shape reaches the rim
            alpha = np.clip((lum - 105.0) / 75.0, 0.0, 1.0)
            _, shapes = cv2.connectedComponents((lum > 105.0).astype(np.uint8))
            rim = np.ones((h, w), bool)
            rim[24 : h - 24, 24 : w - 24] = False
            alpha[np.isin(shapes, np.unique(shapes[rim & (shapes > 0)]))] = 0.0
        alpha = cv2.GaussianBlur(alpha, (0, 0), 0.7)
    ys, xs = np.where(alpha > 0.1)
    y0, y1, x0, x1 = max(ys.min() - 4, 0), min(ys.max() + 5, h), max(xs.min() - 4, 0), min(xs.max() + 5, w)
    cut = np.dstack([img, (alpha * 255).astype(np.uint8)])[y0:y1, x0:x1]
    side = max(cut.shape[:2])
    box = np.zeros((side, side, 4), np.uint8)
    oy, ox = (side - cut.shape[0]) // 2, (side - cut.shape[1]) // 2
    box[oy : oy + cut.shape[0], ox : ox + cut.shape[1]] = cut
    return cv2.resize(box, (176, 176), interpolation=cv2.INTER_AREA)


def glow(img):
    """A thumbnail so small and soft that, stretched across a screen, it is only the picture's colour."""
    small = cv2.resize(img, (64, int(64 * img.shape[0] / img.shape[1])), interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), 3.0)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * 1.25, 0, 255)
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--realsr", help="folder holding x4.param and x4.bin")
    ap.add_argument("--cache", help="folder of already enlarged cut-outs, named <name>.png")
    args = ap.parse_args()
    enlarge = realsr(args.realsr) if args.realsr else (lambda im: cv2.resize(im, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4))
    boards = {k: cv2.imread(os.path.join(REF, v)) for k, v in BOARDS.items()}
    web = os.path.join(ROOT, "public", "scenes")
    app = os.path.join(ROOT, "mobile", "assets", "scenes")
    os.makedirs(web, exist_ok=True)
    os.makedirs(app, exist_ok=True)
    def enlarged(name, b, x0, y0, x1, y1):
        cached = os.path.join(args.cache, name + ".png") if args.cache else None
        return cv2.imread(cached) if cached and os.path.exists(cached) else enlarge(boards[b][y0:y1, x0:x1])

    def scene(name, big):
        cv2.imwrite(os.path.join(web, name + ".webp"), big, [cv2.IMWRITE_WEBP_QUALITY, 84])
        cv2.imwrite(os.path.join(web, name + "-glow.webp"), glow(big), [cv2.IMWRITE_WEBP_QUALITY, 80])
        cv2.imwrite(os.path.join(app, name + ".jpg"), big, [cv2.IMWRITE_JPEG_QUALITY, 86])
        print(f"{name}: {big.shape[1]}x{big.shape[0]}")

    pictures = {}
    for name, (b, x0, y0, x1, y1, (tl, tt, tr, tb)) in CUTS.items():
        big = enlarged(name, b, x0, y0, x1, y1)
        h, w = big.shape[:2]
        big = big[tt : h - tb, tl : w - tr]
        pictures[name] = big
        if name == "mark":
            cut = lift_mark(big)
            half = cv2.resize(cut, (cut.shape[1] // 2, cut.shape[0] // 2), interpolation=cv2.INTER_AREA)
            cv2.imwrite(os.path.join(web, "mark.webp"), half, [cv2.IMWRITE_WEBP_QUALITY, 92])
            cv2.imwrite(os.path.join(app, "mark.png"), half)
        elif name == "icon":
            big = square_icon(big)
            for side, path in ((512, os.path.join(ROOT, "public", "veyentra-icon.png")), (192, os.path.join(ROOT, "preview", "public", "icon.png")), (1024, os.path.join(ROOT, "mobile", "assets", "icon.png"))):
                cv2.imwrite(path, cv2.resize(big, (side, side), interpolation=cv2.INTER_AREA if side < big.shape[0] else cv2.INTER_CUBIC))
            cv2.imwrite(os.path.join(web, "icon.webp"), cv2.resize(big, (256, 256), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 90])
            cv2.imwrite(os.path.join(app, "icon.png"), cv2.resize(big, (256, 256), interpolation=cv2.INTER_AREA))
        else:
            scene(name, big)
    for name, (parent, x0, y0, x1, y1) in VIEWS.items():
        scene(name, pictures[parent][y0:y1, x0:x1])
    for name, (b, kind, x0, y0, x1, y1) in ELEMENTS.items():
        piece = lift(enlarged(name, b, x0, y0, x1, y1), kind)
        cv2.imwrite(os.path.join(web, name + ".webp"), piece, [cv2.IMWRITE_WEBP_QUALITY, 90])
        cv2.imwrite(os.path.join(app, name + ".png"), piece)


if __name__ == "__main__":
    main()
