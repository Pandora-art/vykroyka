// Всё, что нужно интерфейсу и тестам от модуля вывода.
export { buildScene, SCHEMATIC_MAX, fmt } from './scene.js';
export { previewSvg, thumbnailSvg, sceneToSVG } from './svg.js';
export { estimateFabric } from './fabric.js';
export { cutOutline } from './allowance.js';
export { layoutBoxes, A4_W, A4_H } from './layout.js';
export { makeFullPdf, makeTiledPdf, tileInfo, drawTitlePage } from './pdf.js';
