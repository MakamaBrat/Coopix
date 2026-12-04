"""Готовит фото руки для Guitar Tabs и пишет games/guitartabs/src/js/hand.js (GT.HAND: WebP data: с прозрачностью).

Снимки от владельца (ChatGPT по нашему описанию, 03.12), 1536×1024, вид глазами гитариста сверху на левую руку:
  art/hand_pos.png   — исходник: постановка «палец на лад» (по нему совмещаются все кадры, с него берётся кисть);
  art/hand_barre.png — указательный лежит баррэ поперёк грифа (своя кисть и указательный);
  art/hand_s1.png … hand_s6.png — правки исходника: все четыре пальца жмут струну N (есть не все — берутся какие есть).
Гриф на снимках — зелёная полоса-хромакей, фон синий (и синие линии-струны на подложке): всё это вырезается.
Подложки для ChatGPT (исходник с нарисованными струнами) — art/guide_pos.png, art/guide_barre.png.

Как собирается рука: каждый кадр совмещается с исходником по кисти (сдвиг на несколько точек). Общая кисть — из исходника
(выше линии yc, где пальцы расходятся, плюс большой палец под грифом); каждый палец — вертикальная полоса своего кадра
между просветами, с растушёвкой по краям, чтобы стыков не было видно.
Приложение кладёт общую кисть, а каждый палец берёт из кадра той струны, которую он жмёт (свободный — из кадра 1-й
струны, чуть приподнятым), и подгоняет кончик точно на струну и лад лёгким растяжением от основания.
Запуск: python scripts/build_guitartabs_hand.py, затем build_guitartabs.py.
"""
import base64, io, json, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "games", "guitartabs", "art")
OUT = os.path.join(ROOT, "games", "guitartabs", "src", "js", "hand.js")
SCALE = 0.64   # гриф на снимке ≈300 px → ≈190 px: на телефоне гриф с рукой занимает ≈200 точек при плотности 3x (крупнее не видно, а файл приложения у предела 1,5 МБ)
QUALITY = 58


def runs(v):
    out, s = [], None
    for i, x in enumerate(list(v) + [False]):
        if x and s is None:
            s = i
        elif not x and s is not None:
            out.append((s, i - 1))
            s = None
    return out


def load(name):
    return np.asarray(Image.open(os.path.join(ART, name)).convert("RGB")).astype(np.float32)


