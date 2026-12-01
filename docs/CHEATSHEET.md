# Шпаргалка по API (читайте её вместо исходников ядра)

Проект: /Users/macbookair/Documents/deepseek-harness/default-workspace/vykroyka · ES-модули · `node` (v24) · Python+PyMuPDF для картинок.
**Единицы — см. Ось Y вниз. Углы в градусах: 0° вправо, 90° вниз, 180° влево, 270° вверх; поворот + по часовой.** Точка `{x,y}`.

## geom.js (`import {…} from '../core/geom.js'`)
`P(x,y) add sub mul dot cross len dist lerp mid norm shift(p,dx,dy) same(a,b)` · `polar(p, угол, r)` · `along(a,b,d)` (на луче a→b в d от a) · `angleOf(a,b)` ·
`rotate(p, центр, угол)` · `perp(a,b,d)` (от a перпендикулярно a→b; d>0 вправо по ходу) · `perpFrom(p,a,b,d)` · `project(p,a,b)` · `reflect(p,a,b)` · `signedDistToLine(p,a,b)` ·
`intersectLines(a1,a2,b1,b2)` (прямые → точка|null) · `intersectSegments` → `{p,t,u}|null` · `intersectLineCircle(a,b,c,r)` → точки · `intersectCircles(c1,r1,c2,r2,'right'|'left')` → точка ·
`trianglePoint(a,b,ra,rb,side)` · `bisect(вершина,a,b,d)` · `angleBetween(в,a,b)` · `clamp round interp([[x,y],…],x)`.

## curves.js — всё возвращает ПОЛИЛИНИЮ (массив точек, концы включены)
`cubic(p0,c1,c2,p1)` · `quad(p0,c,p1)` · `arc(центр, from, to, cw)` · `arcByAngles(центр, r, старт°, размах°)` · `ellipseArc(центр,rx,ry,старт°,размах°)` ·
`tangentCurve(p0,p1,a0,a1,k0=.4,k1=.4)` (выход под углом a0, приход под углом a1 — главный инструмент) · `spline(точки,{a0,a1,k})` · `startTangent(pts) endTangent(pts)` (градусы).

## poly.js — операции над полилиниями
`polyLength pointAtLen(pts,d)→{p,angle} splitAtLen(pts,d)→[a,b] sliceLen(pts,d0,d1) closest(pts,p)→{p,d,dist,i} splitAtPoint trimBetween(pts,a,b) lengthBetween(pts,a,b) concat(...) extend(pts,d,atEnd) reversePts clonePts translatePts rotatePts mirrorXPts(pts,x0) mirrorPts(pts,a,b) mapPts`
`bbox signedArea polyArea isClockwise centroid pointInPoly intersections(a,b)→[{p,da,db}] intersectLine(pts,a,b)→[{p,i,d}] selfIntersections isSimple offsetPoly(pts,d,closed) resample simplify chordsAtY(pts,y) widthAtY(pts,y) chordsAtX`

## Piece (`import { Piece, pluralRu } from '../core/piece.js'`) — создаётся `ctx.piece({id,name,qty,fold,mirror,material,cuts,note})`
Контур по ГОТОВОЙ линии шва (без припусков) из рёбер. Построение (цепочкой): `pc.start(A).line(B,o).lines([..],o).curve(c1,c2,B,o).curveTan(B,a0,a1,{k0,k1,…o}).spline([pts],{a0,a1,k,…o}).arc(центр,to,cw,o).path(polyline,o).close(o)`
Опции ребра `o`: `{ edge:'имя', sa:число, hem:true (припуск на подгиб), fold:true (сгиб, припуск 0), kind:'seam|fold|hem|free' }`; подряд идущие куски с одним `edge` склеиваются в одно ребро.
Пометки: `dart(a,apex,b)` · `guide([pts],{style:'dash|dot|dashdot|solid',arrow:'end|both',label})` · `notch(p,n=1)` · `dot(p,{kind:'dot|cross|hole'})` · `button(p)` · `text(p,'строка',{size:.35,angle,anchor})` · `grain(a,b)`.
Анализ: `edgeLen(id) edgePts(id) hasEdge outline() bbox() size() area() centroid() validate() cutLines()`; преобразования `clone({id,name}) translate rotate(c,угол) mirrorX(x0) normalized()`; `Piece.rect(opts,w,h,{top,right,bottom,left},x0,y0)`.
`schematic:true` (опция Piece/ctx.rect) — прямоугольная деталь (длинный пояс, оборка, полотнище): в печати НЕ в натуральную величину, а схемой «прямоугольник W × H см» с размерами (ставьте для прямоугольников с длинной стороной > 40 см).
Количество: `qty`, `fold:true` (кроить на сгибе, начерчена половинка), `mirror:true` (зеркальные пары), `material` main|lining|interfacing|rib|contrast|knit|elastic, либо `cuts:[{qty,fold,mirror,material,label}]`.

