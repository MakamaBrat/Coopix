"""Нарезает постеры и иконки для Guitar Tabs из листов в games/guitartabs/art/ и пишет src/js/img.js (GT.IMG: data:-ссылки WebP).

Листы (присланы владельцем 29.11, лежали в Загрузках):
  sheet1.png — «Кинематографичная коллекция музыкальных постеров», 1536×1024
  sheet2.png — «Закатная галерея музыкальных иконок», 1536×1024
Координаты плиток найдены по тёмному фону листа; с каждой плитки срезается кромка (скругления углов),
потом вырезается центр нужной пропорции. Запуск: python scripts/build_guitartabs_art.py, затем build_guitartabs.py.
"""
import base64, io, json, os, re
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "games", "guitartabs", "art")
OUT = os.path.join(ROOT, "games", "guitartabs", "src", "js", "img.js")

# плитки: имя -> (лист, x0, y0, x1, y1) — границы плитки на листе (включительно)
T = {}
for n, (x0, x1) in zip(["guitar", "electric", "vinyl", "phones", "concert", "statue"], [(11, 300), (313, 577), (590, 817), (829, 1061), (1073, 1306), (1318, 1525)]):
    T["a_" + n] = (1, x0, 9, x1, 327)
for n, (x0, x1) in zip(["synth", "sunset", "notes", "drums", "cassette", "neon"], [(10, 250), (260, 521), (530, 765), (775, 1036), (1046, 1283), (1294, 1525)]):
    T["a_" + n] = (1, x0, 339, x1, 591)
for n, (x0, x1) in zip(["mountains", "palms", "rain", "disco", "aurora", "sea", "sakura", "stars"], [(10, 203), (212, 398), (408, 580), (591, 765), (775, 951), (961, 1136), (1147, 1326), (1337, 1524)]):
    T["a_" + n] = (1, x0, 604, x1, 730)
for n, x0 in zip(["guitar", "vinyl", "concert", "phones", "drums"], [17, 326, 626, 928, 1231]):
    T["b_" + n] = (2, x0, 17, x0 + 286, 329)
for n, x0 in zip(["guitarist", "mic", "wave", "notes", "records"], [17, 326, 626, 928, 1231]):
    T["b_" + n] = (2, x0, 346, x0 + 286, 675)
for n, x0 in zip(["head", "strat", "piano", "vinyl", "phones", "mic", "drum", "mixer", "note", "wave"], [18, 173, 326, 475, 626, 777, 928, 1080, 1231, 1382]):
    T["i_" + n] = (2, x0, 701, x0 + 134, 844)

# Что нужно приложению. Правило качества: картинку НИКОГДА не растягиваем — берём родные пиксели листа
# (плитка постера ≈ 270×300, плитка-иконка ≈ 120), при необходимости только уменьшаем. Мелкие пейзажи
# 3-го ряда листа 1 (≈190×125) в обложки не годятся — на экране они мылятся, поэтому не используются.
# имя -> (плитка, пропорция ш/в или None = вся плитка, предел ширины или None, срез кромки, якорь по высоте 0..1)
NEED = {}
COVERS = {
    "mountain-king": "b_drums", "korobeiniki": "a_cassette", "rising-sun": "a_neon", "greensleeves": "b_notes", "ode-to-joy": "a_statue",
    "fur-elise": "a_synth", "minuet-g": "a_notes", "blues-e": "a_electric", "waltz-am": "a_vinyl", "love-song": "b_records",
    "golden-brown": "b_guitar", "where-is-my-mind": "a_neon@0.25", "ruins": "a_statue", "amazing-grace": "b_phones", "oh-susanna": "a_guitar", "scarborough-fair": "a_phones",
    "red-river-valley": "b_guitarist", "auld-lang-syne": "b_concert", "silent-night": "b_wave", "danny-boy": "a_concert",
    "nothing-else-matters": "a_electric", "me-gustas-tu": "a_sunset", "je-te-laisserai": "b_wave", "coraline": "a_synth",
    "paint-it-black": "a_vinyl", "my-little-pony": "a_cassette", "looking-out-for-you": "a_guitar",
    "drunken-sailor": "a_drums", "ochi-chornye": "b_vinyl", "oi-to-ne-vecher": "b_mic", "chorny-voron": "a_neon@0", "vecherny-zvon": "a_sunset",
}
# каталог урезан списком SHOWN в songs.js — обложки скрытых песен в сборку не кладём (файл приложения у предела 1,5 МБ);
# уберут список — обложки вернутся сами при следующей сборке
_songs = open(os.path.join(ROOT, "games", "guitartabs", "src", "js", "songs.js"), encoding="utf-8").read()
_m = re.search(r"const SHOWN = \[([^\]]*)\]", _songs)
if _m:
    _shown = set(re.findall(r'"([^"]+)"', _m.group(1)))
    COVERS = {k: v for k, v in COVERS.items() if k in _shown}
