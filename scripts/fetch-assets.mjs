// Скачивает картинки из assets-manifest.json и готовит WebP для страницы.
// Запуск: npm run assets. Повторный запуск докачивает только недостающее.
import sharp from 'sharp';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(await readFile(path.join(root, 'assets-manifest.json'), 'utf8'));
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

const exists = (file) => stat(file).then((s) => s.size > 0, () => false);
const done = [], skipped = [], failed = [];

for (const { file, url } of manifest) {
  // Фото — до 1200px, иконки и аватар — до 512px
  const isImg = file.startsWith('img/');
  const limit = /\/q1-/.test(file) ? 1200 : 512;
  // Оригиналы картинок страницы лежат отдельно, в img/_src/
  const target = path.resolve(root, isImg ? file.replace(/^img\//, 'img/_src/') : file);
  try {
    if (!target.startsWith(root + path.sep)) throw new Error('путь вне папки проекта');
    if (await exists(target)) {
      skipped.push(file);
    } else {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = Buffer.from(await res.arrayBuffer());
      if (!data.subarray(0, 4).equals(PNG)) throw new Error('в ответе не PNG');
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, data);
      done.push(file);
    }
    if (isImg) {
      const out = path.resolve(root, file.replace(/\.png$/, '.webp'));
      await mkdir(path.dirname(out), { recursive: true });
      await sharp(target)
        .resize({ width: limit, height: limit, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 6 })
        .toFile(out);
    }
  } catch (e) {
    failed.push(`${file} — ${e.message}`);
  }
}

const print = (title, list) => console.log(`${title}: ${list.length}${list.map((x) => '\n  ' + x).join('')}`);
print('Скачано', done);
print('Уже было', skipped);
print('Не удалось', failed);
if (failed.length) process.exitCode = 1;
