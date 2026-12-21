// У одностраничного сайта весь минифицированный CSS помещается в ~9 КБ с Brotli.
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { extname, basename } from 'node:path';

const options = { minify: true, charset: 'utf8', target: ['es2020', 'safari15'] };
await mkdir('dist/js', { recursive: true });
for (const dir of ['fonts', 'img']) {
  await cp(dir, 'dist/' + dir, {
    recursive: true,
    filter: source => {
      // Windows отдаёт пути с обратными слешами.
      const path = source.replaceAll('\\', '/');
      return basename(path) !== '_src' &&
        (!extname(path) || /\.(woff2|webp)$/.test(path) || path === 'fonts/OFL.txt' || path === 'img/og.jpg');
    },
  });
}
const css = await readFile('css/style.css', 'utf8');
const style = await transform(css.replaceAll('../fonts/', 'fonts/'), { ...options, loader: 'css' });
const html = await readFile('index.html', 'utf8');
const output = html.replace('<link rel="stylesheet" href="css/style.css">', () => '<style>' + style.code + '</style>')
  .replace(/<!--[^]*?-->/g, '').replace(/\n[ \t]+/g, '\n');
for (const file of await readdir('js')) {
  if (!file.endsWith('.js')) continue;
  const source = await readFile('js/' + file, 'utf8');
  const { code } = await transform(source, options);
  await writeFile('dist/js/' + file, code);
}
await writeFile('dist/index.html', output);
console.log('Готово: dist/');
