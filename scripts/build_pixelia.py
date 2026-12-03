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


REGEX_AFTER = set("(,=:[!&|?{};+-*%<>~^")
REGEX_KW = {"return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "instanceof"}


def minify_js(src):
    """Убирает комментарии и лишние пробелы, переводы строк оставляет (точки с запятой, которые JS ставит сам, не ломаются).
    Строки, шаблоны (с ${…} внутри) и регулярные выражения копируются как есть. Регулярка или деление — по предыдущему знаку."""
    out, i, n = [], 0, len(src)
    tpl = []           # стек: глубина скобок внутри ${…} у каждого открытого шаблона
    last = ""          # последний значимый знак кода (для «регулярка или деление»)
    word = ""          # последнее слово кода (return, typeof…)
    pend = ""          # отложенный пробел или перевод строки

    def emit(s):
        nonlocal pend
        if pend and out:
            out.append(pend)
        pend = ""
        out.append(s)

    while i < n:
        c = src[i]
        if c in " \t\r\n":
            if c == "\n" or pend == "\n": pend = "\n"
            elif not pend: pend = " "
            i += 1; continue
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i); i = n if j < 0 else j; continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2); j = n if j < 0 else j + 2
            if "\n" in src[i:j]: pend = "\n"
            elif not pend: pend = " "
            i = j; continue
        if c in "'\"":
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == "\\" else 1
            emit(src[i:j + 1]); i = j + 1; last = c; word = ""; continue
        if c == "`" or (c == "}" and tpl and tpl[-1] == 0):
            if c == "}": tpl.pop()
            j = i + 1
            while j < n:
                if src[j] == "\\": j += 2; continue
                if src[j] == "`": j += 1; break
                if src[j] == "$" and j + 1 < n and src[j + 1] == "{": j += 2; tpl.append(0); break
                j += 1
            emit(src[i:j]); i = j; last = "`"; word = ""; continue
        if c == "/" and (last == "" or last in REGEX_AFTER or word in REGEX_KW):
            j, cls = i + 1, False
            while j < n:
                ch = src[j]
                if ch == "\\": j += 2; continue
                if ch == "[": cls = True
                elif ch == "]": cls = False
                elif ch == "/" and not cls: break
                elif ch == "\n": break
                j += 1
            j += 1
            while j < n and (src[j].isalpha()): j += 1   # флаги
            emit(src[i:j]); i = j; last = "/"; word = ""; continue
        if c.isalnum() or c in "_$":
            j = i
            while j < n and (src[j].isalnum() or src[j] in "_$"): j += 1
            emit(src[i:j]); word = src[i:j]; last = "a"; i = j; continue
        if tpl:
            if c == "{": tpl[-1] += 1
            elif c == "}": tpl[-1] -= 1
        emit(c); last = c; word = ""; i += 1
    return "".join(out)


def minify_css(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    src = re.sub(r"\s+", " ", src)
    return re.sub(r"\s*([{};,>])\s*", r"\1", src).strip()   # пробел перед «:» не трогаем: «.x :hover» — это потомок


def main():
    html = read("index.html")

    def css(m):
        return "<style>\n" + minify_css(read(m.group(1))) + "\n</style>"

    def js(m):
        code = read(m.group(1))
        if "СГЕНЕРИРОВАНО" not in code[:300]: code = minify_js(code)   # ассеты (картинки, звуки) — без разбора
        code = code.replace("</script", "<\\/script")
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
