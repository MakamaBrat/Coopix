"""Собирает игру «Пикселия» в один самодостаточный HTML-файл.

Исходники лежат в games/pixelia/src (index.html + css + js, шрифт вшит в font.css).
Запуск:  python scripts/build_pixelia.py
Результат: games/pixelia/Pixelia.html  (без внешних запросов, работает офлайн и внутри iframe магазина)

Публикация этим скриптом НЕ выполняется: файл только собирается локально.
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "games", "pixelia", "src")
OUT = os.path.join(ROOT, "games", "pixelia", "Pixelia.html")


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


CACHE = os.path.join(ROOT, "scripts", ".cache_pixelia_webp")


def webpify(code):
    """картинки PNG внутри ассетов -> WebP без потерь (те же пиксели, обычно на треть меньше); результат кэшируется по хэшу,
    чтобы сборка не перекодировала всё каждый раз. Если WebP не меньше — остаётся PNG"""
    import base64, hashlib, io
    try:
        from PIL import Image
    except ImportError:
        return code
    os.makedirs(CACHE, exist_ok=True)

    def one(m):
        b64 = m.group(1); key = hashlib.sha1(b64.encode()).hexdigest(); cp = os.path.join(CACHE, key)
        if os.path.exists(cp):
            return open(cp, encoding="ascii").read()
        raw = base64.b64decode(b64); im = Image.open(io.BytesIO(raw)); im.load(); buf = io.BytesIO()
        im.save(buf, "WEBP", lossless=True, quality=100, method=6, exact=True)
        out = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode() if buf.tell() < len(raw) else "data:image/png;base64," + b64
        open(cp, "w", encoding="ascii").write(out)
        return out
    return re.sub(r"data:image/png;base64,([A-Za-z0-9+/=]+)", one, code)


def main():
    html = read("index.html")

    def css(m):
        return "<style>\n" + read(m.group(1)) + "\n</style>"

    def js(m):
        code = read(m.group(1)).replace("</script", "<\\/script")
        if "data:image/png" in code: code = webpify(code)
        return "<script>\n" + code + "\n</script>"

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
    html = re.sub(r'<script src="([^"]+)"></script>', js, html)
    if 'src="' in html.split("<body>", 1)[1] and re.search(r'<script src=', html):
        sys.exit("Остались неподключённые скрипты")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("OK", OUT, round(len(html.encode("utf-8")) / 1024), "KB")


if __name__ == "__main__":
    main()
