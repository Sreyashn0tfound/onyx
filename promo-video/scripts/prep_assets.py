"""Copy generated images into public/assets and key out white backgrounds on props.

Usage: python scripts/prep_assets.py <source_dir>
Backgrounds (bg_*) are copied as JPEG->PNG untouched. Props (prop_*) get a soft
alpha matte: pixels close to pure white become transparent, connected to the border
(flood fill) so white highlights *inside* the object are preserved.
"""
import sys, glob, os
from collections import deque
from PIL import Image, ImageFilter

src = sys.argv[1]
dst = os.path.join(os.path.dirname(__file__), "..", "public", "assets")
os.makedirs(dst, exist_ok=True)

def key_white(img: Image.Image, thresh=232) -> Image.Image:
    img = img.convert("RGB")
    w, h = img.size
    px = img.load()
    bg = bytearray(w * h)  # 1 = background
    q = deque()
    def is_white(x, y):
        r, g, b = px[x, y]
        return min(r, g, b) >= thresh and max(r, g, b) - min(r, g, b) < 18
    for x in range(w):
        for y in (0, h - 1):
            if is_white(x, y): q.append((x, y)); bg[y * w + x] = 1
    for y in range(h):
        for x in (0, w - 1):
            if is_white(x, y) and not bg[y * w + x]: q.append((x, y)); bg[y * w + x] = 1
    while q:
        x, y = q.popleft()
        for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if 0 <= nx < w and 0 <= ny < h and not bg[ny*w+nx] and is_white(nx, ny):
                bg[ny*w+nx] = 1; q.append((nx, ny))
    mask = Image.frombytes("L", (w, h), bytes(0 if b else 255 for b in bg))
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.6))
    out = img.convert("RGBA"); out.putalpha(mask)
    return out.crop(out.getbbox() or (0, 0, w, h))

for f in glob.glob(os.path.join(src, "*_17*.jpg")) + glob.glob(os.path.join(src, "*_17*.png")):
    base = os.path.basename(f)
    name = base.rsplit("_", 1)[0]
    im = Image.open(f)
    if name.startswith("prop_"):
        im = key_white(im)
    else:
        im = im.convert("RGB")
    im.save(os.path.join(dst, name + ".png"))
    print(name, im.size)

