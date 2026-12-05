// Схемы лапок: простые узнаваемые рисунки в SVG (data URL), рисуются кодом — работают офлайн.
// Схема нужна там, где нет фотографии, и как «разрез» — чтобы понять устройство лапки.

const C = '#3b332b', A = '#c2552f', L = '#8a7f72';
const W = 220, H = 160;

const frame = (body, label) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" rx="10" fill="#faf6f0"/>
  <g fill="none" stroke="${C}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${body}</g>
  <text x="${W / 2}" y="${H - 10}" font-size="12" fill="${L}" text-anchor="middle" font-family="sans-serif">${label}</text>
</svg>`;

/** Стойка (shank) — общая часть почти у всех лапок. */
const shank = (x = 96) => `<path d="M${x} 18 v26" /><path d="M${x - 10} 18 h20 v10 h-20 z"/>`;

export function footSvg(scheme, label) {
  let body = '';
  switch (scheme) {
    case 'universal':
      body = `${shank()}<path d="M56 60 h108 a10 10 0 0 1 10 10 v20 h-128 v-20 a10 10 0 0 1 10 -10 z"/>
        <path d="M50 100 h120" stroke="${L}"/><path d="M108 84 v22" stroke="${A}" stroke-width="3"/>
        <path d="M56 60 h108 v6 h-108 z" fill="#ede4d8" stroke="none"/>`;
      break;
    case 'zipper':
      body = `${shank()}<path d="M96 60 h40 a8 8 0 0 1 8 8 v26 h-48 z"/>
        <path d="M50 100 h120" stroke="${L}"/><path d="M96 84 v22" stroke="${A}" stroke-width="3"/>
        <path d="M50 96 h40" stroke="${L}" stroke-dasharray="3 3"/>`;
      break;
    case 'concealed':
      body = `${shank()}<path d="M60 62 h100 a10 10 0 0 1 10 10 v24 h-120 v-24 a10 10 0 0 1 10 -10 z"/>
        <path d="M86 76 v24 M134 76 v24" stroke="${A}" stroke-width="3"/>
        <path d="M50 100 h120" stroke="${L}"/>`;
      break;
    case 'blindhem':
      body = `${shank()}<path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z"/>
        <path d="M110 62 v14" stroke="${A}" stroke-width="4"/><path d="M110 76 l-10 22 h20 z" fill="#ddd2c4"/>
        <path d="M50 96 h120" stroke="${L}"/>`;
      break;
    case 'buttonhole':
      body = `<path d="M40 52 h140 a8 8 0 0 1 8 8 v34 h-156 v-34 a8 8 0 0 1 8 -8 z" fill="#eee7dd"/>
        <path d="M40 52 h140 a8 8 0 0 1 8 8 v34 h-156 v-34 a8 8 0 0 1 8 -8 z"/>
        <path d="M60 68 h50" stroke="${L}"/><rect x="118" y="60" width="26" height="26" rx="4" fill="#fff" stroke="${A}"/>
        <path d="M131 66 v14" stroke="${A}"/><path d="M150 94 h20" stroke="${L}" stroke-dasharray="2 3"/>`;
      break;
    case 'button':
      body = `${shank()}<path d="M96 58 h10" /><path d="M70 84 h20 v10 h-20 z" fill="#fff"/><path d="M120 84 h20 v10 h-20 z" fill="#fff"/>
        <path d="M80 94 v14 M130 94 v14" stroke="${A}"/><circle cx="108" cy="104" r="8" fill="none" stroke="${A}"/>`;
      break;
    case 'overcast':
      body = `${shank()}<path d="M54 62 h110 a10 10 0 0 1 10 10 v22 h-130 v-22 a10 10 0 0 1 10 -10 z"/>
        <path d="M150 74 h22 l-8 18 h-14 z" fill="#e6dbcd" stroke="${A}"/><path d="M50 96 h120" stroke="${L}"/>`;
      break;
    case 'satin':
      body = `${shank()}<path d="M46 60 h130 a10 10 0 0 1 10 10 v26 h-150 v-26 a10 10 0 0 1 10 -10 z"/>
        <rect x="66" y="72" width="90" height="16" rx="6" fill="none" stroke="${A}" stroke-dasharray="4 3"/>`;
      break;
    case 'walking':
      body = `${shank()}<path d="M54 58 h108 v10 h-108 z" fill="#efe6d9"/>
        <path d="M54 68 v30 h108 v-30" /><path d="M62 78 h92" stroke="${L}"/>
        <path d="M70 96 v8 M86 96 v8 M102 96 v8 M118 96 v8 M134 96 v8" stroke="${A}" stroke-width="3"/>`;
      break;
    case 'edge':
      body = `${shank()}<path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z"/>
        <path d="M110 64 v20" stroke="${A}" stroke-width="4"/><path d="M96 84 h28" stroke="${A}" stroke-width="3"/>
        <path d="M50 96 h120" stroke="${L}"/>`;
      break;
    case 'ruffler':
      body = `<path d="M60 50 h80 a8 8 0 0 1 8 8 v16 h-96 v-16 a8 8 0 0 1 8 -8 z"/>
        <path d="M44 76 h132 l-14 26 h-24 l-10 -14 h-40 l-10 14 h-24 z" fill="#efe6d9"/>
        <path d="M96 50 v-14 h18" /><circle cx="120" cy="36" r="6" fill="none" stroke="${A}"/>`;
      break;
    case 'cording':
      body = `${shank()}<path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z"/>
        <path d="M72 96 v-14 M98 96 v-14 M124 96 v-14 M150 96 v-14" stroke="${A}" stroke-width="3"/>
        <path d="M50 96 h120" stroke="${L}"/>`;
      break;
    case 'teflon':
      body = `${shank()}<path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z" fill="#ffffff"/>
        <path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z"/>
        <path d="M96 70 v20" stroke="${A}" stroke-width="3"/>`;
      break;
    case 'darning':
      body = `<path d="M62 56 h96"/><path d="M62 56 v10 M158 56 v10"/>
        <path d="M74 66 a6 6 0 1 0 12 0 M134 66 a6 6 0 1 0 12 0" stroke="${L}"/>
        <path d="M86 96 h48 a10 10 0 0 0 10 -10 v-12" stroke="${A}"/>`;
      break;
    case 'opentoe':
      body = `${shank()}<path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z"/>
        <path d="M80 70 h60 v28 h-60 z" fill="none" stroke="${A}"/><path d="M50 96 h120" stroke="${L}"/>`;
      break;
    default:
      body = `${shank()}<path d="M56 62 h108 a10 10 0 0 1 10 10 v22 h-128 v-22 a10 10 0 0 1 10 -10 z"/>`;
  }
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(frame(body, label));
}
