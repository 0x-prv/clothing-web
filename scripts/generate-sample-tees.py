# Generates the sample T-shirt photos in public/demo (run: python3 scripts/generate-sample-tees.py public/demo)
# Needs: pip install numpy scipy pillow cairocffi
"""
Procedural "ghost mannequin" T-shirt product shots with transparent backgrounds.
Shading comes from a height map (distance from the edge = body volume, plus folds),
lit like a studio product photo, with knit texture, rib collar, stitching and optional print.
"""
import math, sys, os
import numpy as np
import cairocffi as cairo
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

W, H = 600, 800      # design units
S = 2                # render scale -> 1200 x 1600
OUT_W, OUT_H = 900, 1200

# ------------------------------------------------------------------ shapes
def shape(style):
    """Return dict: body path ops, neck points, back-collar control, folds, seams, hem lines."""
    # proportions follow real flat-lay tees (chest ≈ 0.72 × length)
    if style == "regular":
        nl, nr, ny = 246, 354, 142
        sh = (134, 174)                    # shoulder point (sloped)
        so, sb = (46, 284), (100, 324)     # sleeve outer-bottom, sleeve inner-bottom
        ap = (122, 282)                    # armpit
        hem_y, side_bottom = 652, 128
        front_dip = 184
    elif style == "oversized":
        nl, nr, ny = 240, 360, 128
        sh = (104, 172)                    # dropped shoulder
        so, sb = (22, 330), (90, 366)
        ap = (110, 318)
        hem_y, side_bottom = 682, 104
        front_dip = 174
    elif style == "baby":
        nl, nr, ny = 254, 346, 176
        sh = (162, 200)
        so, sb = (110, 278), (152, 304)
        ap = (166, 278)
        hem_y, side_bottom = 590, 176
        front_dip = 214
    else:
        raise ValueError(style)
    mx = W / 2
    mirror = lambda p: (W - p[0], p[1])
    def body(ctx):
        ctx.move_to(nl, ny)
        ctx.curve_to(nl - 40, ny + 8, sh[0] + 30, sh[1] - 16, *sh)
        ctx.line_to(*so)
        ctx.curve_to(so[0] + 22, so[1] + 18, sb[0] - 30, sb[1] - 6, *sb)
        ctx.line_to(*ap)
        ctx.curve_to(ap[0] + 2, ap[1] + 120, side_bottom + 2, hem_y - 160, side_bottom, hem_y)
        ctx.curve_to(mx - 70, hem_y + 12, mx + 70, hem_y + 12, W - side_bottom, hem_y)
        r_ap, r_sb, r_so, r_sh = mirror(ap), mirror(sb), mirror(so), mirror(sh)
        ctx.curve_to(W - side_bottom - 2, hem_y - 160, r_ap[0] - 2, r_ap[1] + 120, *r_ap)
        ctx.line_to(*r_sb)
        ctx.curve_to(r_sb[0] + 30, r_sb[1] - 6, r_so[0] - 22, r_so[1] + 18, *r_so)
        ctx.line_to(*r_sh)
        ctx.curve_to(r_sh[0] - 30, r_sh[1] - 16, nr + 40, ny + 8, nr, ny)
        ctx.curve_to(nr - 22, front_dip, nl + 22, front_dip, nl, ny)   # front neckline
        ctx.close_path()
    def back_panel(ctx):   # inside of the shirt seen through the neck opening
        ctx.move_to(nl, ny)
        ctx.curve_to(nl + 30, ny - 14, nr - 30, ny - 14, nr, ny)
        ctx.curve_to(nr - 22, front_dip, nl + 22, front_dip, nl, ny)
        ctx.close_path()
    folds = [  # (points, width, depth)  negative depth = valley
        ([ap, (ap[0] + 36, ap[1] + 70), (ap[0] + 58, ap[1] + 170)], 16, -0.9),          # drape from armpits
        ([mirror(ap), (W - ap[0] - 36, ap[1] + 70), (W - ap[0] - 58, ap[1] + 170)], 16, -0.9),
        ([(ap[0] + 18, ap[1] + 30), (ap[0] + 70, ap[1] + 140), (ap[0] + 92, ap[1] + 260)], 30, 0.55),   # soft ridge beside it
        ([(W - ap[0] - 18, ap[1] + 30), (W - ap[0] - 70, ap[1] + 140), (W - ap[0] - 92, ap[1] + 260)], 30, 0.45),
        ([(mx - 60, hem_y - 90), (mx - 66, hem_y - 36), (mx - 62, hem_y + 6)], 18, -0.25),   # hem ripples
        ([(mx + 48, hem_y - 80), (mx + 54, hem_y - 30), (mx + 50, hem_y + 6)], 16, -0.22),
        ([(mx - 10, hem_y - 60), (mx - 6, hem_y - 24), (mx - 8, hem_y + 6)], 22, 0.18),
        ([sh, ap], 9, -1.0),                       # armhole seam line
        ([mirror(sh), mirror(ap)], 9, -1.0),
        ([(so[0] + 26, so[1] - 44), (sb[0] - 8, sb[1] - 36)], 12, -0.45),   # sleeve creases
        ([(W - so[0] - 26, so[1] - 44), (W - sb[0] + 8, sb[1] - 36)], 12, -0.45),
        ([(nl - 10, ny + 40), (mx, ny + 70), (nr + 10, ny + 40)], 40, 0.3),     # chest fullness
    ]
    seams = [
        [(nl, ny), sh],                              # shoulder seams
        [(nr, ny), mirror(sh)],
        [sh, ap], [mirror(sh), mirror(ap)],          # armhole
    ]
    hems = [  # stitched double lines parallel to hems
        ("sleeveL", so, sb), ("sleeveR", mirror(so), mirror(sb)),
    ]
    return dict(body=body, back=back_panel, folds=folds, seams=seams, hems=hems,
                hem_y=hem_y, side_bottom=side_bottom, nl=nl, nr=nr, ny=ny, front_dip=front_dip,
                chest_y=ap[1] + 70)

