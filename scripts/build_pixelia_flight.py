"""Режет летательные аппараты, пришельцев, существ и открытки для полётов Пикселии и пишет
games/pixelia/src/flightassets.js (FLA = {деталь: dataURI}).

Листы (чёрный фон без прозрачности — фон срезается заливкой от краёв, keyed) лежат в games/pixelia/art:
  airships.webp  — махолёт, дирижабль, звездолёт; площадки, козлы, ящики, ветроуказатель, пропеллер, открытки;
  aliens.webp    — пришельцы (зелёный — с кадрами ходьбы, сна, взмаха рукой), летающие тарелки;
  creatures.webp — зверьки, яйца, кристаллы, гриб, кости, небесный кит, открытки.

Корабли сжимаются до ширины в точках слоя людей (1 клетка мира = 2 точки), остальное — до своей пиксельной сетки.
У махолёта и дирижабля пропеллер вырезан отдельно (крутится в коде), у звездолёта стёрто пламя сопла (рисуется кодом).
Запуск: python scripts/build_pixelia_flight.py   Потом: python scripts/build_pixelia.py
С UIA_DEBUG=<папка> рядом пишется flight_sheet.png для проверки.
"""
import base64, io, os, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_pixelia_ui import pixelize, tight, up  # noqa: E402
from build_pixelia_houses import keyed, b64  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "games", "pixelia", "art")
OUT = os.path.join(ROOT, "games", "pixelia", "src", "flightassets.js")
DEBUG = os.environ.get("UIA_DEBUG")
AS, AL, CR = "airships.webp", "aliens.webp", "creatures.webp"

# имя: (лист, рамка, сжатие) — сжатие: число (во сколько раз), ("fit", ширина) или ("fith", высота)
PARTS = {
    # корабли (стёртые области — ниже, ERASE)
    "ship_plane": (AS, (6, 10, 530, 334), ("fit", 104)),
    "ship_air": (AS, (538, 2, 1037, 345), ("fit", 106)),
    "ship_star": (AS, (1050, 9, 1439, 328), ("fit", 88)),
    "prop4": (AS, (892, 426, 964, 495), ("fit", 19)),
    # площадка, козлы, стройматериалы, ветроуказатель
    "pad_wood": (AS, (8, 838, 136, 889), 4.4),
    "pad_stone": (AS, (142, 837, 264, 888), 4.4),
    "pad_grate": (AS, (271, 837, 400, 892), 4.4),
    "pad_star": (AS, (406, 842, 533, 891), 4.4),
    "trestle": (AS, (741, 836, 849, 887), 4.4),
    "trestle_m": (AS, (859, 836, 963, 885), 4.4),
    "crate": (AS, (510, 654, 571, 706), 4.4),
    "chest": (AS, (575, 656, 628, 707), 4.4),
    "barrel": (AS, (633, 653, 676, 704), 4.4),
    "rope": (AS, (683, 665, 726, 707), 4.4),
    "sack": (AS, (738, 649, 777, 707), 4.4),
    "windsock": (AS, (740, 718, 804, 772), 4.0),
    "tank": (AS, (978, 579, 1032, 645), 4.4),
    "sparkles": (AS, (986, 784, 1046, 826), 4.4),
    # пришелец с анимацией (зелёный): ростом с человечка
    "al_idle": (AL, (27, 460, 72, 549), 3.3),
    "al_w1": (AL, (97, 461, 137, 548), 3.3),
    "al_w2": (AL, (158, 461, 202, 548), 3.3),
    "al_w3": (AL, (229, 462, 268, 548), 3.3),
    "al_w4": (AL, (299, 462, 335, 548), 3.3),
    "al_wave": (AL, (760, 470, 811, 551), 3.3),
    "al_cheer": (AL, (902, 480, 954, 553), 3.3),
    "al_sit": (AL, (977, 479, 1024, 549), 3.3),
    "al_sleep": (AL, (1049, 509, 1137, 540), 3.3),
    "al_love": (AL, (1250, 470, 1285, 550), 3.3),
    "al_scared": (AL, (1158, 488, 1203, 547), 3.3),
    # другие пришельцы (без кадров — шагают вприпрыжку)
    "al_purple": (AL, (210, 10, 270, 155), ("fith", 28)),
    "al_grey": (AL, (716, 22, 776, 153), ("fith", 27)),
    "al_astro": (AL, (794, 9, 865, 153), ("fith", 29)),
    "al_sci": (AL, (882, 20, 942, 154), ("fith", 28)),
    "al_wizard": (AL, (1367, 9, 1440, 154), ("fith", 29)),
    "al_pink": (AL, (464, 11, 530, 153), ("fith", 28)),
    # летающие тарелки
    "ufo": (AL, (387, 1002, 475, 1066), ("fit", 46)),
    "ufo2": (AL, (19, 1011, 97, 1065), ("fit", 40)),
    # зверьки
    "pet_bunny": (CR, (147, 588, 194, 645), 4.2),
    "pet_cat": (CR, (385, 590, 437, 647), 4.2),
    "pet_dragon": (CR, (827, 387, 931, 462), 4.6),
    "pet_dragon2": (CR, (938, 385, 1023, 462), 4.6),
    "pet_fox": (CR, (1367, 382, 1440, 460), 4.6),
    "pet_axo": (CR, (704, 387, 814, 462), 4.8),
    "pet_sheep": (CR, (645, 400, 690, 460), 4.2),
    "pet_bot": (CR, (173, 737, 227, 807), 4.4),
    # находки
    "egg": (CR, (659, 660, 738, 732), 4.4),
    "egg2": (CR, (353, 664, 416, 729), 4.4),
    "crystal": (CR, (825, 737, 890, 812), 4.0),
    "mushroom": (CR, (669, 735, 762, 812), 3.2),
    "fossil": (CR, (1358, 734, 1440, 807), 4.0),
    "rock_glow": (CR, (1095, 734, 1170, 807), 4.0),
    # небесный кит (картина целиком: кит, китята, островки)
    "whale": (CR, (1091, 7, 1446, 259), ("fit", 170)),
}
# что стереть на листе до вырезания (в координатах листа): пропеллер махолёта и дирижабля, пламя звездолёта
ERASE = {
    "ship_plane": [(6, 150, 52, 334)],
    "ship_air": [(968, 118, 1037, 250)],
    "ship_star": [(1404, 160, 1439, 262)],
}
# отдельные детали, вырезанные из корабля (крутятся в коде)
SUB = {
    "prop_plane": ("ship_plane", (6, 150, 52, 334)),
}
CARDS = {
    "card_valley": (AS, (12, 897, 255, 1078)),
    "card_peaks": (AS, (255, 897, 494, 1078)),
    "card_sakura": (AS, (494, 897, 733, 1078)),
    "card_moon": (AS, (731, 897, 969, 1078)),
    "card_jungle": (AS, (965, 897, 1205, 1078)),
    "card_snowplanet": (AS, (1199, 897, 1440, 1078)),
    "card_forest": (CR, (5, 816, 246, 1080)),
    "card_crystal": (CR, (245, 816, 484, 1080)),
    "card_galaxy": (CR, (483, 816, 722, 1080)),
    "card_bunnies": (CR, (723, 816, 959, 1080)),
    "card_mushroom": (CR, (960, 816, 1200, 1080)),
    "card_ice": (CR, (1201, 816, 1444, 1080)),
}


