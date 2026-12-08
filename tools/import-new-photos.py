#!/usr/bin/env python3
"""Собирает src/ui/photos-new.js из assets/photos-1.5/ (jpg + meta.json).

  python3 tools/import-new-photos.py

meta.json — массив { id, file, title, match: exact|similar, note, author, license, source, origTitle }.
Фото пережимаются (≤ 500 px, JPEG q64) и встраиваются как data:-адреса — программа работает без интернета.
"""
import base64, io, json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'photos-1.5')
OUT = os.path.join(ROOT, 'src', 'ui', 'photos-new.js')
meta = json.load(open(os.path.join(SRC, 'meta.json'), encoding='utf-8'))
# запасные фото для моделей, у которых своего честного снимка нет: берём уже встроенные фото близкого изделия
FALLBACK = json.load(open(os.path.join(SRC, 'fallback.json'), encoding='utf-8'))

images, gallery, credits = {}, {}, []
count = {}
for r in meta:
    path = os.path.join(SRC, r['file'])
    im = Image.open(path).convert('RGB')
    im.thumbnail((500, 620), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=64, optimize=True, progressive=True)
    n = count.get(r['id'], 0) + 1
    count[r['id']] = n
    key = 'g_%s_%d' % (r['id'].replace('-', '_'), n)
    images[key] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    cred = '%s — %s, %s' % (r.get('origTitle') or r['title'], r.get('author') or 'автор не указан', r.get('license') or '')
    gallery.setdefault(r['id'], []).append({
        'image': key, 'title': r['title'], 'match': r['match'],
        'credit': cred + ' · ' + r['source'],
    })
    credits.append('%s: «%s» — %s, %s, %s' % (r['id'], r.get('origTitle') or r['title'], r.get('author') or '—', r.get('license') or '', r['source']))

for mid, fb in FALLBACK.items():
    if mid in gallery:
        continue
    gallery[mid] = [{'useImage': fb['image'], 'title': fb['title'], 'match': 'similar', 'credit': ''}]

lines = ['// АВТОГЕНЕРАЦИЯ: python3 tools/import-new-photos.py — не править вручную.',
         '// Фото новых моделей версии 1.5.0 (свободные лицензии), галереи по моделям и атрибуция.', '']
lines.append('export const NEW_IMAGES = {')
for k, v in images.items():
    lines.append("  %s: '%s'," % (k, v))
lines.append('};\n')
lines.append('export const NEW_GALLERY = ' + json.dumps(gallery, ensure_ascii=False, indent=1) + ';\n')
lines.append('export const NEW_CREDITS = ' + json.dumps(credits, ensure_ascii=False, indent=1) + ';\n')
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines))
print('моделей с галереей:', len(gallery), '; снимков:', len(images), '; размер файла: %.1f МБ' % (os.path.getsize(OUT) / 1e6))
