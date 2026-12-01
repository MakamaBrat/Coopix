"""Новое главное меню и рамки окон Пикселии: games/pixelia/art/menu_*.webp -> src/menuassets.js (MNA = {деталь: dataURI}).

menu_ui.webp   — лист интерфейса с настоящей прозрачностью (1536x1024): рамка окна, кнопки (зелёная и сливовые),
                 значки в рамках (меч, сундук, шестерёнка, книга, выход; играть, пауза, список, дискета, корзина),
                 волшебник на облаке, облачко-подсказка, разделитель;
menu_logo.webp — логотип PIXXELIA с прозрачностью;
menu_bg_tall.webp / menu_bg_wide.webp — фон заставки для телефона и для широкого экрана.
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
S = 72   # угол рамки в точках листа (уголки-завитки целиком)
BTN = {"btn_green": (469, 368, 804, 473), "btn": (471, 481, 803, 572)}
ICONS = {"i_sword": (824, 354, 962, 493), "i_chest": (969, 354, 1104, 493), "i_gear": (1110, 354, 1242, 493), "i_book": (1247, 354, 1383, 493),
         "i_exit": (1387, 354, 1520, 493), "i_play": (826, 515, 913, 599), "i_pause": (919, 515, 1007, 599), "i_list": (1014, 515, 1105, 599),
         "i_save": (1114, 515, 1205, 600), "i_trash": (1213, 515, 1304, 600)}
PARTS = {"wizard": (777, 32, 1057, 321), "bubble": (1099, 43, 1519, 227), "divider": (821, 690, 1164, 750), "leaves": (836, 749, 1146, 828)}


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


def half(im): return im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.LANCZOS)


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


def bare(im):
    """значок без рамки: внутренняя часть, тёмная подложка убрана заливкой от краёв"""
    w, h = im.size; m = int(min(w, h) * .2)
    a = np.array(im.crop((m, m, w - m, h - m))).astype(int)
    bg = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), 0)[:3]
    near = (np.abs(a[..., :3] - bg).sum(-1) < 70) | (a[..., 3] < 40)
    lab, _ = nd.label(near); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    a[np.isin(lab, list(edge)), 3] = 0
    out = Image.fromarray(a.astype(np.uint8), "RGBA"); return out.crop(out.getbbox())


def main():
    sheet = Image.open(os.path.join(ART, "menu_ui.webp")).convert("RGBA")
    P = {}
    fr, gt, gb = frame(sheet)
    P["frame"], P["gem_t"], P["gem_b"] = half(fr), half(gt), half(gb)
    for k, box in BTN.items(): P[k] = half(biggest(sheet.crop(box)))
    for k, box in ICONS.items(): P[k] = half(bare(biggest(sheet.crop(box))))
    for k, box in PARTS.items(): P[k] = half(biggest(sheet.crop(box)))
    logo = Image.open(os.path.join(ART, "menu_logo.webp")).convert("RGBA"); logo = logo.crop(logo.getbbox())
    P["logo"] = logo.resize((760, round(logo.height * 760 / logo.width)), Image.LANCZOS)
    parts = []
    for k, im in P.items():
        parts.append(' "%s": "%s"' % (k, enc(im))); print("  ", k, im.size)
    for k, name, size in (("bg_tall", "menu_bg_tall.webp", (470, 836)), ("bg_wide", "menu_bg_wide.webp", (836, 470))):
        im = Image.open(os.path.join(ART, name)).convert("RGB").resize(size, Image.LANCZOS)
        parts.append(' "%s": "%s"' % (k, enc(im, q=82))); print("  ", k, size)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_menu.py из games/pixelia/art/menu_*.webp, руками не править */\n"
                "const MNA = {\n" + ",\n".join(parts) + "\n};\nconst MNA_SLICE = %d;\n" % (S // 2))
    print("OK", round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()
