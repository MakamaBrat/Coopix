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
import numpy as np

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


SR_LOOP = 22050


def find_loop(mp3):
    """Точки повтора музыки (секунды) в готовом mp3: музыка после s и после e звучит одинаково, e − s ≥ половины трека,
    s после вступления, e до затухания. Признаки — хрома (12 нот) и громкость кадрами ~46 мс, сравниваются блоки по 3 с
    после точки; потом e подгоняется по форме волны к s (±25 мс). Смещение декодера в браузере одинаково сдвигает обе точки."""
    raw = subprocess.check_output([FF, "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR_LOOP), "-f", "s16le", "-"])
    x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    hop, n = 1024, 4096; nf = 1 + (len(x) - n) // hop
    fr = x[np.arange(n)[None, :] + hop * np.arange(nf)[:, None]] * np.hanning(n)[None, :]
    mag = np.abs(np.fft.rfft(fr, axis=1)); fq = np.fft.rfftfreq(n, 1 / SR_LOOP); ok = (fq > 60) & (fq < 4000)
    pc = np.round(12 * np.log2(fq[ok] / 440)) % 12; ch = np.stack([mag[:, ok][:, pc == k].sum(1) for k in range(12)], 1)
    ch /= np.linalg.norm(ch, axis=1, keepdims=True) + 1e-9; rms = np.sqrt((fr ** 2).mean(1)); rms /= rms.max() + 1e-9
    F = np.hstack([ch, rms[:, None] * 2]); fps = SR_LOOP / hop; dur = len(x) / SR_LOOP; blk = int(3 * fps)
    B = np.stack([F[i:i + blk].ravel() for i in range(nf - blk)]); B -= B.mean(1, keepdims=True); B /= np.linalg.norm(B, axis=1, keepdims=True) + 1e-9
    S = B @ B.T; lo, hi, gap = int(1.5 * fps), min(len(B), int((dur - 2.5) * fps) - blk), int(dur * .5 * fps)
    best = (-9, 0, 0)
    for a in range(lo, hi):
        if a + gap >= hi: break
        b = a + gap + int(np.argmax(S[a, a + gap:hi])); v = S[a, b]
        if v > best[0]: best = (v, a, b)
    v, a, b = best; ts, te = a * hop / SR_LOOP, b * hop / SR_LOOP
    i0, w = int(ts * SR_LOOP), int(.04 * SR_LOOP); seg = x[i0:i0 + w]; bc, bd = -9, 0
    for d in range(-int(.025 * SR_LOOP), int(.025 * SR_LOOP)):
        c = x[int(te * SR_LOOP) + d:int(te * SR_LOOP) + d + w]
        if len(c) == w:
            cc = float(np.dot(seg, c) / (np.linalg.norm(seg) * np.linalg.norm(c) + 1e-9))
            if cc > bc: bc, bd = cc, d
    return round(ts, 4), round((int(te * SR_LOOP) + bd) / SR_LOOP, 4), round(float(v), 3)


def main():
    if not FF: sys.exit("нужен ffmpeg")
    parts, loops = [], {}
    with tempfile.TemporaryDirectory() as td:
        jobs = [(kind, name, -18, 44100, "40k", 0, .5) for kind, name in KINDS.items()]
        for group in ("night", "day", "shday"):   # shday — бонусные дневные треки режима «Убежище» (audio.js)
            for n, name in enumerate(sorted(f for f in os.listdir(SRC) if f.startswith(group)), 1):
                jobs.append(("%s%d" % (group, n), name, -20, 22050, "32k", 1, 1.5))
        for kind, name, target, rate, kbps, fi, fo in jobs:
            dst = os.path.join(td, kind + ".mp3")
            dur, gain = encode(os.path.join(SRC, name), dst, target, rate, kbps, fi, fo, td)
            data = open(dst, "rb").read()
            parts.append(' "%s": "data:audio/mpeg;base64,%s"' % (kind, base64.b64encode(data).decode()))
            if kind[:3] in ("nig", "day", "shd"): loops[kind] = find_loop(dst); print("        повтор", loops[kind][0], "→", loops[kind][1], "с, похожесть", loops[kind][2])
            print("%-7s %-26s %5.1f с  усиление %+5.1f дБ  итог %5.1f LUFS  %d КБ" % (kind, name, dur, gain, lufs(dst), len(data) // 1024))
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("'use strict';\n/* СГЕНЕРИРОВАНО scripts/build_pixelia_sfx.py из games/pixelia/art/sfx, руками не править */\nconst SFXA = {\n" + ",\n".join(parts) + "\n};\n/* точки повтора музыки [начало, конец, похожесть] — audio.js повторяет кусок, пока трек не станет вдвое длиннее */\nconst SFXL = " + __import__("json").dumps({k: [v[0], v[1]] for k, v in loops.items()}) + ";\n")
    print("OK", round(os.path.getsize(OUT) / 1024), "KB")


if __name__ == "__main__":
    main()
