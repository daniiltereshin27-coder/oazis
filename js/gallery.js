// Адаптация Accordion Gallery и Masonry из React Bits. Лицензия в licenses/react-bits.txt.
(() => {
  const covers = document.querySelector('.gallery__covers');
  const dialog = document.querySelector('#album');
  const grid = dialog.querySelector('.album__grid');

  // Размеры миниатюр позволяют разложить мозаику до загрузки файлов.
  const album = (title, rows) => ({
    title,
    photos: rows.map(([name, width, height, alt]) => ({
      width, height, alt,
      preview: 'img/gallery/preview/' + name + '.webp',
      src: 'img/gallery/' + name + '.webp',
      avif: 'img/gallery/' + name + '.avif',
    })),
  });
  const albums = [
    album('Бассейны на улице', [
      ['09-outdoor', 480, 360, 'Бассейн с деревянной террасой среди сосен'],
      ['02-outdoor', 480, 640, 'Уличный бассейн со ступенями рядом с деревянной верандой'],
      ['12-outdoor', 480, 360, 'Бассейн под прозрачным раздвижным павильоном'],
      ['10-outdoor', 480, 480, 'Уличный бассейн с раздвижной площадкой'],
      ['11-outdoor', 480, 640, 'Небольшой бассейн с каменной облицовкой борта'],
      ['08-outdoor', 480, 360, 'Бассейн с рулонным покрытием на террасе в лучах заката'],
    ]),
    album('Бассейны в помещении', [
      ['01-indoor', 480, 640, 'Бассейн с изумрудной отделкой и подсветкой по периметру'],
      ['05-indoor', 480, 360, 'Переливной бассейн в зале с панорамными окнами'],
      ['04-indoor', 480, 360, 'Лестница бассейна с тёмно-зелёной отделкой и зона отдыха у окон'],
      ['07-indoor', 480, 480, 'Угловая купель с голубой контурной подсветкой'],
      ['03-indoor', 480, 641, 'Бирюзовый бассейн у входа в сауну'],
      ['06-indoor', 480, 640, 'Крытый бассейн под высоким деревянным потолком'],
    ]),
    album('Этапы строительства', [
      ['23-construction', 480, 360, 'Армирование основания бассейна в котловане'],
      ['29-construction', 480, 270, 'Деревянная опалубка и арматура стен бассейна'],
      ['31-construction', 480, 640, 'Арматурная сетка над утеплённым основанием'],
      ['22-construction', 480, 360, 'Кладка стен чаши и наружное утепление'],
      ['30-construction', 480, 360, 'Блочные стены чаши с бетонным основанием'],
      ['27-construction', 480, 360, 'Бетонная чаша и круглая купель в строящемся помещении'],
      ['28-construction', 480, 639, 'Вид изнутри чаши на бетонную лестницу'],
      ['33-construction', 480, 360, 'Бетонные ступени рядом с круглой купелью'],
      ['26-construction', 480, 360, 'Чаша бассейна при свете прожектора'],
      ['25-construction', 480, 222, 'Готовая отделка серой чаши со ступенями до заполнения водой'],
      ['24-construction', 480, 1040, 'Угловые ступени с серой облицовкой крупным планом'],
      ['52-construction', 480, 360, 'Стены из блоков и бетонные ступени в чаше уличного бассейна'],
      ['53-construction', 480, 360, 'Бетонная лестница и широкая скамья в чаше бассейна перед отделкой'],
      ['54-construction', 480, 360, 'Чаша уличного бассейна с голубой отделкой и встроенными ступенями до заполнения водой'],
    ]),
    album('Инженерное оборудование', [
      ['16-equipment', 480, 641, 'Насос, фильтр и щит управления в помещении с деревянной отделкой'],
      ['14-equipment', 480, 360, 'Два фильтра и трубопроводы в подземном помещении'],
      ['13-equipment', 480, 641, 'Система фильтрации и дозирования в техническом помещении'],
      ['15-equipment', 480, 360, 'Оборудование водоподготовки на открытой площадке'],
      ['17-equipment', 480, 641, 'Узел фильтрации с синим баком'],
      ['50-equipment', 480, 360, 'Насосы, фильтр и синий бак в техническом помещении бассейна'],
      ['46-equipment', 480, 640, 'Разводка труб бассейна с маркировкой контуров и запорными кранами'],
      ['49-equipment', 480, 360, 'Два циркуляционных насоса рядом с большим фильтром бассейна'],
      ['47-equipment', 480, 640, 'Распределительные коллекторы с манометрами и кранами в насосной бассейна'],
      ['51-equipment', 480, 360, 'Щит управления и трубопроводы водоподготовки бассейна со стрелками направления потока'],
      ['48-equipment', 480, 640, 'Насосы и станция дозирования реагентов для очистки воды в бассейне'],
    ]),
    album('Сауны и хаммамы', [
      ['21-spa', 480, 640, 'Сауна с реечным потолком и панно из спилов дерева'],
      ['34-spa', 480, 639, 'Хаммам с мозаикой и золотистой подсветкой арки'],
      ['39-spa', 480, 360, 'Сауна с подсвеченной соляной стеной'],
      ['18-spa', 480, 639, 'Полки из светлого дерева со скрытой подсветкой'],
      ['35-spa', 480, 639, 'Хаммам с бирюзовой подсветкой над чашей'],
      ['19-spa', 480, 479, 'Сауна с тёплой подсветкой под спинками полков'],
      ['44-spa', 480, 360, 'Вход в хаммам с мозаичным потолком'],
      ['20-spa', 480, 480, 'Парная с деревянной отделкой и подсвеченной стеной'],
      ['37-spa', 480, 639, 'Мозаичные лежаки при фиолетовой подсветке'],
      ['40-spa', 480, 360, 'Тёмные полки вдоль соляной стены'],
      ['45-spa', 480, 640, 'Купольный потолок и лежак в хаммаме'],
      ['36-spa', 480, 360, 'Вход в зону отдыха за стеклом с рисунком листьев'],
      ['38-spa', 480, 639, 'Арочная ниша с зелёной подсветкой и белой чашей'],
      ['41-spa', 480, 640, 'Изогнутый мозаичный лежак под настенными светильниками'],
      ['43-spa', 480, 639, 'Зелёная мозаика и чаша в хаммаме'],
      ['42-spa', 480, 270, 'Облицовка светлых лежаков в процессе монтажа'],
      ['55-spa', 480, 360, 'Интерьер сауны с деревянными полками и подсвеченным панно из спилов дерева'],
      ['56-spa', 480, 639, 'Печь-каменка с белыми камнями у стены с контурной подсветкой в сауне'],
    ]),
  ];

  // Каждый следующий снимок ставим в самую короткую колонку.
  function layout() {
    const width = grid.clientWidth;
    if (!width) return;
    const columns = width < 600 ? 2 : width < 900 || grid.childElementCount < 10 ? 3 : 4;
    const gap = width < 600 ? 8 : 14;
    const tileWidth = (width - gap * (columns - 1)) / columns;
    const heights = Array(columns).fill(0);
    for (const tile of grid.children) {
      const col = heights.indexOf(Math.min(...heights));
      const img = tile.firstElementChild;
      tile.style.width = tileWidth + 'px';
      tile.style.left = col * (tileWidth + gap) + 'px';
      tile.style.top = heights[col] + 'px';
      heights[col] += tileWidth * Number(img.getAttribute('height')) / Number(img.getAttribute('width')) + gap;
    }
    grid.style.height = Math.max(...heights) - gap + 'px';
  }
  new ResizeObserver(layout).observe(grid);

  function openAlbum({ title, photos }) {
    dialog.querySelector('h2').textContent = title;
    grid.replaceChildren(...photos.map((photo, i) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.setAttribute('aria-haspopup', 'dialog');
      tile.style.animationDelay = Math.min(i, 8) * 35 + 'ms';
      const img = new Image(photo.width, photo.height);
      img.alt = photo.alt;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.src = photo.preview;
      tile.append(img);
      tile.onclick = () => window.Oasis.openViewer(title, photos, i);
      return tile;
    }));
    dialog.showModal();
    layout();
    grid.parentElement.scrollTop = 0;
  }

  const template = document.getElementById('gallery-cover');
  let active;
  const expand = (cover) => {
    if (active === cover) return;
    active?.classList.remove('is-active');
    cover.classList.add('is-active');
    active = cover;
  };
  const buttons = albums.map((item, index) => {
    const cover = template.content.firstElementChild.cloneNode(true);
    const hero = item.photos[0];
    cover.querySelector('source').srcset = hero.avif;
    cover.querySelector('img').src = hero.src;
    cover.querySelector('.cover__count').textContent = item.photos.length + ' фото';
    cover.querySelector('.cover__label').textContent = item.title;
    cover.querySelector('strong').textContent = item.title;
    cover.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') expand(cover);
    });
    cover.addEventListener('focus', () => {
      if (cover.matches(':focus-visible')) expand(cover);
    });
    cover.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      buttons[(index + by + buttons.length) % buttons.length].focus();
    });
    cover.addEventListener('click', (e) => {
      // На сенсорном экране первое касание раскрывает обложку, второе открывает альбом.
      const wasActive = active === cover;
      expand(cover);
      if (wasActive || !e.detail) openAlbum(item);
    });
    covers.append(cover);
    return cover;
  });
  expand(buttons[0]);
})();
