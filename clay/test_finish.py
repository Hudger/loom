#!/usr/bin/env python3
"""Offline synthetic-fixture tests for finish.py (Pillow + numpy only)."""
from __future__ import annotations

import json
import math
import os
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FINISH = os.path.join(HERE, "finish.py")
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import finish as fin  # noqa: E402


PURPLE = (122, 31, 214)
GREEN = (46, 175, 88)
CREAM = (243, 221, 176)
YELLOW = (244, 196, 48)
SHADOW = (110, 62, 53)
TEAL = (20, 160, 155)
ORANGE = (235, 120, 40)
BLUE = (50, 100, 220)
ROSE = (190, 60, 150)
MATTE = (255, 0, 136)
COLORS = [PURPLE, GREEN, CREAM, YELLOW, SHADOW]


def make_matte_cell(size, draw_fn=None, variation=True, speckles=(), seed=0, ss=4, height=None):
    """Render a synthetic RGB clay cell with antialiased edges over a varied matte."""
    out_h = size if height is None else height
    w = size * ss
    hh = out_h * ss
    yy, xx = np.mgrid[0:hh, 0:w].astype(np.float32)
    xx /= w
    yy /= hh
    base = np.array(MATTE, dtype=np.float32)
    if variation:
        wobble = np.stack([
            3.2 * np.sin(2.0 * math.pi * xx) + 1.8 * np.cos(2.0 * math.pi * yy),
            1.8 * np.cos(2.0 * math.pi * xx) + 1.2 * np.sin(2.0 * math.pi * yy),
            2.2 * np.sin(2.0 * math.pi * (xx + yy)),
        ], axis=-1)
        im = Image.fromarray(np.clip(base + wobble, 0, 255).astype(np.uint8))
    else:
        im = Image.new("RGB", (w, hh), MATTE)
    if draw_fn is not None:
        draw_fn(im, w)
    im = im.resize((size, out_h), Image.Resampling.LANCZOS)
    arr = np.asarray(im).astype(np.float32)
    if variation:
        arr = arr + np.random.default_rng(seed).normal(0.0, 0.8, arr.shape)
    arr = np.clip(np.rint(arr), 0, 255).astype(np.uint8)
    for x, y, color, n in speckles:
        arr[y:y + n, x:x + n] = color
    return arr


