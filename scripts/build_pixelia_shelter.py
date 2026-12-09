"""Спрайты «Убежища» из листов ChatGPT (games/pixelia/art/shelter_src/sNN.png, с прозрачностью) -> src/shelterassets.js.

Листы — пиксель-арт, увеличенный в ~4-5 раз и сглаженный; сжимаем обратно до сетки игры:
  комнаты — непрозрачные, ровно 112x56 (4 точки на клетку, комната 28x14 клеток, слой #shl);
  остальное — с жёсткой альфой (pixelize), под размер слоя людей и огней (2 точки на клетку).
Координаты — рамки картинок на листах (нашлись разметкой связных областей по альфе).
Запуск: python scripts/build_pixelia_shelter.py, потом python scripts/build_pixelia.py
"""
import base64, io, os
import numpy as np
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "games", "pixelia", "art", "shelter_src")
OUT = os.path.join(ROOT, "games", "pixelia", "src", "shelterassets.js")


def sheet(n):
    return Image.open(os.path.join(SRC, "s%02d.png" % n)).convert("RGBA")


def enhance(im, c=1.12, s=1.15):
    a = im.getchannel("A"); im = ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(s)).enhance(c).convert("RGBA"); im.putalpha(a); return im


def room(n, box, inset, w=112, h=56):
    """интерьер без бетонной рамки (пол и свод в игре — клетки мира)"""
    x0, y0, x1, y1 = box; W, H = x1 - x0, y1 - y0; l, t, r, b = inset
    im = sheet(n).crop((x0 + round(W * l), y0 + round(H * t), x1 - round(W * r), y1 - round(H * b)))
    bg = Image.new("RGBA", im.size, (60, 54, 62, 255)); bg.alpha_composite(im)
    return enhance(bg.resize((w, h), Image.BOX), 1.1, 1.12)


def sprite(n, box, h=None, w=None, thr=110):
    """картинка с прозрачностью: по высоте h (или ширине w) в точках слоя, жёсткая альфа"""
    im = sheet(n).crop(box); a = np.array(im); al = a[:, :, 3] > 40
    ys, xs = np.where(al); im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    if h: W, H = max(1, round(im.width * h / im.height)), h
    else: W, H = w, max(1, round(im.height * w / im.width))
    r = np.array(im.convert("RGBa").resize((W, H), Image.BOX).convert("RGBA"))
    r[:, :, 3] = np.where(r[:, :, 3] >= thr, 255, 0); r[r[:, :, 3] == 0] = 0
    return enhance(Image.fromarray(r, "RGBA"))


def tile(n, box, size):
    im = sheet(n).crop(box).convert("RGB").resize((size, size), Image.BOX)
    return enhance(im.convert("RGBA"), 1.05, 1.0)


RI = (.033, .063, .033, .067)          # рамка комнат листов s00/s12
RIb = (.055, .1, .055, .075)           # рамка комнат с камнем (s01)
ROOMS = ["dorm", "power", "water", "food", "shop", "med"]
B00 = [(13, 202, 497, 453), (526, 202, 1010, 453), (1040, 202, 1524, 453), (13, 592, 497, 844), (526, 592, 1011, 844), (1040, 592, 1524, 845)]
B12 = [(14, 202, 498, 457), (527, 202, 1010, 457), (1039, 202, 1523, 457), (14, 591, 498, 846), (527, 591, 1010, 846), (1039, 591, 1523, 846)]

A = {}
for k, b in zip(ROOMS, B00): A["r1_" + k] = room(0, b, RI)
for k, b in zip(ROOMS, B12): A["r2_" + k] = room(12, b, RI)
A["r1_store"] = room(1, (19, 135, 496, 436), RIb)
A["r_dug"] = room(1, (527, 135, 1005, 436), RIb)
A["r_ruin"] = room(1, (1038, 135, 1517, 436), RIb)
A["hatch"] = sprite(1, (524, 713, 1012, 908), w=20)
# небо: самолёты, ракета, бомбы, трассер, сбитый (лист s17 — с прозрачностью)
A["bomber"] = sprite(17, (62, 150, 454, 338), w=44)
A["scout"] = sprite(17, (594, 186, 937, 337), w=34)
A["rocket"] = sprite(17, (1095, 216, 1460, 318), w=22)
A["bomb"] = sprite(17, (79, 738, 179, 796), w=8)
A["bomb2"] = sprite(17, (206, 738, 306, 796), w=8)
A["shell"] = sprite(17, (332, 744, 446, 791), w=8)
A["downed"] = sprite(17, (1084, 609, 1469, 856), w=46)
# взрыв: 6 кадров (вспышка, шар, большой, огонь с дымом, дым, рассеялся)
for i, b in enumerate([(213, 206, 301, 302), (646, 147, 875, 368), (1046, 39, 1513, 463), (51, 572, 463, 959), (599, 611, 939, 940), (1144, 635, 1423, 919)]):
    A["boom%d" % i] = sprite(4, b, w=[6, 14, 26, 26, 24, 22][i])
