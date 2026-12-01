#!/usr/bin/env python3
"""SVG/PDF -> PNG через PyMuPDF (для проверки результатов глазами).
Использование: svg2png.py вход.svg выход.png [ширина_px] [страница]"""
import sys, fitz
src, dst = sys.argv[1], sys.argv[2]
width = float(sys.argv[3]) if len(sys.argv) > 3 else 1400
pg = int(sys.argv[4]) if len(sys.argv) > 4 else 0
doc = fitz.open(src)
page = doc[pg]
zoom = width / page.rect.width
pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
pix.save(dst)
print(f"{dst}: {pix.width}x{pix.height}, страниц в документе: {len(doc)}")
