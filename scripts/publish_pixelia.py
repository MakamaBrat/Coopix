"""Публикует Пикселию в магазин. Доступ — ACCESS ниже («link»: в каталоге её нет ни у кого, открывается только R-ссылкой
t.me/<бот>?startapp=pixeliaR). Игра бесплатная; облачные слоты сохранений — по три на кампанию и на свободную игру, все бесплатные (api/_lib/slots.js).
Скачивание файла выключено (вне магазина слоты хранятся в браузере и все открыты).
Мини-игры для «телевизора» нет: play_kind="auto".
Запуск: python scripts/publish_pixelia.py   (нужен .env.txt, как для upload_games.py). Перед загрузкой пересобирает Pixelia.html.
Повторный запуск обновляет игру. Чтобы открыть всем — поменять ACCESS на "public" и запустить снова."""
import base64, hashlib, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from upload_games import env, req, ROOT

ACCESS = "public"   # с 01.12 — в каталоге магазина для всех (по просьбе пользователя)
D = os.path.join(ROOT, "games", "pixelia")

subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "build_pixelia.py")], check=True)

def rd(p, mode="r"):
    f = os.path.join(D, p)
    return open(f, "rb").read() if mode == "b" else open(f, encoding="utf-8", newline="").read()

def jpg(p):
    return "data:image/jpeg;base64," + base64.b64encode(rd(p, "b")).decode()

cover = jpg("cover.jpg")
row = {
    "id": "pixelia", "title": "Pixxelia", "tags": ["Sandbox", "Simulation", "Pixel"],
    "description": "Пиксельная песочница с живыми жителями: они строят дома, заводят семьи, объединяются в общества, воюют и мирятся.\n"
                   "Прохождение «От пещеры до города»: десять человек каменного века за четыре поколения доходят до Нового времени и строят летательные аппараты.\n"
                   "Сохранения на сервере: по три слота для прохождения, свободной игры и убежища.",
    "changes": "Убежище: видно, где и как упали самолёты, редкие пришельцы, второй трек, постройки рушатся от взрывов на материал, перекрытия ставятся сами, жители бьются до конца, новый значок бура.", "version": "2.0.38", "author_name": "Coopix",
    "updated_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),   # отметка свежести: по ней сервер решает, отдать файл с CDN или новее из базы (static_games)
    "item": "handheld", "cover": "img:" + hashlib.sha256(cover.encode()).hexdigest()[:12], "cover_img": cover,
    "shot_img": jpg("shot.jpg"), "access": ACCESS, "sort": 9,
    "play_kind": "auto", "file_html": rd("Pixelia.html"),
    "dl_off": True, "price": 0,
}
print("Размер игры:", round(len(row["file_html"]) / 1024), "КБ")
url, key = env()
st, out = req("PATCH", f"{url}/rest/v1/games?id=eq.pixelia", key, {k: v for k, v in row.items() if k != "id"})   # строка уже есть: сразу обновляем (POST большого файла упирался в тайм-аут базы)
if st not in (200, 201, 204):   # строки ещё нет — создаём
    st, out = req("POST", f"{url}/rest/v1/games", key, row)
if st not in (200, 201, 204):
    sys.exit(f"ОШИБКА {st}: {out[:400].decode('utf-8','replace')}")
st, out = req("GET", f"{url}/rest/v1/games?id=eq.pixelia&select=title,price,dl_off,access,has_play,has_file,has_shot", key)
print("ГОТОВО:", out.decode())
# файл игры ещё и статикой на CDN Vercel (public/games, см. static_games.py): у игроков появится после коммита и деплоя
import static_games; static_games.main(["pixelia"])
