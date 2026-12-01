"""Новое главное меню и рамки окон Пикселии: games/pixelia/art/menu_*.webp -> src/menuassets.js (MNA = {деталь: dataURI}).

menu_ui.webp   — лист интерфейса с настоящей прозрачностью (1536x1024): рамка окна, кнопки (зелёная и сливовые),
                 значки в рамках (меч, сундук, шестерёнка, книга, выход; играть, пауза, список, дискета, корзина),
                 волшебник на облаке, облачко-подсказка, разделитель;
menu_logo.webp — логотип PIXXELIA с прозрачностью;
menu_bg_tall.webp / menu_bg_wide.webp — фон заставки для телефона и для широкого экрана.
menu_icons.png — значки кнопок (меч, сундук, шестерёнка, книга, дверь);
menu_ref_*.webp — присланные макеты (только образец, в игру не идут).

Сетка у листа нецелая (около 4,5–6 точек), поэтому детали не сжимаются до пикселей, а идут в половинном размере
и рисуются браузером с уменьшением. Рамка: края без камней (камни посередине стёрты и вырезаны отдельно), чтобы
её можно было растягивать как border-image на окно любого размера.
Запуск: python scripts/build_pixelia_menu.py   Потом: python scripts/build_pixelia.py
"""
import base64, io, os
import numpy as np
from PIL import Image
import scipy.ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "games", "pixelia", "art")
OUT = os.path.join(ROOT, "games", "pixelia", "src", "menuassets.js")

FRAME = (14, 333, 450, 861)
PLATE = (1100, 214, 1516, 332)   # плашка с камнем под облачком
S = 72   # угол рамки в точках листа (уголки-завитки целиком)
BTN = {"btn_green": (469, 368, 804, 473), "btn": (471, 481, 803, 572)}
PARTS = {"wizard": (777, 32, 1057, 321), "bubble": (1099, 43, 1519, 227)}


def enc(im, fmt="WEBP", q=88):
    b = io.BytesIO()
    if fmt == "WEBP": im.save(b, "WEBP", quality=q, method=6)
    else: im.save(b, "PNG", optimize=True)
    return "data:image/%s;base64,%s" % (fmt.lower(), base64.b64encode(b.getvalue()).decode())


def biggest(im):
    a = np.array(im); m = a[..., 3] > 40
    lab, n = nd.label(m)
    if n > 1:
        sz = nd.sum(m, lab, range(1, n + 1)); a[..., 3] = np.where(lab == 1 + int(np.argmax(sz)), a[..., 3], 0)
    im = Image.fromarray(a, "RGBA"); return im.crop(im.getbbox())


def half(im): return im   # полный размер листа: браузер уменьшает сам, чётче


def frame(sheet):
    """рамка без камней + камни сверху и снизу отдельно"""
    a = np.array(sheet.crop(FRAME)); h, w = a.shape[:2]
    # камень: столбцы, где в самых верхних (нижних) 16 строках есть непрозрачное — это выступ над кромкой
    def gem_cols(rows):
        cols = np.nonzero((a[rows, :, 3] > 40).any(0))[0]; return int(cols.min()) - 6, int(cols.max()) + 7
    tx0, tx1 = gem_cols(slice(0, 16)); bx0, bx1 = gem_cols(slice(h - 16, h))
    gem_t = Image.fromarray(a[0:S, tx0:tx1].copy(), "RGBA"); gem_b = Image.fromarray(a[h - S:h, bx0:bx1].copy(), "RGBA")
    clean = a.copy(); src = a[:, S + 4:S + 12]   # ровный кусок кромки между уголком и камнем
    for x in range(S, w - S, src.shape[1]):
        k = min(src.shape[1], w - S - x); clean[0:S, x:x + k] = src[0:S, :k]; clean[h - S:h, x:x + k] = src[h - S:h, :k]
    return Image.fromarray(clean, "RGBA"), gem_t, gem_b