for v in set(COVERS.values()):
    tile, _, anc = v.partition("@")
    NEED["c:" + v] = (tile, 1.0, 256, 10, float(anc) if anc else 0.5)   # квадрат по короткой стороне плитки
# подборки (карточки ~150×196) и баннеры
COLS = {"acoustic": "b_guitar", "paper": "b_notes", "crowd": "b_concert", "balalaika": "b_mic", "amp": "a_electric", "staff": "a_statue", "pick": "b_phones"}
for tile in set(COLS.values()):
    NEED["p:" + tile] = (tile, 0.62, 110, 10, 0.5)   # без оригинала постер идёт только размытым фоном — хватает малого размера
# Большие места (баннер, фон Premium) — ТОЛЬКО из оригиналов art/hq (см. hq() ниже): лист даёт ~270 px, на экране это пиксели.
# Если оригинала нет, берётся плитка листа, а приложение показывает её в «узком» режиме (родной размер + размытая подложка).
BIG = {"hero": ("a_electric", 1.6, 1200, 0.42), "prem": ("b_guitar", 1.35, 960, 0.38)}
for tile in ("i_phones", "i_note", "i_head"):
    NEED["e:" + tile] = (tile, 1.0, None, 6, 0.5)   # картинки пустых экранов (избранное, мои песни, плеер)


# Оригиналы в хорошем качестве: art/hq/<плитка>.png заменяет плитку листа (та же картинка, но ~1000 px).
# У присланных постеров тёмная рамка со скруглёнными углами — срезаем HQ_INSET точек с каждой стороны.
HQ_INSET = 56   # рамка присланных постеров 7–24 px + скругление углов
HQ_MAX = {"c": 384, "p": 360}   # из большого оригинала берём с запасом под плотные экраны, но не огромные


def hq(tile):
    f = os.path.join(ART, "hq", tile + ".png")
    return f if os.path.exists(f) else None


for key, (tile, aspect, maxw, anchor) in BIG.items():
    NEED[key] = (tile, aspect, maxw, 8, anchor) if hq(tile) else ({"hero": "b_guitarist", "prem": "a_concert"}[key], None, None, 8, 0.5)


def crop(tile, aspect, maxw, inset, anchor):
    f = hq(tile)
    if f:
        src = Image.open(f).convert("RGB")
        src = src.crop((HQ_INSET, HQ_INSET, src.width - HQ_INSET, src.height - HQ_INSET))
    else:
        sh, x0, y0, x1, y1 = T[tile]
        src = SHEETS[sh].crop((x0 + inset, y0 + inset, x1 + 1 - inset, y1 + 1 - inset))
    sw, shh = src.size
    if aspect:   # наибольший прямоугольник нужной пропорции, без масштабирования
        w, h = (round(shh * aspect), shh) if sw / shh > aspect else (sw, round(sw / aspect))
        l, t = (sw - w) // 2, round((shh - h) * anchor)
        src = src.crop((l, t, l + w, t + h))
    if maxw and src.width > maxw:   # только уменьшение
        src = src.resize((maxw, round(src.height * maxw / src.width)), Image.LANCZOS)
    return src


def uri(im, q=78):
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=q, method=6)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()


