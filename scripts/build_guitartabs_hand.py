"""Готовит фото руки для Guitar Tabs и пишет games/guitartabs/src/js/hand.js (GT.HAND: WebP data: с прозрачностью).

Снимки от владельца (ChatGPT по нашему описанию, 03.12), 1536×1024, вид глазами гитариста сверху на левую руку:
  art/hand_pos.png   — постановка «палец на лад», кончики висят над грифом;
  art/hand_barre.png — то же, указательный лежит баррэ поперёк грифа.
Гриф на снимке — сплошная зелёная полоса #00FF00 (хромакей-реквизит), фон — синий #0000FF: убираем оба цвета и
получаем руку с правильными перекрытиями (пальцы поверх грифа, большой палец выглядывает из-под него).
Скрипт сам находит полосу грифа и кончики четырёх пальцев (по ним приложение ставит руку на нарисованный гриф)
и режет снимок на кисть и четыре пальца — приложение тянет каждый палец к его ноте.
Запуск: python scripts/build_guitartabs_hand.py, затем build_guitartabs.py.
"""
import base64, io, json, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "games", "guitartabs", "art")
OUT = os.path.join(ROOT, "games", "guitartabs", "src", "js", "hand.js")
SCALE = 0.7   # гриф на снимке ≈300 px → ≈210 px: на телефоне с плотностью 3x гриф занимает ≈200 точек


def runs(v):
    out, s = [], None
    for i, x in enumerate(list(v) + [False]):
        if x and s is None:
            s = i
        elif not x and s is not None:
            out.append((s, i - 1))
            s = None
    return out


