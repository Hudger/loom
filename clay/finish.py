#!/usr/bin/env python3
"""Local clay-art cutout finisher: matte -> transparent/solid PNG + seamless GIF.

No network, no AI generation and no overwrite/deletion: this is deterministic
local post-processing for an RGB clay sheet on a nearly flat hot-pink matte or
an RGBA sheet with native alpha.
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
import re
import stat
import sys
from dataclasses import dataclass
from pathlib import PurePath
from typing import Iterable, Optional, Sequence

import numpy as np
from PIL import Image, ImageFilter, UnidentifiedImageError

DEFAULT_MATTE = (255, 0, 136)  # #FF0088
VIS_ALPHA = 16.0 / 255.0
TARGET_OCCUPANCY = 0.82
MIN_OUTPUT_SIZE = 64
MAX_OUTPUT_SIZE = 2048
MAX_INPUT_PIXELS = 4096 * 4096
MIN_SOURCE_CELL_SIDE = 64
GIF_MAX_DIM = 320
GIF_FRAMES = 24
GIF_FRAME_MS = 80
GIF_TOTAL_MS = GIF_FRAMES * GIF_FRAME_MS
ALPHA_FLOOR = 0.012
HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


class FinishError(Exception):
    """Actionable input, image or output-path failure."""


@dataclass
class Cutout:
    rgb: np.ndarray          # float32 HxWx3, straight color 0..255
    alpha: np.ndarray        # float32 HxW, 0..1
    vis_bbox: tuple[int, int, int, int]  # x0,y0,x1,y1 (exclusive) in cell space
    source_mode: str
    matte_rgb: Optional[tuple[int, int, int]] = None


# ---------------------------------------------------------------------------
# Small image/mask helpers


def _dist_to_color(arr: np.ndarray, color: np.ndarray) -> np.ndarray:
    d = arr.astype(np.float32) - color.astype(np.float32)
    return np.sqrt(np.sum(d * d, axis=-1))


def _rgb_hsv(rgb: np.ndarray) -> tuple[float, float, float]:
    r, g, b = (float(v) / 255.0 for v in rgb)
    mx, mn = max(r, g, b), min(r, g, b)
    delta = mx - mn
    if delta <= 1e-9:
        hue = 0.0
    elif mx == r:
        hue = 60.0 * (((g - b) / delta) % 6.0)
    elif mx == g:
        hue = 60.0 * (((b - r) / delta) + 2.0)
    else:
        hue = 60.0 * (((r - g) / delta) + 4.0)
    sat = 0.0 if mx <= 1e-9 else delta / mx
    return hue, sat, mx


def _hue_delta(a: float, b: float) -> float:
    d = abs(a - b) % 360.0
    return min(d, 360.0 - d)


def _fmt_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(*rgb)


def _shift_neighbor(arr: np.ndarray, dr: int, dc: int) -> np.ndarray:
    """out[r, c] = arr[r + dr, c + dc], zero outside."""
    h, w = arr.shape[:2]
    out = np.zeros_like(arr)
    if dr >= 0:
        dst_r, src_r = slice(0, h - dr), slice(dr, h)
    else:
        dst_r, src_r = slice(-dr, h), slice(0, h + dr)
    if dc >= 0:
        dst_c, src_c = slice(0, w - dc), slice(dc, w)
    else:
        dst_c, src_c = slice(-dc, w), slice(0, w + dc)
    out[dst_r, dst_c] = arr[src_r, src_c]
    return out


def _flood_scanline(allowed: np.ndarray, seeds: Iterable[tuple[int, int]]) -> np.ndarray:
    """4-connected scanline flood fill over a boolean mask."""
    h, w = allowed.shape
    seen = np.zeros((h, w), dtype=bool)
    stack: list[tuple[int, int]] = []
    for r, c in seeds:
        if 0 <= r < h and 0 <= c < w and allowed[r, c] and not seen[r, c]:
            stack.append((int(r), int(c)))
    while stack:
        r, c = stack.pop()
        if seen[r, c] or not allowed[r, c]:
            continue
        row = allowed[r] & ~seen[r]
        left = c
        while left > 0 and row[left - 1]:
            left -= 1
        right = c
        while right + 1 < w and row[right + 1]:
            right += 1
        seen[r, left:right + 1] = True
        for nr in (r - 1, r + 1):
            if nr < 0 or nr >= h:
                continue
            cols = np.flatnonzero(allowed[nr, left:right + 1] & ~seen[nr, left:right + 1]) + left
            if cols.size:
                cuts = np.flatnonzero(np.diff(cols) > 1)
                starts = np.concatenate(([cols[0]], cols[cuts + 1])) if cuts.size else cols[:1]
                for col in starts:
                    stack.append((nr, int(col)))
    return seen


def _filter_components(mask: np.ndarray, min_area: int) -> tuple[np.ndarray, int]:
    """Keep 4-connected components with at least min_area pixels."""
    remaining = mask.copy()
    kept = np.zeros_like(mask, dtype=bool)
    kept_count = 0
    for _ in range(1024):
        if not remaining.any():
            return kept, kept_count
        idx = int(np.argmax(remaining))
        r, c = divmod(idx, mask.shape[1])
        comp = _flood_scanline(remaining, [(r, c)])
        remaining &= ~comp
        if int(comp.sum()) >= min_area:
            kept |= comp
            kept_count += 1
    raise FinishError("too many disconnected regions; use a cleaner background")


def _morph(mask: np.ndarray, radius: int, mode: str, border_value: int) -> np.ndarray:
    if radius <= 0:
        return mask.copy()
    padded = np.pad(mask.astype(np.uint8) * 255, radius, constant_values=255 * border_value)
    im = Image.fromarray(padded)
    size = 2 * radius + 1
    flt = ImageFilter.MinFilter(size) if mode == "erode" else ImageFilter.MaxFilter(size)
    out = np.asarray(im.filter(flt), dtype=np.uint8)
    return out[radius:-radius, radius:-radius] > 127


def _fill_field(init_mask: np.ndarray, values: np.ndarray, target: np.ndarray,
                iterations: int) -> tuple[np.ndarray, np.ndarray]:
    """Propagate known colors outward into target by neighbor averaging."""
    known = init_mask.copy()
    field = np.zeros_like(values, dtype=np.float32)
    field[known] = values[known]
    if not target.any():
        return field, known
    for _ in range(iterations):
        missing = target & ~known
        if not missing.any():
            break
        total = np.zeros_like(field, dtype=np.float32)
        count = np.zeros(known.shape, dtype=np.float32)
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nk = _shift_neighbor(known, dr, dc)
            if not nk.any():
                continue
            nv = _shift_neighbor(field, dr, dc)
            total += nv * nk[..., None]
            count += nk
        fill = missing & (count > 0)
        if not fill.any():
            break
        field[fill] = total[fill] / count[fill, None]
        known |= fill
    return field, known


def _resize_f(arr: np.ndarray, width: int, height: int) -> np.ndarray:
    im = Image.fromarray(np.ascontiguousarray(arr, dtype=np.float32))
    res = im.resize((width, height), Image.Resampling.LANCZOS)
    return np.asarray(res, dtype=np.float32)


def _resize_rgba_premultiplied(rgb: np.ndarray, alpha: np.ndarray,
                               width: int, height: int) -> tuple[np.ndarray, np.ndarray]:
    """Resize straight RGB + alpha without bleeding transparent colors."""
    premul = (rgb.astype(np.float32) / 255.0) * alpha[..., None]
    new_a = np.clip(_resize_f(alpha, width, height), 0.0, 1.0)
    new_a = np.where(new_a < 0.5 / 255.0, 0.0, new_a)
    new_pre = np.stack(
        [np.clip(_resize_f(premul[..., i], width, height), 0.0, 1.0) for i in range(3)],
        axis=-1,
    )
    new_pre = np.minimum(new_pre, new_a[..., None])
    new_rgb = np.zeros_like(new_pre)
    nz = new_a > 1e-4
    if nz.any():
        new_rgb[nz] = np.clip(new_pre[nz] / new_a[nz, None] * 255.0, 0.0, 255.0)
    return new_rgb, new_a


def _rgba8(canvas: np.ndarray) -> np.ndarray:
    rgb = np.clip(np.rint(canvas[..., :3]), 0, 255).astype(np.uint8)
    alpha = np.clip(np.rint(canvas[..., 3] * 255.0), 0, 255).astype(np.uint8)
    rgb[alpha == 0] = 0
    return np.dstack([rgb, alpha])


def _composite_solid(rgba: np.ndarray, bg_rgb: tuple[int, int, int]) -> np.ndarray:
    a = rgba[..., 3:4].astype(np.float32) / 255.0
    bg = np.asarray(bg_rgb, dtype=np.float32).reshape(1, 1, 3)
    out = rgba[..., :3].astype(np.float32) * a + bg * (1.0 - a)
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


# ---------------------------------------------------------------------------
# Extraction: RGB matte removal and RGBA native-alpha preservation


def extract_matte_cell(cell: np.ndarray, expected_matte: tuple[int, int, int]) -> Cutout:
    """Remove a nearly flat hot-pink matte from one RGB cell."""
    h, w = cell.shape[:2]
    cell = cell.astype(np.float32)
    exp = np.asarray(expected_matte, dtype=np.float32)

    bw = max(2, min(8, int(round(min(h, w) * 0.02))))
    border_mask = np.zeros((h, w), dtype=bool)
    border_mask[:bw, :] = True
    border_mask[-bw:, :] = True
    border_mask[:, :bw] = True
    border_mask[:, -bw:] = True
    flat = cell[border_mask]
    if flat.size == 0:
        raise FinishError("cell is too small for matte detection")

    med = np.median(flat, axis=0)
    d0 = _dist_to_color(flat, med)
    # First distinguish an opaque non-matte background from an uneven/clipped matte.
    med_hsv = _rgb_hsv(med)
    exp_hsv = _rgb_hsv(exp)
    target_dist = float(np.linalg.norm(med - exp))
    hue_off = _hue_delta(med_hsv[0], exp_hsv[0])
    if (target_dist > 60.0 or hue_off > 16.0 or med_hsv[1] < 0.55 or med_hsv[2] < 0.55):
        raise FinishError(
            "non-matte or missing hot-pink background: border median is "
            f"{_fmt_hex(tuple(int(round(v)) for v in med))} (target {_fmt_hex(expected_matte)}, "
            f"RGB distance {target_dist:.1f}, hue offset {hue_off:.1f} deg, saturation {med_hsv[1]:.2f}); "
            "RGB input must sit on a saturated matte near #FF0088"
        )

    med_dev = float(np.median(d0))
    p90 = float(np.percentile(d0, 90))
    inlier_frac = float(np.mean(d0 <= 36.0))
    if med_dev > 9.0 or p90 > 26.0 or inlier_frac < 0.90:
        raise FinishError(
            "matte is not nearly flat, or the cell is clipped/occluded at its edge "
            f"(border deviation median={med_dev:.1f}, p90={p90:.1f}, inliers={inlier_frac:.2f}; "
            "expected a clean uninterrupted hot-pink margin)"
        )

    inliers = d0 <= 36.0
    bg = np.median(flat[inliers], axis=0).astype(np.float32)
    d_border = _dist_to_color(flat[inliers], bg)
    p90_b = float(np.percentile(d_border, 90)) if d_border.size else 0.0
    t_core = float(np.clip(max(20.0, 2.4 * p90_b + 8.0), 20.0, 36.0))

    d_all = _dist_to_color(cell, bg)
    # Pink is reserved for the matte, including hairline gaps between leaves.
    # A minimum hole area leaves bright flecks on the resulting cutout.
    bg_core = d_all <= t_core
    # A generated contact shadow can darken a sliver of the reserved
    # magenta while keeping its hue. Don't preserve it as solid red clay.
    red, green, blue = np.moveaxis(cell.astype(np.float32), -1, 0)
    if expected_matte == DEFAULT_MATTE:
        bg_core |= (red > 165) & (red - green > 130) & (blue - green > 52) & (red - blue > 56)
    fg0 = ~bg_core
    if not fg0.any():
        raise FinishError("missing cell: no foreground found against the matte")

    # Trimap: erode both sides of the boundary; solve partial alpha there from
    # locally propagated foreground F and matte B colors.
    def_bg = _morph(bg_core, 3, "erode", border_value=1)
    def_fg = _morph(fg0, 4, "erode", border_value=0)
    unknown = ~(def_bg | def_fg)

    b_field, b_known = _fill_field(def_bg, cell, unknown, 12)
    f_field, f_known = _fill_field(def_fg, cell, unknown, 12)
    # A narrow opening may have no background left after erosion. The
    # measured matte is more accurate there than treating its edge as opaque.
    b_field[~b_known] = bg

    alpha = np.zeros((h, w), dtype=np.float32)
    rgb = np.zeros((h, w, 3), dtype=np.float32)
    alpha[def_fg] = 1.0
    rgb[def_fg] = cell[def_fg]

    if unknown.any():
        cu = cell[unknown]
        has_both = f_known[unknown]
        fg_fallback = fg0[unknown]
        # Conservative fallback for pixels lacking a reliable local color pair.
        a_u = fg_fallback.astype(np.float32)
        rgb_u = np.where(fg_fallback[:, None], cu, 0.0).astype(np.float32)

        if has_both.any():
            c_h = cu[has_both]
            b_h = b_field[unknown][has_both]
            f_h = f_field[unknown][has_both]
            v = f_h - b_h
            vv = np.sum(v * v, axis=1)
            ok = vv >= 100.0  # foreground must differ from matte by at least ~10 levels
            if ok.any():
                c_o, b_o, f_o, v_o = c_h[ok], b_h[ok], f_h[ok], v[ok]
                proj = np.sum((c_o - b_o) * v_o, axis=1) / np.sum(v_o * v_o, axis=1)
                aa = np.clip(proj, 0.0, 1.0)
                model = aa[:, None] * f_o + (1.0 - aa)[:, None] * b_o
                residual = np.linalg.norm(c_o - model, axis=1)
                out_a = aa.copy()
                out_rgb = np.zeros_like(c_o)
                opaque = aa >= 0.995
                clear = aa <= 0.005
                mid = ~(opaque | clear)
                out_a[opaque] = 1.0
                out_rgb[opaque] = c_o[opaque]
                out_a[clear] = 0.0
                if mid.any():
                    am = aa[mid]
                    cm, bm, fm = c_o[mid], b_o[mid], f_o[mid]
                    unmixed = np.clip(bm + (cm - bm) / am[:, None], 0.0, 255.0)
                    # At very low alpha the unmix is noisy; blend toward the local clean fg.
                    wgt = np.clip((am - 0.03) / 0.15, 0.0, 1.0) * np.clip(1.0 - residual[mid] / 90.0, 0.0, 1.0)
                    out_rgb[mid] = wgt[:, None] * unmixed + (1.0 - wgt[:, None]) * fm
                    out_a[mid] = am
                tmp_a = a_u[has_both]
                tmp_rgb = rgb_u[has_both]
                tmp_a[ok] = out_a
                tmp_rgb[ok] = out_rgb
                a_u[has_both] = tmp_a
                rgb_u[has_both] = tmp_rgb
        alpha[unknown] = a_u
        rgb[unknown] = rgb_u

    if expected_matte == DEFAULT_MATTE:
        r, g, b = np.moveaxis(rgb, -1, 0)
        alpha[bg_core & (r - g > 130) & (b - g > 52) & (r - b > 56)] = 0.0
    alpha = np.clip(alpha, 0.0, 1.0)
    alpha[alpha < ALPHA_FLOOR] = 0.0
    # Remove matte speckles and isolated noise components.
    min_cc = max(12, min(96, int(round(h * w * 0.00025))))
    kept, _ = _filter_components(alpha > 0.0, min_cc)
    alpha[~kept] = 0.0

    vis = alpha >= VIS_ALPHA
    if not vis.any():
        raise FinishError("missing cell: no visible foreground found after matte removal")
    ys, xs = np.nonzero(vis)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    if x0 == 0 or y0 == 0 or x1 == w or y1 == h:
        raise FinishError(
            "clipped cell: foreground touches the cell edge and has no clean matte margin "
            f"(visible box x={x0}..{x1}, y={y0}..{y1} in {w}x{h} cell)"
        )
    min_long = max(24, int(round(0.12 * min(h, w))))
    opaque_area = int(np.sum(alpha >= 0.5))
    min_area = max(8, int(round(h * w * 0.0002)))
    if max(x1 - x0, y1 - y0) < min_long or opaque_area < min_area:
        raise FinishError(
            f"too tiny: visible subject is {x1 - x0}x{y1 - y0} px ({opaque_area} opaque px) in a "
            f"{w}x{h} cell; need longest edge >= {min_long}px and >= {min_area} opaque px"
        )

    matte_rgb = tuple(int(round(v)) for v in bg)
    return Cutout(rgb=rgb, alpha=alpha, vis_bbox=(x0, y0, x1, y1),
                  source_mode="RGB", matte_rgb=matte_rgb)


def extract_native_cell(cell: np.ndarray) -> Cutout:
    """Validate and normalize one RGBA cell without touching its native alpha."""
    h, w = cell.shape[:2]
    rgb = cell[..., :3].astype(np.float32)
    alpha = cell[..., 3].astype(np.float32) / 255.0
    vis = alpha >= VIS_ALPHA
    if not vis.any():
        raise FinishError("missing cell: RGBA cell has no visible alpha (alpha >= 16/255)")
    ys, xs = np.nonzero(vis)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    if x0 == 0 or y0 == 0 or x1 == w or y1 == h:
        raise FinishError(
            "clipped cell: visible native alpha touches the cell edge "
            f"(alpha box x={x0}..{x1}, y={y0}..{y1} in {w}x{h} cell)"
        )
    min_long = max(24, int(round(0.12 * min(h, w))))
    opaque_area = int(np.sum(alpha >= 0.5))
    min_area = max(8, int(round(h * w * 0.0002)))
    if max(x1 - x0, y1 - y0) < min_long or opaque_area < min_area:
        raise FinishError(
            f"too tiny: visible native-alpha subject is {x1 - x0}x{y1 - y0} px "
            f"({opaque_area} opaque px) in a {w}x{h} cell; need longest edge >= {min_long}px "
            f"and >= {min_area} opaque px"
        )
    return Cutout(rgb=rgb, alpha=alpha, vis_bbox=(x0, y0, x1, y1), source_mode="RGBA")


# ---------------------------------------------------------------------------
# Normalization and composition


def _clean_matte_resized_alpha(rgb: np.ndarray, alpha: np.ndarray,
                              floor: float = 6.0 / 255.0,
                              min_peak: float = 16.0 / 255.0) -> None:
    """Remove faint detached ringing specks from a resampled matte cutout.

    Native-alpha (RGBA) cutouts bypass this so their soft alpha is untouched.
    """
    remaining = alpha >= floor
    keep = np.zeros_like(remaining, dtype=bool)
    for _ in range(1024):
        if not remaining.any():
            break
        idx = int(np.argmax(remaining))
        r, c = divmod(idx, alpha.shape[1])
        comp = _flood_scanline(remaining, [(r, c)])
        remaining &= ~comp
        if float(alpha[comp].max()) >= min_peak:
            keep |= comp
    else:
        raise FinishError("too many disconnected edges; use a cleaner source")
    rgb[~keep] = 0.0
    alpha[~keep] = 0.0


def normalize_cutout(cutout: Cutout, size: int) -> np.ndarray:
    """Center the visible subject at 82% longest-edge occupancy on a square canvas.

    Returns float32 RGBA where RGB is 0..255 and alpha is 0..1.
    """
    h, w = cutout.alpha.shape
    x0, y0, x1, y1 = cutout.vis_bbox
    nonzero = cutout.alpha > 0.0
    ys, xs = np.nonzero(nonzero)
    if xs.size == 0:
        raise FinishError("cutout has no non-transparent pixels")
    cx0, cx1 = max(0, int(xs.min())), min(w, int(xs.max()) + 1)
    cy0, cy1 = max(0, int(ys.min())), min(h, int(ys.max()) + 1)
    # Include the full visible box even if a stray low-alpha pixel vanished in cleanup.
    cx0, cy0 = min(cx0, x0), min(cy0, y0)
    cx1, cy1 = max(cx1, x1), max(cy1, y1)

    crop_rgb = cutout.rgb[cy0:cy1, cx0:cx1]
    crop_a = cutout.alpha[cy0:cy1, cx0:cx1]
    cw, ch = cx1 - cx0, cy1 - cy0
    vis_w, vis_h = x1 - x0, y1 - y0
    target_long = int(round(TARGET_OCCUPANCY * size))
    scale = target_long / float(max(vis_w, vis_h))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    new_rgb, new_a = _resize_rgba_premultiplied(crop_rgb, crop_a, nw, nh)
    if cutout.source_mode == "RGB":
        _clean_matte_resized_alpha(new_rgb, new_a)
    sx, sy = nw / float(cw), nh / float(ch)
    vis_cx = ((x0 + x1) * 0.5 - cx0) * sx
    vis_cy = ((y0 + y1) * 0.5 - cy0) * sy
    px = int(round(size / 2.0 - vis_cx))
    py = int(round(size / 2.0 - vis_cy))
    if px < 0 or py < 0 or px + nw > size or py + nh > size:
        raise FinishError(
            "cutout fringe extends too far beyond the visible subject for the 82% occupancy canvas "
            f"(content {nw}x{nh} px would not fit in {size}x{size}); trim stray halo/speckles or "
            "raise --size"
        )

    canvas = np.zeros((size, size, 4), dtype=np.float32)
    canvas[py:py + nh, px:px + nw, :3] = new_rgb
    canvas[py:py + nh, px:px + nw, 3] = new_a
    return canvas


def encode_png(canvas: np.ndarray, bg_rgb: Optional[tuple[int, int, int]]) -> bytes:
    rgba = _rgba8(canvas)
    buf = io.BytesIO()
    if bg_rgb is None:
        Image.fromarray(rgba).save(buf, format="PNG", optimize=True)
    else:
        Image.fromarray(_composite_solid(rgba, bg_rgb)).save(buf, format="PNG", optimize=True)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Motion: deterministic procedural GIF animation


def _transform_f(arr: np.ndarray, size: int, coeffs: tuple[float, ...]) -> np.ndarray:
    im = Image.fromarray(np.ascontiguousarray(arr, dtype=np.float32))
    out = im.transform((size, size), Image.Transform.AFFINE, coeffs,
                       resample=Image.Resampling.BICUBIC)
    return np.asarray(out, dtype=np.float32)


def _affine_canvas(base: np.ndarray, coeffs: tuple[float, ...]) -> np.ndarray:
    size = base.shape[0]
    alpha = base[..., 3]
    premul = (base[..., :3] / 255.0) * alpha[..., None]
    new_a = np.clip(_transform_f(alpha, size, coeffs), 0.0, 1.0)
    new_a = np.where(new_a < 0.5 / 255.0, 0.0, new_a)
    new_pre = np.stack(
        [np.clip(_transform_f(premul[..., i], size, coeffs), 0.0, 1.0) for i in range(3)],
        axis=-1,
    )
    new_pre = np.minimum(new_pre, new_a[..., None])
    new_rgb = np.zeros_like(new_pre)
    nz = new_a > 1e-4
    if nz.any():
        new_rgb[nz] = np.clip(new_pre[nz] / new_a[nz, None] * 255.0, 0.0, 255.0)
    return np.concatenate([new_rgb, new_a[..., None]], axis=-1).astype(np.float32)


def render_motion_frames(base: np.ndarray, motion: str,
                         n_frames: int = GIF_FRAMES) -> list[np.ndarray]:
    """Render full-canvas RGBA frames; frame 0 is the exact resting base state."""
    if motion not in ("float", "pop", "sway"):
        raise FinishError(f"unsupported animation motion: {motion}")
    size = base.shape[0]
    c = (size - 1) / 2.0
    frames: list[np.ndarray] = [base.copy()]
    for k in range(1, n_frames):
        theta = 2.0 * math.pi * k / n_frames
        if motion == "float":
            amp = 0.018 * size
            dy = -amp * math.sin(theta)  # source at y+amp*sin -> object floats up first half
            coeffs = (1.0, 0.0, 0.0, 0.0, 1.0, -dy)
        elif motion == "pop":
            pulse = 0.5 - 0.5 * math.cos(theta)
            scale = 1.0 + 0.03 * pulse
            lift = 0.006 * size * pulse
            inv = 1.0 / scale
            coeffs = (inv, 0.0, c * (1.0 - inv),
                      0.0, inv, c * (1.0 - inv) + lift * inv)
        else:  # sway
            ang = math.radians(3.2) * math.sin(theta)
            ca, sa = math.cos(ang), math.sin(ang)
            coeffs = (ca, sa, c * (1.0 - ca - sa),
                      -sa, ca, c * (1.0 + sa - ca))
        frames.append(_affine_canvas(base, coeffs))
    return frames


def encode_gif(base: np.ndarray, motion: str,
               bg_rgb: Optional[tuple[int, int, int]]) -> bytes:
    size = base.shape[0]
    frames = render_motion_frames(base, motion)
    rgba8 = [_rgba8(f) for f in frames]

    # Genuine non-static check (protects against degenerate tiny canvases/params).
    first = rgba8[0].astype(np.int16)
    changed = 0
    max_diff = 0
    for arr in rgba8[1:]:
        d = np.abs(arr.astype(np.int16) - first)
        max_diff = max(max_diff, int(d.max()))
        changed = max(changed, int(np.sum(np.any(d > 0, axis=-1))))
    if max_diff < 4 or changed < 4:
        raise FinishError(f"motion '{motion}' did not produce a visible animation at {size}px")

    transparent = bg_rgb is None
    rgbs: list[np.ndarray] = []
    masks: list[Optional[np.ndarray]] = []
    for arr in rgba8:
        if transparent:
            opaque = arr[..., 3] >= 128
            rgb = arr[..., :3].copy()
            if opaque.any():
                fill = np.rint(rgb[opaque].mean(axis=0)).astype(np.uint8)
            else:
                fill = np.zeros(3, dtype=np.uint8)
            rgb[~opaque] = fill
            rgbs.append(rgb)
            masks.append(opaque)
        else:
            rgbs.append(_composite_solid(arr, bg_rgb))
            masks.append(None)

    ncolors = 255 if transparent else 256
    sheet = np.concatenate(rgbs, axis=0)
    pal = Image.fromarray(sheet).quantize(
        colors=ncolors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
    )
    pal_data = list(pal.getpalette("RGB") or [])
    pal_data += [0] * (3 * ncolors - len(pal_data))
    pal_data = pal_data[:3 * ncolors]

    pims: list[Image.Image] = []
    buf = io.BytesIO()
    if transparent:
        final_pal = [0, 0, 0] + pal_data
        final_pal += [0] * (768 - len(final_pal))
        for rgb, opaque in zip(rgbs, masks):
            q = Image.fromarray(rgb).quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG)
            idx = np.asarray(q, dtype=np.uint16) + 1
            idx = np.where(opaque, idx, 0).astype(np.uint8)
            pim = Image.frombytes("P", (size, size), idx.tobytes())
            pim.putpalette(final_pal)
            pims.append(pim)
        pims[0].save(
            buf, format="GIF", save_all=True, append_images=pims[1:],
            duration=GIF_FRAME_MS, loop=0, disposal=2, transparency=0,
            background=0, optimize=False,
        )
    else:
        for rgb in rgbs:
            q = Image.fromarray(rgb).quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG)
            pims.append(q)
        pims[0].save(
            buf, format="GIF", save_all=True, append_images=pims[1:],
            duration=GIF_FRAME_MS, loop=0, disposal=2, background=0,
            optimize=False,
        )
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Path safety and file loading/writing


def load_png(path: str) -> tuple[np.ndarray, str, str]:
    abspath = os.path.abspath(path)
    try:
        st = os.stat(abspath)
    except OSError as exc:
        raise FinishError(f"input image not accessible: {abspath} ({exc.strerror or exc})") from exc
    if not stat.S_ISREG(st.st_mode):
        raise FinishError(f"input is not a regular file: {abspath}")
    try:
        with Image.open(abspath) as im:
            if im.format != "PNG":
                raise FinishError(f"input must be a PNG (found {im.format or 'unknown'}): {abspath}")
            if im.width * im.height > MAX_INPUT_PIXELS:
                raise FinishError(
                    f"input image is too large: {im.width}x{im.height} exceeds "
                    f"{MAX_INPUT_PIXELS} pixels"
                )
            if im.mode not in ("RGB", "RGBA"):
                raise FinishError(
                    f"unsupported PNG mode {im.mode!r}: expected RGB (hot-pink matte) or RGBA (native alpha)"
                )
            im.load()
            arr = np.array(im, copy=True)
            mode = im.mode
    except FinishError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as exc:
        raise FinishError(f"cannot read PNG {abspath}: {exc}") from exc
    if arr.ndim != 3 or arr.shape[2] != (4 if mode == "RGBA" else 3):
        raise FinishError(f"unexpected decoded PNG shape for mode {mode}: {arr.shape}")
    return arr, mode, abspath


def validate_output_path(path: str) -> tuple[str, list[str]]:
    abspath = os.path.abspath(path)
    if abspath == os.path.sep:
        raise FinishError("refusing to use filesystem root as NEW_OUT_DIR")
    parts = list(PurePath(abspath).parts[1:])
    if not parts:
        raise FinishError("NEW_OUT_DIR must name a new directory")
    cur = os.path.sep
    for i, comp in enumerate(parts):
        cur = os.path.join(cur, comp)
        try:
            st = os.lstat(cur)
        except FileNotFoundError:
            break
        except OSError as exc:
            raise FinishError(f"cannot inspect output path {cur}: {exc}") from exc
        if stat.S_ISLNK(st.st_mode):
            raise FinishError(f"output path contains a symlink component: {cur}; refusing to follow it")
        if i == len(parts) - 1:
            raise FinishError(
                f"output directory already exists: {cur}; NEW_OUT_DIR must be new (never overwrite)"
            )
        if not stat.S_ISDIR(st.st_mode):
            raise FinishError(f"output path parent is not a directory: {cur}")
    return abspath, parts


def commit_outputs(abspath: str, files: Sequence[tuple[str, bytes]]) -> None:
    """Create NEW_OUT_DIR and exclusive files without following any output symlink."""
    parts = list(PurePath(abspath).parts[1:])
    if not parts:
        raise FinishError("NEW_OUT_DIR must name a new directory")
    dir_flags = os.O_RDONLY | os.O_DIRECTORY
    nofollow = getattr(os, "O_NOFOLLOW", 0)
    fd = os.open(os.path.sep, dir_flags)
    created_files: list[str] = []
    try:
        for comp in parts[:-1]:
            try:
                st = os.lstat(comp, dir_fd=fd)
            except FileNotFoundError:
                try:
                    os.mkdir(comp, 0o755, dir_fd=fd)
                except OSError as exc:
                    raise FinishError(f"cannot create output parent {comp!r}: {exc}") from exc
            else:
                if stat.S_ISLNK(st.st_mode):
                    raise FinishError(f"output parent {comp!r} is a symlink; refusing to follow it")
                if not stat.S_ISDIR(st.st_mode):
                    raise FinishError(f"output parent {comp!r} is not a directory")
            try:
                new_fd = os.open(comp, dir_flags | nofollow, dir_fd=fd)
            except OSError as exc:
                raise FinishError(f"cannot open output parent {comp!r} safely: {exc}") from exc
            os.close(fd)
            fd = new_fd

        leaf = parts[-1]
        try:
            os.lstat(leaf, dir_fd=fd)
        except FileNotFoundError:
            pass
        else:
            raise FinishError(f"output directory already exists: {abspath}; never overwriting")
        try:
            os.mkdir(leaf, 0o755, dir_fd=fd)
        except FileExistsError as exc:
            raise FinishError(f"output directory appeared concurrently: {abspath}; never overwriting") from exc
        except OSError as exc:
            raise FinishError(f"cannot create output directory {abspath}: {exc}") from exc
        try:
            out_fd = os.open(leaf, dir_flags | nofollow, dir_fd=fd)
        except OSError as exc:
            raise FinishError(f"cannot open new output directory {abspath} safely: {exc}") from exc
        os.close(fd)
        fd = out_fd

        file_flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | nofollow
        for name, data in files:
            try:
                handle = os.open(name, file_flags, 0o644, dir_fd=fd)
            except FileExistsError as exc:
                raise FinishError(
                    f"refusing to overwrite existing output file {os.path.join(abspath, name)}; "
                    f"already written: {', '.join(created_files) or 'none'}"
                ) from exc
            except OSError as exc:
                raise FinishError(
                    f"cannot create output file {os.path.join(abspath, name)}: {exc}; "
                    f"already written: {', '.join(created_files) or 'none'}"
                ) from exc
            try:
                with os.fdopen(handle, "wb") as fh:
                    fh.write(data)
            except OSError as exc:
                raise FinishError(
                    f"failed writing {os.path.join(abspath, name)}: {exc}; "
                    f"already written: {', '.join(created_files + [name])}"
                ) from exc
            created_files.append(name)
    finally:
        os.close(fd)


# ---------------------------------------------------------------------------
# Top-level workflow


def split_cells(width: int, height: int, grid: int) -> tuple[list[int], list[int]]:
    xs = [int(round(i * width / grid)) for i in range(grid + 1)]
    ys = [int(round(i * height / grid)) for i in range(grid + 1)]
    for edges in (xs, ys):
        for i in range(len(edges) - 1):
            if edges[i + 1] <= edges[i]:
                raise FinishError(f"cannot split {width}x{height} image into {grid}x{grid} non-empty cells")
    return xs, ys


def finish(input_path: str, out_dir: str, grid: int = 1, size: int = 512,
           motion: str = "float", background: Optional[tuple[int, int, int]] = None,
           matte: Optional[tuple[int, int, int]] = None) -> dict:
    if grid not in (1, 2, 3):
        raise FinishError("--grid must be 1, 2 or 3")
    if not (MIN_OUTPUT_SIZE <= size <= MAX_OUTPUT_SIZE):
        raise FinishError(f"--size must be between {MIN_OUTPUT_SIZE} and {MAX_OUTPUT_SIZE}")
    if motion not in ("float", "pop", "sway", "none"):
        raise FinishError("--motion must be float, pop, sway or none")
    if background is not None:
        if len(background) != 3 or any(not (0 <= int(v) <= 255) for v in background):
            raise FinishError("background must be 'transparent' or #RRGGBB")
        background = tuple(int(v) for v in background)
    expected_matte = tuple(matte) if matte is not None else DEFAULT_MATTE
    if len(expected_matte) != 3 or any(not (0 <= int(v) <= 255) for v in expected_matte):
        raise FinishError("--matte must be #RRGGBB")
    expected_matte = tuple(int(v) for v in expected_matte)

    arr, mode, in_abs = load_png(input_path)
    out_abs, _ = validate_output_path(out_dir)
    height, width = arr.shape[:2]
    xs, ys = split_cells(width, height, grid)

    smallest = min(
        min(xs[c + 1] - xs[c], ys[r + 1] - ys[r])
        for r in range(grid) for c in range(grid)
    )
    if smallest < MIN_SOURCE_CELL_SIDE:
        raise FinishError(
            f"source image {width}x{height} is too small for --grid {grid}: smallest cell is "
            f"{smallest}px, need at least {MIN_SOURCE_CELL_SIDE}px per side"
        )

    cutouts: list[tuple[int, int, int, tuple[int, int, int, int], Cutout]] = []
    errors: list[str] = []
    for r in range(grid):
        for c in range(grid):
            index = r * grid + c + 1
            cell_box = (xs[c], ys[r], xs[c + 1], ys[r + 1])
            cell = arr[cell_box[1]:cell_box[3], cell_box[0]:cell_box[2]]
            try:
                cutout = (extract_native_cell(cell) if mode == "RGBA"
                          else extract_matte_cell(cell, expected_matte))
            except FinishError as exc:
                errors.append(f"cell {index:02d} (row {r + 1}, col {c + 1}): {exc}")
                continue
            cutouts.append((index, r + 1, c + 1, cell_box, cutout))
    if errors:
        raise FinishError("input rejected; no output written:\n  " + "\n  ".join(errors))

    gif_size = min(size, GIF_MAX_DIM)
    files: list[tuple[str, bytes]] = []
    cells_json: list[dict] = []
    file_paths: list[str] = []
    for index, row, col, cell_box, cutout in cutouts:
        try:
            canvas = normalize_cutout(cutout, size)
            png_name = f"{index:02d}.png"
            png_bytes = encode_png(canvas, background)
            png_path = os.path.join(out_abs, png_name)
            files.append((png_name, png_bytes))
            file_paths.append(png_path)
            entry: dict = {
                "index": index,
                "row": row,
                "col": col,
                "png": png_name,
                "png_path": png_path,
                "gif": None,
                "gif_path": None,
                "source_mode": cutout.source_mode,
                "source_cell_box": list(cell_box),
                "source_visible_bbox": list(cutout.vis_bbox),
            }
            if cutout.matte_rgb is not None:
                entry["matte_detected"] = _fmt_hex(cutout.matte_rgb)
            if motion != "none":
                gif_base = canvas if gif_size == size else normalize_cutout(cutout, gif_size)
                gif_name = f"{index:02d}.gif"
                gif_bytes = encode_gif(gif_base, motion, background)
                gif_path = os.path.join(out_abs, gif_name)
                files.append((gif_name, gif_bytes))
                file_paths.append(gif_path)
                entry["gif"] = gif_name
                entry["gif_path"] = gif_path
            cells_json.append(entry)
        except FinishError as exc:
            errors.append(f"cell {index:02d} (row {row}, col {col}): {exc}")
    if errors:
        raise FinishError("could not build outputs; no output written:\n  " + "\n  ".join(errors))

    commit_outputs(out_abs, files)

    summary = {
        "ok": True,
        "input": in_abs,
        "output_dir": out_abs,
        "grid": grid,
        "size": size,
        "motion": motion,
        "background": "transparent" if background is None else _fmt_hex(background),
        "matte_expected": _fmt_hex(expected_matte),
        "target_occupancy": TARGET_OCCUPANCY,
        "gif": None if motion == "none" else {
            "size": gif_size,
            "frames": GIF_FRAMES,
            "frame_duration_ms": GIF_FRAME_MS,
            "duration_ms": GIF_TOTAL_MS,
        },
        "cells": cells_json,
        "files": file_paths,
    }
    return summary


# ---------------------------------------------------------------------------
# CLI


def _hex_arg(option: str):
    def parse(value: str) -> tuple[int, int, int]:
        if not isinstance(value, str) or not HEX_RE.match(value):
            raise argparse.ArgumentTypeError(f"{option} expects #RRGGBB, got {value!r}")
        return (int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16))
    return parse


def _background_arg(value: str) -> Optional[tuple[int, int, int]]:
    if isinstance(value, str) and value.lower() == "transparent":
        return None
    return _hex_arg("--background")(value)


def _size_arg(value: str) -> int:
    try:
        size = int(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("--size must be an integer") from exc
    if not (MIN_OUTPUT_SIZE <= size <= MAX_OUTPUT_SIZE):
        raise argparse.ArgumentTypeError(
            f"--size must be between {MIN_OUTPUT_SIZE} and {MAX_OUTPUT_SIZE}"
        )
    return size


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="finish.py",
        description=(
            "Local clay cutout finisher: remove a near-flat hot-pink matte (or preserve RGBA "
            "native alpha), center at 82% occupancy, and optionally render a seamless motion GIF."
        ),
    )
    p.add_argument("input", help="input PNG: RGB on hot-pink matte, or RGBA with native alpha")
    p.add_argument("out_dir", metavar="NEW_OUT_DIR",
                   help="new output directory (must not exist; symlinks/existing paths rejected)")
    p.add_argument("--grid", type=int, choices=(1, 2, 3), default=1,
                   help="split input into N x N cells, row-major (default: 1)")
    p.add_argument("--size", type=_size_arg, default=512,
                   help="square PNG size in px, 64..2048 (default: 512)")
    p.add_argument("--motion", choices=("float", "pop", "sway", "none"), default="float",
                   help="GIF motion; 'none' writes PNG only (default: float)")
    p.add_argument("--background", type=_background_arg, default=None,
                   help="transparent or #RRGGBB solid background (default: transparent)")
    p.add_argument("--matte", type=_hex_arg("--matte"), default=None,
                   help="expected matte color near hot pink (default: #FF0088)")
    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        summary = finish(
            args.input, args.out_dir, grid=args.grid, size=args.size,
            motion=args.motion, background=args.background, matte=args.matte,
        )
    except FinishError as exc:
        print(f"finish.py: error: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:  # keep stdout clean and diagnostics actionable
        print(f"finish.py: internal error: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(summary, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
