"""Собирает Gravity Fight в один HTML: games/gravity/src/* -> games/gravity/GravityFight.html.

Исходники (правят их, а не собранный файл):
  template.html — разметка с местами @@LANG@@, @@FONTS@@, @@CSS@@, @@ASSETS@@, @@GDZ@@
  lang.js       — слой перевода на английский (словарь D), подключается первым в <head>
  fonts.css     — шрифт Tektur (base64), style.css — стили
  assets.json   — картинки (base64) и разметка атласов -> var ASSETS
  vendor.js     — qrcode + jsQR (QR для мультиплеера), game.js — сама игра
Код (vendor.js + game.js) сжимается deflate-raw и кладётся base64 в <script id="gdz">; в браузере его
распаковывает DecompressionStream (как было и раньше).

Запуск:  python scripts/build_gravity.py              -> games/gravity/GravityFight.html
         python scripts/build_gravity.py --out <путь> -> другой файл (например, для проверки в браузере)
Публикация в магазин — отдельно: python scripts/upload_games.py gravity (только по просьбе владельца).
"""
import base64, json, os, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "games", "gravity", "src")
OUT = os.path.join(ROOT, "games", "gravity", "GravityFight.html")


def rd(name):
    with open(os.path.join(SRC, name), encoding="utf-8", newline="") as f:
        s = f.read()
    assert "\r" not in s, name + ": нужны переводы строк LF"
    return s


def build(out=OUT):
    tpl = rd("template.html")
    js = rd("vendor.js") + rd("game.js") + "\n//# sourceURL=gravity-game.js\n"
    co = zlib.compressobj(9, zlib.DEFLATED, -15, 9)
    gdz = base64.b64encode(co.compress(js.encode("utf-8")) + co.flush()).decode("ascii")
    assets = json.dumps(json.loads(rd("assets.json")), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    parts = {
        "@@LANG@@": rd("lang.js").rstrip("\n"),
        "@@FONTS@@": rd("fonts.css").rstrip("\n"),
        "@@CSS@@": rd("style.css").rstrip("\n"),
        "@@ASSETS@@": assets,
        "@@GDZ@@": gdz,
    }
    html = tpl
    for k, v in parts.items():
        assert html.count(k) == 1, "в template.html должно быть ровно одно " + k
        a, b = html.split(k)
        html = a + v + b
    with open(out, "w", encoding="utf-8", newline="") as f:
        f.write(html)
    print(f"{out}: {len(html.encode('utf-8')) // 1024} KB (code {len(js.encode('utf-8')) // 1024} KB -> {len(gdz) // 1024} KB base64)")
    return out


if __name__ == "__main__":
    a = sys.argv[1:]
    build(os.path.abspath(a[a.index("--out") + 1]) if "--out" in a else OUT)
