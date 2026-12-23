// Готовит WebP для первого экрана и преимуществ. Оригиналы не изменяет.
// Запуск: npm run images
import sharp from 'sharp';
import { mkdir, stat } from 'node:fs/promises';

const QUALITY = 82;
const jobs = [
  { src: 'img/hero-day.png', out: 'img/hero/hero-day', widths: [2400, 1200] },
  { src: 'img/hero-night.png', out: 'img/hero/hero-night', widths: [2400, 1200] },
  { src: 'img/adv-1.jpg', out: 'img/adv/adv-1' },
  { src: 'img/adv-2.jpg', out: 'img/adv/adv-2' },
  { src: 'img/adv-3.jpg', out: 'img/adv/adv-3' },
];

await mkdir('img/hero', { recursive: true });
await mkdir('img/adv', { recursive: true });

for (const { src, out, widths } of jobs) {
  for (const width of widths ?? [null]) {
    const file = `${out}${width ? `-${width}` : ''}.webp`;
    let image = sharp(src);
    if (width) image = image.resize({ width, withoutEnlargement: true });
    await image.webp({ quality: QUALITY, effort: 6 }).toFile(file);
    console.log(file, Math.round((await stat(file)).size / 1024) + ' КБ');
  }
}

// «Наши работы»: снимки с оазис73.рф. TODO: outdoor — только обложка 270 px, заменить оригиналом
await mkdir('img/works', { recursive: true });
for (const [name, widths] of [['ultra', [768, 480]], ['compact', [900, 480, 1200]], ['protivotok', [900, 480, 1200]],
  ['ultra-lanes', [1156]], ['ultra-jacuzzi', [1000]], ['outdoor', [270]]]) {
  for (const [i, width] of widths.entries()) {
    await sharp(`img/_src/works/${name}.webp`).resize({ width, withoutEnlargement: true })
      // Крупные кадры для просмотра во весь экран сжимаем сильнее
      .webp({ quality: width >= 1000 ? 70 : QUALITY, effort: 6 }).toFile(`img/works/${name}${i ? '-' + width : ''}.webp`);
  }
}

// Картинка для соцсетей (Open Graph)
await sharp('img/hero-day.png').resize(1200, 630, { fit: 'cover', position: 'right' })
  .jpeg({ quality: QUALITY }).toFile('img/og.jpg');
console.log('img/og.jpg');
