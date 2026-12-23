"""Confronto pixel tra baseline approvata e screenshot corrente.

Tolleranza in due parti:
- ``channel_delta``: un pixel conta come diverso solo se almeno un canale
  RGBA differisce più di questa soglia (assorbe antialiasing/hinting);
- ``max_ratio``: frazione massima di pixel diversi tollerata.

Dimensioni diverse = sempre fallimento (layout cambiato).
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageChops


@dataclass
class DiffResult:
    status: str  # ok | diff | size-mismatch | missing-baseline | missing-actual
    width: int = 0
    height: int = 0
    baseline_size: tuple[int, int] | None = None
    actual_size: tuple[int, int] | None = None
    diff_pixels: int = 0
    total_pixels: int = 0
    ratio: float = 0.0
    max_delta: int = 0

    def to_dict(self) -> dict:
        return {
            "status": self.status,
            "baseline_size": list(self.baseline_size) if self.baseline_size else None,
            "actual_size": list(self.actual_size) if self.actual_size else None,
            "diff_pixels": self.diff_pixels,
            "total_pixels": self.total_pixels,
            "ratio": round(self.ratio, 6),
            "max_delta": self.max_delta,
        }


def compare(baseline: Path, actual: Path, *, channel_delta: int = 24,
            max_ratio: float = 0.001, diff_out: Path | None = None) -> DiffResult:
    if not baseline.exists():
        return DiffResult(status="missing-baseline")
    if not actual.exists():
        return DiffResult(status="missing-actual")
    with Image.open(baseline) as b_img, Image.open(actual) as a_img:
        base = b_img.convert("RGBA")
        act = a_img.convert("RGBA")
    result = DiffResult(status="ok", baseline_size=base.size,
                        actual_size=act.size,
                        width=act.width, height=act.height,
                        total_pixels=act.width * act.height)
    if base.size != act.size:
        result.status = "size-mismatch"
        result.ratio = 1.0
        result.diff_pixels = result.total_pixels
        if diff_out is not None:
            diff_out.parent.mkdir(parents=True, exist_ok=True)
            act.save(diff_out)
        return result

    # Maschera dei pixel con almeno un canale oltre soglia, via
    # operazioni C di Pillow (i pannelli sono milioni di pixel).
    delta_img = ImageChops.difference(base, act)
    max_delta = max(channel.getextrema()[1]
                    for channel in delta_img.split())
    mask = None
    for channel in delta_img.split():
        over = channel.point(lambda v: 255 if v > channel_delta else 0)
        mask = over if mask is None else ImageChops.lighter(mask, over)
    count = mask.histogram()[255]
    if diff_out is not None:
        # Baseline attenuata, pixel diversi in rosso pieno.
        diff_img = Image.blend(base.convert("RGB"),
                               Image.new("RGB", base.size, (0, 0, 0)), 0.55)
        red = Image.new("RGB", base.size, (255, 45, 45))
        diff_img = Image.composite(red, diff_img, mask)
        diff_out.parent.mkdir(parents=True, exist_ok=True)
        diff_img.save(diff_out)
    result.diff_pixels = count
    result.max_delta = max_delta
    result.ratio = count / result.total_pixels if result.total_pixels else 0.0
    if result.ratio > max_ratio:
        result.status = "diff"
    return result