# зенитка: основание и стволы отдельно (стволы поворачиваются), сломанная
A["gun_base"] = sprite(11, (72, 281, 435, 483), w=14)
A["gun_barrel"] = sprite(11, (554, 234, 938, 416), w=14)
# враги и гости: высота ~ рост человечка (12 клеток = 24 точки), громила выше
A["mut_ghoul"] = sprite(7, (97, 62, 385, 479), h=24)
A["mut_brute"] = sprite(7, (555, 30, 909, 479), h=28)
A["mut_stalker"] = sprite(7, (1065, 41, 1442, 479), h=26)
A["bot_wild"] = sprite(7, (94, 551, 358, 990), h=24)
A["bot_ally"] = sprite(7, (509, 552, 786, 990), h=22)
A["trader"] = sprite(7, (924, 589, 1450, 990), h=24)
# пустошь: руины, вышки, хлам, машина, сухое дерево и знак
A["s_tower_broken"] = sprite(8, (145, 57, 378, 510), h=60)
A["s_tower"] = sprite(8, (672, 14, 875, 510), h=66)
A["s_ruin"] = sprite(8, (1048, 127, 1516, 510), h=48)
A["s_junk1"] = sprite(8, (25, 633, 277, 778), h=12)
A["s_car"] = sprite(8, (547, 764, 986, 977), h=16)
A["s_tree"] = sprite(8, (1062, 582, 1340, 977), h=40)
A["s_sign"] = sprite(8, (1340, 776, 1477, 977), h=14)
# аномалии, находки, тайник
A["an_vortex"] = sprite(5, (30, 85, 465, 470), h=30)
A["an_heat"] = sprite(5, (552, 85, 981, 481), h=30)
A["an_spark"] = sprite(5, (1068, 182, 1499, 477), h=24)
for i, b in enumerate([(32, 738, 118, 844), (150, 708, 200, 861), (225, 730, 352, 850), (352, 730, 477, 850)]): A["art%d" % i] = sprite(5, b, h=7)
A["cache"] = sprite(5, (546, 725, 987, 914), h=10)
A["loot_bat"] = sprite(2, (77, 406, 328, 680), h=9)
A["loot_plate"] = sprite(2, (1183, 773, 1479, 989), h=8)
A["cache_open"] = sprite(13, (1170, 436, 1506, 626), h=9)


def icon(n, box, size=32):
    """значок интерфейса: мягкая альфа, по центру квадрата (в игре — класс smooth, рисуется сглаженно)"""
    im = sheet(n).crop(box); a = np.array(im)[:, :, 3] > 40; ys, xs = np.where(a)
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)); k = (size - 2) / max(im.width, im.height)
    r = im.convert("RGBa").resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).convert("RGBA")
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0)); out.alpha_composite(r, ((size - r.width) // 2, (size - r.height) // 2)); return enhance(out, 1.05, 1.1)


# значки: комнаты, запасы, материалы кисти, зенитка, снаряжение
for k, b in [("dorm", (39, 67, 343, 334)), ("power", (416, 15, 733, 334)), ("water", (823, 41, 1120, 334)), ("food", (1229, 34, 1479, 334)), ("shop", (28, 400, 363, 662)), ("med", (444, 407, 710, 652)), ("store", (799, 405, 1110, 667))]:
    A["i_" + k] = icon(13, b)
for k, b in [("r_power", (77, 406, 328, 680)), ("r_water", (409, 403, 736, 683)), ("r_food", (804, 399, 1084, 680)), ("r_parts", (1180, 391, 1471, 689)), ("m_earth", (42, 770, 362, 999)), ("m_wood", (419, 772, 752, 1000)), ("m_stone", (813, 773, 1102, 995)), ("m_metal", (1183, 773, 1479, 989)), ("flak", (1181, 42, 1504, 336))]:
    A["i_" + k] = icon(2, b)
A["i_m_armor"] = icon(13, (1170, 436, 1506, 626))
for i, b in enumerate([(65, 129, 316, 427), (455, 90, 680, 455), (781, 138, 1123, 435), (1163, 211, 1517, 354)]): A["i_gw%d" % i] = icon(18, b)
for i, b in enumerate([(26, 606, 352, 938), (394, 593, 757, 919), (826, 600, 1102, 923), (1223, 545, 1466, 974)]): A["i_ga%d" % i] = icon(18, b)

with open(OUT, "w", encoding="utf-8") as f:
    f.write("/* спрайты «Убежища» (scripts/build_pixelia_shelter.py из art/shelter_src) */\nconst SHA = {\n")
    for k, im in A.items():
        b = io.BytesIO()
        if k.startswith(("r1_", "r2_", "r_", "i_")):   # интерьеры и значки — WebP с потерями: на глаз то же, втрое легче (игра упирается в предел 6 МБ базы)
            im.save(b, "WEBP", quality=80 if k[0] == "r" else 88, alpha_quality=100, method=6); t = "webp"
        else:
            im.save(b, "PNG", optimize=True); t = "png"   # мелкие спрайты — без потерь (сборка сама переведёт в WebP)
        f.write('  %s: "data:image/%s;base64,%s",\n' % (k, t, base64.b64encode(b.getvalue()).decode()))
    f.write("};\n")
print("OK", OUT, len(A), "sprites", os.path.getsize(OUT) // 1024, "KB")
# превью для проверки глазами
pv = Image.new("RGBA", (900, 700), (120, 110, 130, 255)); x = y = 4; rh = 0
for k, im in A.items():
    s = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    if x + s.width > 896: x = 4; y += rh + 4; rh = 0
    pv.alpha_composite(s, (x, y)); x += s.width + 4; rh = max(rh, s.height)
pv.save(os.path.join(os.environ.get("PREVIEW_DIR", SRC), "_preview.png"))