def erased(sheet, boxes):
    a = np.array(sheet)
    for x0, y0, x1, y1 in boxes: a[y0:y1, x0:x1, 3] = 0
    return Image.fromarray(a, "RGBA")


def biggest(im):
    """Оставить самый большой кусок (соседние детали листа, попавшие в рамку, убираются)."""
    import scipy.ndimage as nd
    a = np.array(im); m = a[:, :, 3] > 0
    lab, n = nd.label(m)
    if n > 1:
        sizes = nd.sum(m, lab, range(1, n + 1)); keep = sizes >= sizes.max() * .08
        a[:, :, 3] = np.where(np.isin(lab, 1 + np.nonzero(keep)[0]), a[:, :, 3], 0)
    return Image.fromarray(a, "RGBA")


def main():
    sheets = {}
    out = {}

    def sheet(n):
        if n not in sheets: sheets[n] = keyed(os.path.join(ART, n))
        return sheets[n]
    factors = {}
    for name, (sh, box, k) in PARTS.items():
        src = sheet(sh)
        if name in ERASE: src = erased(src, ERASE[name])
        c = biggest(tight(src.crop(box))) if not name.startswith("ship_") and name != "whale" else tight(src.crop(box))
        if isinstance(k, tuple):
            k = c.width / k[1] if k[0] == "fit" else c.height / k[1]
        factors[name] = (k, box)
        out[name] = tight(pixelize(c, k))
    for name, (ship, box) in SUB.items():
        k, sbox = factors[ship]
        c = tight(sheet(PARTS[ship][0]).crop(box))
        out[name] = tight(pixelize(c, k))
        # где деталь стоит на корабле (в точках корабля): левый верх
        bb = sheet(PARTS[ship][0]).crop(box).getchannel("A").getbbox()
        full = sheet(PARTS[ship][0]).crop(sbox)
        fb = full.getchannel("A").getbbox()
        print(name, "at", round((box[0] + bb[0] - sbox[0] - fb[0]) / k, 1), round((box[1] + bb[1] - sbox[1] - fb[1]) / k, 1))
    for name, (sh, box) in CARDS.items():
        c = Image.open(os.path.join(ART, sh)).convert("RGB").crop(box)
        a = np.asarray(c); dark = a.max(2) < 26
        import scipy.ndimage as nd
        lab, _ = nd.label(dark)
        edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])); edge = edge[edge > 0]
        al = np.where(np.isin(lab, edge), 0, 255).astype(np.uint8)
        out[name] = tight(pixelize(Image.fromarray(np.dstack([a, al]), "RGBA"), 3.0))
    if DEBUG:
        cell = 130; cols = 9; rows = (len(out) + cols - 1) // cols
        sh = Image.new("RGBA", (cols * cell, rows * cell), (40, 30, 44, 255))
        for i, (n, v) in enumerate(out.items()):
            t = up(v, 2) if max(v.size) <= 60 else v
            sh.alpha_composite(t.crop((0, 0, min(t.width, cell - 4), min(t.height, cell - 4))), ((i % cols) * cell + 2, (i // cols) * cell + 2))
        sh.save(os.path.join(DEBUG, "flight_sheet.png"))
        for n in ("ship_plane", "ship_air", "ship_star", "whale"): up(out[n], 3).save(os.path.join(DEBUG, n + ".png"))
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_flight.py из games/pixelia/art/{airships,aliens,creatures}.webp, руками не править */\nconst FLA = {\n")
        f.write(",\n".join(' "%s": "%s"' % (k, b64(v)) for k, v in out.items()))
        f.write("\n};\n")
    print("OK", len(out), "parts", round(os.path.getsize(OUT) / 1024), "KB")
    for k, v in out.items(): print(k, v.size)


if __name__ == "__main__":
    main()
