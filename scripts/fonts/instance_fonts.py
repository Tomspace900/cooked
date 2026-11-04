"""Generate static font instances for Cooked (D-019)."""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

JOBS = [
    ("Fraunces-VF.ttf", "Fraunces-TextRegular", "Fraunces Text", "Regular", {"opsz": 24, "wght": 400, "SOFT": 100, "WONK": 0}),
    ("Fraunces-VF.ttf", "Fraunces-TextMedium", "Fraunces Text", "Medium", {"opsz": 24, "wght": 500, "SOFT": 100, "WONK": 0}),
    ("Fraunces-Italic-VF.ttf", "Fraunces-TextItalic", "Fraunces Text", "Italic", {"opsz": 24, "wght": 400, "SOFT": 100, "WONK": 0}),
    ("Fraunces-VF.ttf", "Fraunces-DisplaySemiBold", "Fraunces Display", "SemiBold", {"opsz": 72, "wght": 600, "SOFT": 100, "WONK": 0}),
    ("Fraunces-VF.ttf", "Fraunces-DisplayBold", "Fraunces Display", "Bold", {"opsz": 72, "wght": 700, "SOFT": 100, "WONK": 0}),
    ("Outfit-VF.ttf", "Outfit-Medium", "Outfit", "Medium", {"wght": 500}),
    ("Outfit-VF.ttf", "Outfit-SemiBold", "Outfit", "SemiBold", {"wght": 650}),
    ("Outfit-VF.ttf", "Outfit-Bold", "Outfit", "Bold", {"wght": 700}),
]

for file, ps_name, family, style, axes in JOBS:
    font = TTFont(src / file)
    static = instantiateVariableFont(font, axes, updateFontNames=False)
    name = static["name"]
    for rec in list(name.names):
        if rec.nameID in (1, 2, 4, 6, 16, 17):
            name.removeNames(nameID=rec.nameID)
    name.setName(family, 1, 3, 1, 0x409)
    name.setName("Italic" if style == "Italic" else "Regular", 2, 3, 1, 0x409)
    name.setName(f"{family} {style}", 4, 3, 1, 0x409)
    name.setName(ps_name, 6, 3, 1, 0x409)
    if "DSIG" in static:
        del static["DSIG"]
    static.save(out / f"{ps_name}.ttf")
    print(ps_name, (out / f"{ps_name}.ttf").stat().st_size)
