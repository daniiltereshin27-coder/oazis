// Генерируем из готовых WebP. Оригиналы и файлы для экранов с высоким DPR остаются на месте.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

await mkdir('img/variants', { recursive: true });
for (const [file, widths] of [
  ['hero/hero-day-2400', [1680]],
  ['hero/hero-night-2400', [1680]],
  ['adv/adv-1', [480]], ['adv/adv-2', [480]], ['adv/adv-3', [480]],
  ['quiz/q1-outdoor', [480, 832]], ['quiz/q1-indoor', [480, 832]],
]) {
  const name = file.split('/').pop().replace(/-2400$/, '');
  for (const width of widths) {
    await sharp('img/' + file + '.webp').resize(width)
      .webp({ quality: 87, effort: 6 }).toFile(`img/variants/${name}-${width}.webp`);
  }
}

// На узком экране видна только часть фотографии. Сохраняем масштаб и точку фокуса
// из .hero__stage (76%). Для ряби оставляем запас по обе стороны от видимой области.
const width = 750;
const portrait = sharp('img/hero/hero-day-2400.webp')
  .extract({ left: Math.round((2400 - 2 * width) * 0.76), top: 0, width: 2 * width, height: 1350 })
  .resize(width);
await portrait.clone().webp({ quality: 82, effort: 6 }).toFile('img/variants/hero-day-portrait.webp');

// Главное фото — самый тяжёлый файл страницы. AVIF вдвое легче, WebP остаётся для старых браузеров.
const avif = { quality: 50, effort: 6 };
await portrait.clone().avif(avif).toFile('img/variants/hero-day-portrait.avif');
for (const name of ['hero-day', 'hero-night']) {
  for (const size of [1200, 1680, 2400]) {
    await sharp(`img/hero/${name}-2400.webp`).resize(size).avif(avif).toFile(`img/variants/${name}-${size}.avif`);
  }
}