def prepare(name):
    a = np.asarray(Image.open(os.path.join(ART, name)).convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    skin = (r > g) & (r > b) & (r > 60)
    # полоса грифа — по столбцу у левого края, где руки нет
    green = (g > 180) & (r < 80) & (b < 80)
    ys = np.where(green[:, 12])[0]
    n0, n1 = int(ys.min()), int(ys.max())
    # кончики пальцев: четыре группы столбцов, где кожа заходит на гриф (у баррэ указательный доходит до низа полосы);
    # кончик — первая строка сверху вниз, где кожи в группе больше нет (так большой палец снизу не мешает)
    groups = [(x0, x1) for x0, x1 in runs(skin[n0 + 2].astype(bool)) if x1 - x0 > 40]
    assert len(groups) == 4, groups
    tips = []
    for x0, x1 in groups:
        y = n0
        while y < n1 and skin[y, x0:x1 + 1].any():
            y += 1
        row = np.where(skin[y - 12, x0:x1 + 1])[0]
        tips.append((x0 + (row.min() + row.max()) / 2, y - 1))
    # прозрачность: насколько зелёный или синий перевешивает красный (у кожи красный всегда главный);
    # тень пальцев на зелёном остаётся мягкой полупрозрачной тенью
    spill = np.maximum(g, b) - r
    alpha = np.clip(1 - (spill - 20) / (160 - 20), 0, 1)
    g2 = np.minimum(g, (r + b) / 2)   # кайма зелени → цвет кожи
    b2 = np.minimum(b, g2)            # кайма синевы → цвет кожи
    rgba = np.dstack([r, g2, b2, alpha * 255]).clip(0, 255).astype(np.uint8)
    # обрезка по коже с запасом
    xs = np.where(skin.any(0))[0]
    yk = np.where(skin.any(1))[0]
    cx0, cx1 = max(0, int(xs.min()) - 16), min(a.shape[1] - 1, int(xs.max()) + 16)
    cy0, cy1 = 0, min(a.shape[0] - 1, int(yk.max()) + 16)
    img = Image.fromarray(rgba[cy0:cy1 + 1, cx0:cx1 + 1], "RGBA")
    w, h = round(img.width * SCALE), round(img.height * SCALE)
    img = img.resize((w, h), Image.LANCZOS)
    S = lambda v: round(v * SCALE, 1)

    # Разрез на кисть и четыре пальца, чтобы пальцы двигались к нотам. Линия разреза yc — где пальцы уже разошлись
    # (есть просветы указательный|средний и средний|безымянный); выше — кисть, ниже до низа грифа — пальцы.
    # Большой палец (под грифом) остаётся с кистью. Границы между пальцами — прямые по серединам просветов.
    def gaps(y):
        rs = [(x0, x1) for x0, x1 in runs(skin[y]) if x1 - x0 > 8]
        return [((rs[i][1] + rs[i + 1][0]) / 2) for i in range(len(rs) - 1)]
    dflt = [(tips[j][0] + tips[j + 1][0]) / 2 for j in range(3)]
    near = lambda gs, d: min(gs, key=lambda x: abs(x - d)) if gs and min(abs(x - d) for x in gs) < 100 else None
    yc = next(y for y in range(250, n0) if near(gaps(y), dflt[0]) is not None and near(gaps(y), dflt[1]) is not None)
    lines = []
    for d in dflt:
        pts = [(y, near(gaps(y), d)) for y in range(yc, n0 + 40)]
        pts = [(y, x) for y, x in pts if x is not None]
        if len(pts) >= 3:
            ky, kx = np.polyfit([y for y, _ in pts], [x for _, x in pts], 1)
            lines.append((ky, kx))
        else:
            lines.append((0.0, d))
    # всё дальше — в координатах уменьшенной картинки
    yc_s, n1_s = (yc - cy0) * SCALE, (n1 - cy0) * SCALE
    bx = lambda j, ys: ((lines[j][0] * (ys / SCALE + cy0) + lines[j][1]) - cx0) * SCALE   # граница j на строке ys
    px = np.asarray(img)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    band = (Y >= yc_s - 2) & (Y <= n1_s)   # пальцы заходят на 2 точки под кисть — без щели на шве
    parts = {}
    def piece(name, mask):
        q = px.copy()
        q[..., 3] = np.where(mask, q[..., 3], 0)
        ys_, xs_ = np.where(q[..., 3] > 0)
        x0, x1, y0, y1 = xs_.min(), xs_.max(), ys_.min(), ys_.max()
        buf = io.BytesIO()
        Image.fromarray(q[y0:y1 + 1, x0:x1 + 1], "RGBA").save(buf, "WEBP", quality=80, method=6)
        parts[name] = {"u": "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode(),
                       "x": int(x0), "y": int(y0), "w": int(x1 - x0 + 1), "h": int(y1 - y0 + 1)}
    left = [np.full_like(X, -1e9)] + [bx(j, Y) for j in range(3)]
    right = [bx(j, Y) for j in range(3)] + [np.full_like(X, 1e9)]
    for j in range(4):
        piece("f%d" % (j + 1), band & (X >= left[j]) & (X < right[j]))
    piece("palm", (Y < yc_s) | (Y > n1_s))
    def base_of(name):   # середина пальца на линии разреза
        P = parts[name]
        al = np.asarray(Image.open(io.BytesIO(base64.b64decode(P["u"].split(",")[1]))))[..., 3]
        row = np.where(al[min(al.shape[0] - 1, 4)] > 128)[0]
        return [round(float(P["x"] + (row.min() + row.max()) / 2), 1), round(float(yc_s), 1)]
    base = [base_of("f%d" % (j + 1)) for j in range(4)]
    return {
        "w": w, "h": h,
        "neck": [S(n0 - cy0), S(n1 - cy0)],                        # верх и низ грифа на картинке
        "tips": [[S(x - cx0), S(y - cy0)] for x, y in tips],       # кончики пальцев 1–4
        "base": base,                                              # основания пальцев на линии разреза (сюда палец «пришит» к кисти)
        "parts": parts,                                            # palm, f1–f4: картинка и место на общей картинке
    }


def main():
    parts = {"pos": prepare("hand_pos.png"), "barre": prepare("hand_barre.png")}
    js = ("/* Генерируется scripts/build_guitartabs_hand.py из games/guitartabs/art/hand_pos.png и hand_barre.png. */\n"
          "/* Фото руки на грифе: pos — палец на лад, barre — указательный баррэ. Разрезано на кисть (palm) и пальцы f1–f4, чтобы пальцы тянулись к нотам. */\n"
          "window.GT.HAND = " + json.dumps(parts, ensure_ascii=False) + ";\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("OK", OUT, len(js) // 1024, "KB")
    for k, v in parts.items():
        print(" ", k, v["w"], v["h"], "neck", v["neck"], "tips", v["tips"], "base", v["base"], {n: (p["x"], p["y"], p["w"], p["h"]) for n, p in v["parts"].items()})


if __name__ == "__main__":
    main()
