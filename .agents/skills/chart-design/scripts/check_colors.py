"""Check that chart colours can be told apart and seen on their background.

Usage: python check_colors.py "#1f5fa8,#c8741a" --bg "#ffffff"
"""
import argparse
import itertools
import math
import re
import sys

# Machado, Oliveira & Fernandes (2009), severity 1.0, applied to linear RGB.
VISION = {
    "normal": ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
    "red-blind": ((0.152286, 1.052583, -0.204868),
                  (0.114503, 0.786281, 0.099216),
                  (-0.003882, -0.048116, 1.051998)),
    "green-blind": ((0.367322, 0.860646, -0.227968),
                    (0.280085, 0.672501, 0.047413),
                    (-0.011820, 0.042940, 0.968881)),
    "blue-blind": ((1.255528, -0.076749, -0.178779),
                   (-0.078411, 0.930809, 0.147602),
                   (0.004733, 0.691367, 0.303900)),
}
FAIL_BELOW, WARN_BELOW = 5, 10  # OKLab distance x 100
MIN_CONTRAST = 3.0              # WCAG 2 contrast for graphics


def linear_rgb(color):
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
        raise argparse.ArgumentTypeError(f"not a #rrggbb colour: {color!r}")
    values = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values]


def simulate(rgb, matrix):
    return [min(1, max(0, sum(m * c for m, c in zip(row, rgb)))) for row in matrix]


def _cbrt(x):  # math.cbrt needs Python 3.11
    return max(0.0, x) ** (1 / 3)


def oklab(rgb):
    r, g, b = rgb
    l = _cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    m = _cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    s = _cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def distance(a, b, vision):
    return 100 * math.dist(oklab(simulate(linear_rgb(a), VISION[vision])),
                           oklab(simulate(linear_rgb(b), VISION[vision])))


def contrast(a, b):
    lum = [0.2126 * r + 0.7152 * g + 0.0722 * bl for r, g, bl in (linear_rgb(a), linear_rgb(b))]
    return (max(lum) + 0.05) / (min(lum) + 0.05)


def color_list(text):
    colors = [c.strip() for c in text.split(",")]
    for c in colors:
        linear_rgb(c)
    return colors


def background(text):
    linear_rgb(text)
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("colors", type=color_list, help='comma-separated, e.g. "#1f5fa8,#c8741a"')
    parser.add_argument("--bg", type=background, default="#ffffff", help="chart background colour")
    args = parser.parse_args()

    failed = warned = False
    for a, b in itertools.combinations(args.colors, 2):
        gap, vision = min((distance(a, b, v), v) for v in VISION)
        if gap < WARN_BELOW:
            level = "FAIL" if gap < FAIL_BELOW else "WARN"
            failed |= level == "FAIL"
            warned = True
            print(f"{level}  {a} and {b} look close: {gap:.1f} ({vision})")
    for c in args.colors:
        ratio = contrast(c, args.bg)
        if ratio < MIN_CONTRAST:
            warned = True
            print(f"WARN  {c} is faint on {args.bg}: contrast {ratio:.2f}, aim for {MIN_CONTRAST:.0f}")
    if not warned:
        print("PASS  all colours are distinct and visible")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
