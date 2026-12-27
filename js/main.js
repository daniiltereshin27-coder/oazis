(function () {
  'use strict';

  const CFG = window.QUIZ_CONFIG;
  const root = document.documentElement;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const params = new URLSearchParams(location.search);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /*
   * Контур воды на фото: доли ширины и высоты кадра, по часовой стрелке от верхнего угла.
   * Проверить и поправить: открыть страницу с ?debug=mask, клик по фото пишет координаты в консоль.
   */
  const WATER_MASK = [
    [0.7480, 0.1290],
    [1.0000, 0.6680],
    [1.0000, 0.6800],
    [0.7350, 1.0000],
    [0.6560, 1.0000],
    [0.4640, 0.4150],
  ];

  /* ===================== Яндекс Метрика ===================== */

  const counterOn = !!CFG.COUNTER_ID && location.hostname.replace(/^www\./, '') === CFG.COUNTER_HOST;
  if (counterOn) {
    // Очередь принимает цели сразу, сам скрипт загружается после страницы
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    window.ym(CFG.COUNTER_ID, 'init', { webvisor: true, clickmap: true, trackLinks: true, accurateTrackBounce: true });
    const load = () => {
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://mc.yandex.ru/metrika/tag.js';
      document.head.append(script);
    };
    if (document.readyState === 'complete') load(); else addEventListener('load', load, { once: true });
  }

  function goal(name, data) {
    if (counterOn) window.ym(CFG.COUNTER_ID, 'reachGoal', name, data);
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    if (link.protocol === 'tel:') goal('click_phone');
    else if (['t.me', 'wa.me', 'max.ru'].includes(link.hostname)) goal('click_messenger');
  });

  /* ===================== Отправка заявок ===================== */

  /**
   * Единая точка отправки всех форм сайта.
   * TODO: подключить CRM или почту. Пока данные только выводятся в консоль и никуда не уходят.
   * После подтверждения приёма вернуть { ok: true }, при ошибке выбросить исключение.
   */
  async function submitLead(data) {
    const utm = {};
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
      if (params.has(key)) utm[key] = params.get(key);
    }
    const lead = { ...data, utm, referrer: document.referrer, time: new Date().toISOString() };
    console.log('[заявка — заглушка]', lead);
    return { demo: true };
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const demoNotice = 'Демо-режим. Заявка не отправлена. Для связи позвоните по номеру +7 (8422) 44-55-98.';

  async function submitWithStatus(button, data) {
    const controls = $$('input:enabled, button:enabled', button.form);
    const status = document.createElement('span');
    status.className = 'btn__status';
    status.setAttribute('role', 'status');
    button.append(status);
    const setStatus = (state, label) => {
      button.dataset.status = state;
      button.setAttribute('aria-label', label);
      status.textContent = label;
    };
    controls.forEach((control) => { control.disabled = true; });
    button.form.classList.add('is-submitting');
    setStatus('pending', 'Обработка…');
    try {
      // Минимальная длительность исключает вспышку индикатора при быстром ответе.
      const [result] = await Promise.all([window.Oasis.submitLead(data), wait(400)]);
      if (result?.demo === true) return false;
      if (result?.ok !== true) throw new Error('Нет подтверждения приёма заявки');
      setStatus('success', 'Отправлено');
      await wait(650);
      return true;
    } finally {
      button.form.classList.remove('is-submitting');
      status.remove();
      delete button.dataset.status;
      button.removeAttribute('aria-label');
      controls.forEach((control) => { control.disabled = false; });
    }
  }

  /* ===================== Телефон ===================== */

  // Возвращает до 10 цифр номера без кода страны
  function phoneDigits(value) {
    const d = value.replace(/\D/g, '');
    // Вставлен номер без кода страны, например 8422445598
    if (d.length === 10 && !value.includes('+')) return d;
    return d.replace(/^[78]/, '').slice(0, 10);
  }

  function formatPhone(d) {
    let s = '+7 (' + d.slice(0, 3);
    if (d.length >= 3) s += ') ' + d.slice(3, 6);
    if (d.length > 6) s += '-' + d.slice(6, 8);
    if (d.length > 8) s += '-' + d.slice(8, 10);
    return s;
  }

  function attachPhoneMask(input) {
    let prev = '';
    input.addEventListener('input', (e) => {
      const caret = input.selectionStart;
      let digits = phoneDigits(input.value);
      // Стёрли скобку, пробел или дефис — убираем и цифру перед ними, иначе курсор застрянет
      if (e.inputType === 'deleteContentBackward' && digits && digits === prev && caret === input.value.length) {
        digits = digits.slice(0, -1);
      }
      const atEnd = caret === input.value.length;
      const before = phoneDigits(input.value.slice(0, caret)).length;
      const erasing = (e.inputType || '').startsWith('delete');
      if (digits) input.value = formatPhone(digits);
      else if (erasing) input.value = '';
      else input.value = /\d/.test(input.value) ? '+7 (' : input.value.trim().slice(0, 1).replace(/[^+]/, '');
      prev = digits;
      if (!atEnd && input.value) {
        let pos = 4, seen = 0;
        while (seen < before && pos < input.value.length) if (/\d/.test(input.value[pos++])) seen++;
        input.setSelectionRange(pos, pos);
      }
      input.removeAttribute('aria-invalid');
    });
  }

  /* ===================== Тема День / Ночь ===================== */

  const theme = {
    get: () => (root.dataset.theme === 'night' ? 'night' : 'day'),
    set(value) {
      root.dataset.theme = value;
      try { localStorage.setItem('oasis-theme', value); } catch (e) { /* хранилище закрыто */ }
      theme.sync();
      document.dispatchEvent(new CustomEvent('themechange', { detail: value }));
    },
    sync() {
      const value = theme.get();
      $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === value)));
      const hint = $('.theme-switch__hint');
      hint.textContent = hint.dataset[value];
      $('meta[name="theme-color"]').content = value === 'night' ? '#0B1C3A' : '#FFFFFF';
    },
  };
  $$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => theme.set(b.dataset.themeSet)));
  theme.sync();

  // Разные пороги исключают дрожание панели при небольших движениях прокрутки.
  const header = $('.header');
  let floating = false;
  function syncHeader() {
    const next = window.scrollY > (floating ? 12 : 48);
    if (next === floating) return;
    floating = next;
    header.classList.toggle('is-floating', floating);
  }
  window.addEventListener('scroll', syncHeader, { passive: true });
  window.addEventListener('pageshow', syncHeader);
  syncHeader();

  /* ===================== Фото бассейна и рябь ===================== */

  function preparePoolHint(stage) {
    const mobile = matchMedia('(max-width: 768px) and (pointer: coarse) and (prefers-reduced-motion: no-preference)');
    if (!mobile.matches || !window.PointerEvent || !CSS.supports('touch-action', 'pan-y')) return;
    const key = 'oasis-pool-hint';
    try { if (sessionStorage.getItem(key)) return; } catch { /* хранилище закрыто */ }

    const hint = $('.pool-hint', stage), finger = $('svg', hint);
    const controller = new AbortController();
    const opts = { passive: true, signal: controller.signal };
    let timer, frame, water;
    const stop = () => {
      controller.abort();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      hint.hidden = true;
    };
    const remember = () => {
      try { sessionStorage.setItem(key, '1'); } catch { /* достаточно одного показа на странице */ }
    };
    // Учитываем и касание до окончания проверки WebGL.
    stage.addEventListener('pointerdown', (event) => {
      if (event.target.closest('.hero__photo')) { remember(); stop(); }
    }, opts);
    mobile.addEventListener('change', stop, opts);
    window.addEventListener('pagehide', stop, opts);

    function show() {
      if (document.hidden || !water.visible || water.dead || water.gl.isContextLost()) return;
      const box = hint.getBoundingClientRect(), pool = stage.getBoundingClientRect();
      const cx = box.left + box.width / 2, half = Math.min(44, pool.width * .1);
      const y = box.top + 2 - pool.top;
      // И палец, и подпись должны поместиться на свободном участке фото.
      if (!box.width || box.top < 0 || box.bottom > innerHeight) return;
      for (const x of [cx - half, cx + half]) {
        if (!water.isWater(x - pool.left, y)) return;
      }
      for (const x of [box.left, cx, box.right]) {
        for (const py of [box.top, box.bottom]) {
          if (document.elementFromPoint(x, py) !== water.canvas) return;
        }
      }
      remember();
      const start = performance.now();
      let prev = [cx - half - pool.left, y];
      hint.style.visibility = 'visible';
      function animate(now) {
        const ms = Math.max(0, now - start);
        if (ms >= 2600 || !water.visible || water.dead) return stop();
        const t = Math.min(1, Math.max(0, (ms - 350) / 1550));
        const offset = -half * Math.cos(Math.PI * t);
        finger.style.transform = 'translateX(' + (offset + 2.5) + 'px)';
        hint.style.opacity = Math.min(1, ms / 280, (2600 - ms) / 400);
        const point = [cx + offset - pool.left, y];
        if (point[0] !== prev[0]) water.stroke(prev, point);
        prev = point;
        frame = requestAnimationFrame(animate);
      }
      frame = requestAnimationFrame(animate);
    }

    function schedule() {
      if (frame) return stop();
      clearTimeout(timer);
      timer = setTimeout(show, 250);
    }
    return {
      stop,
      ready(effect) {
        if (controller.signal.aborted) return;
        water = effect;
        window.addEventListener('scroll', schedule, opts);
        window.addEventListener('resize', schedule, opts);
        document.addEventListener('visibilitychange', schedule, opts);
        $('.cookie button').addEventListener('click', schedule, opts);
        schedule();
      },
    };
  }

  function initPool() {
    const stage = $('#pool-stage');
    const hint = preparePoolHint(stage);
    const day = $('.hero__img--day', stage);
    const night = $('.hero__img--night', stage);
    let ripple = null, nightReady = null;

    const ready = (img) => (img.complete && img.naturalWidth ? Promise.resolve(img)
      : new Promise((ok, fail) => { img.addEventListener('load', () => ok(img), { once: true }); img.addEventListener('error', fail, { once: true }); }));

    // Декодирование вне основного потока, чтобы страница не подтормаживала
    const bitmap = (img) => (window.createImageBitmap ? createImageBitmap(img).catch(() => img) : Promise.resolve(img));
    // Запускаем WebGL после загрузки и первого ввода. Для показа жеста сокращаем ожидание с 3 до 0,8 с.
    const firstMove = () => new Promise((ok) => {
      const events = ['pointermove', 'pointerdown', 'keydown'];
      const go = () => { clearTimeout(timer); events.forEach((t) => removeEventListener(t, go)); ok(); };
      const timer = setTimeout(go, hint ? 800 : 3000);
      events.forEach((t) => addEventListener(t, go, { passive: true }));
    });

    // Частота кадров страницы без ряби (медиана), с ней сравнивается скорость после запуска
    const measureFps = () => new Promise((ok) => {
      const gaps = [];
      let prev = 0;
      const tick = (t) => {
        if (prev) gaps.push(t - prev);
        prev = t;
        if (gaps.length < 15) return requestAnimationFrame(tick);
        ok(1000 / gaps.sort((a, b) => a - b)[7]);
      };
      requestAnimationFrame(tick);
    });

    function loadNight() {
      if (!nightReady) {
        $$('source[data-srcset]', night.parentElement).forEach((source) => {
          source.srcset = source.dataset.srcset;
        });
        night.src = night.dataset.src;
        nightReady = ready(night).then(() => {
          night.classList.add('is-loaded');
        }, () => { nightReady = null; });
      }
      return nightReady;
    }

    document.addEventListener('themechange', (e) => {
      if (e.detail === 'night') loadNight();
      ripple?.setNight(e.detail === 'night');
    });
    if (theme.get() === 'night') loadNight();

    // Смена размера окна может сменить и выбранный браузером файл.
    async function updateTexture(img) {
      const current = ripple;
      if (!current) return;
      const src = img.currentSrc;
      const texture = await bitmap(img);
      try {
        if (current !== ripple || src !== img.currentSrc) return;
        if (img === day) current.setDayImage(texture);
        else current.setNightImage(texture);
      } finally { texture.close?.(); }
    }
    for (const img of [day, night]) img.addEventListener('load', () => updateTexture(img));

    function loadRipple() {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'js/ripple.js';
        script.onload = resolve;
        script.onerror = () => reject(new Error('не удалось загрузить рябь'));
        document.head.append(script);
      });
    }

    async function start() {
      const debug = params.get('debug');
      if (!calm || debug === 'mask') {
        await loadRipple();
        if (debug === 'mask') window.PoolRipple.showMask(stage, WATER_MASK);
      }
      if (!calm) {
        const [baseFps] = await Promise.all([measureFps(), firstMove()]);
        // Не создаём контекст, если за время ожидания посетитель уже ушёл к квизу.
        await new Promise((resolve) => {
          const io = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            io.disconnect();
            resolve();
          });
          io.observe(stage);
        });
        const daySrc = day.currentSrc;
        const dayBitmap = await bitmap(day);
        const nightBitmap = night.complete && night.naturalWidth ? night : null;
        try {
          ripple = new window.PoolRipple($('.hero__canvas', stage), {
            stage, dayImage: dayBitmap, mask: WATER_MASK, baseFps,
            night: theme.get() === 'night',
            nightImage: nightBitmap,
            forcePacked: debug === 'rgba8',
            onReady: hint?.ready,
            onFail: (reason) => { hint?.stop(); ripple = null; console.info('Рябь выключена:', reason); },
          });
          if (daySrc !== day.currentSrc) updateTexture(day);
        } finally { dayBitmap.close?.(); }
      }
    }
    // На медленной связи (VPN, слабый мобильный интернет) ночное фото грузим, только когда к нему тянутся
    let slowNetwork = false;
    const nightButton = $('[data-theme-set="night"]');
    for (const type of ['pointerenter', 'focus']) nightButton.addEventListener(type, loadNight, { once: true });
    const launch = () => {
      const net = navigator.connection;
      slowNetwork = performance.now() > 2500 || !!net && (net.saveData || net.rtt >= 200 || net.effectiveType !== '4g');
      if (!day.naturalWidth) return;
      start().catch((e) => { hint?.stop(); console.info('Рябь недоступна, показано обычное фото:', e.message); })
        .finally(() => { if (!slowNetwork) setTimeout(loadNight, 1500); });
    };
    if (document.readyState === 'complete') launch(); else addEventListener('load', launch, { once: true });
  }
  initPool();

  // Не даём браузеру скачать все нижние фото параллельно с первым экраном на медленной сети.
  function showCard(photo) {
    const img = $('img[data-src]', photo);
    img.srcset = img.dataset.srcset;
    img.src = img.dataset.src;
    img.hidden = false;
  }
  const photos = $$('.card__photo');
  if ('IntersectionObserver' in window) {
    const cover = $('.hero__img--day');
    const io = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (!isIntersecting) continue;
        io.unobserve(target);
        if (cover.complete || boundingClientRect.top < innerHeight) showCard(target);
        else {
          const finish = () => {
            cover.removeEventListener('load', finish);
            cover.removeEventListener('error', finish);
            showCard(target);
          };
          cover.addEventListener('load', finish);
          cover.addEventListener('error', finish);
        }
      }
    }, { rootMargin: '480px' });
    photos.forEach((photo) => io.observe(photo));
  } else photos.forEach(showCard);

  /* ===================== «Сегодня расчёт получили N человек» ===================== */

  const people = (n) => (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'человека' : 'человек');

  // Число заявок приходит с сервера. Меньше трёх или сервер не ответил — остаётся запасная строка из разметки.
  async function showLeadsToday() {
    const response = await fetch(CFG.LEADS_API, { cache: 'no-store' });
    const { count } = response.ok ? await response.json() : {};
    if (!Number.isInteger(count) || count < 3) return;
    const counter = $('[data-leads]');
    counter.innerHTML = 'Сегодня расчёт получили <b></b> <span></span>';
    const showCount = (n) => { $('b', counter).textContent = n; $('span', counter).textContent = people(n); };
    showCount(count);
    if (calm || !('IntersectionObserver' in window)) return;
    showCount(1);
    // Число досчитывается от 1, когда строка появилась на экране
    new IntersectionObserver((entries, io) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      io.disconnect();
      const pause = Math.min(260, 2600 / count);
      let n = 1;
      const step = () => {
        if (n >= count) return;
        showCount(++n);
        $('b', counter).animate([{ transform: 'translateY(45%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: Math.min(200, pause), easing: 'ease-out' });
        // К концу счёт замедляется
        setTimeout(step, pause * (1 + n / count));
      };
      setTimeout(step, 700);
    }, { threshold: 1 }).observe(counter);
  }
  if (CFG.LEADS_API) showLeadsToday().catch(() => { /* остаётся запасная строка */ });

  /* ===================== Панель на телефоне и cookie ===================== */

  if ('IntersectionObserver' in window) {
    const seen = new Map();
    const mobile = matchMedia('(max-width: 768px)');
    let lastY = window.scrollY, peakY = lastY;
    let scrollingUp = false;
    const syncCallbar = () => {
      root.classList.toggle('has-callbar', scrollingUp && ![...seen.values()].includes(true));
    };
    const resetCallbar = () => {
      lastY = peakY = window.scrollY;
      scrollingUp = false;
      syncCallbar();
    };
    window.addEventListener('pageshow', resetCallbar);
    mobile.addEventListener('change', resetCallbar);
    window.addEventListener('scroll', () => {
      if (!mobile.matches) return;
      const y = Math.max(0, window.scrollY);
      // Вниз скрываем сразу. Вверх ждём 6 px, чтобы панель не реагировала на дрожание пальца.
      if (y > lastY || y === 0) peakY = y;
      lastY = y;
      const up = peakY - y >= 6;
      if (up === scrollingUp) return;
      scrollingUp = up;
      syncCallbar();
    }, { passive: true });
    const io = new IntersectionObserver((entries) => {
      for (const x of entries) seen.set(x.target, x.isIntersecting);
      syncCallbar();
      root.classList.toggle('in-quiz', !!seen.get($('#quiz')));
    }, { rootMargin: '-100px 0px 0px' });   // полоса под шапкой не считается
    for (const sel of ['.offer__btn', '#quiz', '.gallery__cta', '.footer']) io.observe($(sel));
  }

  const cookie = $('.cookie'), COOKIE_KEY = 'oasis-cookie';
  let cookieSeen = false;
  try { cookieSeen = localStorage.getItem(COOKIE_KEY) === 'ok'; } catch (e) { /* хранилище закрыто */ }
  cookie.hidden = cookieSeen;
  $('button', cookie).addEventListener('click', () => {
    cookie.hidden = true;
    try { localStorage.setItem(COOKIE_KEY, 'ok'); } catch (e) { /* хранилище закрыто */ }
  });

  /* ===================== Счётчики в преимуществах ===================== */

  if (!calm && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        io.unobserve(target);
        const to = Number(target.dataset.countTo), start = performance.now();
        const tick = (now) => {
          const t = Math.min(1, Math.max(0, (now - start) / 1200));
          const value = String(Math.round(to * (1 - Math.pow(1 - t, 3))));
          if (target.textContent !== value) target.textContent = value;
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }, { threshold: 0.6 });
    $$('[data-count-to]').forEach((el) => io.observe(el));
  }

  /* ===================== Наши работы ===================== */

  const snapPadding = (track) => parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
  // Номер элемента, который сейчас виден в горизонтальной ленте
  const slideAt = (track) => {
    const start = track.getBoundingClientRect().left + snapPadding(track);
    const gaps = [...track.children].map((el) => Math.abs(el.getBoundingClientRect().left - start));
    // У правого края последняя карточка может не дойти до начала ленты
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2 && track.scrollLeft > 0) return gaps.length - 1;
    return gaps.indexOf(Math.min(...gaps));
  };
  const slideTo = (track, i, smooth = !calm) => {
    const shift = track.children[i].getBoundingClientRect().left - track.getBoundingClientRect().left;
    track.scrollTo({
      left: track.scrollLeft + shift - snapPadding(track),
      behavior: smooth ? 'smooth' : 'instant',
    });
  };

  function initWorks() {
    const list = $('.works__list'), dots = $('.works__dots');
    const works = $$('.work', list);

    works.forEach((work, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('aria-label', `${work.dataset.project}, ${i + 1} из ${works.length}`);
      dot.onclick = () => slideTo(list, i);
      dots.append(dot);
    });
    const markDot = () => {
      const now = slideAt(list);
      [...dots.children].forEach((dot, i) => dot.setAttribute('aria-current', i === now));
    };
    list.addEventListener('scroll', markDot, { passive: true });
    markDot();

    works.forEach((work) => $('.work__zoom', work).addEventListener('click', (e) => {
      const { project } = work.dataset;
      openViewer(project, e.currentTarget.dataset.photos.split(' ').map((src) => ({ src, alt: project })));
    }));
  }

  // Общий просмотр для карточек работ и альбомов. Загружаем выбранный кадр и соседние.
  function initViewer() {
    const viewer = $('#viewer'), track = $('.viewer__track');
    let photos = [];
    const load = (i) => {
      const slide = track.children[i];
      if (!slide || slide.firstChild) return;
      const { src, avif, alt } = photos[i];
      const picture = document.createElement('picture'), img = new Image();
      if (avif) {
        const source = document.createElement('source');
        source.type = 'image/avif';
        source.srcset = avif;
        picture.append(source);
      }
      img.alt = alt;
      picture.append(img);
      img.src = src;
      slide.append(picture);
    };
    const caption = () => {
      if (!viewer.open) return;
      const now = slideAt(track), total = track.children.length;
      load(now); load(now - 1); load(now + 1);
      $('.viewer__caption span').textContent = total > 1 ? `${now + 1} из ${total}` : '';
      $('.viewer__prev').disabled = now === 0;
      $('.viewer__next').disabled = now === total - 1;
    };
    const step = (by) => {
      const to = slideAt(track) + by;
      if (track.children[to]) slideTo(track, to);
    };
    track.addEventListener('scroll', caption, { passive: true });
    $('.viewer__prev').onclick = () => step(-1);
    $('.viewer__next').onclick = () => step(1);
    // Слушаем документ: на крайнем фото кнопка отключается и теряет фокус
    document.addEventListener('keydown', (e) => {
      const by = viewer.open && { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (by) { e.preventDefault(); step(by); }
    });
    viewer.addEventListener('click', (e) => { if (e.target.matches('.viewer__slide')) viewer.close(); });

    return (title, items, start = 0) => {
      photos = items;
      track.replaceChildren(...items.map(() => {
        const slide = document.createElement('div');
        slide.className = 'viewer__slide';
        return slide;
      }));
      $('.viewer__caption b').textContent = title;
      $('.viewer__prev').hidden = $('.viewer__next').hidden = items.length < 2;
      viewer.showModal();
      slideTo(track, start, false);
      caption();
    };
  }
  const openViewer = initViewer();
  initWorks();

  /* ===================== Модалки и формы ===================== */

  function openModal(name) {
    const dialog = $('#modal-' + name);
    $('form', dialog).hidden = false;
    $('.modal__done', dialog).hidden = true;
    dialog.showModal();
  }
  // Форма «Хочу такой же» показывает выбранный объект, его название уходит в заявку
  function fillSimilar(work) {
    const dialog = $('#modal-similar'), photo = $('img', work);
    $('.similar img', dialog).src = photo.currentSrc || photo.src;
    $('.similar b', dialog).textContent = work.dataset.project;
    $('.similar span', dialog).textContent = $('dd', work).textContent + ', ' + $('.work__price', work).lastChild.textContent.trim();
    $('[name="project"]', dialog).value = work.dataset.project;
  }
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener?.dataset.open === 'similar') fillSimilar(opener.closest('.work'));
    if (opener) openModal(opener.dataset.open);
    if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
    // Заглушки ссылок не должны прокручивать страницу вверх
    if (e.target.closest('a[href="#"]')) e.preventDefault();
  });
  $$('.modal, .album').forEach((dialog) => {
    let pressedOutside = false;
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    };
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
    dialog.addEventListener('click', (e) => { if (pressedOutside && outside(e)) dialog.close(); });
  });

  const MAX_FILES = 5, MAX_SIZE = 30 * 1024 * 1024;

  function attachFiles(form, showError) {
    const input = $('input[type="file"]', form);
    if (!input) return { get: () => undefined, clear() {} };
    const list = $('.files__list', form);
    let files = [];
    const render = () => {
      list.replaceChildren(...files.map((file, i) => {
        const li = document.createElement('li'), name = document.createElement('span'), del = document.createElement('button');
        name.textContent = file.name;
        del.type = 'button';
        del.setAttribute('aria-label', 'Убрать файл ' + file.name);
        del.innerHTML = '<svg aria-hidden="true"><use href="#i-close"/></svg>';
        del.onclick = () => { files.splice(i, 1); render(); showError(''); };
        li.append(name, del);
        return li;
      }));
    };
    input.addEventListener('change', () => {
      let error = '';
      for (const file of input.files) {
        if (file.size > MAX_SIZE) error = `Файл «${file.name}» больше 30 МБ`;
        else if (files.length >= MAX_FILES) error = 'Можно прикрепить до 5 файлов';
        else files.push(file);
      }
      input.value = '';
      render();
      showError(error);
    });
    return { get: () => files.slice(), clear() { files = []; render(); } };
  }

  $$('.form').forEach((form) => {
    const errorBox = $('.form__error', form);
    const done = $('.modal__done', form.parentElement);
    const message = $('p', done);
    const successMessage = message.textContent;
    const showError = (text, input) => {
      errorBox.textContent = text;
      if (text) errorBox.scrollIntoView({ block: 'nearest' });
      if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
    };
    const files = attachFiles(form, showError);
    form.addEventListener('input', (e) => {
      // Переключение мессенджера не исправляет ошибку в другом поле.
      if (e.target.name === 'channel') return;
      e.target.removeAttribute('aria-invalid');
      if (e.target.type !== 'file') showError('');
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = $('[type="submit"]', form);
      if (button.disabled) return;
      const { phone, channel, consent, project } = form.elements;
      const attached = files.get();
      if (attached && !attached.length) return showError('Прикрепите файл со сметой', $('input[type="file"]', form));
      if (phoneDigits(phone.value).length !== 10) return showError('Укажите телефон полностью — 10 цифр после +7', phone);
      if (!consent.checked) return showError('Нужно согласие на обработку данных', consent);

      try {
        const sent = await submitWithStatus(button, {
          source: form.dataset.source,
          phone: '+7' + phoneDigits(phone.value),
          channel: channel.value,
          consent: true,
          ...(project && { project: project.value }),
          ...(attached && { files: attached }),
        });
        if (sent) goal({ compare: 'smeta_lead', similar: 'similar_lead' }[form.dataset.source] || 'callback_lead');
        form.reset();
        files.clear();
        form.hidden = true;
        showError('');
        $('svg', done).toggleAttribute('hidden', !sent);
        message.textContent = sent ? successMessage : demoNotice;
        done.hidden = false;
        done.focus();
      } catch (err) {
        showError('Не удалось отправить. Позвоните нам: +7 (8422) 44-55-98');
      }
    });
  });
  $$('[data-phone]').forEach(attachPhoneMask);

  // Общие функции для следующих блоков
  window.Oasis = { submitLead, submitWithStatus, demoNotice, phoneDigits, formatPhone, attachPhoneMask, openModal, openViewer, theme, goal };
})();
