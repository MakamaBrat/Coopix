"""Обложка магазина Pixxelia: квадрат из art/cover_src.webp (верх y0) и логотип art/menu_logo.webp 176 px.
Запуск из games/pixelia:  python ../../scripts/build_pixelia_cover.py 200 318 112 cover.jpg"""
import sys
from PIL import Image, ImageFilter
y0, lx, ly, out = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
src = Image.open('art/cover_src.webp').convert('RGB')
im = src.crop((0, y0, 1055, y0 + 1055)).resize((512, 512), Image.LANCZOS).convert('RGBA')
logo = Image.open('art/menu_logo.webp').convert('RGBA'); logo = logo.crop(logo.getbbox())
lw = 176; lh = round(logo.height * lw / logo.width); logo = logo.resize((lw, lh), Image.LANCZOS)
sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); a = logo.split()[3].point(lambda v: v * 110 // 255)
sh.paste((10, 5, 20, 255), (lx + 2, ly + 4), a); sh = sh.filter(ImageFilter.GaussianBlur(4))
im = Image.alpha_composite(im, sh); im.alpha_composite(logo, (lx, ly))
im.convert('RGB').save(out, quality=90, optimize=True)
