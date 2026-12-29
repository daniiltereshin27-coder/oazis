// У одностраничного сайта весь минифицированный CSS помещается в ~9 КБ с Brotli.
import { copyFile, cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { transform } from 'esbuild';
import { extname, basename } from 'node:path';
import { runInNewContext } from 'node:vm';

const options = { minify: true, charset: 'utf8', target: ['es2020', 'safari15'] };
await mkdir('dist/js', { recursive: true });
// В повторной сборке могли остаться фото отключённой секции «Наши работы».
await rm('dist/img/works', { recursive: true, force: true });
for (const dir of ['fonts', 'img']) {
  await cp(dir, 'dist/' + dir, {
    recursive: true,
    filter: source => {
      // Windows отдаёт пути с обратными слешами.
      const path = source.replaceAll('\\', '/');
      return basename(path) !== '_src' && path !== 'img/works' &&
        (!extname(path) || /\.(woff2|webp|avif)$/.test(path) || path === 'fonts/OFL.txt' || path === 'img/og.jpg');
    },
  });
}
const css = await readFile('css/style.css', 'utf8');
const style = await transform(css.replaceAll('../fonts/', 'fonts/'), { ...options, loader: 'css' });
// Вставляем очередь счётчика в head без дополнительного сетевого запроса.
const metrika = await transform(await readFile('js/metrika.js', 'utf8'), options);
const page = async (file) => (await readFile(file, 'utf8')).replace('<link rel="stylesheet" href="css/style.css">', () => '<style>' + style.code + '</style>')
  .replace('<script src="js/metrika.js" defer></script>', () => '<script>' + metrika.code + '</script>')
  .replace(/<!--[^]*?-->/g, '').replace(/\n[ \t]+/g, '\n');

// Хостинг хранит скрипты в кеше браузера неделю. Версия в адресе меняется вместе с содержимым,
// поэтому новая страница никогда не запустится со старым скриптом.
const versions = {};
const versioned = (text) => text.replace(/js\/([\w-]+\.js)(?=["'`])/g, (path, file) => {
  if (!versions[file]) throw new Error('Нет версии для ' + path);
  return path + '?v=' + versions[file];
});
const scripts = (await readdir('js')).filter((file) => file.endsWith('.js') && file !== 'metrika.js');
// main.js сам подключает ripple.js, поэтому обрабатывается последним
for (const file of scripts.sort((a, b) => (a === 'main.js') - (b === 'main.js'))) {
  let { code } = await transform(await readFile('js/' + file, 'utf8'), options);
  if (file === 'main.js') code = versioned(code);
  versions[file] = createHash('sha256').update(code).digest('hex').slice(0, 8);
  await writeFile('dist/js/' + file, code);
}

// Вопросы и ответы вписываем в страницу сразу, чтобы поисковики видели их без скриптов
const sandbox = { window: {} };
for (const file of ['faq-config.js', 'faq.js']) runInNewContext(await readFile('js/' + file, 'utf8'), sandbox);
const { html: faq, schema } = sandbox.window.FAQ;
const index = versioned(await page('index.html'));
if (!index.includes('<div class="faq__list"></div>')) throw new Error('В index.html нет места для вопросов: .faq__list');
await writeFile('dist/index.html', index
  .replace('<div class="faq__list"></div>', () => '<div class="faq__list">' + faq + '</div>')
  .replace('</head>', () => '<script type="application/ld+json">' + schema + '</script>\n</head>'));
await writeFile('dist/privacy.html', await page('privacy.html'));
for (const file of ['robots.txt', 'sitemap.xml', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png']) await copyFile(file, 'dist/' + file);
await copyFile('hosting/privacy.htaccess', 'dist/.htaccess');
await copyFile('licenses/react-bits.txt', 'dist/react-bits-license.txt');

// Список допустимых ответов для PHP берётся из той же конфигурации, что и квиз.
runInNewContext(await readFile('js/quiz-config.js', 'utf8'), sandbox);
const { steps, gifts, channels } = sandbox.window.QUIZ_CONFIG;
const { place, size, material, extras, when } = Object.fromEntries(steps.map(s => [s.id, s]));
const values = options => options.map(o => o.value);
const fields = {
  materials: Object.fromEntries(place.options.map(o => [
    o.value, values(o.indoor && material.optionsIndoor || material.options),
  ])),
  limits: size.limits, step: size.step, extras: values(extras.options), when: values(when.options),
  gifts: values(gifts), channels: values(channels),
};
await mkdir('dist/api/phpmailer', { recursive: true });
for (const file of ['lead.php', 'storage.php', 'uploads.php', 'download.php', '.user.ini',
  'phpmailer/Exception.php', 'phpmailer/PHPMailer.php', 'phpmailer/SMTP.php', 'phpmailer/LICENSE']) {
  await copyFile('api/' + file, 'dist/api/' + file);
}
await writeFile('dist/api/quiz-fields.json', JSON.stringify(fields));
console.log('Готово: dist/');