SHEETS = {1: Image.open(os.path.join(ART, "sheet1.png")).convert("RGB"), 2: Image.open(os.path.join(ART, "sheet2.png")).convert("RGB")}
img, sizes = {}, {}
for key, (tile, aspect, maxw, inset, anchor) in sorted(NEED.items()):
    if hq(tile) and key not in BIG:
        maxw = HQ_MAX.get(key.split(":")[0], 560)
    im = crop(tile, aspect, maxw, inset, anchor)
    im = ImageEnhance.Contrast(im).enhance(1.04).filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    img[key] = uri(im, 72 if key in BIG else 80)
    sizes[key] = im.size

# глянцевые плитки-иконки (лист 1, 4-й ряд): центр плитки по найденным границам, квадрат по короткой стороне
GLOSSY = [("guitar", 13, 126), ("piano", 142, 247), ("drums", 261, 365), ("mic", 380, 476), ("phones", 491, 587), ("disc", 601, 704), ("wave", 719, 813),
          ("note", 827, 927), ("clef", 941, 1037), ("mixer", 1053, 1147), ("eq", 1162, 1247), ("radio", 1260, 1337), ("speaker", 1349, 1429), ("star", 1441, 1522)]
for name, x0, x1 in GLOSSY:
    cx, cy, side = (x0 + x1) / 2, 802.5, min(x1 - x0, 99) - 6
    t = SHEETS[1].crop((round(cx - side / 2), round(cy - side / 2), round(cx + side / 2), round(cy + side / 2)))
    img["g:" + name] = uri(ImageEnhance.Contrast(t).enhance(1.05), 82)

# подсказки первого запуска (art/onb1–3.png, ChatGPT по нашему описанию, 04.12): 1 — рука прижимает струны (как читать таб),
# 2 — рука скользит по грифу (смена позиции), 3 — гитара, метроном, наушники (медленно и по кругу). Сверху у картинок
# тёмное место под текст. 600×800 и сжатие посильнее: тёмные картинки так почти не теряют, а файл приложения у предела 1,5 МБ
for i in (1, 2, 3):
    p = os.path.join(ART, "onb%d.png" % i)
    if os.path.exists(p):
        im = Image.open(p).convert("RGB")
        img["o:%d" % i] = uri(im.resize((600, round(im.height * 600 / im.width)), Image.LANCZOS), 55)

# значки интерфейса — векторные, из art/ui_icons.svg (атлас владельца, 29.11): сетка 24×24, обводка 1.65,
# заливка/обводка «url(#amber)» — фирменный янтарный градиент. В приложении: GT.UIC[имя] = внутренности <svg viewBox="0 0 24 24">
UI = ["play", "pause", "next", "repeat", "shuffle", "heart", "star", "bookmark", "download", "cloud", "bars", "playlist", "disc", "guitar", "piano", "drums", "mic"]
svg = open(os.path.join(ART, "ui_icons.svg"), encoding="utf-8").read()
glyphs = re.findall(r'<g transform="translate\(15 15\) scale\(1\.416667\)"[^>]*>(.*?)</g></g>', svg)
assert len(glyphs) == len(UI), len(glyphs)
UIC = dict(zip(UI, glyphs))

js = ("/* Генерируется scripts/build_guitartabs_art.py из games/guitartabs/art/sheet*.png — не править руками. */\n"
      "window.GT.IMG = " + json.dumps(img, separators=(",", ":")) + ";\n"
      "window.GT.IMG_MAP = " + json.dumps({"cover": COVERS, "col": COLS}, separators=(",", ":")) + ";\n"
      "window.GT.IMG_HQ = " + json.dumps(sorted(k for k, v in NEED.items() if hq(v[0]))) + ";\n"
      "window.GT.UIC = " + json.dumps(UIC, separators=(",", ":"), ensure_ascii=False) + ";\n")
with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    f.write(js)
print("OK", OUT, len(img), "картинок,", round(len(js) / 1024), "KB")
for k in sorted(sizes):
    print("  ", k, "%dx%d" % sizes[k])