# ------------------------------------------------------------------ helpers
def surface():
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W * S, H * S)
    ctx = cairo.Context(surf)
    ctx.scale(S, S)
    return surf, ctx

def alpha_of(surf):
    buf = np.frombuffer(surf.get_data(), np.uint8).reshape(H * S, W * S, 4)
    return buf[:, :, 3].astype(np.float32) / 255.0

def mask(fn):
    surf, ctx = surface()
    fn(ctx)
    ctx.set_source_rgba(0, 0, 0, 1)
    ctx.fill()
    return alpha_of(surf)

def stroke_img(draw, width, dash=None):
    surf, ctx = surface()
    ctx.set_line_width(width)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    if dash:
        ctx.set_dash(dash)
    draw(ctx)
    ctx.set_source_rgba(0, 0, 0, 1)
    ctx.stroke()
    return alpha_of(surf)

def poly(points):
    def d(ctx):
        ctx.move_to(*points[0])
        if len(points) == 3:
            ctx.curve_to(*points[1], *points[1], *points[2])
        else:
            for p in points[1:]:
                ctx.line_to(*p)
    return d

def srgb_to_lin(c): c = np.asarray(c) / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin_to_srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
def hexrgb(h): h = h.lstrip("#"); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]

# ------------------------------------------------------------------ render
def render(style, color, out, heather=False, print_text=None, print_color="#f2efe8", print_kind="chest", seed=1):
    rng = np.random.default_rng(seed)
    sh = shape(style)
    body = mask(sh["body"])
    back = mask(sh["back"]) * (1 - body)
    full = np.clip(body + back, 0, 1)

    # height map: volume from distance to edge + folds
    dist = distance_transform_edt(body > 0.5).astype(np.float32)
    # smooth dome-like volume (blurred silhouette) instead of a distance field, which creases
    h = gaussian_filter(body, 26 * S) * 0.7 + gaussian_filter(body, 70 * S) * 0.6
    for pts, width, depth in sh["folds"]:
        f = gaussian_filter(stroke_img(poly(pts), width * 0.6), sigma=width * S * 0.45)
        f /= max(f.max(), 1e-6)
        h += depth * 0.16 * f
    # gentle large-scale undulation so the fabric isn't perfectly smooth
    und = gaussian_filter(rng.standard_normal(h.shape).astype(np.float32), sigma=38 * S)
    h += und / (np.abs(und).max() + 1e-6) * 0.025
    h = gaussian_filter(h, sigma=2.5 * S)

    gy, gx = np.gradient(h)
    k = 70.0 * S
    nx, ny, nz = -gx * k, -gy * k, np.ones_like(h)
    inv = 1 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx * inv, ny * inv, nz * inv
    L = np.array([-0.35, -0.55, 0.76]); L /= np.linalg.norm(L)
    diff = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    # cylindrical falloff towards the sides (fabric turning away) + top light
    soft = gaussian_filter(body, 20 * S)
    ao = (0.55 + 0.45 * np.clip((soft - 0.35) / 0.5, 0, 1)) * (0.85 + 0.15 * (1 - np.exp(-dist / (10 * S))))
    yn = np.linspace(0, 1, H * S)[:, None]
    ao = ao * (1.08 - 0.16 * yn)
    Hh = np.array([L[0], L[1], L[2] + 1]); Hh /= np.linalg.norm(Hh)
    spec = np.clip(nx * Hh[0] + ny * Hh[1] + nz * Hh[2], 0, 1) ** 24 * 0.05

    base = srgb_to_lin(hexrgb(color))
    lum = float(base @ np.array([0.2126, 0.7152, 0.0722]))
    # dark fabrics need a little more lift so folds read; light ones less contrast
    amb = 0.42 if lum > 0.4 else 0.5
    shade = (amb + (1.05 - amb) * diff) * ao

    # knit texture: fine noise + faint horizontal courses
    fine = gaussian_filter(rng.standard_normal(h.shape).astype(np.float32), 0.7)
    yy = np.arange(H * S)[:, None]
    courses = 0.5 + 0.5 * np.sin(yy * (2 * math.pi / (2.2 * S)))
    tex = 1 + fine * 0.035 + (courses - 0.5) * 0.02
    if heather:
        mott = gaussian_filter(rng.standard_normal(h.shape).astype(np.float32), 3 * S)
        streak = gaussian_filter(rng.standard_normal(h.shape).astype(np.float32), (0.6 * S, 9 * S))
        tex *= 1 + mott / (np.abs(mott).max() + 1e-6) * 0.06 + streak / (np.abs(streak).max() + 1e-6) * 0.12

    rgb = base[None, None, :] * (shade * tex)[:, :, None] + spec[:, :, None]

    # print (follows the fabric shading)
    if print_text:
        surf, ctx = surface()
        if print_kind == "chest":     # small left-chest wordmark
            ctx.select_font_face("DejaVu Serif", cairo.FONT_SLANT_ITALIC, cairo.FONT_WEIGHT_NORMAL)
            ctx.set_font_size(26)
            ext = ctx.text_extents(print_text)
            ctx.move_to(W / 2 + 70 - ext[2] / 2, sh["chest_y"] - 10)
        else:                         # centre graphic: wordmark with a thin rule
            ctx.select_font_face("DejaVu Serif", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
            ctx.set_font_size(54)
            ext = ctx.text_extents(print_text)
            y = sh["chest_y"] + 40
            ctx.move_to(W / 2 - ext[2] / 2 - ext[0], y)
            ctx.show_text(print_text)
            ctx.set_font_size(15)
            sub = "EST. 2026  ·  MANILA"
            e2 = ctx.text_extents(sub)
            ctx.move_to(W / 2 - e2[2] / 2 - e2[0], y + 34)
        ctx.set_source_rgba(0, 0, 0, 1)
        ctx.show_text(print_text if print_kind == "chest" else "EST. 2026  ·  MANILA")
        pm = alpha_of(surf) * body
        pm = gaussian_filter(pm, 0.4)
        pc = srgb_to_lin(hexrgb(print_color))
        ink = pc[None, None, :] * (0.55 + 0.5 * shade)[:, :, None] * (0.94 + fine[:, :, None] * 0.05)
        rgb = rgb * (1 - pm[:, :, None] * 0.92) + ink * pm[:, :, None] * 0.92

    # chest pocket (wearer's left = viewer's right)
    if print_kind == "pocket":
        px0, py0 = W / 2 + 46, sh["chest_y"] - 40
        def pocket(ctx):
            ctx.move_to(px0, py0); ctx.line_to(px0 + 70, py0); ctx.line_to(px0 + 70, py0 + 70)
            ctx.line_to(px0 + 35, py0 + 82); ctx.line_to(px0, py0 + 70); ctx.close_path()
        pmask = mask(pocket) * body
        edge_dark = np.clip(stroke_img(pocket, 2.2) * 0.55 + stroke_img(lambda c: (c.move_to(px0 + 1, py0 + 7), c.line_to(px0 + 69, py0 + 7)), 1.0, dash=[3, 2.2]) * 0.5, 0, 1)
        lift = gaussian_filter(pmask, 2 * S)
        rgb = rgb * (1 + (lift - pmask) * 0.25)[:, :, None]          # soft shadow around the pocket
        rgb = rgb * (1 + pmask * 0.035)[:, :, None]                    # pocket sits a touch closer to the light
        rgb = rgb * (1 - edge_dark * body)[:, :, None] ** 0.6

    # inside back of the shirt (through the neck opening) — darker, shaded
    by = np.linspace(0, 1, H * S)[:, None]
    inner = base[None, None, :] * (0.28 + 0.12 * (1 - by))[:, :, None]
    rgb = rgb * (1 - back[:, :, None]) + inner * back[:, :, None]
    # small woven brand label inside the back neck
    lx, ly = W / 2, sh["ny"] + 4
    lab = mask(lambda c: c.rectangle(lx - 15, ly, 30, 15)) * back
    lab_col = srgb_to_lin(hexrgb("#e9e4da" if lum < 0.35 else "#1d1d1d"))
    rgb = rgb * (1 - lab[:, :, None]) + (lab_col * 0.8)[None, None, :] * lab[:, :, None]

    # rib collar: front band + back band
    def front_neck(ctx):
        ctx.move_to(sh["nl"], sh["ny"]); ctx.curve_to(sh["nl"] + 22, sh["front_dip"], sh["nr"] - 22, sh["front_dip"], sh["nr"], sh["ny"])
    def back_neck(ctx):
        ctx.move_to(sh["nl"], sh["ny"]); ctx.curve_to(sh["nl"] + 30, sh["ny"] - 14, sh["nr"] - 30, sh["ny"] - 14, sh["nr"], sh["ny"])
    band = np.clip(stroke_img(front_neck, 15) + stroke_img(back_neck, 11), 0, 1)
    xx = np.arange(W * S)[None, :]
    ribs = 0.5 + 0.5 * np.sin(xx * (2 * math.pi / (2.6 * S)))
    band_col = base[None, None, :] * (0.78 + 0.1 * ribs)[:, :, None] * (0.6 + 0.45 * shade)[:, :, None]
    rgb = rgb * (1 - band[:, :, None]) + band_col * band[:, :, None]
    full = np.clip(full + band, 0, 1)
    # stitch line under the collar band
    def neck_stitch(ctx):
        ctx.move_to(sh["nl"] + 2, sh["ny"] + 8)
        ctx.curve_to(sh["nl"] + 24, sh["front_dip"] + 9, sh["nr"] - 24, sh["front_dip"] + 9, sh["nr"] - 2, sh["ny"] + 8)
    seams_img = stroke_img(neck_stitch, 1.1, dash=[3, 2.2])

    # seams, hem stitching
    for a, b in sh["seams"]:
        seams_img = np.maximum(seams_img, stroke_img(poly([a, b]), 1.0) * 0.6)
    hy, sb = sh["hem_y"], sh["side_bottom"]
    def hem(off):
        def d(ctx):
            ctx.move_to(sb + 4, hy - off)
            ctx.curve_to(W / 2 - 70, hy + 12 - off, W / 2 + 70, hy + 12 - off, W - sb - 4, hy - off)
        return d
    seams_img = np.maximum(seams_img, stroke_img(hem(22), 1.1, dash=[3, 2.2]))
    seams_img = np.maximum(seams_img, stroke_img(hem(27), 1.1, dash=[3, 2.2]))
    for _, so, sbp in sh["hems"]:
        dx, dy = sbp[0] - so[0], sbp[1] - so[1]
        n = math.hypot(dx, dy); px, py = -dy / n, dx / n
        if px * (W / 2 - so[0]) < 0: px, py = -px, -py
        for off in (14, 19):
            seams_img = np.maximum(seams_img, stroke_img(poly([(so[0] + px * off + dx * 0.06, so[1] + py * off + dy * 0.06),
                                                                (sbp[0] + px * off - dx * 0.06, sbp[1] + py * off - dy * 0.06)]), 1.1, dash=[3, 2.2]))
    seams_img *= body
    rgb = rgb * (1 - seams_img[:, :, None] * 0.35)

    # soft edge darkening (fabric curling away)
    edge = 1 - np.exp(-dist / (5 * S))
    rgb *= (0.86 + 0.14 * edge)[:, :, None] * body[:, :, None] + (1 - body[:, :, None])

    out_rgb = (lin_to_srgb(rgb) * 255).astype(np.uint8)
    alpha = (np.clip(full, 0, 1) * 255).astype(np.uint8)
    img = Image.fromarray(np.dstack([out_rgb, alpha]), "RGBA").resize((OUT_W, OUT_H), Image.LANCZOS)
    img.save(out, "WEBP", quality=88, method=5)
    return out

if __name__ == "__main__" and len(sys.argv) < 2:
    os.makedirs("/tmp/tees", exist_ok=True)
    render("regular", "#1c1c1c", "/tmp/tees/test_black.webp", print_text="Studio", seed=3)
    render("regular", "#ece8df", "/tmp/tees/test_white.webp", seed=4)
    render("regular", "#9a9a98", "/tmp/tees/test_heather.webp", heather=True, seed=5)
    render("oversized", "#5d6550", "/tmp/tees/test_olive.webp", print_text="Studio", print_kind="center", seed=6)
    render("baby", "#d9c7b4", "/tmp/tees/test_baby.webp", seed=7)
    print("ok")

CATALOG = [
    # men
    ("men-essential-black", "regular", "#1c1c1c", {}),
    ("men-essential-white", "regular", "#ece8df", {}),
    ("men-essential-heather", "regular", "#9b9b99", {"heather": True}),
    ("men-heavyweight-navy", "regular", "#1f2a3a", {}),
    ("men-heavyweight-olive", "regular", "#4f5a43", {}),
    ("men-oversized-charcoal", "oversized", "#2f2f31", {}),
    ("men-oversized-sand", "oversized", "#cbb79b", {}),
    ("men-studio-black", "regular", "#1c1c1c", {"print_text": "Studio", "print_kind": "chest"}),
    ("men-graphic-cream", "oversized", "#ebe3d2", {"print_text": "Studio", "print_kind": "center", "print_color": "#2a2622"}),
    ("men-pocket-brown", "regular", "#6b4f3a", {"print_kind": "pocket"}),
    # women
    ("women-baby-white", "baby", "#efebe3", {}),
    ("women-baby-black", "baby", "#1c1c1c", {}),
    ("women-baby-rose", "baby", "#c9a29b", {}),
    ("women-baby-sage", "baby", "#9aa592", {}),
    ("women-relaxed-heather", "regular", "#a3a3a1", {"heather": True}),
    ("women-oversized-white", "oversized", "#efebe3", {}),
    ("women-oversized-mocha", "oversized", "#7a6150", {}),
    ("women-studio-cream", "baby", "#ebe3d2", {"print_text": "Studio", "print_kind": "chest", "print_color": "#2a2622"}),
    ("women-graphic-black", "oversized", "#1c1c1c", {"print_text": "Studio", "print_kind": "center"}),
    ("women-relaxed-lilac", "regular", "#b6abc6", {}),
    # more men
    ("men-essential-forest", "regular", "#2f4a3a", {}),
    ("men-essential-burgundy", "regular", "#5a2330", {}),
    ("men-heavyweight-cream", "regular", "#ece5d6", {}),
    ("men-oversized-black-graphic", "oversized", "#1c1c1c", {"print_text": "Studio", "print_kind": "center"}),
    ("men-pocket-navy", "regular", "#1f2a3a", {"print_kind": "pocket"}),
    ("men-studio-heather", "regular", "#9b9b99", {"heather": True, "print_text": "Studio", "print_kind": "chest", "print_color": "#1d1d1d"}),
    # more women
    ("women-baby-butter", "baby", "#e8d9a2", {}),
    ("women-baby-navy", "baby", "#1f2a3a", {}),
    ("women-oversized-sage", "oversized", "#9aa592", {}),
    ("women-relaxed-white", "regular", "#efebe3", {}),
    ("women-studio-rose", "baby", "#c9a29b", {"print_text": "Studio", "print_kind": "chest", "print_color": "#2a2622"}),
    ("women-graphic-heather", "oversized", "#a3a3a1", {"heather": True, "print_text": "Studio", "print_kind": "center", "print_color": "#1d1d1d"}),
    # third batch (fills the round racks)
    ("men-essential-sky", "regular", "#9fb3c8", {}),
    ("men-essential-charcoal", "regular", "#3a3a3c", {}),
    ("men-heavyweight-black", "regular", "#151515", {}),
    ("men-heavyweight-stone", "regular", "#b9b2a6", {}),
    ("men-oversized-white", "oversized", "#efebe3", {}),
    ("men-oversized-olive", "oversized", "#4f5a43", {}),
    ("men-graphic-white", "oversized", "#efebe3", {"print_text": "Studio", "print_kind": "center", "print_color": "#1d1d1d"}),
    ("men-studio-navy", "regular", "#1f2a3a", {"print_text": "Studio", "print_kind": "chest", "print_color": "#ece8df"}),
    ("men-pocket-sand", "regular", "#cbb79b", {"print_kind": "pocket"}),
    ("men-pocket-black", "regular", "#1c1c1c", {"print_kind": "pocket"}),
    ("women-baby-lilac", "baby", "#b6abc6", {}),
    ("women-baby-mocha", "baby", "#7a6150", {}),
    ("women-baby-sky", "baby", "#a9bdd1", {}),
    ("women-relaxed-black", "regular", "#1c1c1c", {}),
    ("women-relaxed-sage", "regular", "#9aa592", {}),
    ("women-oversized-black", "oversized", "#1c1c1c", {}),
    ("women-oversized-butter", "oversized", "#e8d9a2", {}),
    ("women-studio-white", "baby", "#efebe3", {"print_text": "Studio", "print_kind": "chest", "print_color": "#2a2622"}),
    ("women-graphic-cream", "oversized", "#ebe3d2", {"print_text": "Studio", "print_kind": "center", "print_color": "#2a2622"}),
    ("women-pocket-heather", "regular", "#a3a3a1", {"heather": True, "print_kind": "pocket"}),
]

def build_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for i, (slug, style, color, kw) in enumerate(CATALOG):
        if os.environ.get("ONLY_MISSING") and os.path.exists(os.path.join(out_dir, f"{slug}.webp")):
            continue
        render(style, color, os.path.join(out_dir, f"{slug}.webp"), seed=11 + i, **kw)
        print("built", slug)

if __name__ == "__main__" and len(sys.argv) >= 2:
    build_all(sys.argv[1])
