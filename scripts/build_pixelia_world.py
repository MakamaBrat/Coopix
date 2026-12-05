"""Карта мира Пикселии (походы и посольства): art/world -> src/worldassets.js.
WORLDA = { globe, gold, blue, clouds: [{x, y, w, h, src}] } — всё в координатах 768x512 (как globe):
  globe  — пиксельная Земля без облаков (globe.png, своя прозрачность);
  gold   — золотые границы земель (globe_gold.webp, своя прозрачность), подогнаны к кругу глобуса — для походов;
  blue   — голубой неоновый контур (globe_blue.webp) — для посольств;
  clouds — облака кольцом (clouds.png), разрезаны на отдельные облачка: игра двигает их по одному (плывут и покачиваются).
Космос со звёздами рисует сама игра. Запуск: python scripts/build_pixelia_world.py   Потом: python scripts/build_pixelia.py"""
import base64, io, os
from PIL import Image, ImageFilter
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "games", "pixelia", "art", "world")
OUT = os.path.join(ROOT, "games", "pixelia", "src", "worldassets.js")
K = 0.5   # 1536x1024 -> 768x512


def uri(im, q):
    b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=6); return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode(), b.tell()


def bbox(im):
    a = np.asarray(im)[..., 3]; ys, xs = np.nonzero(a > 60)
    return np.percentile(xs, .2), np.percentile(xs, 99.8), np.percentile(ys, .2), np.percentile(ys, 99.8)


def fit(ov, gb, size):
    """контур — по кругу глобуса: масштаб и сдвиг по рамке непрозрачного"""
    ob = bbox(ov); s = ((gb[1] - gb[0]) / (ob[1] - ob[0]) + (gb[3] - gb[2]) / (ob[3] - ob[2])) / 2
    ov2 = ov.resize((round(ov.width * s), round(ov.height * s)), Image.LANCZOS)
    c = Image.new("RGBA", size, (0, 0, 0, 0)); c.paste(ov2, (int(round(gb[0] - ob[0] * s)), int(round(gb[2] - ob[2] * s))), ov2); return c


def main():
    g = Image.open(os.path.join(ART, "globe.png")).convert("RGBA"); gb = bbox(g)
    gold = fit(Image.open(os.path.join(ART, "globe_gold.webp")).convert("RGBA"), gb, g.size)
    blue = fit(Image.open(os.path.join(ART, "globe_blue.webp")).convert("RGBA"), gb, g.size)
    sz = (round(g.width * K), round(g.height * K))
    parts, total = [], 0
    for k, im, q in (("globe", g, 84), ("gold", gold, 82), ("blue", blue, 82)):
        u, n = uri(im.resize(sz, Image.LANCZOS), q); total += n; parts.append(' "%s": "%s"' % (k, u)); print(k, n // 1024, "КБ")
    # облака: связные куски (с небольшим раздутием, чтобы хвостики облака не отваливались)
    cl = Image.open(os.path.join(ART, "clouds.png")).convert("RGBA").resize(sz, Image.LANCZOS)
    a = np.asarray(cl)[..., 3] > 30
    m = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    lab = np.zeros(m.shape, np.int32); n = 0; H, W = m.shape
    for y in range(H):
        for x in range(W):
            if m[y, x] and not lab[y, x]:
                n += 1; st = [(y, x)]; lab[y, x] = n
                while st:
                    cy, cx = st.pop()
                    for yy, xx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= yy < H and 0 <= xx < W and m[yy, xx] and not lab[yy, xx]: lab[yy, xx] = n; st.append((yy, xx))
    clouds = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 60: continue
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        piece = np.asarray(cl)[y0:y1, x0:x1].copy(); piece[..., 3] = piece[..., 3] * (lab[y0:y1, x0:x1] == i)
        u, nb = uri(Image.fromarray(piece, "RGBA"), 85); total += nb
        clouds.append('{"x":%d,"y":%d,"w":%d,"h":%d,"src":"%s"}' % (x0, y0, x1 - x0, y1 - y0, u))
    print("облаков", len(clouds))
    parts.append(' "clouds": [' + ",".join(clouds) + ']')
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_world.py из games/pixelia/art/world, руками не править */\nconst WORLDA = {\n" + ",\n".join(parts) + "\n};\n")
    print("OK", OUT, total // 1024, "КБ")


if __name__ == "__main__":
    main()
