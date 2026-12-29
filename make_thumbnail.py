#!/usr/bin/env python3
"""Generates a high-CTR vertical 1080x1920 thumbnail with a bold header banner from a hero video frame."""
import argparse
import textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def load_font(size: int):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def create_thumbnail(frame_path: Path, header_text: str, out_path: Path, badge_text: str = "") -> Path:
    img = Image.open(frame_path).convert("RGBA").resize((1080, 1920), Image.Resampling.LANCZOS)
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Top dark gradient band so the header pops cleanly
    for y in range(0, 480):
        alpha = int(215 * (1.0 - y / 480.0))
        draw.line([(0, y), (1080, y)], fill=(18, 12, 28, alpha))

    img = Image.alpha_composite(img, overlay)
    draw = ImageDraw.Draw(img)

    # Optional small top kicker pill (e.g. "TRUE STORY")
    y_cursor = 72
    if badge_text:
        b_font = load_font(42)
        b_text = badge_text.upper().strip()
        bbox = draw.textbbox((0, 0), b_text, font=b_font)
        bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        px, py = 28, 14
        rx0 = (1080 - bw) // 2 - px
        ry0 = y_cursor
        rx1 = rx0 + bw + px * 2
        ry1 = ry0 + bh + py * 2
        draw.rounded_rectangle([rx0, ry0, rx1, ry1], radius=22, fill=(230, 57, 70, 255), outline=(59, 29, 54, 255), width=6)
        draw.text(((1080 - bw) // 2, ry0 + py - 4), b_text, font=b_font, fill=(255, 249, 219, 255))
        y_cursor = ry1 + 26

    # Bold multi-line header text with thick dark outline
    header_upper = header_text.upper().strip()
    lines = textwrap.wrap(header_upper, width=16)[:3]
    font_size = 92 if len(lines) <= 2 else 78
    font = load_font(font_size)

    for line in lines:
        bbox = draw.textbbox((0, 0), line, font=font)
        lw, lh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        x = (1080 - lw) // 2
        # Drop shadow
        draw.text((x + 6, y_cursor + 8), line, font=font, fill=(20, 10, 25, 220))
        # Crisp stroke + bright warm yellow-white fill
        draw.text(
            (x, y_cursor),
            line,
            font=font,
            fill=(255, 244, 158, 255),
            stroke_width=10,
            stroke_fill=(40, 18, 42, 255),
        )
        y_cursor += lh + 20

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(out_path, "JPEG", quality=93)
    print(f"[thumb] Created thumbnail with header -> {out_path}")
    return out_path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frame", required=True, help="Source hero frame image (.jpg/.png)")
    ap.add_argument("--header", required=True, help="Bold header text for top of thumbnail")
    ap.add_argument("--badge", default="TRUE STORY", help="Optional top badge label")
    ap.add_argument("--out", required=True, help="Output thumbnail.jpg path")
    args = ap.parse_args()
    create_thumbnail(Path(args.frame), args.header, Path(args.out), badge_text=args.badge)


if __name__ == "__main__":
    main()