def plate(sheet):
    """плашка заголовка: без камня (столбцы камня заменены ровным куском) + камень отдельно; печатает строки кромки"""
    a = np.array(biggest(sheet.crop(PLATE))); h, w = a.shape[:2]
    top = np.nonzero((a[:, :, 3] > 40).any(1))[0][0]
    rows = (a[:, :, 3] > 40).any(1); cols = np.nonzero((a[:36, w * 3 // 10:w * 7 // 10, 3] > 200).any(0))[0] + w * 3 // 10   # выступ камня над кромкой
    gx0, gx1 = int(cols.min()) - 8, int(cols.max()) + 9
    gem = Image.fromarray(a[:, gx0:gx1].copy(), "RGBA")
    clean = a.copy(); src = a[:, gx0 - 14:gx0 - 6]
    for x in range(gx0, gx1, src.shape[1]):
        k = min(src.shape[1], gx1 - x); clean[:, x:x + k] = src[:, :k]
    im = Image.fromarray(clean, "RGBA"); print("   plate", (w, h), "gem cols", gx0, gx1)
    return im, gem


ICONS2 = {"i_sword": (28, 413), "i_chest": (402, 867), "i_gear": (874, 1251), "i_book": (1251, 1727)}   # дверь (1728, 2150) — пока без кнопки «Выход»


def icons2():
    """значки кнопок из menu_icons.png (прислан отдельно, с прозрачностью): все кусочки, чей центр в полосе значка
    (у сундука монеты и кристаллы отдельно), высота 128"""
    a = np.array(Image.open(os.path.join(ART, "menu_icons.png")).convert("RGBA")); m = a[..., 3] > 40
    lab, n = nd.label(m); cm = nd.center_of_mass(m, lab, range(1, n + 1)); sz = nd.sum(m, lab, range(1, n + 1))
    out = {}
    for k, (x0, x1) in ICONS2.items():
        ids = [i + 1 for i, (cy, cx) in enumerate(cm) if x0 <= cx < x1 and sz[i] > 30]
        b = a.copy(); b[~np.isin(lab, ids)] = 0
        im = Image.fromarray(b, "RGBA"); im = im.crop(im.getbbox())
        out[k] = im.resize((round(im.width * 96 / im.height), 96), Image.LANCZOS)
    return out


def main():
    sheet = Image.open(os.path.join(ART, "menu_ui.webp")).convert("RGBA")
    P = {}
    fr, gt, gb = frame(sheet)
    P["frame"], P["gem_t"], P["gem_b"] = half(fr), half(gt), half(gb)
    P["plate"], P["gem_p"] = plate(sheet)
    for k, box in BTN.items(): P[k] = half(biggest(sheet.crop(box)))
    for k, box in PARTS.items(): P[k] = half(biggest(sheet.crop(box)))
    P.update(icons2())
    logo = Image.open(os.path.join(ART, "menu_logo.webp")).convert("RGBA"); logo = logo.crop(logo.getbbox())
    P["logo"] = logo.resize((780, round(logo.height * 780 / logo.width)), Image.LANCZOS)
    parts = []
    for k, im in P.items():
        parts.append(' "%s": "%s"' % (k, enc(im))); print("  ", k, im.size)
    for k, name, size in (("bg_tall", "menu_bg_tall.webp", (470, 836)), ("bg_wide", "menu_bg_wide.webp", (836, 470))):   # вдвое: пиксель картинки ~4 точки -> 2, на экране без сглаживания
        im = Image.open(os.path.join(ART, name)).convert("RGB").resize(size, Image.BOX)
        parts.append(' "%s": "%s"' % (k, enc(im, q=86))); print("  ", k, size)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_menu.py из games/pixelia/art/menu_*.webp, руками не править */\n"
                "const MNA = {\n" + ",\n".join(parts) + "\n};\nconst MNA_SLICE = %d;\n" % S)
    print("OK", round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()
