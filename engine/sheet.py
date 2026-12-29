#!/usr/bin/env python3
"""Assemble rendered stills into a labeled contact sheet JPEG."""
import glob
import math
import os
import sys
from PIL import Image, ImageDraw

def main():
    in_dir = sys.argv[1]
    out_path = sys.argv[2]
    cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4

    files = sorted(glob.glob(os.path.join(in_dir, "f*.jpg")))
    if not files:
        raise SystemExit(f"No frames in {in_dir}")

    tw, th = 270, 480
    pad = 12
    rows = math.ceil(len(files) / cols)
    sheet = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + pad) + pad), (24, 24, 30))
    draw = ImageDraw.Draw(sheet)

    for idx, fp in enumerate(files):
        r, c = divmod(idx, cols)
        x = pad + c * (tw + pad)
        y = pad + r * (th + pad)
        im = Image.open(fp).resize((tw, th), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        label = os.path.basename(fp).replace(".jpg", "")
        draw.rectangle([x + 6, y + 6, x + 90, y + 30], fill=(20, 18, 28))
        draw.text((x + 12, y + 12), label, fill=(255, 240, 180))

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    sheet.save(out_path, quality=92)
    print(f"Wrote contact sheet {out_path} ({len(files)} frames, {sheet.size})")

if __name__ == "__main__":
    main()
