# scene2 — прогресс (зона: src/output/layout.js, scene.js, svg.js, fabric.js, index.js, tests/scene.test.mjs)

## План
1. layout.js (shelf-упаковка)  2. scene.js  3. svg.js  4. fabric.js  5. index.js  6. tests/scene.test.mjs

## Статус
- [13:45] начал, прочитал CHEATSHEET/allowance/font. Пишу layout.js.

## Решения (для преемника)
- Prim расширен полями role ('cut'|'stitch'|'grain'|'dart'|'guide'|'fold'|'notch'|'dot'|'label'|'hdr'), pid (id детали) — для раскраски в svg.js и подсветки в UI. Для печати stroke/fill — чёрные.
- Подпись детали ставится в точке максимального удаления от краёв (сетка), с проверкой «влезает ли прямоугольник»; не влезает — над деталью.
