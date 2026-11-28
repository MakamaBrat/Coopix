"""Собирает мини-приложение «Guitar Tabs» в один самодостаточный HTML-файл.

Исходники: games/guitartabs/src (index.html + css + js). Цены предметов: games/guitartabs/items.json.
Запуск:  python scripts/build_guitartabs.py
Результат: games/guitartabs/GuitarTabs.html  (без внешних запросов, работает офлайн и внутри iframe магазина)

Скрипт также пишет src/js/prices.js из items.json (клиенту — для показа цены).
Сервер сверяет цену по api/_lib/items.js; эту таблицу пересобирает scripts/build_noomic_plus.py (write_server_prices),
он же подхватывает games/guitartabs/items.json. После смены цены нужен деплой API.

Публикация этим скриптом НЕ выполняется: файл только собирается локально.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(ROOT, "games", "guitartabs")
SRC = os.path.join(GAME, "src")
OUT = os.path.join(GAME, "GuitarTabs.html")


def read(name):
    with open(os.path.join(SRC, name), encoding="utf-8") as f:
        return f.read()


def write_prices():
    prices = json.load(open(os.path.join(GAME, "items.json"), encoding="utf-8"))
    js = ("/* Генерируется scripts/build_guitartabs.py из games/guitartabs/items.json. Сервер сверяет цену по api/_lib/items.js. */\n"
          "window.GT.PRICES = " + json.dumps(prices, ensure_ascii=False) + ";\n")
    with open(os.path.join(SRC, "js", "prices.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js)


def main():
    write_prices()
    html = read("index.html")

    def css(m):
        return "<style>\n" + read(m.group(1)) + "\n</style>"

    def js(m):
        code = read(m.group(1)).replace("</script", "<\\/script")
        return "<script>\n" + code + "\n</script>"

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
    html = re.sub(r'<script src="([^"]+)"></script>', js, html)
    if re.search(r'<script src=|<link rel="stylesheet"', html):
        sys.exit("Остались неподключённые файлы")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("OK", OUT, round(len(html.encode("utf-8")) / 1024), "KB")


if __name__ == "__main__":
    main()
