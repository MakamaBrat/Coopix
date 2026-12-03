"""Готовит фото руки для Guitar Tabs и пишет games/guitartabs/src/js/hand.js (GT.HAND: WebP data: с прозрачностью).

Снимки от владельца (ChatGPT по нашему описанию, 03.12), 1536×1024, вид глазами гитариста сверху на левую руку:
  art/hand_pos.png   — постановка «палец на лад», кончики висят над грифом;
  art/hand_barre.png — то же, указательный лежит баррэ поперёк грифа.
Гриф на снимке — сплошная зелёная полоса #00FF00 (хромакей-реквизит), фон — синий #0000FF: убираем оба цвета и
получаем руку с правильными перекрытиями (пальцы поверх грифа, большой палец выглядывает из-под него).
Скрипт сам находит полосу грифа и кончики четырёх пальцев — по ним приложение ставит руку на нарисованный гриф.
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
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=80, method=6)
    S = lambda v: round(v * SCALE, 1)
    return {
        "u": "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode(),
        "w": w, "h": h,
        "neck": [S(n0 - cy0), S(n1 - cy0)],                        # верх и низ грифа на картинке
        "tips": [[S(x - cx0), S(y - cy0)] for x, y in tips],       # кончики пальцев 1–4
    }


def main():
    parts = {"pos": prepare("hand_pos.png"), "barre": prepare("hand_barre.png")}
    js = ("/* Генерируется scripts/build_guitartabs_hand.py из games/guitartabs/art/hand_pos.png и hand_barre.png. */\n"
          "/* Фото руки на грифе: pos — палец на лад, barre — указательный баррэ. neck — верх/низ грифа, tips — кончики пальцев 1–4 (в пикселях картинки). */\n"
          "window.GT.HAND = " + json.dumps(parts, ensure_ascii=False) + ";\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("OK", OUT, len(js) // 1024, "KB", {k: (v["w"], v["h"], v["neck"], v["tips"]) for k, v in parts.items()})


if __name__ == "__main__":
    main()
