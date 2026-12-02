"""Режет присланный лист животных (animals_src.png, 15 штук 3×5) на чёткие спрайты в родной пиксельной сетке.

Лист — пиксель-арт, увеличенный примерно в 7 раз с размытием краёв и с «шахматкой» вместо прозрачности.
Для каждого животного: рамка по непрозрачным точкам, затем подбирается шаг сетки (6–8,5) и сдвиг так, чтобы границы
смены цвета легли на линии сетки; цвет клетки — медиана её середины. Фон (светло-серый/белый без насыщенности) — прозрачный.
Выход: animals_cut.png (полоса спрайтов) и src/faunaassets.js (FAUNA_IMG — полоса в base64, FAUNA_RECT — {имя: [x, y, w, h]}).
Запуск: python cut_animals.py
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = [['cat', 'dog', 'fox', 'frog', 'bird'], ['panda', 'turtle', 'rabbit', 'pigeon', 'chick'], ['lion', 'bear', 'penguin', 'elephant', 'owl']]

a = np.array(Image.open(os.path.join(HERE, 'animals_src.png')).convert('RGB')).astype(int)
mx, mn = a.max(2), a.min(2)
bg = (mn >= 236) & (mx - mn <= 8)
lab, n = ndimage.label(~bg)
objs = [s for i, s in enumerate(ndimage.find_objects(lab)) if (lab[s] == i + 1).sum() > 300]
rows = {}
for s in objs: rows.setdefault(round(s[0].stop / 90), []).append(s)
order = [sorted(rows[k], key=lambda s: s[1].start) for k in sorted(rows)]


def fit(pos, lo, hi):
    best = (9, 0, 0)
    for p in np.arange(lo, hi, .05):
        for off in np.arange(0, p, .25):
            r = ((pos - off) / p) % 1; d = np.minimum(r, 1 - r).mean()
            if d < best[0]: best = (d, p, off)
    return best


out, meta = [], {}
for ri, row in enumerate(order):
    for ci, s in enumerate(row):
        y0, y1, x0, x1 = s[0].start - 2, s[0].stop + 2, s[1].start - 2, s[1].stop + 2
        A = a[y0:y1, x0:x1]
        dx = np.abs(np.diff(A, axis=1)).sum(2) > 70; dy = np.abs(np.diff(A, axis=0)).sum(2) > 70
        fx = fit(np.nonzero(dx)[1] + .5, 6, 8.6); fy = fit(np.nonzero(dy)[0] + .5, 6, 8.6)
        p = (fx[1] + fy[1]) / 2   # квадратные пиксели
        gx = int(np.ceil((A.shape[1] - fx[2]) / p)); gy = int(np.ceil((A.shape[0] - fy[2]) / p))
        spr = np.zeros((gy, gx, 4), np.uint8)
        for j in range(gy):
            for i in range(gx):
                cx, cy = fx[2] + (i + .5) * p, fy[2] + (j + .5) * p
                xa, xb, ya, yb = int(cx - p * .25), int(cx + p * .25) + 1, int(cy - p * .25), int(cy + p * .25) + 1
                blk = A[max(0, ya):yb, max(0, xa):xb].reshape(-1, 3)
                if not len(blk): continue
                c = np.median(blk, 0)
                if c.min() >= 232 and c.max() - c.min() <= 10: continue
                spr[j, i, :3] = c; spr[j, i, 3] = 255
        ys, xs = np.nonzero(spr[:, :, 3]); spr = spr[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        name = NAMES[ri][ci]; out.append((name, spr)); meta[name] = round(p, 2)
        print(name, spr.shape[1], 'x', spr.shape[0], 'шаг', round(p, 2), 'ошибка', round(fx[0], 3), round(fy[0], 3))

W = sum(s.shape[1] + 1 for _, s in out); H = max(s.shape[0] for _, s in out)
sheet = np.zeros((H, W, 4), np.uint8); x = 0; rects = {}
for name, s in out:
    sheet[H - s.shape[0]:, x:x + s.shape[1]] = s; rects[name] = [x, H - s.shape[0], s.shape[1], s.shape[0]]; x += s.shape[1] + 1
Image.fromarray(sheet).save(os.path.join(HERE, 'animals_cut.png'))
import base64, io
buf = io.BytesIO(); Image.fromarray(sheet).save(buf, 'PNG', optimize=True)
dst = os.path.join(HERE, '..', '..', 'src', 'faunaassets.js')
NL = chr(10)
with open(dst, 'w', encoding='utf-8', newline=NL) as f:
    f.write("'use strict';" + NL + "/* СГЕНЕРИРОВАНО games/pixelia/art/animals/cut_animals.py из animals_src.png, руками не править */" + NL)
    f.write('const FAUNA_IMG = "data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode() + '";' + NL)
    f.write('const FAUNA_RECT = ' + json.dumps(rects) + ';' + NL)
print('faunaassets.js', len(buf.getvalue()), 'байт')
