#!/usr/bin/env python3
"""Собирает src/ui/photos-new.js и снимки WebP из assets/photos-1.5/ (jpg + meta.json).

  python3 tools/import-new-photos.py

meta.json — массив { id, file, title, match: exact|similar, note, author, license, source, origTitle }.
Каждый снимок пережимается (≤ 500×620, WebP, до 80 КБ) в assets/photos/<ключ>.webp;
в src/ui/photos-new.js попадают только галереи моделей и атрибуция (ключ снимка = имя файла без .webp).
Так фото не «утяжеляют» интерфейс: приложение читает их из папки photos/ при открытии вкладки «Фото».
"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'photos-1.5')
PHOTOS = os.path.join(ROOT, 'assets', 'photos')
OUT = os.path.join(ROOT, 'src', 'ui', 'photos-new.js')
HELPER = os.path.join(ROOT, 'tools', 'photos-webp.py')
MAX_BYTES = 80 * 1024

meta = json.load(open(os.path.join(SRC, 'meta.json'), encoding='utf-8'))
# запасные фото для моделей, у которых своего честного снимка нет: берём уже готовый снимок близкого изделия
FALLBACK = json.load(open(os.path.join(SRC, 'fallback.json'), encoding='utf-8'))

items, gallery, credits = [], {}, []
count = {}
for r in meta:
    n = count.get(r['id'], 0) + 1
    count[r['id']] = n
    key = 'g_%s_%d' % (r['id'].replace('-', '_'), n)
    items.append({'id': key, 'path': os.path.join(SRC, r['file'])})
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

os.makedirs(PHOTOS, exist_ok=True)
req = {'out': PHOTOS, 'quality': 80, 'maxWidth': 500, 'maxHeight': 620, 'maxBytes': MAX_BYTES, 'items': items}
r = subprocess.run([sys.executable, HELPER], input=json.dumps(req), text=True, capture_output=True)
if r.returncode != 0:
    sys.exit('ошибка пережатия снимков:\n%s' % (r.stderr or r.stdout).strip())
res = json.loads(r.stdout)

lines = ['// АВТОГЕНЕРАЦИЯ: python3 tools/import-new-photos.py — не править вручную.',
         '// Фото новых моделей версии 1.5.0 (свободные лицензии): снимки — файлами WebP в assets/photos,',
         '// здесь — галереи по моделям и атрибуция. Ключ снимка = имя файла без .webp.', '']
lines.append('export const NEW_GALLERY = ' + json.dumps(gallery, ensure_ascii=False, indent=1) + ';\n')
lines.append('export const NEW_CREDITS = ' + json.dumps(credits, ensure_ascii=False, indent=1) + ';\n')
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines))
print('моделей с галереей: %d; снимков: %d (%.2f МБ WebP); размер JS: %.0f КБ'
      % (len(gallery), res['written'], res['bytes'] / 1e6, os.path.getsize(OUT) / 1024))