## Модель (экспорт default — массив в src/models/<семейство>.js)
```js
{ id:'skirt-straight', name:'Юбка прямая', category:'skirts', audience:['women'], summary:'…', level:1,
  measures:['waist','hip','waistToHip'],      // ТОЧНО те мерки, что читает build
  hem:3,
  params:[ {id,label,type:'number',unit:'см',min,max,step,default,help} | {id,label,type:'select',options:[{value,label}],default} | {id,label,type:'bool',default} ],  // default/min/max — числа или (m,aud,p)=>число
  info:{ fabrics:'…', notions:'…', steps:['…'] },
  build(ctx){ …; return { pieces:[…], matches:[…], checks:[…], notes:[…] }; } }
```
`ctx`: `m` (все мерки, полные обхваты), `p` (параметры), `aud` (women|men|girls|boys), `sa`, `hem`, `piece(opts)`, `rect(opts,w,h,edges,x0,y0)`.
`matches`: `{a:'деталь.ребро'|[..], b:…, ease?:0, ratio?, tol?:.5, mulA?, mulB?, label}` (проверка: длина(b) ≈ длина(a)+ease). `checks`: `{name, got, want, tol}`.
Мерки (все числа есть в `m`): height bust waist hip neck shoulder backWidth chestWidth bustSpan bustHeight underbust backLength frontLength armLength upperArm wrist waistToHip rise waistHeight inseam thigh knee ankle head palm palmLength.
Прибавки: `import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase, BELT_EASE } from '../blocks/ease.js'`.

## Инструменты
* `node tests/run.mjs --only=<подстрока id> [--quick] [--verbose]` — автотест (размеры × параметры; вытачки/шов/матчи/checks/припуски).
* `node tools/preview-model.mjs <id> --aud=women --size=46 --param=length=60 --m=waist=70 --sa --cols=3 --w=1600 --tag=x` → `.cache/preview/<id>-<aud>-<size>[-tag].png`; затем **read_image** на PNG.
* `python3 tools/svg2png.py вход.svg|pdf выход.png [ширина] [страница]`.
* Размеры по умолчанию: women 46, men 50, girls/boys 128. Таблица: `SIZES` в measures/catalog.js; `testSizes(aud)`.

## Формат Scene (вывод; его строит src/output/scene.js, рисуют svg.js и pdf.js)
```js
Scene = { width, height,                              // см, размер раскладки целиком (с полями)
  pieces: [{ id, name, x, y, w, h }],                 // прямоугольник каждой детали в раскладке (см) — для схемы сборки и подсветки
  prims:  [ Prim ] }                                  // порядок рисования
Prim = { d: [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], ['Z']],   // координаты раскладки, см
         stroke: '#000'|null, fill: '#000'|null, w: 0.02 (толщина линии, см), dash: [a,b]|null, cap:'butt'|'round', join:'miter'|'round' }
```
Текст в Scene — уже контурами (заливка fill) из `font.js` (`textPaths(str,{size,bold,anchor,angle,x,y})`, `measureText`, `wrapText`, `pathsToD`, `pathsBBox`).

## Правила работы агентов (важно)
* **Пишите файлы СРАЗУ и маленькими порциями** (первый рабочий файл — в первые ~10 минут), не копите всё в голове. Запускайте тест после каждой модели.
* Ведите `docs/progress/<ваше_имя>.md`: что готово, что в работе, что осталось, нюансы API. Если вас оборвут — преемник продолжит по этому файлу.
* Всё в рабочем состоянии: не оставляйте файл с синтаксической ошибкой — он ломает загрузку у остальных.
* Лимит времени ~25 минут: когда подходит — доведите до согласованного состояния, обновите progress-файл, пришлите краткий итог.
* Не читайте исходники ядра целиком — этой шпаргалки достаточно; смотрите конкретную функцию через grep.
