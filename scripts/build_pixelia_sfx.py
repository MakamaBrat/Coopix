"""Звуки Пикселии: джинглы событий и музыка -> src/sfxassets.js (SFXA = {вид: dataURI mp3}).

ogg не играет на iPhone (Telegram там на движке Safari), поэтому всё перекодируется в mp3 моно.
Джинглы: joy — mini_music2 (мажор, самый светлый), sad — mini_music3 (минор, самый тёмный), alarm — mini_music1 (минор);
mini_music4 (news) не используется — обычные новости звучат коротким звоном из audio.js. 40 кбит/с, затухание 0,5 с.
Музыка: все файлы art/sfx/night*.* и day*.* -> ключи night1, night2…, day1…; 32 кбит/с 22 кГц (фоновой хватает), вход 1 с, выход 1,5 с.
Играет audio.js: Snd.jingle() и Snd.music().

Громкость выравнивается в два прохода (одного loudnorm мало — разброс выходил до 3 дБ у музыки и до 8 дБ у джинглов):
1) трек декодируется в моно wav и меряется его громкость (EBU R128, LUFS); 2) ставится точное усиление до цели
(музыка −20 LUFS, джинглы −18 LUFS) и ограничитель пиков −1,5 дБ. В конце громкость готовых mp3 меряется ещё раз и печатается.
Нужен ffmpeg в PATH. Запуск: python scripts/build_pixelia_sfx.py   Потом: python scripts/build_pixelia.py
"""
import base64, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "games", "pixelia", "art", "sfx")
OUT = os.path.join(ROOT, "games", "pixelia", "src", "sfxassets.js")
KINDS = {"joy": "mini_music2.ogg", "sad": "mini_music3.ogg", "alarm": "mini_music1.ogg"}
FF = shutil.which("ffmpeg")


def lufs(path):
    err = subprocess.run([FF, "-hide_banner", "-nostats", "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", err)[-1])


def encode(src, dst, target, rate, kbps, fade_in, fade_out, td):
    dur = float(subprocess.check_output([shutil.which("ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).decode().strip())
    wav = os.path.join(td, "x.wav")
    fades = ("afade=t=in:d=%.2f," % fade_in if fade_in else "") + "afade=t=out:st=%.2f:d=%.2f" % (max(0, dur - fade_out), fade_out)
    subprocess.check_call([FF, "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", str(rate), "-af", fades, wav])
    gain = target - lufs(wav)
    subprocess.check_call([FF, "-v", "error", "-y", "-i", wav, "-af", "volume=%.2fdB,alimiter=limit=0.84:attack=5:release=60" % gain, "-ar", str(rate), "-b:a", kbps, dst])
    return dur, gain


def main():
    if not FF: sys.exit("нужен ffmpeg")
    parts = []
    with tempfile.TemporaryDirectory() as td:
        jobs = [(kind, name, -18, 44100, "40k", 0, .5) for kind, name in KINDS.items()]
        for group in ("night", "day"):
            for n, name in enumerate(sorted(f for f in os.listdir(SRC) if f.startswith(group)), 1):
                jobs.append(("%s%d" % (group, n), name, -20, 22050, "32k", 1, 1.5))
        for kind, name, target, rate, kbps, fi, fo in jobs:
            dst = os.path.join(td, kind + ".mp3")
            dur, gain = encode(os.path.join(SRC, name), dst, target, rate, kbps, fi, fo, td)
            data = open(dst, "rb").read()
            parts.append(' "%s": "data:audio/mpeg;base64,%s"' % (kind, base64.b64encode(data).decode()))
            print("%-7s %-26s %5.1f с  усиление %+5.1f дБ  итог %5.1f LUFS  %d КБ" % (kind, name, dur, gain, lufs(dst), len(data) // 1024))
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_sfx.py из games/pixelia/art/sfx, руками не править */\nconst SFXA = {\n" + ",\n".join(parts) + "\n};\n")
    print("OK", round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()
