"""Generates crisp high-DPI app icon (.ico) and all 27 Microsoft Store MSIX PNG assets."""
import math
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS_DIR = os.path.join(ROOT, "assets")
MSIX_ASSETS = os.path.join(ROOT, "store_msix", "Assets")
DOCS_DIR = os.path.join(ROOT, "docs")

os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(MSIX_ASSETS, exist_ok=True)
os.makedirs(DOCS_DIR, exist_ok=True)


def load_font(size: int, bold: bool = True):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_master_icon(size: int = 1024, rounded: bool = True) -> Image.Image:
    """Draws the iconic Kẹt Xe Chạy Chấm Công emblem at supersampled resolution."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Background rounded badge with warm dawn-to-midnight gradient
    bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bg_d = ImageDraw.Draw(bg)
    for y in range(size):
        t = y / (size - 1)
        # Warm amber sunrise top -> deep indigo-asphalt bottom
        if t < 0.45:
            u = t / 0.45
            r = int(245 * (1 - u) + 234 * u)
            g = int(158 * (1 - u) + 88 * u)
            b = int(11 * (1 - u) + 12 * u)
        else:
            u = (t - 0.45) / 0.55
            r = int(234 * (1 - u) + 18 * u)
            g = int(88 * (1 - u) + 25 * u)
            b = int(12 * (1 - u) + 48 * u)
        bg_d.line([(0, y), (size, y)], fill=(r, g, b, 255))

    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    pad = int(size * 0.04) if rounded else 0
    rad = int(size * 0.22) if rounded else 0
    md.rounded_rectangle([pad, pad, size - pad, size - pad], radius=rad, fill=255)
    img.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(img)

    # Rising morning sun halo (clipped cleanly inside rounded badge mask)
    cx, cy = int(size * 0.50), int(size * 0.34)
    sun_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    for mult, alpha in [(0.34, 42), (0.25, 78), (0.17, 175)]:
        rr = int(size * mult)
        overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        od.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(254, 240, 138, alpha))
        sun_layer = Image.alpha_composite(sun_layer, overlay)
    sun_layer.putalpha(Image.composite(sun_layer.getchannel("A"), Image.new("L", (size, size), 0), mask))
    img = Image.alpha_composite(img, sun_layer)
    d = ImageDraw.Draw(img)

    # Perspective Saigon boulevard road rushing forward
    road_poly = [
        (int(size * 0.36), int(size * 0.45)),
        (int(size * 0.64), int(size * 0.45)),
        (int(size * 0.90), int(size * 0.96)),
        (int(size * 0.10), int(size * 0.96)),
    ]
    road_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rd = ImageDraw.Draw(road_layer)
    rd.polygon(road_poly, fill=(30, 41, 59, 255))
    # Road curb edges (amber)
    rd.line([road_poly[0], road_poly[3]], fill=(251, 191, 36, 255), width=int(size * 0.02))
    rd.line([road_poly[1], road_poly[2]], fill=(251, 191, 36, 255), width=int(size * 0.02))
    # Center dashed stripe
    for s_y0, s_y1 in [(0.49, 0.56), (0.61, 0.71), (0.77, 0.90)]:
        w0 = int(size * (0.012 + (s_y0 - 0.45) * 0.04))
        rd.rounded_rectangle(
            [int(size * 0.50) - w0, int(size * s_y0), int(size * 0.50) + w0, int(size * s_y1)],
            radius=int(size * 0.008),
            fill=(254, 240, 138, 220),
        )
    road_layer.putalpha(Image.composite(road_layer.getchannel("A"), Image.new("L", (size, size), 0), mask))
    img = Image.alpha_composite(img, road_layer)
    d = ImageDraw.Draw(img)

    # Bold 08:30 Clock Pill at top-right
    pill_box = [int(size * 0.53), int(size * 0.10), int(size * 0.90), int(size * 0.28)]
    d.rounded_rectangle(pill_box, radius=int(size * 0.06), fill=(15, 23, 42, 238), outline=(251, 191, 36, 255), width=int(size * 0.012))
    f_clock = load_font(int(size * 0.105), bold=True)
    d.text((int(size * 0.715), int(size * 0.19)), "08:30", fill=(254, 240, 138, 255), font=f_clock, anchor="mm")

    # Iconic Iced Coffee Cup (top-left accent)
    cf_x, cf_y = int(size * 0.22), int(size * 0.22)
    d.line([(cf_x + int(size * 0.015), cf_y - int(size * 0.05)), (cf_x + int(size * 0.05), cf_y - int(size * 0.125))], fill=(34, 197, 94, 255), width=int(size * 0.018))
    d.polygon([
        (cf_x - int(size * 0.065), cf_y - int(size * 0.065)),
        (cf_x + int(size * 0.065), cf_y - int(size * 0.065)),
        (cf_x + int(size * 0.048), cf_y + int(size * 0.08)),
        (cf_x - int(size * 0.048), cf_y + int(size * 0.08)),
    ], fill=(248, 250, 252, 255), outline=(15, 23, 42, 220))
    d.polygon([
        (cf_x - int(size * 0.054), cf_y - int(size * 0.03)),
        (cf_x + int(size * 0.054), cf_y - int(size * 0.03)),
        (cf_x + int(size * 0.044), cf_y + int(size * 0.045)),
        (cf_x - int(size * 0.044), cf_y + int(size * 0.045)),
    ], fill=(120, 53, 15, 255))
    d.polygon([
        (cf_x - int(size * 0.044), cf_y + int(size * 0.045)),
        (cf_x + int(size * 0.044), cf_y + int(size * 0.045)),
        (cf_x + int(size * 0.040), cf_y + int(size * 0.072)),
        (cf_x - int(size * 0.040), cf_y + int(size * 0.072)),
    ], fill=(254, 243, 199, 255))

    # Stylized Red Commuter Motorbike + Helmet Rider centered on road!
    bx, by = int(size * 0.50), int(size * 0.67)
    # Nitro flame glow behind bike
    d.polygon([
        (bx - int(size * 0.045), by + int(size * 0.14)),
        (bx, by + int(size * 0.25)),
        (bx + int(size * 0.045), by + int(size * 0.14)),
    ], fill=(249, 115, 22, 255))
    d.polygon([
        (bx - int(size * 0.025), by + int(size * 0.14)),
        (bx, by + int(size * 0.21)),
        (bx + int(size * 0.025), by + int(size * 0.14)),
    ], fill=(254, 240, 138, 255))

    # Tires
    d.rounded_rectangle([bx - int(size * 0.045), by - int(size * 0.20), bx + int(size * 0.045), by - int(size * 0.08)], radius=int(size * 0.02), fill=(15, 23, 42, 255))
    d.rounded_rectangle([bx - int(size * 0.052), by + int(size * 0.07), bx + int(size * 0.052), by + int(size * 0.18)], radius=int(size * 0.02), fill=(15, 23, 42, 255))

    # Chassis
    d.rounded_rectangle([bx - int(size * 0.11), by - int(size * 0.13), bx + int(size * 0.11), by + int(size * 0.14)], radius=int(size * 0.055), fill=(220, 38, 38, 255), outline=(255, 255, 255, 220), width=int(size * 0.012))
    # Racing stripe
    d.rounded_rectangle([bx - int(size * 0.032), by - int(size * 0.11), bx + int(size * 0.032), by + int(size * 0.10)], radius=int(size * 0.015), fill=(254, 240, 138, 255))

    # Handlebars
    d.line([(bx - int(size * 0.18), by - int(size * 0.06)), (bx + int(size * 0.18), by - int(size * 0.06))], fill=(241, 245, 249, 255), width=int(size * 0.026))
    # Headlight
    d.rounded_rectangle([bx - int(size * 0.045), by - int(size * 0.155), bx + int(size * 0.045), by - int(size * 0.115)], radius=int(size * 0.015), fill=(254, 249, 195, 255))

    # Rider shoulders & helmet
    d.rounded_rectangle([bx - int(size * 0.13), by - int(size * 0.02), bx + int(size * 0.13), by + int(size * 0.11)], radius=int(size * 0.05), fill=(15, 23, 42, 255))
    hr = int(size * 0.082)
    d.ellipse([bx - hr, by - int(size * 0.08) - hr, bx + hr, by - int(size * 0.08) + hr], fill=(248, 250, 252, 255), outline=(15, 23, 42, 255), width=int(size * 0.01))
    # Visor
    vr = int(size * 0.058)
    d.pieslice([bx - vr, by - int(size * 0.10) - vr, bx + vr, by - int(size * 0.10) + vr], start=205, end=335, fill=(15, 23, 42, 255))

    # Crisp outer rim
    if rounded:
        d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=rad, outline=(255, 255, 255, 70), width=int(size * 0.012))

    return img


def draw_wide_banner(w: int, h: int, icon_master: Image.Image) -> Image.Image:
    """Wide 310x150 / SplashScreen 620x300 promotional tile."""
    img = Image.new("RGBA", (w, h), (14, 17, 29, 255))
    d = ImageDraw.Draw(img)
    for x in range(w):
        u = x / (w - 1)
        r = int(14 * (1 - u) + 30 * u)
        g = int(17 * (1 - u) + 41 * u)
        b = int(29 * (1 - u) + 59 * u)
        d.line([(x, 0), (x, h)], fill=(r, g, b, 255))

    # Warm accent stripe at bottom
    d.rectangle([0, h - max(6, h // 24), w, h], fill=(245, 158, 11, 255))

    # Emblem on left
    ic_size = int(h * 0.68)
    ic_x = int(w * 0.055)
    ic = icon_master.resize((ic_size, ic_size), Image.Resampling.LANCZOS)
    img.alpha_composite(ic, (ic_x, (h - ic_size) // 2))

    # Auto-fit typography on right so nothing ever clips!
    tx = ic_x + ic_size + int(w * 0.04)
    max_tw = w - tx - int(w * 0.045)

    def fit_font(text, start_px, bold=True):
        sz = start_px
        while sz > 8:
            f = load_font(sz, bold=bold)
            bbox = d.textbbox((0, 0), text, font=f)
            if (bbox[2] - bbox[0]) <= max_tw:
                return f
            sz -= 2
        return load_font(8, bold=bold)

    f_top = fit_font("KẸT XE", max(12, int(h * 0.14)), bold=True)
    f_main = fit_font("CHẠY CHẤM CÔNG", max(14, int(h * 0.18)), bold=True)
    f_sub = fit_font("08:30 Morning Rush • Tun's Studio", max(10, int(h * 0.095)), bold=False)

    d.text((tx, int(h * 0.27)), "KẸT XE", fill=(251, 191, 36, 255), font=f_top, anchor="lm")
    d.text((tx, int(h * 0.51)), "CHẠY CHẤM CÔNG", fill=(248, 250, 252, 255), font=f_main, anchor="lm")
    d.text((tx, int(h * 0.74)), "08:30 Morning Rush • Tun's Studio", fill=(148, 163, 184, 255), font=f_sub, anchor="lm")
    return img


def main():
    master = draw_master_icon(1024, rounded=True)
    master_full = draw_master_icon(1024, rounded=False)

    # Save multi-res Windows .ico
    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    master.save(os.path.join(ASSETS_DIR, "app.ico"), format="ICO", sizes=ico_sizes)
    master.resize((256, 256), Image.Resampling.LANCZOS).save(os.path.join(DOCS_DIR, "icon.png"))

    # Exact 27 Microsoft Store MSIX assets
    square_targets = {
        "Square44x44Logo.png": 44,
        "Square44x44Logo.scale-125.png": 55,
        "Square44x44Logo.scale-150.png": 66,
        "Square44x44Logo.scale-200.png": 88,
        "Square44x44Logo.scale-400.png": 176,
        "Square44x44Logo.targetsize-16.png": 16,
        "Square44x44Logo.targetsize-24.png": 24,
        "Square44x44Logo.targetsize-32.png": 32,
        "Square44x44Logo.targetsize-48.png": 48,
        "Square44x44Logo.targetsize-256.png": 256,
        "Square44x44Logo.altform-unplated_targetsize-16.png": 16,
        "Square44x44Logo.altform-unplated_targetsize-24.png": 24,
        "Square44x44Logo.altform-unplated_targetsize-32.png": 32,
        "Square44x44Logo.altform-unplated_targetsize-48.png": 48,
        "Square44x44Logo.altform-unplated_targetsize-256.png": 256,
        "Square150x150Logo.png": 150,
        "Square150x150Logo.scale-200.png": 300,
        "StoreLogo.png": 50,
        "StoreLogo.scale-125.png": 63,
        "StoreLogo.scale-150.png": 75,
        "StoreLogo.scale-200.png": 100,
        "StoreLogo.scale-400.png": 200,
        "StoreListing_Icon_300x300.png": 300,
    }

    for fname, sz in square_targets.items():
        src = master_full if fname.startswith("StoreListing") else master
        out = src.resize((sz, sz), Image.Resampling.LANCZOS)
        out.save(os.path.join(MSIX_ASSETS, fname))

    wide_targets = {
        "Wide310x150Logo.png": (310, 150),
        "Wide310x150Logo.scale-200.png": (620, 300),
        "SplashScreen.png": (620, 300),
        "SplashScreen.scale-200.png": (1240, 600),
    }

    for fname, (w, h) in wide_targets.items():
        banner = draw_wide_banner(w, h, master)
        banner.save(os.path.join(MSIX_ASSETS, fname))

    print(f"Generated app.ico + {len(square_targets) + len(wide_targets)} MSIX PNG assets in {MSIX_ASSETS}")


if __name__ == "__main__":
    main()