def skin_of(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (r > g) & (r > b) & (r > 60)


def register(base_skin, a):
    """Сдвиг (dx, dy), при котором кисть кадра лучше всего ложится на кисть исходника (по коже выше пальцев)."""
    s = skin_of(a)
    top = base_skin[:300].astype(np.float32)
    def score(dx, dy):
        m = np.roll(np.roll(s, dy, 0), dx, 1)[:300].astype(np.float32)
        return (top * m).sum() / np.sqrt(top.sum() * m.sum() + 1e-6)
    _, bx, by = max((score(dx, dy), dx, dy) for dy in range(-40, 41, 4) for dx in range(-50, 51, 4))
    sc, dx, dy = max((score(dx, dy), dx, dy) for dy in range(by - 3, by + 4) for dx in range(bx - 3, bx + 4))
    return dx, dy, sc


def shift(a, dx, dy):
    out = np.empty_like(a)
    out[...] = (0, 0, 255)   # то, что «въехало» из-за края, — синий фон (вырежется)
    h, w = a.shape[:2]
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    out[yd, xd] = a[ys, xs]
    return out


def keyed(a):
    """Прозрачность: насколько зелёный или синий перевешивает красный (у кожи красный главный); кайма — в цвет кожи."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = np.maximum(g, b) - r
    alpha = np.clip(1 - (spill - 20) / (160 - 20), 0, 1)
    g2 = np.minimum(g, (r + b) / 2)
    b2 = np.minimum(b, g2)
    return np.dstack([r, g2, b2, alpha * 255]).clip(0, 255).astype(np.uint8)


def main():
    base = load("hand_pos.png")
    bskin = skin_of(base)
    r, g, b = base[..., 0], base[..., 1], base[..., 2]
    green = (g > 180) & (r < 80) & (b < 80)
    ys = np.where(green[:, 12])[0]
    n0, n1 = int(ys.min()), int(ys.max())
    strings = [n0 + (6 + 20 * k) * (n1 - n0) / 112 for k in range(6)]   # струны так же, как на нарисованном грифе

    # кадры, совмещённые с исходником
    frames = {"pos": base}
    # кадры: hand_barre (кисть и указательный баррэ), hand_s* (без баррэ: все пальцы жмут одну струну), hand_b* (баррэ:
    # средний, безымянный и мизинец жмут одну струну), hand_free / hand_bfree (пальцы приподняты). Номер в имени — лишь
    # подсказка: приложение само берёт для пальца кадр, где его кончик ближе всего к нужной струне.
    names = sorted(f[5:-4] for f in os.listdir(ART) if f.startswith("hand_") and f.endswith(".png") and f not in ("hand_pos.png", "hand_barre.png"))
    for name, file in [("barre", "hand_barre.png")] + [(n, "hand_%s.png" % n) for n in names]:
        if os.path.exists(os.path.join(ART, file)):
            a = load(file)
            dx, dy, sc = register(bskin, a)
            print("  %-5s сдвиг %+d %+d, совпадение кисти %.3f" % (name, dx, dy, sc))
            frames[name] = shift(a, dx, dy)
    skins = {k: skin_of(v) for k, v in frames.items()}

    # кончики пальцев исходника: четыре группы кожи на грифе
    groups = [(x0, x1) for x0, x1 in runs(bskin[n0 + 2]) if x1 - x0 > 40]
    assert len(groups) == 4, groups
    def tip_in(sk, x0, x1, y_from):
        y = y_from
        while y < n1 and sk[y, x0:x1 + 1].any():
            y += 1
        row = np.where(sk[y - 10, x0:x1 + 1])[0]
        return (x0 + (row.min() + row.max()) / 2, y - 1)
    base_tips = [tip_in(bskin, x0, x1, n0) for x0, x1 in groups]

    # линия разреза yc: где у исходника пальцы уже разошлись
    def gaps(sk, y):
        rs = [(x0, x1) for x0, x1 in runs(sk[y]) if x1 - x0 > 8]
        return [(rs[i][1] + rs[i + 1][0]) / 2 for i in range(len(rs) - 1)]
    dflt = [(base_tips[j][0] + base_tips[j + 1][0]) / 2 for j in range(3)]
    near = lambda gs, d: min(gs, key=lambda x: abs(x - d)) if gs and min(abs(x - d) for x in gs) < 100 else None
    yc = next(y for y in range(250, n0) if near(gaps(bskin, y), dflt[0]) is not None and near(gaps(bskin, y), dflt[1]) is not None)

    # границы между пальцами в каждом кадре — прямые по серединам просветов
    def lines_of(sk):
        out = []
        for d in dflt:
            pts = [(y, near(gaps(sk, y), d)) for y in range(yc, n1, 2)]
            pts = [(y, x) for y, x in pts if x is not None]
            out.append(tuple(np.polyfit([p[0] for p in pts], [p[1] for p in pts], 1)) if len(pts) >= 3 else (0.0, d))
        return out

    # общая рамка: кожа всех кадров с запасом; всё уменьшается одинаково
    allsk = np.zeros_like(bskin)
    for sk in skins.values():
        allsk |= sk
    xs = np.where(allsk.any(0))[0]
    yk = np.where(allsk.any(1))[0]
    cx0, cx1 = max(0, int(xs.min()) - 16), min(base.shape[1] - 1, int(xs.max()) + 16)
    cy0, cy1 = 0, min(base.shape[0] - 1, int(yk.max()) + 16)
    W, H = round((cx1 - cx0 + 1) * SCALE), round((cy1 - cy0 + 1) * SCALE)
    Sx = lambda x: round(float((x - cx0) * SCALE), 1)
    Sy = lambda y: round(float((y - cy0) * SCALE), 1)
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    Yo, Xo = Y / SCALE + cy0, X / SCALE + cx0   # координаты исходника для каждой точки уменьшенной картинки

    def small(a):
        img = Image.fromarray(keyed(a[cy0:cy1 + 1, cx0:cx1 + 1]), "RGBA").resize((W, H), Image.LANCZOS)
        return np.asarray(img)

    def piece(px, mask, extra=None):
        q = px.copy()
        q[..., 3] = np.where(mask, q[..., 3], 0)
        ys_, xs_ = np.where(q[..., 3] > 8)
        x0, x1, y0, y1 = xs_.min(), xs_.max(), ys_.min(), ys_.max()
        buf = io.BytesIO()
        Image.fromarray(q[y0:y1 + 1, x0:x1 + 1], "RGBA").save(buf, "WEBP", quality=QUALITY, method=6)
        d = {"u": "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode(), "x": int(x0), "y": int(y0), "w": int(x1 - x0 + 1), "h": int(y1 - y0 + 1)}
        if extra:
            d.update(extra)
        return d

    # Склейка без видимых швов.
    # Палец j берётся из своего кадра целой вертикальной полосой: границы полос — середины просветов между пальцами
    # исходника (там фон, стык не виден); полоса j плавно «въезжает» поверх соседней слева на FH точек — у костяшек,
    # где пальцы срастаются, соседние кадры перетекают друг в друга. Сверху полоса проявляется поверх общей кисти
    # на уровне костяшек (FV точек), к шву yc она уже непрозрачна; кисть под ней доходит до yc и гаснет чуть ниже.
    FV, FH = 42, 34
    bl = lines_of(bskin)
    bnd = lambda j, yo: bl[j][0] * yo + bl[j][1]
    top = yc - FV
    vramp = np.clip((Yo - top) / (FV * 0.7), 0, 1)
    out = {"w": W, "h": H, "neck": [Sy(n0), Sy(n1)], "strings": [Sy(y) for y in strings], "top": Sy(top),
           "tips": [[Sx(x), Sy(y)] for x, y in base_tips], "palm": {}, "fingers": {}}

    def with_alpha(px, f):
        q = px.copy()
        q[..., 3] = (q[..., 3].astype(np.float32) * f).astype(np.uint8)
        return q

    def strip(px, j):
        f = vramp * (Yo <= n1)
        if j:
            f = f * np.clip((Xo - (bnd(j - 1, Yo) - FH / 2)) / FH, 0, 1)
        if j < 3:
            f = f * (Xo < bnd(j, Yo) + FH / 2)
        return with_alpha(px, f)

    # кисть: выше шва целиком, у шва гаснет на 30 точек (без ступенек по краям); большой палец под грифом — тоже её
    palm_f = np.where(Yo > n1, 1.0, np.clip((yc + 8 - Yo) / 30, 0, 1))
    for name, a in frames.items():
        sk = skins[name]
        px = small(a)
        if name in ("pos", "barre"):
            out["palm"][name] = piece(with_alpha(px, palm_f), np.ones_like(Xo, dtype=bool))
        if name == "pos":
            continue   # пальцы исходника не нужны: для каждой струны есть свои кадры
        is_b = name[0] == "b" and name != "barre"   # кадры баррэ: указательный в них тот же баррэ — нужны только 2–4
        fl = []
        for j in range(4 if name != "barre" else 1):   # из кадра баррэ нужен только указательный
            if is_b and j == 0:
                fl.append(None)
                continue
            # кончик пальца: идём от шва вниз по его полосе, пока есть кожа
            cols = lambda y: (max(0, int(bnd(j - 1, y))) if j else 0, int(bnd(j, y)) if j < 3 else sk.shape[1])
            y = yc
            while y < n1 and sk[y, slice(*cols(y))].any():
                y += 1
            x_a, x_b = cols(y - 10)
            row = np.where(sk[y - 10, x_a:x_b])[0]
            tip = [Sx(x_a + (row.min() + row.max()) / 2), Sy(y - 1)]
            fl.append(piece(strip(px, j), np.ones_like(Xo, dtype=bool), {"tip": tip}))
        out["fingers"][name] = fl
    js = ("/* Генерируется scripts/build_guitartabs_hand.py из games/guitartabs/art/hand_*.png. Фото руки на грифе. */\n"
          "/* palm.pos / palm.barre — кисть; fingers.s1…s6 — пальцы 1–4 из кадра, где все пальцы жмут эту струну; fingers.barre[0] — указательный баррэ.\n"
          "   Все координаты — точки общей картинки w×h; neck — верх/низ грифа, strings — струны 1–6, top — верх полос пальцев (от него палец тянется), tips — кончики исходника. */\n"
          "window.GT.HAND = " + json.dumps(out, ensure_ascii=False) + ";\n")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(js)
    print("OK", OUT, len(js) // 1024, "KB", "top", out["top"], "strings", out["strings"])
    for k, fl in out["fingers"].items():
        print("  ", k, "кончики", [p["tip"] if p else None for p in fl])


if __name__ == "__main__":
    main()
