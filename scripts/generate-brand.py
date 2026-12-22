"""Gera os assets de marca do Memora (ícone, splash, ícones adaptativos do Android e favicon).

O livro segue exatamente a geometria de src/components/ui/BookLogo.tsx (a mesma da splash animada):
viewBox 400 x 546, lombada de 52, moldura dourada, coração em bézier e traço sob o coração.

Uso: python3 scripts/generate-brand.py
Requer: Pillow. A fonte manuscrita vem de node_modules/@expo-google-fonts/caveat.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
FONT = ROOT / 'node_modules/@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf'

WINE = (107, 39, 55)
WINE_LIGHT = (128, 50, 68)
WINE_DARK = (84, 28, 41)
CREAM = (248, 243, 238)
CREAM_SHADE = (233, 221, 211)
GOLD = (201, 162, 77)

K = 3  # supersampling


def heart_points(cx, cy, size, n=120):
    """Contorno de coração (curva paramétrica clássica), centrado em (cx, cy) com largura ~size."""
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + x * size / 34, cy - y * size / 34))
    return pts


# --- Geometria do livro (espelha BookLogo.tsx; unidades do viewBox 400 x 546) ---
BOOK_W, BOOK_H = 400, 546
SPINE_W = 52
FRAME = (81, 29, 81 + 283, 29 + 489)
FRAME_R = 12
HEART_ORIGIN = (157, 201)
# Segmentos bézier cúbicos do coração (130 x 118): ponto inicial + (c1, c2, fim) por segmento.
HEART_START = (65, 118)
HEART_SEGMENTS = [
    ((30, 85), (0, 62), (0, 35)),
    ((0, 14), (16, 0), (34, 0)),
    ((48, 0), (59, 8), (65, 20)),
    ((71, 8), (82, 0), (96, 0)),
    ((114, 0), (130, 14), (130, 35)),
    ((130, 62), (100, 85), (65, 118)),
]
UNDERLINE = (186, 258, 382)  # x1, x2, y


def bezier_heart(scale, steps=40):
    """Contorno do coração (bézier da marca) em pixels do canvas supersampled."""
    pts = []
    p0 = HEART_START
    for c1, c2, p3 in HEART_SEGMENTS:
        for i in range(steps):
            t = i / steps
            u = 1 - t
            x = u**3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * p3[0]
            y = u**3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * p3[1]
            pts.append(((HEART_ORIGIN[0] + x) * scale, (HEART_ORIGIN[1] + y) * scale))
        p0 = p3
    return pts


def book_mark(width, cover, shade, frame, heart, cut_heart=False):
    """Livro fechado da marca, em RGBA e fundo transparente. A altura segue a proporção 400:546."""
    height = round(width * BOOK_H / BOOK_W)
    s = width / BOOK_W * K  # unidades do viewBox -> pixels supersampled
    w, h = round(BOOK_W * s), round(BOOK_H * s)

    # capa: cantos esquerdos (lombada) com raio 8 e direitos com raio 28
    mask = Image.new('L', (w, h), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, w // 2, h - 1), radius=8 * s, fill=255)
    md.rounded_rectangle((w // 4, 0, w - 1, h - 1), radius=28 * s, fill=255, corners=(False, True, True, False))

    body = Image.new('RGBA', (w, h), cover + (255,))
    d = ImageDraw.Draw(body)
    d.rectangle((0, 0, SPINE_W * s, h), fill=shade + (255,))
    d.line((SPINE_W * s, 0, SPINE_W * s, h), fill=frame + (179,), width=max(2, round(1.5 * s)))

    stroke = max(2, round(3 * s))
    d.rounded_rectangle(
        (FRAME[0] * s, FRAME[1] * s, FRAME[2] * s, FRAME[3] * s), radius=FRAME_R * s, outline=frame + (255,), width=stroke,
    )

    if cut_heart:
        hm = Image.new('L', (w, h), 0)
        ImageDraw.Draw(hm).polygon(bezier_heart(s), fill=255)
        mask = Image.composite(Image.new('L', (w, h), 0), mask, hm)
    else:
        d.polygon(bezier_heart(s), fill=heart + (255,))
        d.line((UNDERLINE[0] * s, UNDERLINE[2] * s, UNDERLINE[1] * s, UNDERLINE[2] * s), fill=frame + (255,), width=stroke)

    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    img.paste(body, (0, 0), mask)
    return img.resize((width, height), Image.LANCZOS)


def vertical_gradient(size, top, bottom):
    img = Image.new('RGB', (1, size))
    for y in range(size):
        t = y / (size - 1)
        img.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return img.resize((size, size))


def with_shadow(canvas, mark, pos, blur, offset, opacity):
    """Cola `mark` em `canvas` (RGBA) com sombra suave vinho-escura."""
    shadow = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    alpha = mark.getchannel('A').point(lambda a: int(a * opacity))
    layer = Image.new('RGBA', mark.size, (40, 10, 20, 255))
    layer.putalpha(alpha)
    shadow.paste(layer, (pos[0], pos[1] + offset), layer)
    shadow = shadow.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(mark, pos)


def cream_background(size):
    """Fundo creme com leve degradê, o mesmo tom da splash."""
    return vertical_gradient(size, CREAM, CREAM_SHADE).convert('RGBA')


def make_icon():
    S = 1024
    bg = cream_background(S)
    mark = book_mark(520, WINE, WINE_DARK, GOLD, GOLD)
    with_shadow(bg, mark, ((S - mark.width) // 2, (S - mark.height) // 2), 28, 22, 0.32)
    bg.convert('RGB').save(ASSETS / 'icon.png')


def make_splash():
    W, H = 1024, 920
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    mark = book_mark(400, WINE, WINE_DARK, GOLD, GOLD)
    with_shadow(img, mark, ((W - 400) // 2, 40), 22, 16, 0.28)
    font = ImageFont.truetype(str(FONT), 250)
    d = ImageDraw.Draw(img)
    d.text((W / 2, 745), 'Memora', font=font, fill=WINE + (255,), anchor='mm')
    # ornamento discreto sob o nome
    y = 890
    d.line((W / 2 - 150, y, W / 2 - 24, y), fill=GOLD + (220,), width=4)
    d.line((W / 2 + 24, y, W / 2 + 150, y), fill=GOLD + (220,), width=4)
    d.polygon(heart_points(W / 2, y - 2, 30), fill=GOLD + (255,))
    img.save(ASSETS / 'splash-icon.png')


def make_android():
    S = 1024
    # frente: livro vinho dentro da zona segura (66% central)
    fg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    mark = book_mark(380, WINE, WINE_DARK, GOLD, GOLD)
    with_shadow(fg, mark, ((S - mark.width) // 2, (S - mark.height) // 2), 20, 14, 0.3)
    fg.save(ASSETS / 'android-icon-foreground.png')

    cream_background(S).save(ASSETS / 'android-icon-background.png')

    # monocromático: silhueta com o coração vazado
    mono = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    m = book_mark(380, (255, 255, 255), (255, 255, 255), (255, 255, 255), (255, 255, 255), cut_heart=True)
    mono.alpha_composite(m, ((S - m.width) // 2, (S - m.height) // 2))
    mono.save(ASSETS / 'android-icon-monochrome.png')


def make_favicon():
    S = 96
    bg = cream_background(S)
    mark = book_mark(52, WINE, WINE_DARK, GOLD, GOLD)
    bg.alpha_composite(mark, ((S - mark.width) // 2, (S - mark.height) // 2))
    bg.convert('RGB').resize((48, 48), Image.LANCZOS).save(ASSETS / 'favicon.png')


if __name__ == '__main__':
    make_icon()
    make_splash()
    make_android()
    make_favicon()
    print('Assets de marca gerados em', ASSETS)
