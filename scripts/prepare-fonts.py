"""Rebuild the OFL subsets using fonttools with Brotli. Inputs are Google Fonts TTFs."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset

out = Path("web/public/fonts")

def build(source, target, text=None):
    font = TTFont(".local/fonts/" + source + ".ttf")
    if "fvar" in font:
        instantiateVariableFont(font, {"wght": 400}, inplace=True)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.layout_features = []
    options.hinting = False
    subsetter = subset.Subsetter(options)
    if text:
        subsetter.populate(text=text)
        font.flavor = "woff2"
    else:
        subsetter.populate(unicodes=[c for c in font.getBestCmap()
            if c < 0x3400 or 0x4E00 <= c <= 0x9FFF or 0xFE00 <= c <= 0xFFFF])
    subsetter.subset(font)
    # Fontkit copies glyph records verbatim. A small embedded subset may use
    # TrueType's short loca format, which stores offsets in pairs of bytes.
    if not text:
        font["glyf"].padding = 4
    font.save(out / target)

build("MaShanZheng", "exhibit.woff2", "湘博寻宝记本草新妆镜头里的目的地镜头流转")
build("NotoSansSC", "discussion.ttf")