def draw_color_blob(im, w):
    cx = cy = w * 0.5
    rx, ry = w * 0.31, w * 0.285
    mask = Image.new("L", (w, w), 0)
    ImageDraw.Draw(mask).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    col = Image.new("RGB", (w, w), (0, 0, 0))
    cd = ImageDraw.Draw(col)
    cd.rectangle((0, 0, w // 2, w // 2), fill=PURPLE)
    cd.rectangle((w // 2, 0, w, w // 2), fill=GREEN)
    cd.rectangle((0, w // 2, w // 2, w), fill=CREAM)
    cd.rectangle((w // 2, w // 2, w, w), fill=YELLOW)
    cd.ellipse((cx - rx * 0.45, cy + ry * 0.25, cx + rx * 0.45, cy + ry * 0.85), fill=SHADOW)
    im.paste(col, (0, 0), mask)


def color_fixture(size=320):
    speckles = [
        (40, 40, (255, 255, 255), 2),
        (280, 50, (250, 20, 115), 2),
        (45, 270, (0, 0, 0), 1),
        (270, 275, (252, 10, 130), 2),
        (160, 25, (240, 230, 50), 1),
    ]
    return make_matte_cell(size, draw_color_blob, variation=True, speckles=speckles, seed=7)


def draw_ring(im, w):
    c = w // 2
    d = ImageDraw.Draw(im)
    ro, ri = int(w * 0.30), int(w * 0.11)
    d.ellipse((c - ro, c - ro, c + ro, c + ro), fill=TEAL)
    d.ellipse((c - ri, c - ri, c + ri, c + ri), fill=MATTE)


def simple_cell(size, color=PURPLE):
    def draw(im, w):
        d = ImageDraw.Draw(im)
        rx, ry = w * 0.25, w * 0.27
        d.ellipse((w * 0.5 - rx, w * 0.5 - ry, w * 0.5 + rx, w * 0.5 + ry), fill=color)
    return make_matte_cell(size, draw, variation=True, seed=sum(color))


def clipped_cell(size, color=PURPLE):
    def draw(im, w):
        d = ImageDraw.Draw(im)
        d.ellipse((-0.02 * w, w * 0.455, 0.13 * w, w * 0.545), fill=color)
    return make_matte_cell(size, draw, variation=True, seed=17)


def native_cell(size=300):
    arr = np.zeros((size, size, 4), dtype=np.uint8)
    arr[..., :3] = MATTE  # RGB under alpha 0 is hot pink on purpose: alpha must win
    x0, y0, x1, y1 = 60, 80, 200, 180
    arr[y0:y1, x0:130, :3] = MATTE
    arr[y0:y1, 130:x1, :3] = (90, 40, 180)
    arr[y0:y1, x0:x1, 3] = 255
    for i, x in enumerate(range(x1, x1 + 10)):
        arr[y0:y1, x, 3] = max(0, 255 - (i + 1) * 25)
        arr[y0:y1, x, :3] = (90, 40, 180)
    return arr


def sheet_from_cells(cells):
    rows = [np.hstack(row) for row in cells]
    return np.vstack(rows)


def uniform_grid_sheet(size, grid, color_fn, cell_size):
    cells = []
    for r in range(grid):
        row = []
        for c in range(grid):
            row.append(make_matte_cell(cell_size, color_fn(r, c), variation=True, seed=r * grid + c))
        cells.append(row)
    return sheet_from_cells(cells)


def draw_ellipse(color):
    def draw(im, w):
        ImageDraw.Draw(im).ellipse((w * 0.25, w * 0.22, w * 0.75, w * 0.78), fill=color)
    return draw


class FinishTests(unittest.TestCase):
    maxDiff = None

    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="hudger-cutout-test-")
        self.tmp = tmp.name
        self.addCleanup(tmp.cleanup)

    # ------------------------------ helpers ------------------------------

    def path(self, *parts):
        return os.path.join(self.tmp, *parts)

    def run_cli(self, args, timeout=120):
        env = os.environ.copy()
        env["PYTHONDONTWRITEBYTECODE"] = "1"
        return subprocess.run(
            [sys.executable, FINISH, *[str(a) for a in args]],
            capture_output=True, text=True, timeout=timeout, env=env,
        )

    def save_png(self, name, arr, mode=None):
        p = self.path(name)
        Image.fromarray(arr).save(p, format="PNG")
        return p

    def load_image(self, path):
        with Image.open(path) as im:
            im.load()
            return im.copy()

    def assert_ok(self, cp):
        self.assertEqual(cp.returncode, 0, msg="stderr=" + cp.stderr + " stdout=" + cp.stdout)
        lines = [ln for ln in cp.stdout.splitlines() if ln.strip()]
        self.assertEqual(len(lines), 1, msg="stdout must be one JSON summary: " + cp.stdout)
        summary = json.loads(lines[0])
        self.assertTrue(summary.get("ok"))
        self.assertEqual(cp.stderr, "")
        return summary

    def assert_failed(self, cp, out_dir, *needles):
        self.assertNotEqual(cp.returncode, 0, msg="expected failure; stdout=" + cp.stdout)
        self.assertEqual(cp.stdout.strip(), "", msg="stdout must stay empty on error")
        self.assertTrue(cp.stderr.strip(), msg="stderr must explain the failure")
        self.assertFalse(os.path.exists(out_dir), msg="failed run must not create output dir")
        for needle in needles:
            self.assertIn(needle.lower(), cp.stderr.lower())

    def assert_normalized(self, rgba, size, alpha_thresh=16):
        alpha = rgba[..., 3]
        ys, xs = np.nonzero(alpha >= alpha_thresh)
        self.assertTrue(xs.size > 0)
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        occ = max(x1 - x0, y1 - y0) / float(size)
        self.assertGreaterEqual(occ, 0.80, msg=f"occupancy {occ:.4f} below 80%")
        self.assertLessEqual(occ, 0.84, msg=f"occupancy {occ:.4f} above 84%")
        self.assertLessEqual(abs((x0 + x1) / 2.0 - size / 2.0), 1.5)
        self.assertLessEqual(abs((y0 + y1) / 2.0 - size / 2.0), 1.5)
        return (x0, y0, x1, y1), occ

    def has_near_color(self, rgba, color, alpha_min=250, tol=10.0, min_count=1):
        rgb = rgba[..., :3].astype(np.float32)
        d = np.linalg.norm(rgb - np.asarray(color, dtype=np.float32), axis=-1)
        sel = (rgba[..., 3] >= alpha_min) & (d <= tol)
        return int(sel.sum()) >= min_count

    def read_gif(self, path):
        frames = []
        durations = []
        with Image.open(path) as im:
            size = im.size
            loop = im.info.get("loop")
            for i in range(im.n_frames):
                im.seek(i)
                durations.append(int(im.info.get("duration", 0)))
                frames.append(np.asarray(im.convert("RGBA")).copy())
        return size, frames, durations, loop

    # ------------------------------ tests ------------------------------

    def test_rgb_matting_colors_fringe_speckles_and_solid(self):
        cell = color_fixture(320)
        inp = self.save_png("color.png", cell)
        out = self.path("color_out")
        cp = self.run_cli([inp, out, "--size", "512", "--motion", "none"])
        summary = self.assert_ok(cp)
        self.assertEqual(summary["background"], "transparent")
        self.assertIsNone(summary["gif"])
        detected = summary["cells"][0]["matte_detected"]
        self.assertRegex(detected, r"^#[0-9A-F]{6}$")
        det_rgb = [int(detected[i:i + 2], 16) for i in (1, 3, 5)]
        self.assertLessEqual(max(abs(a - b) for a, b in zip(det_rgb, MATTE)), 4)
        self.assertEqual(sorted(os.listdir(out)), ["01.png"])

        im = self.load_image(os.path.join(out, "01.png"))
        self.assertEqual(im.mode, "RGBA")
        self.assertEqual(im.size, (512, 512))
        rgba = np.asarray(im)
        bbox, _ = self.assert_normalized(rgba, 512)
        alpha = rgba[..., 3]
        rgb = rgba[..., :3].astype(np.float32)
        self.assertEqual(int(alpha[0, 0]), 0)
        self.assertEqual(int(alpha[0, -1]), 0)
        self.assertEqual(int(alpha[-1, 0]), 0)
        self.assertEqual(int(alpha[-1, -1]), 0)

        # Saturated purple/green/cream/yellow and shadowed clay survive.
        for color in COLORS:
            self.assertTrue(self.has_near_color(rgba, color, tol=8.0, min_count=500),
                            msg=f"missing preserved clay color {color}")

        # Speckles are gone: one connected visible component only.
        mask = alpha >= 16
        kept, ncomp = fin._filter_components(mask, 1)
        self.assertEqual(ncomp, 1)
        self.assertTrue(np.array_equal(kept, mask))
        _, ncomp_all = fin._filter_components(alpha > 0, 1)
        self.assertEqual(ncomp_all, 1)

        # Partial-edge straight RGB is decontaminated, not a hot-pink matte blend.
        partial = (alpha > 12) & (alpha < 243)
        self.assertGreater(int(partial.sum()), 500)
        prgb = rgb[partial]
        d_matte = np.linalg.norm(prgb - np.asarray(MATTE, dtype=np.float32), axis=1)
        self.assertGreater(float(d_matte.min()), 90.0,
                           msg="partial-alpha fringe still close to matte color")
        expected = np.stack([np.linalg.norm(prgb - np.asarray(c, np.float32), axis=1)
                             for c in COLORS], axis=1).min(axis=1)
        self.assertLess(float(np.percentile(expected, 95)), 50.0)

        # Composite on black and white: exact transparency, no pink halo on either.
        for bg in (0, 255):
            bg_arr = np.full((512, 512, 3), bg, dtype=np.float32)
            a = alpha[..., None].astype(np.float32) / 255.0
            comp = np.clip(np.rint(rgb * a + bg_arr * (1.0 - a)), 0, 255).astype(np.uint8)
            self.assertTrue(np.all(comp[alpha == 0] == bg))
            self.assertTrue(np.array_equal(comp[alpha == 255], rgba[..., :3][alpha == 255]))
            c_edge = comp[partial].astype(np.float32)
            dc = np.linalg.norm(c_edge - np.asarray(MATTE, np.float32), axis=1)
            self.assertGreater(float(dc.min()), 100.0,
                               msg=f"pink fringe visible when composited on {bg}")

        # Solid background variant: opaque RGB PNG, exact #102030 corners.
        out_solid = self.path("color_solid")
        cp2 = self.run_cli([inp, out_solid, "--size", "256", "--motion", "none",
                            "--background", "#102030"])
        summary2 = self.assert_ok(cp2)
        self.assertEqual(summary2["background"], "#102030")
        sim = self.load_image(os.path.join(out_solid, "01.png"))
        self.assertEqual(sim.mode, "RGB")
        self.assertEqual(sim.size, (256, 256))
        srgb = np.asarray(sim)
        for y, x in ((0, 0), (0, 255), (255, 0), (255, 255)):
            self.assertEqual(tuple(int(v) for v in srgb[y, x]), (16, 32, 48))
        for color in COLORS:
            d = np.linalg.norm(srgb.astype(np.float32) - np.asarray(color, np.float32), axis=-1)
            self.assertGreaterEqual(int((d <= 8.0).sum()), 100, msg=f"solid loses color {color}")

    def test_native_alpha_preserved_and_1024_still(self):
        cell = native_cell(300)
        inp = self.save_png("native.png", cell, "RGBA")
        out = self.path("native_out")
        cp = self.run_cli([inp, out, "--size", "256", "--motion", "none"])
        summary = self.assert_ok(cp)
        self.assertEqual(summary["cells"][0]["source_mode"], "RGBA")
        self.assertNotIn("matte_detected", summary["cells"][0])
        self.assertEqual(sorted(os.listdir(out)), ["01.png"])
        rgba = np.asarray(self.load_image(os.path.join(out, "01.png")))
        self.assertEqual(rgba.shape, (256, 256, 4))
        bbox, _ = self.assert_normalized(rgba, 256)
        alpha = rgba[..., 3]
        # Opaque hot pink inside native alpha must remain (no chroma-keying of RGBA).
        self.assertTrue(self.has_near_color(rgba, MATTE, tol=2.0, min_count=3000))
        self.assertTrue(self.has_near_color(rgba, (90, 40, 180), tol=2.0, min_count=3000))
        # Soft native alpha survives as real partial alpha levels.
        partial_vals = np.unique(alpha[(alpha > 5) & (alpha < 250)])
        self.assertGreaterEqual(partial_vals.size, 8)
        # Shape aspect ratio preserved (visible source box 150 x 100).
        bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        self.assertAlmostEqual(bw / float(bh), 1.5, delta=0.08)

        # --motion none supports crisp 1024px still art with no GIF.
        color = color_fixture(320)
        inp2 = self.save_png("color1024.png", color)
        out2 = self.path("still1024")
        cp2 = self.run_cli([inp2, out2, "--size", "1024", "--motion", "none"])
        summary2 = self.assert_ok(cp2)
        self.assertEqual(summary2["size"], 1024)
        self.assertEqual(sorted(os.listdir(out2)), ["01.png"])
        im2 = self.load_image(os.path.join(out2, "01.png"))
        self.assertEqual(im2.mode, "RGBA")
        self.assertEqual(im2.size, (1024, 1024))
        self.assert_normalized(np.asarray(im2), 1024)
        partial2 = ((np.asarray(im2)[..., 3] > 12) & (np.asarray(im2)[..., 3] < 243))
        self.assertGreater(int(partial2.sum()), 2000)

    def test_grid_row_major_and_nondivisible_grid(self):
        # 2x2 grid, 192px cells -> 384px sheet.
        cells = [
            [simple_cell(192, PURPLE), simple_cell(192, GREEN)],
            [simple_cell(192, CREAM), simple_cell(192, YELLOW)],
        ]
        inp = self.save_png("grid2.png", sheet_from_cells(cells))
        out = self.path("grid2_out")
        cp = self.run_cli([inp, out, "--grid", "2", "--size", "256", "--motion", "none"])
        summary = self.assert_ok(cp)
        self.assertEqual(len(summary["cells"]), 4)
        self.assertEqual(sorted(os.listdir(out)), ["01.png", "02.png", "03.png", "04.png"])
        expected = [PURPLE, GREEN, CREAM, YELLOW]
        for i, color in enumerate(expected, 1):
            entry = summary["cells"][i - 1]
            self.assertEqual(entry["index"], i)
            self.assertEqual(entry["row"], (i - 1) // 2 + 1)
            self.assertEqual(entry["col"], (i - 1) % 2 + 1)
            rgba = np.asarray(self.load_image(os.path.join(out, f"{i:02d}.png")))
            self.assert_normalized(rgba, 256)
            self.assertTrue(self.has_near_color(rgba, color, tol=8.0, min_count=500),
                            msg=f"cell {i} did not map to its row-major color")

        # 3x3 on a 320px sheet: cell edges are 0,107,213,320 (non-divisible).
        palette = [PURPLE, GREEN, CREAM, YELLOW, SHADOW, TEAL, ORANGE, BLUE, ROSE]
        xs = [int(round(i * 320 / 3)) for i in range(4)]
        self.assertEqual(xs, [0, 107, 213, 320])
        sheet = np.zeros((320, 320, 3), dtype=np.uint8)
        for r in range(3):
            for c in range(3):
                idx = r * 3 + c
                cw, ch = xs[c + 1] - xs[c], xs[r + 1] - xs[r]
                cell = make_matte_cell(cw, draw_ellipse(palette[idx]), variation=True,
                                       seed=idx, height=ch)
                sheet[xs[r]:xs[r + 1], xs[c]:xs[c + 1]] = cell
        inp3 = self.save_png("grid3.png", sheet)
        out3 = self.path("grid3_out")
        cp3 = self.run_cli([inp3, out3, "--grid", "3", "--size", "192", "--motion", "none"])
        summary3 = self.assert_ok(cp3)
        self.assertEqual(len(summary3["cells"]), 9)
        self.assertEqual(len(os.listdir(out3)), 9)
        for i, color in enumerate(palette, 1):
            rgba = np.asarray(self.load_image(os.path.join(out3, f"{i:02d}.png")))
            self.assertEqual(rgba.shape, (192, 192, 4))
            self.assert_normalized(rgba, 192)
            self.assertTrue(self.has_near_color(rgba, color, tol=8.0, min_count=150),
                            msg=f"grid3 cell {i} wrong row-major color")

    def test_narrow_openings_between_leaves_are_clear(self):
        arr = np.full((400, 400, 3), MATTE, dtype=np.uint8)
        arr[60:340, 60:340] = GREEN
        arr[190:210, 199:201] = MATTE
        cutout = fin.extract_matte_cell(arr, MATTE)
        rgba = fin.normalize_cutout(cutout, 512)
        self.assertLess(float(rgba[256, 256, 3]), 0.08)

    def test_ring_hole_is_transparent(self):
        inp = self.save_png("ring.png", make_matte_cell(320, draw_ring, variation=True, seed=3))
        out = self.path("ring_out")
        cp = self.run_cli([inp, out, "--size", "256", "--motion", "none"])
        self.assert_ok(cp)
        rgba = np.asarray(self.load_image(os.path.join(out, "01.png")))
        self.assert_normalized(rgba, 256)
        self.assertEqual(int(rgba[128, 128, 3]), 0)
        self.assertEqual(int(rgba[126:131, 126:131, 3].max()), 0)
        self.assertTrue(self.has_near_color(rgba, TEAL, tol=8.0, min_count=2000))
        # A ring is one connected visible component with a transparent hole.
        _, ncomp = fin._filter_components(rgba[..., 3] >= 16, 1)
        self.assertEqual(ncomp, 1)
        self.assertFalse((rgba[118:139, 118:139, 3] > 0).any())

    def test_soft_blurred_edges_decontaminated(self):
        size = 384
        arr = np.zeros((size, size, 3), dtype=np.uint8)
        arr[:] = MATTE
        arr[110:250, 120:260] = PURPLE
        arr[110:180, 200:260] = YELLOW
        arr[180:250, 120:200] = GREEN
        blurred = np.asarray(Image.fromarray(arr).filter(ImageFilter.GaussianBlur(3.0)))
        inp = self.save_png("soft.png", blurred)
        out = self.path("soft_out")
        cp = self.run_cli([inp, out, "--size", "256", "--motion", "none"])
        self.assert_ok(cp)
        rgba = np.asarray(self.load_image(os.path.join(out, "01.png")))
        self.assert_normalized(rgba, 256)
        alpha = rgba[..., 3]
        rgb = rgba[..., :3].astype(np.float32)
        dmat = np.linalg.norm(rgb - np.asarray(MATTE, np.float32), axis=-1)
        partial = (alpha > 12) & (alpha < 243)
        opaque = alpha >= 243
        self.assertGreater(int(partial.sum()), 500)
        self.assertGreater(float(dmat[partial].min()), 75.0,
                           msg="soft edge fringe retains matte color")
        self.assertEqual(int(((dmat < 60.0) & opaque).sum()), 0,
                         msg="opaque blur band retains matte contamination")
        for color in (PURPLE, YELLOW, GREEN):
            self.assertTrue(self.has_near_color(rgba, color, tol=8.0, min_count=500))

    def test_motion_gifs_float_pop_sway(self):
        cell = color_fixture(320)
        inp = self.save_png("motion_src.png", cell)
        out_still = self.path("motion_still")
        cp_still = self.run_cli([inp, out_still, "--size", "256", "--motion", "none"])
        self.assert_ok(cp_still)
        still = np.asarray(self.load_image(os.path.join(out_still, "01.png")))
        still_mask = still[..., 3] >= 128

        cut = fin.extract_matte_cell(cell, fin.DEFAULT_MATTE)
        base = fin.normalize_cutout(cut, 256)
        self.assertTrue(np.array_equal(fin._rgba8(base)[..., 3] >= 128, still_mask))

        for motion in ("float", "pop", "sway"):
            with self.subTest(motion=motion):
                out = self.path("motion_" + motion)
                cp = self.run_cli([inp, out, "--size", "256", "--motion", motion])
                summary = self.assert_ok(cp)
                self.assertEqual(summary["motion"], motion)
                self.assertEqual(summary["gif"]["frames"], 24)
                self.assertEqual(summary["gif"]["duration_ms"], 1920)
                gif_path = os.path.join(out, "01.gif")
                self.assertTrue(os.path.isfile(gif_path))
                size, frames, durations, loop = self.read_gif(gif_path)
                self.assertEqual(size, (256, 256))
                self.assertEqual(len(frames), 24)
                self.assertEqual(loop, 0)
                self.assertEqual(sum(durations), 1920)
                self.assertTrue(all(d == 80 for d in durations))

                expected_frames = fin.render_motion_frames(base, motion)
                self.assertEqual(len(expected_frames), 24)
                masks = []
                rgb_errors = []
                for k, (fr, exp) in enumerate(zip(frames, expected_frames)):
                    alpha = fr[..., 3]
                    self.assertTrue(np.all((alpha == 0) | (alpha == 255)),
                                    msg=f"{motion} frame {k}: GIF alpha not binary")
                    dec_mask = alpha >= 128
                    exp8 = fin._rgba8(exp)
                    exp_mask = exp8[..., 3] >= 128
                    self.assertTrue(np.array_equal(dec_mask, exp_mask),
                                    msg=f"{motion} frame {k}: decoded alpha differs from current frame (trail or disposal fault)")
                    self.assertEqual(int(alpha[0, 0]), 0)
                    self.assertEqual(int(alpha[0, -1]), 0)
                    self.assertEqual(int(alpha[-1, 0]), 0)
                    self.assertEqual(int(alpha[-1, -1]), 0)
                    masks.append(dec_mask)
                    if dec_mask.any():
                        diff = np.abs(fr[..., :3][dec_mask].astype(np.int16) -
                                      exp8[..., :3][dec_mask].astype(np.int16))
                        rgb_errors.append(float(diff.mean()))
                self.assertLess(float(np.mean(rgb_errors)), 10.0,
                                msg=f"{motion}: GIF palette error too high")

                # First frame is the resting state (same alpha silhouette as the PNG).
                self.assertTrue(np.array_equal(masks[0], still_mask),
                                msg=f"{motion}: first GIF frame alpha differs from resting still")
                diff0 = np.abs(frames[0][..., :3][masks[0]].astype(np.int16) -
                               still[..., :3][masks[0]].astype(np.int16))
                self.assertLess(float(diff0.mean()), 10.0)

                # Loop seam: last->first step is comparable to first->second and nonzero.
                chg_first = int(np.sum(masks[0] != masks[1]))
                chg_wrap = int(np.sum(masks[-1] != masks[0]))
                peak = 12 if motion == "pop" else 6
                chg_mid = int(np.sum(masks[0] != masks[peak]))
                self.assertGreater(chg_first, 20)
                self.assertGreater(chg_wrap, 20)
                self.assertLessEqual(chg_wrap, 2.5 * chg_first + 60)
                self.assertGreater(chg_mid, 100)

                cents = []
                counts = []
                for m in masks:
                    ys, xs = np.nonzero(m)
                    cents.append((float(xs.mean()), float(ys.mean())))
                    counts.append(int(m.sum()))
                cx_range = max(p[0] for p in cents) - min(p[0] for p in cents)
                cy_range = max(p[1] for p in cents) - min(p[1] for p in cents)
                if motion == "float":
                    self.assertGreater(cy_range, 2.0)
                    self.assertLess(cx_range, 1.0)
                elif motion == "pop":
                    self.assertGreater(max(counts) / float(min(counts)), 1.035)
                    self.assertGreater(cy_range, 0.5)
                    self.assertGreaterEqual(counts.index(max(counts)), 9)
                    self.assertLessEqual(counts.index(max(counts)), 15)
                else:
                    self.assertLess(max(counts) / float(min(counts)), 1.03)
                    self.assertGreater(chg_mid, 100)

    def test_defaults_cap_solid_gif_and_320px_cap(self):
        # No options: grid 1, size 512, motion float, transparent, GIF capped at 320.
        inp = self.save_png("default.png", color_fixture(320))
        out = self.path("default_out")
        cp = self.run_cli([inp, out])
        summary = self.assert_ok(cp)
        self.assertEqual(summary["grid"], 1)
        self.assertEqual(summary["size"], 512)
        self.assertEqual(summary["motion"], "float")
        self.assertEqual(summary["background"], "transparent")
        self.assertEqual(summary["gif"]["size"], 320)
        self.assertEqual(sorted(os.listdir(out)), ["01.gif", "01.png"])
        png = self.load_image(os.path.join(out, "01.png"))
        self.assertEqual((png.mode, png.size), ("RGBA", (512, 512)))
        gsize, gframes, gdurations, gloop = self.read_gif(os.path.join(out, "01.gif"))
        self.assertEqual(gsize, (320, 320))
        self.assertLessEqual(max(gsize), 320)
        self.assertEqual(len(gframes), 24)
        self.assertEqual(gloop, 0)
        self.assertEqual(sum(gdurations), 1920)
        for idx in (0, 6, 23):
            self.assertGreater(int((gframes[idx][..., 3] >= 128).sum()), 1000)
        self.assertFalse(np.array_equal(gframes[0][..., 3] >= 128, gframes[6][..., 3] >= 128))

        # Solid GIF: fully opaque frames, solid background, still PNG RGB.
        out2 = self.path("solid_gif")
        cp2 = self.run_cli([inp, out2, "--size", "256", "--motion", "sway",
                            "--background", "#203040"])
        self.assert_ok(cp2)
        pimg = self.load_image(os.path.join(out2, "01.png"))
        self.assertEqual((pimg.mode, pimg.size), ("RGB", (256, 256)))
        self.assertEqual(tuple(int(v) for v in np.asarray(pimg)[0, 0]), (32, 48, 64))
        ssize, sframes, sdurs, sloop = self.read_gif(os.path.join(out2, "01.gif"))
        self.assertEqual(ssize, (256, 256))
        self.assertEqual(len(sframes), 24)
        self.assertEqual(sloop, 0)
        self.assertEqual(sum(sdurs), 1920)
        for k, fr in enumerate(sframes):
            self.assertTrue(np.all(fr[..., 3] == 255), msg=f"solid GIF frame {k} not opaque")
            self.assertLessEqual(int(np.abs(fr[0, 0, :3].astype(int) - np.array([32, 48, 64])).max()), 4)
        self.assertFalse(np.array_equal(sframes[0][..., :3], sframes[6][..., :3]))
        self.assertGreater(float(np.abs(sframes[0][..., :3].astype(int) -
                                         sframes[6][..., :3].astype(int)).mean()), 0.2)

    def test_negative_matte_background_missing_clipped_tiny(self):
        # Non-matte opaque background.
        im = Image.new("RGB", (1024, 1024), (248, 248, 248))
        ImageDraw.Draw(im).ellipse((250, 250, 774, 774), fill=PURPLE)
        white = np.asarray(im.resize((256, 256), Image.Resampling.LANCZOS))
        inp = self.save_png("white.png", white)
        cp = self.run_cli([inp, self.path("white_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("white_out"), "non-matte", "hot-pink")

        # Non-flat noisy matte around hot pink.
        rng = np.random.default_rng(0)
        noisy = np.clip(np.array(MATTE, dtype=np.float32) + rng.normal(0, 22, (256, 256, 3)), 0, 255).astype(np.uint8)
        im = Image.fromarray(noisy)
        ImageDraw.Draw(im).ellipse((70, 70, 186, 186), fill=GREEN)
        inp = self.save_png("noisy.png", np.asarray(im))
        cp = self.run_cli([inp, self.path("noisy_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("noisy_out"), "not nearly flat")

        # Missing cell in grid 2 (cell 04 is blank matte).
        blank = np.full((192, 192, 3), MATTE, dtype=np.uint8)
        sheet = sheet_from_cells([
            [simple_cell(192, PURPLE), simple_cell(192, GREEN)],
            [simple_cell(192, CREAM), blank],
        ])
        inp = self.save_png("missing_grid.png", sheet)
        cp = self.run_cli([inp, self.path("missing_out"), "--grid", "2", "--size", "192", "--motion", "none"])
        self.assert_failed(cp, self.path("missing_out"), "missing cell", "cell 04")

        # Clipped cell in grid 2 (cell 02 touches the edge).
        sheet = sheet_from_cells([
            [simple_cell(192, PURPLE), clipped_cell(192, GREEN)],
            [simple_cell(192, CREAM), simple_cell(192, YELLOW)],
        ])
        inp = self.save_png("clipped_grid.png", sheet)
        cp = self.run_cli([inp, self.path("clipped_out"), "--grid", "2", "--size", "192", "--motion", "none"])
        self.assert_failed(cp, self.path("clipped_out"), "clipped", "cell 02")

        # Single all-matte blank.
        inp = self.save_png("blank.png", np.full((256, 256, 3), MATTE, dtype=np.uint8))
        cp = self.run_cli([inp, self.path("blank_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("blank_out"), "missing cell")

        # Tiny subject in a large cell.
        def tiny_draw(im, w):
            ImageDraw.Draw(im).ellipse((w * 0.5 - w * 0.035, w * 0.5 - w * 0.035,
                                        w * 0.5 + w * 0.035, w * 0.5 + w * 0.035), fill=PURPLE)
        inp = self.save_png("tiny.png", make_matte_cell(256, tiny_draw, variation=True))
        cp = self.run_cli([inp, self.path("tiny_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("tiny_out"), "too tiny")

        # Native-alpha negative cases.
        empty = np.zeros((300, 300, 4), dtype=np.uint8)
        inp = self.save_png("native_empty.png", empty, "RGBA")
        cp = self.run_cli([inp, self.path("native_empty_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("native_empty_out"), "missing cell")

        clipped = np.zeros((300, 300, 4), dtype=np.uint8)
        clipped[50:200, 50:300, :3] = GREEN
        clipped[50:200, 50:300, 3] = 255
        inp = self.save_png("native_clip.png", clipped, "RGBA")
        cp = self.run_cli([inp, self.path("native_clip_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("native_clip_out"), "clipped")

        tiny = np.zeros((300, 300, 4), dtype=np.uint8)
        tiny[146:154, 146:154, :3] = PURPLE
        tiny[146:154, 146:154, 3] = 255
        inp = self.save_png("native_tiny.png", tiny, "RGBA")
        cp = self.run_cli([inp, self.path("native_tiny_out"), "--size", "256", "--motion", "none"])
        self.assert_failed(cp, self.path("native_tiny_out"), "too tiny")

    def test_paths_never_overwrite_and_cli_validation(self):
        inp = self.save_png("safe_src.png", simple_cell(192, TEAL))

        # Existing output dir: never overwrite or touch contents.
        existing = self.path("existing")
        os.mkdir(existing)
        sentinel = os.path.join(existing, "keep.txt")
        with open(sentinel, "w", encoding="utf-8") as fh:
            fh.write("do not touch")
        cp = self.run_cli([inp, existing, "--size", "128", "--motion", "none"])
        self.assertNotEqual(cp.returncode, 0)
        self.assertEqual(cp.stdout.strip(), "")
        self.assertIn("already exists", cp.stderr.lower())
        self.assertEqual(os.listdir(existing), ["keep.txt"])
        with open(sentinel, "r", encoding="utf-8") as fh:
            self.assertEqual(fh.read(), "do not touch")

        # Symlink leaf as NEW_OUT_DIR.
        target = self.path("target_dir")
        os.mkdir(target)
        leaf_link = self.path("leaf_link")
        os.symlink(target, leaf_link)
        cp = self.run_cli([inp, leaf_link, "--size", "128", "--motion", "none"])
        self.assertNotEqual(cp.returncode, 0)
        self.assertEqual(cp.stdout.strip(), "")
        self.assertIn("symlink", cp.stderr.lower())
        self.assertEqual(os.listdir(target), [])
        self.assertTrue(os.path.islink(leaf_link))

        # Symlink ancestor in NEW_OUT_DIR path.
        real_parent = self.path("real_parent")
        os.mkdir(real_parent)
        parent_link = self.path("parent_link")
        os.symlink(real_parent, parent_link)
        linked_out = os.path.join(parent_link, "new_child")
        cp = self.run_cli([inp, linked_out, "--size", "128", "--motion", "none"])
        self.assertNotEqual(cp.returncode, 0)
        self.assertEqual(cp.stdout.strip(), "")
        self.assertIn("symlink", cp.stderr.lower())
        self.assertEqual(os.listdir(real_parent), [])
        self.assertFalse(os.path.exists(os.path.join(real_parent, "new_child")))

        # Parent component is a regular file, and nested creation works only for real dirs.
        file_parent = self.path("not_a_dir")
        with open(file_parent, "w", encoding="utf-8") as fh:
            fh.write("x")
        cp = self.run_cli([inp, os.path.join(file_parent, "child"), "--size", "128", "--motion", "none"])
        self.assertNotEqual(cp.returncode, 0)
        self.assertEqual(cp.stdout.strip(), "")
        self.assertIn("not a directory", cp.stderr.lower())
        nested = self.path("new_parent", "new_child")
        cp = self.run_cli([inp, nested, "--size", "128", "--motion", "none"])
        self.assert_ok(cp)
        self.assertEqual(sorted(os.listdir(nested)), ["01.png"])

        # Input validation failures.
        cp = self.run_cli([self.path("nope.png"), self.path("nope_out")])
        self.assert_failed(cp, self.path("nope_out"), "not accessible")
        cp = self.run_cli([self.tmp, self.path("dir_out")])
        self.assert_failed(cp, self.path("dir_out"), "not a regular file")
        text_png = self.path("text.png")
        with open(text_png, "w", encoding="utf-8") as fh:
            fh.write("not a png")
        cp = self.run_cli([text_png, self.path("text_out")])
        self.assert_failed(cp, self.path("text_out"), "png")
        jpeg_png = self.path("jpeg_named.png")
        Image.new("RGB", (128, 128), (10, 20, 30)).save(jpeg_png, format="JPEG")
        cp = self.run_cli([jpeg_png, self.path("jpeg_out")])
        self.assert_failed(cp, self.path("jpeg_out"), "must be a png")
        gray_png = self.path("gray.png")
        Image.new("L", (128, 128), 128).save(gray_png, format="PNG")
        cp = self.run_cli([gray_png, self.path("gray_out")])
        self.assert_failed(cp, self.path("gray_out"), "unsupported png mode")

        # CLI option validation (argparse errors, no output dir created).
        bad_cases = [
            ["--grid", "4"],
            ["--size", "32"],
            ["--size", "4096"],
            ["--background", "red"],
            ["--motion", "hop"],
            ["--matte", "#FF00"],
        ]
        for i, bad in enumerate(bad_cases):
            out = self.path(f"bad_cli_{i}")
            cp = self.run_cli([inp, out, *bad])
            self.assert_failed(cp, out)
            self.assertEqual(cp.returncode, 2, msg=f"expected argparse exit 2 for {bad}: {cp.stderr}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
