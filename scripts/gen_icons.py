#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
生成 TuneWithU 玻璃拟物化图标（多配色版本）

基于设计稿：心电图贯穿 + 超大音符 + 星星点缀，白色发光图形，玻璃质感容器。
输出：
  1) 母版大图（1024x1024）到 icons_out/
  2) Android mipmap 各尺寸（自适应图标：bg 纯色/渐变 + fg 图形）
  3) 闪屏内用大图标 app_icon（含玻璃容器）

配色方案（渐变为主，灰白为纯色）：
  - graywhite 灰白高级（纯色）
  - red      红色渐变
  - blue     蓝色渐变
  - pink     粉色渐变
  - purple   紫色渐变
  - gold     金色渐变
"""
import os
import math

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "icons_out")
os.makedirs(OUT, exist_ok=True)

# ---------------------------------------------------------------------------
# 配色方案
# 每个方案：(name, 是否渐变, 渐变起止色(上/下), 或纯色, 描述)
# ---------------------------------------------------------------------------
PALETTES = [
    {
        "name": "graywhite",
        "gradient": False,
        "top": (235, 236, 240),
        "bottom": (208, 210, 218),
        "solid": (222, 224, 232),
        "label": "灰白高级",
    },
    {
        "name": "red",
        "gradient": True,
        "top": (255, 138, 128),
        "bottom": (211, 47, 82),
        "label": "红色渐变",
    },
    {
        "name": "blue",
        "gradient": True,
        "top": (130, 200, 255),
        "bottom": (59, 92, 214),
        "label": "蓝色渐变",
    },
    {
        "name": "pink",
        "gradient": True,
        "top": (255, 154, 158),
        "bottom": (210, 92, 161),
        "label": "粉色渐变",
    },
    {
        "name": "purple",
        "gradient": True,
        "top": (177, 156, 236),
        "bottom": (109, 68, 184),
        "label": "紫色渐变",
    },
    {
        "name": "gold",
        "gradient": True,
        "top": (255, 216, 141),
        "bottom": (224, 149, 42),
        "label": "金色渐变",
    },
]

WHITE = (255, 255, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def make_gradient(size, top, bottom):
    """从上到下线性渐变背景"""
    w, h = size
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        c = lerp(top, bottom, y / max(1, h - 1))
        for x in range(w):
            px[x, y] = c
    return img


def make_background(size, pal):
    w, h = size
    if pal["gradient"]:
        return make_gradient((w, h), pal["top"], pal["bottom"])
    # 灰白高级：柔和径向光，纯色为主
    base = Image.new("RGB", (w, h), pal["solid"])
    # 顶部轻微提亮
    light = Image.new("L", (w, h), 0)
    ld = ImageDraw.Draw(light)
    ld.ellipse([-w * 0.4, -h * 0.5, w * 1.4, h * 0.6], fill=36)
    light = light.filter(ImageFilter.GaussianBlur(w * 0.2))
    out = Image.composite(Image.new("RGB", (w, h), (255, 255, 255)), base, light)
    return out


# ---------------------------------------------------------------------------
# 图形绘制（SVG path 逻辑 -> Pillow）
# 视图坐标 0..100，映射到画布
# ---------------------------------------------------------------------------
def draw_icon_graphics(draw, W, H, glow_strength=1.0):
    """在画布上绘制心电图+音符+星星（白色发光图形）。

    坐标按 100x100 视图映射到 W x H。
    """
    def X(x):
        return x / 100.0 * W

    def Y(y):
        return y / 100.0 * H

    # 描边宽度（视图里 12 -> 实际）
    sw = 12 / 100.0 * W
    # 圆角端点用 draw.line + 端点圆
    white = WHITE

    # 1. 心电图贯穿（起点 -10 -> 110，切出边界）
    pts = [
        (-10, 70), (35, 70), (45, 30), (55, 90), (65, 70), (110, 70),
    ]
    pts_px = [(X(x), Y(y)) for x, y in pts]
    draw.line(pts_px, fill=white, width=int(round(sw)), joint="curve")
    # 端点圆（圆头）
    r = sw / 2
    for (x, y) in [(-10, 70), (110, 70)]:
        px, py = X(x), Y(y)
        draw.ellipse([px - r, py - r, px + r, py + r], fill=white)

    # 2. 音符符头（圆心 42,28 半径 12）
    cx, cy = X(42), Y(28)
    cr = 12 / 100.0 * W
    draw.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=white)
    # 符干（52,28 -> 52,5）
    draw.line([X(52), Y(28), X(52), Y(5)], fill=white, width=int(round(sw)))
    # 符尾（52,5 -> 70,12 -> 70,25 -> 52,18 闭合）
    tail = [(52, 5), (70, 12), (70, 25), (52, 18)]
    draw.polygon([(X(x), Y(y)) for x, y in tail], fill=white)

    # 3. 大星星（右侧）
    draw_star(draw, 82, 34, 12, X, Y, white)

    # 4. 小星星（左侧）
    draw_star(draw, 15, 27, 7, X, Y, white)


def draw_star(draw, cx, cy, r, X, Y, color):
    """四角星（sparkle）"""
    pts = [
        (cx, cy - r), (cx + r * 0.35, cy - r * 0.35),
        (cx + r, cy), (cx + r * 0.35, cy + r * 0.35),
        (cx, cy + r), (cx - r * 0.35, cy + r * 0.35),
        (cx - r, cy), (cx - r * 0.35, cy - r * 0.35),
    ]
    draw.polygon([(X(x), Y(y)) for x, y in pts], fill=color)


# ---------------------------------------------------------------------------
# 生成单个配色的完整图标（含玻璃容器，用于闪屏/预览）
# ---------------------------------------------------------------------------
def render_full_icon(pal, size=1024):
    """完整玻璃拟物化图标：渐变背景 + 弥散光晕 + 玻璃圆角容器 + 白色发光图形"""
    W = H = size
    # 背景
    img = make_background((W, H), pal).convert("RGBA")

    # 弥散光晕（彩色 blob，透过玻璃显现）
    glow_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow_layer)
    blob_colors = [
        (pal["top"] if pal["gradient"] else (255, 255, 255)),
        (pal["bottom"] if pal["gradient"] else (230, 232, 240)),
    ]
    for i, bc in enumerate(blob_colors):
        cx = W * (0.25 if i == 0 else 0.75)
        cy = H * (0.25 if i == 0 else 0.75)
        rr = W * 0.55
        col = bc + (170,)
        gd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=col)
    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(W * 0.18))
    img = Image.alpha_composite(img, glow_layer)

    # 玻璃容器（超椭圆圆角，半透明白 + 内发光 + 描边）
    # 图形收纳在容器内：先确定图形绘制区域（容器内缩），再画容器
    margin = W * 0.16
    glass_box = [margin, margin, W - margin, H - margin]
    radius = W * 0.24

    # 图形层（白色发光）：收纳在容器内，缩小比例 + 居中
    art_inner_scale = 0.60  # 图形占画布的比例，避免出血
    art_size = int(W * art_inner_scale)
    art_off = (W - art_size) // 2
    art2 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sub = Image.new("RGBA", (art_size, art_size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sub)
    draw_icon_graphics(sd, art_size, art_size)
    art2.paste(sub, (art_off, art_off), sub)

    # 发光（白色光晕）
    glow = art2.filter(ImageFilter.GaussianBlur(W * 0.018))
    glow = Image.alpha_composite(glow, glow.filter(ImageFilter.GaussianBlur(W * 0.012)))

    # 玻璃容器：在图形之上叠一层半透明磨砂（让图形从玻璃里透出）
    glass = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glass)
    # 半透明磨砂底（略强）
    gd.rounded_rectangle(glass_box, radius=radius, fill=(255, 255, 255, 52))
    # 外描边
    gd.rounded_rectangle(glass_box, radius=radius, outline=(255, 255, 255, 220), width=max(2, int(W * 0.008)))
    # 内层描边（厚度感）
    inner_box = [margin + W * 0.02, margin + W * 0.02, W - margin - W * 0.02, H - margin - W * 0.02]
    gd.rounded_rectangle(inner_box, radius=radius * 0.9, outline=(255, 255, 255, 90), width=max(1, int(W * 0.004)))

    # 顶部高光（亮边）
    highlight = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(highlight)
    hd.rounded_rectangle(
        [margin + W * 0.04, margin + W * 0.03, W - margin - W * 0.04, margin + W * 0.12],
        radius=W * 0.1, fill=(255, 255, 255, 46),
    )
    highlight = highlight.filter(ImageFilter.GaussianBlur(W * 0.02))

    # 合成顺序：背景 -> 光晕 -> 图形发光 -> 图形 -> 玻璃磨砂 -> 描边 -> 高光
    img = Image.alpha_composite(img, glow)
    img = Image.alpha_composite(img, art2)
    img = Image.alpha_composite(img, glass)
    img = Image.alpha_composite(img, highlight)

    return img


def render_fg(pal, size=432):
    """自适应图标前景（透明背景 + 白色图形，居中安全区）"""
    W = H = size
    art = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ad = ImageDraw.Draw(art)
    # 图形绘制在中间安全区（约占 66/108）
    scale = 0.62
    inner = int(W * scale)
    off = (W - inner) // 2
    # 用子画布绘制再贴回
    sub = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sub)
    draw_icon_graphics(sd, inner, inner)
    art.paste(sub, (off, off), sub)
    # 发光
    glow = art.filter(ImageFilter.GaussianBlur(W * 0.02))
    art = Image.alpha_composite(glow, art)
    return art


# ---------------------------------------------------------------------------
# Android mipmap 尺寸表
# ---------------------------------------------------------------------------
MIPMAP_SIZES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
# fg/bg 是 108dp，对应各密度
FG_SIZES = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}


def main():
    # 生成预览母版（每种配色一个 1024 大图）
    print("生成母版预览图...")
    for pal in PALETTES:
        img = render_full_icon(pal, 1024)
        out = os.path.join(OUT, f"icon_{pal['name']}.png")
        img.convert("RGB").save(out)
        print(f"  -> {out}")

    # 生成闪屏内用图标（玻璃容器版本，512）
    print("生成闪屏图标 app_icon...")
    for pal in PALETTES:
        img = render_full_icon(pal, 512)
        out = os.path.join(OUT, f"app_icon_{pal['name']}.png")
        img.save(out)
        print(f"  -> {out}")

    # 生成 Android mipmap（默认先用粉色方案写入，后续可切换）
    print("生成 Android mipmap 资源...")
    res_dir = os.path.join(ROOT, "android", "app", "src", "main", "res")
    for pal in PALETTES:
        bg_full = make_background((512, 512), pal).convert("RGBA")
        fg_full = render_fg(pal, 432)
        for dpi, s in MIPMAP_SIZES.items():
            d = os.path.join(res_dir, f"mipmap-{dpi}")
            # ic_launcher.png（完整图标，旧设备用）
            full = render_full_icon(pal, s)
            full.save(os.path.join(d, f"ic_launcher_{pal['name']}.png"))
            full.save(os.path.join(d, f"ic_launcher_round_{pal['name']}.png"))
        for dpi, s in FG_SIZES.items():
            d = os.path.join(res_dir, f"mipmap-{dpi}")
            bg = bg_full.resize((s, s), Image.LANCZOS)
            bg.save(os.path.join(d, f"ic_launcher_bg_{pal['name']}.png"))
            fg = fg_full.resize((s, s), Image.LANCZOS)
            fg.save(os.path.join(d, f"ic_launcher_fg_{pal['name']}.png"))
        print(f"  mipmap {pal['name']} done")

    print("\n全部完成！输出目录:", OUT)


if __name__ == "__main__":
    main()
