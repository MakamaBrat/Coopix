"""Выкладывает файлы своих бесплатных игр статикой на Vercel: public/games/<id>.<хэш>.html (CDN, кэш в браузере на год).
Сервер (api/_lib/hub.js) отдаёт маркету только ссылку на такой файл, а не сам файл из базы: запуск быстрее, лимита функции 4,5 МБ нет.

Файл берётся из базы (Supabase), поэтому статика всегда совпадает с тем, что опубликовано. Хэш в имени = sha1 файла (как на сервере):
новая версия игры = новое имя, старый файл удаляется. Список игр со ссылками пишется в api/_lib/static_games.js.
Подходят только игры проекта (без автора-игрока) и бесплатные. Платные и присланные игроками остаются в базе.
Если игру потом поменяли в админке (updated_at в базе новее записанного), сервер сам вернётся к файлу из базы, пока скрипт не запустят снова.

Запуск: python scripts/static_games.py            — все подходящие игры
        python scripts/static_games.py pixelia    — только эти (остальные в списке не трогаются)
После запуска — коммит, «Push origin» и деплой: статика и список меняются только вместе с деплоем.
Скрипты publish_*.py вызывают его сами после публикации."""
import glob, hashlib, json, os, re, sys
from datetime import datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from upload_games import env, req, ROOT

OUT = os.path.join(ROOT, "public", "games")
MAN = os.path.join(ROOT, "api", "_lib", "static_games.js")
GAME_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,39}$")


def read_manifest():
    try:
        s = open(MAN, encoding="utf-8").read()
        return json.loads(s[s.index("/*JSON*/") + 8: s.rindex(";")])
    except (OSError, ValueError):
        return {}


def write_manifest(m):
    body = json.dumps(dict(sorted(m.items())), ensure_ascii=False, indent=1)
    open(MAN, "w", encoding="utf-8", newline="\n").write(
        "// Создаётся scripts/static_games.py — руками не править.\n"
        "// id игры -> f: файл в public/games (отдаётся по /games/<f>), h: sha1 файла (16 знаков), at: updated_at игры в базе на момент выкладки (мс)\n"
        "export default /*JSON*/" + body + ";\n")


def ms(ts):
    return int(datetime.fromisoformat(str(ts).replace("Z", "+00:00")).timestamp() * 1000)


def main(only=None):
    url, key = env()
    q = "games?select=id,author_id,price,has_file,updated_at&order=sort"
    st, out = req("GET", f"{url}/rest/v1/{q}", key)
    if st != 200:
        sys.exit(f"ОШИБКА {st}: {out[:300].decode('utf-8', 'replace')}")
    rows = [r for r in json.loads(out) if r["has_file"] and r["author_id"] is None and not (r["price"] or 0) > 0 and GAME_ID.match(r["id"])]
    if only:
        rows = [r for r in rows if r["id"] in only]
        missing = set(only) - {r["id"] for r in rows}
        if missing:
            print("Пропущены (нет файла, платные или чужие):", ", ".join(sorted(missing)))
    man = read_manifest() if only else {}
    os.makedirs(OUT, exist_ok=True)
    for r in rows:
        gid = r["id"]
        st, out = req("GET", f"{url}/rest/v1/games?id=eq.{gid}&select=file_html,updated_at", key)
        g = json.loads(out)[0] if st == 200 else None
        html = (g or {}).get("file_html") or ""
        if not html:
            print("нет файла в базе:", gid)
            continue
        data = html.encode("utf-8")
        h = hashlib.sha1(data).hexdigest()[:16]
        name = f"{gid}.{h}.html"
        for old in glob.glob(os.path.join(OUT, f"{gid}.*.html")):
            if os.path.basename(old) != name:
                os.remove(old)
        p = os.path.join(OUT, name)
        if not os.path.exists(p):
            open(p, "wb").write(data)
        man[gid] = {"f": name, "h": h, "at": ms(g["updated_at"])}
        print(f"{gid}: {name}  {round(len(data) / 1024)} КБ")
    if not only:  # полная выкладка: убираем файлы игр, которых больше нет в списке
        keep = {v["f"] for v in man.values()}
        for f in glob.glob(os.path.join(OUT, "*.html")):
            if os.path.basename(f) not in keep:
                os.remove(f)
    write_manifest(man)
    print("Готово. Дальше: коммит, Push origin, деплой.")


if __name__ == "__main__":
    main(sys.argv[1:] or None)
