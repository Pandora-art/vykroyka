#!/usr/bin/env python3
"""Пережимает снимки в WebP — общий помощник сборочных скриптов «Выкройки».

Запускать напрямую обычно не нужно: его вызывают tools/photos-migrate.mjs
(одноразовый переход 1.5.0 → 1.5.1) и tools/import-new-photos.py.

Вход — JSON со stdin:
  {
    "out": "assets/photos",        папка для готовых файлов
    "quality": 80,                 качество WebP (0–100)
    "maxWidth": 500, "maxHeight": 620,   во что вписывать (если задано)
    "maxBytes": 80*1024,           предел на файл (качество понижается, пока не влезет)
    "items": [
      {"id": "belt_sewing", "b64": "<base64 картинки>"},
      {"id": "g_mens_henley_1", "path": "assets/photos-1.5/mens-henley__1.jpg"},
      {"id": "cat_bags", "b64": "...", "keepSize": true}
    ]
  }

Выход — JSON в stdout: {"written": N, "bytes": total, "files": {"id": size, …}}.
Ошибка на любом снимке — код 1 и понятное сообщение в stderr.
"""
import base64
import io
import json
import os
import sys

from PIL import Image


def encode(im, quality, max_bytes):
    """WebP в пределах max_bytes: сначала понижаем качество, потом уменьшаем стороны."""
    q = int(quality)
    steps = [q, q - 4, q - 8, q - 12, q - 16, q - 20, q - 25]
    for qq in [x for x in steps if 25 <= x <= 100]:
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=qq, method=6, exact=False)
        if not max_bytes or buf.tell() <= max_bytes:
            return buf.getvalue()
    scale = im.copy()
    for _ in range(6):
        scale = scale.resize((max(64, int(scale.width * 0.9)), max(64, int(scale.height * 0.9))), Image.LANCZOS)
        for qq in (70, 62):
            buf = io.BytesIO()
            scale.save(buf, 'WEBP', quality=qq, method=6, exact=False)
            if buf.tell() <= max_bytes:
                return buf.getvalue()
    raise ValueError('не удалось уложиться в %d байт' % max_bytes)


def load(item):
    if item.get('path'):
        return Image.open(item['path'])
    if item.get('b64'):
        raw = item['b64']
        if ',' in raw[:64]:
            raw = raw.split(',', 1)[1]
        return Image.open(io.BytesIO(base64.b64decode(raw)))
    raise ValueError('у снимка нет ни path, ни b64')


def main():
    data = json.load(sys.stdin)
    out = data['out']
    quality = int(data.get('quality', 80))
    max_w = data.get('maxWidth')
    max_h = data.get('maxHeight')
    os.makedirs(out, exist_ok=True)
    files = {}
    for item in data['items']:
        ident = item['id']
        if not ident or '/' in ident or '\\' in ident:
            raise ValueError('плохой ключ снимка: %r' % ident)
        try:
            im = load(item)
            im = im.convert('RGB')
            if max_w and max_h:
                im.thumbnail((int(max_w), int(max_h)), Image.LANCZOS)
            body = encode(im, quality, item.get('maxBytes') or data.get('maxBytes'))
        except Exception as e:  # noqa: BLE001 — хотим понятное сообщение
            raise SystemExit('снимок %s: %s' % (ident, e))
        if len(body) < 200:
            raise SystemExit('снимок %s получился пустым (%d байт)' % (ident, len(body)))
        path = os.path.join(out, ident + '.webp')
        with open(path, 'wb') as f:
            f.write(body)
        files[ident] = len(body)
    print(json.dumps({'written': len(files), 'bytes': sum(files.values()), 'files': files}))


if __name__ == '__main__':
    main()
