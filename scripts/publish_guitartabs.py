"""Публикует Guitar Tabs в магазин: бесплатное приложение, Premium — предмет guitartabs.premium (цена в api/_lib/items.js),
скачивание запрещено (вне магазина в файле есть тестовое включение Premium). Доступ — ACCESS ниже («link»: только по R-ссылке).
Мини-игры для «телевизора» нет: play_kind="music", маркет показывает стандартную.
Запуск: python scripts/publish_guitartabs.py   (нужен .env.txt, как для upload_games.py). Перед загрузкой пересобирает GuitarTabs.html.
Повторный запуск обновляет приложение. Чтобы открыть всем — поменять ACCESS на "public" и запустить снова."""
import base64, hashlib, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from upload_games import env, req, ROOT

ACCESS = "public"   # открыто всем в каталоге (10.12 по просьбе владельца; раньше было "link" — только по R-ссылке)
D = os.path.join(ROOT, "games", "guitartabs")

subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "build_guitartabs.py")], check=True)

def rd(p, mode="r"):
    f = os.path.join(D, p)
    return open(f, "rb").read() if mode == "b" else open(f, encoding="utf-8", newline="").read()

def jpg(p):
    return "data:image/jpeg;base64," + base64.b64encode(rd(p, "b")).decode()

cover = jpg("cover.jpg")
row = {
    "id": "guitartabs", "title": "Guitar Tabs", "tags": ["Music", "Education"],
    "description": "Табы и аккорды со звуком: плеер с подсветкой нот, темп, транспонирование, библиотека аккордов и свои песни.\nPremium открывает закрытые песни, свои песни без лимита и повтор A–B.",
    "changes": "7 новых песен: Nothing Else Matters, Me Gustas Tu, Je te laisserai des mots, Coraline, Paint It Black, My Little Pony, Looking Out for You.",
    "version": "1.9", "author_name": "Coopix",
    "updated_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),   # отметка свежести: по ней сервер решает, отдать файл с CDN или новее из базы (static_games)
    "item": "cd", "cover": "img:" + hashlib.sha256(cover.encode()).hexdigest()[:12], "cover_img": cover,
    "shot_img": jpg("shot.jpg"), "access": ACCESS, "sort": 8,
    "play_kind": "music", "file_html": rd("GuitarTabs.html"),
    "dl_off": True, "price": 0,
}
url, key = env()
st, out = req("POST", f"{url}/rest/v1/games", key, row)
if st == 409:  # уже есть — обновляем
    st, out = req("PATCH", f"{url}/rest/v1/games?id=eq.guitartabs", key, {k: v for k, v in row.items() if k != "id"})
if st not in (200, 201, 204):
    sys.exit(f"ОШИБКА {st}: {out[:400].decode('utf-8','replace')}")
st, out = req("GET", f"{url}/rest/v1/games?id=eq.guitartabs&select=title,price,dl_off,access,has_play,has_file,has_shot", key)
print("ГОТОВО:", out.decode())
# файл игры ещё и статикой на CDN Vercel (public/games, см. static_games.py): у игроков появится после коммита и деплоя
import static_games; static_games.main(["guitartabs"])
