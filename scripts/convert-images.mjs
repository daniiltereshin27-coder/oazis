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

// Картинка для соцсетей (Open Graph)
await sharp('img/hero-day.png').resize(1200, 630, { fit: 'cover', position: 'right' })
  .jpeg({ quality: QUALITY }).toFile('img/og.jpg');
console.log('img/og.jpg');
