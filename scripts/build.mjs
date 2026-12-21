// У одностраничного сайта весь минифицированный CSS помещается в ~9 КБ с Brotli.
import { copyFile, cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { extname, basename } from 'node:path';
import { runInNewContext } from 'node:vm';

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
const page = async (file) => (await readFile(file, 'utf8')).replace('<link rel="stylesheet" href="css/style.css">', () => '<style>' + style.code + '</style>')
  .replace(/<!--[^]*?-->/g, '').replace(/\n[ \t]+/g, '\n');
for (const file of await readdir('js')) {
  if (!file.endsWith('.js')) continue;
  const source = await readFile('js/' + file, 'utf8');
  const { code } = await transform(source, options);
  await writeFile('dist/js/' + file, code);
}

// Вопросы и ответы вписываем в страницу сразу, чтобы поисковики видели их без скриптов
const sandbox = { window: {} };
for (const file of ['faq-config.js', 'faq.js']) runInNewContext(await readFile('js/' + file, 'utf8'), sandbox);
const { html: faq, schema } = sandbox.window.FAQ;
const index = await page('index.html');
if (!index.includes('<div class="faq__list"></div>')) throw new Error('В index.html нет места для вопросов: .faq__list');
await writeFile('dist/index.html', index
  .replace('<div class="faq__list"></div>', () => '<div class="faq__list">' + faq + '</div>')
  .replace('</head>', () => '<script type="application/ld+json">' + schema + '</script>\n</head>'));
await writeFile('dist/privacy.html', await page('privacy.html'));
for (const file of ['robots.txt', 'sitemap.xml', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png']) await copyFile(file, 'dist/' + file);
await copyFile('hosting/privacy.htaccess', 'dist/.htaccess');
console.log('Готово: dist/');
