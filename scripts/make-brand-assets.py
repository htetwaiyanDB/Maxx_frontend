"""Draw the MAX-X artwork traced from the supplied logo reference.

Run with: python scripts/make-brand-assets.py
"""

from pathlib import Path
from PIL import Image, ImageDraw

PUBLIC = Path(__file__).resolve().parents[1] / "public"
SCALE = 3
BLACK = "#000000"
WHITE = "#ffffff"
RED = "#e90000"


def polygon(draw, points, color):
    draw.polygon([(round(x * SCALE), round(y * SCALE)) for x, y in points], fill=color)


canvas = Image.new("RGB", (1800 * SCALE, 1300 * SCALE), BLACK)
draw = ImageDraw.Draw(canvas)

# MAX: custom leaning block letters, with the open counters seen in the reference.
polygon(draw, [(201, 756), (304, 512), (413, 512), (394, 625), (466, 512), (589, 512), (489, 757), (410, 757), (466, 624), (377, 757), (311, 757), (335, 622), (282, 757)], WHITE)
polygon(draw, [(518, 757), (607, 546), (623, 525), (642, 515), (670, 511), (811, 511), (831, 516), (841, 529), (845, 545), (758, 757), (677, 757), (703, 688), (628, 688), (601, 757)], WHITE)
polygon(draw, [(674, 581), (747, 581), (728, 630), (653, 630)], BLACK)
polygon(draw, [(766, 757), (913, 628), (873, 512), (966, 512), (984, 574), (1052, 512), (1152, 512), (1011, 638), (1055, 757), (960, 757), (938, 696), (871, 757)], WHITE)

# The white dash is a separate tilted lozenge, not a typeset hyphen.
polygon(draw, [(1085, 636), (1150, 578), (1170, 636), (1106, 692)], WHITE)

# White taper and three red speed marks pass underneath the wordmark.
polygon(draw, [(201, 773), (951, 771), (928, 800)], WHITE)
for left in (957, 996, 1035):
    polygon(draw, [(left, 772), (left + 20, 772), (left - 6, 807), (left - 26, 807)], RED)

# Large red X: its upper and lower arms have the distinctive offset of the source.
polygon(draw, [(1195, 460), (1327, 460), (1351, 548), (1447, 460), (1587, 460), (1390, 636), (1450, 807), (1319, 807), (1286, 721), (1190, 807), (1051, 807), (1252, 624)], RED)

resample = Image.Resampling.LANCZOS
mark = canvas.crop((185 * SCALE, 445 * SCALE, 1600 * SCALE, 825 * SCALE))
mark.resize((1415, 380), resample).save(PUBLIC / "max-x-logo.png", optimize=True)

# On white surfaces, keep the exact silhouette without the black photo rectangle.
# White strokes become dark ink; the red X and accents stay red. The alpha comes
# from the original pixels so small anti-aliased edges remain smooth.
light_pixels = []
for r, g, b in mark.resize((1415, 380), resample).getdata():
    if r > g * 1.4 and r > b * 1.4:
        light_pixels.append((233, 0, 0, r))
    else:
        light_pixels.append((17, 24, 39, max(r, g, b)))
light = Image.new("RGBA", (1415, 380))
light.putdata(light_pixels)
light.save(PUBLIC / "max-x-logo-on-light.png", optimize=True)

# Square app icons use the same artwork on black, with room for platform masks.
for size, name in [
    (512, "max-x-icon.png"),
    (192, "favicon-192x192.png"),
    (180, "apple-touch-icon.png"),
    (48, "favicon-48x48.png"),
    (32, "favicon-32x32.png"),
    (16, "favicon-16x16.png"),
]:
    icon = Image.new("RGB", (size, size), BLACK)
    width = round(size * 0.92)
    height = round(width * mark.height / mark.width)
    scaled = mark.resize((width, height), resample)
    icon.paste(scaled, ((size - width) // 2, (size - height) // 2))
    icon.save(PUBLIC / name, optimize=True)
