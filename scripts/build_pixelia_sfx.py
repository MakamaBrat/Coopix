"""Джинглы событий Пикселии: art/sfx/mini_music*.ogg -> src/sfxassets.js (SFXA = {вид: dataURI mp3}).

ogg не играет на iPhone (Telegram там на движке Safari), поэтому перекодируем в mp3: моно, 40 кбит/с, короткое затухание в конце.
Вид по настроению (лад и яркость измерены 01.12): joy — mini_music2 (мажор, самый светлый), sad — mini_music3 (минор, самый тёмный),
alarm — mini_music1 (минор), news — mini_music4 (минор, нейтральнее). Нужен ffmpeg в PATH.
Запуск: python scripts/build_pixelia_sfx.py   Потом: python scripts/build_pixelia.py
"""
import base64, os, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "games", "pixelia", "art", "sfx")
OUT = os.path.join(ROOT, "games", "pixelia", "src", "sfxassets.js")
KINDS = {"joy": "mini_music2.ogg", "sad": "mini_music3.ogg", "alarm": "mini_music1.ogg"}   # mini_music4 (news) не используется: обычные новости — короткий звон


def main():
    ff = shutil.which("ffmpeg")
    if not ff: sys.exit("нужен ffmpeg")
    parts = []
    with tempfile.TemporaryDirectory() as td:
        for kind, name in KINDS.items():
            src, dst = os.path.join(SRC, name), os.path.join(td, kind + ".mp3")
            dur = float(subprocess.check_output([shutil.which("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).decode().strip())
            subprocess.check_call([ff, "-v", "error", "-y", "-i", src, "-ac", "1", "-b:a", "40k", "-af", "afade=t=out:st=%.2f:d=0.5" % max(0, dur - .5), dst])
            data = open(dst, "rb").read()
            parts.append(' "%s": "data:audio/mpeg;base64,%s"' % (kind, base64.b64encode(data).decode()))
            print(kind, name, round(dur, 2), "s", len(data) // 1024, "KB")
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_sfx.py из games/pixelia/art/sfx, руками не править */\nconst SFXA = {\n" + ",\n".join(parts) + "\n};\n")
    print("OK", round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()
