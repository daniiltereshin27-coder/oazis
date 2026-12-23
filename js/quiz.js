/* Логика квиза. Вопросы, тексты и подарки — в quiz-config.js */
(function () {
  'use strict';

  const CFG = window.QUIZ_CONFIG;
  const { submitWithStatus, demoNotice, phoneDigits, attachPhoneMask, theme, goal: sendGoal } = window.Oasis;
  const root = document.querySelector('#quiz');
  const $ = (sel, el = root) => el.querySelector(sel);
  const $$ = (sel, el = root) => [...el.querySelectorAll(sel)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const STEPS = CFG.steps;
  const FINAL = STEPS.length;      // номер экрана с контактами
  const DONE = FINAL + 1;          // экран благодарности
  const STORE = 'oasis-quiz';
  const stepById = (id) => STEPS.find((s) => s.id === id);
  const sizeStep = stepById('size'), extrasStep = stepById('extras');

  const el = {
    panel: $('.quiz__panel'), form: $('.quiz__form'), stage: $('.quiz__stage'), foot: $('.quiz__foot'),
    percent: $('.quiz__percent'), bar: $('.quiz__bar'), dots: $$('.quiz__bar i'),
    back: $('.quiz__back'), next: $('.quiz__next'), nextText: $('.quiz__next span'),
    helper: $('.quiz__helper'), gets: $('.quiz__gets'), summary: $('.quiz__summary'),
    bubble: $('.quiz__helper .bubble__text'), bubbleBox: $('.quiz__helper .bubble'), swap: $('.bubble__swap'), live: $('.quiz__live'), grid: $('.quiz__grid'), aside: $('.quiz__aside'),
  };

  const num = (v) => String(v).replace('.', ',');
  const area = (a, b) => num(Math.round(a * b * 100) / 100);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // Для бассейна в помещении у вопроса может быть свой список вариантов
  const isIndoor = () => !!stepById('place').options.find((o) => o.id === state.place)?.indoor;
  const optionsOf = (step) => (isIndoor() && step.optionsIndoor) || step.options;
  const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const html = (markup) => {
    const t = document.createElement('template');
    t.innerHTML = markup.trim();
    return t.content.firstElementChild;
  };

  /* ===================== Состояние ===================== */

  const state = {
    step: 0,
    place: null, material: null, when: null,
    length: sizeStep.length, width: sizeStep.width,
    extras: [],       // в порядке отметки: последний нужен для подсказки
    extrasTouched: false,
    gift: CFG.gifts[0].id,
    channel: (CFG.channels.find((c) => c.default) || CFG.channels[0]).id,
    editing: false,   // вопрос открыт из сводки: после ответа вернуться к контактам
    reached: [],      // уже отправленные цели Метрики
  };

  // Телефон намеренно не сохраняется
  const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* хранилище закрыто */ } };

  function restore() {
    let old = null;
    try { old = JSON.parse(sessionStorage.getItem(STORE)); } catch (e) { /* нет сохранения */ }
    if (!old || typeof old !== 'object') return;
    const known = (list, id) => list.some((x) => x.id === id);
    for (const id of ['place', 'material', 'when']) if (known(optionsOf(stepById(id)), old[id])) state[id] = old[id];
    for (const id of ['length', 'width']) if (Number.isFinite(old[id])) state[id] = clamp(old[id], ...sizeStep.limits[id]);
    if (Array.isArray(old.extras)) state.extras = old.extras.filter((id) => known(extrasStep.options, id));
    if (known(CFG.gifts, old.gift)) state.gift = old.gift;
    if (known(CFG.channels, old.channel)) state.channel = old.channel;
    if (Array.isArray(old.reached)) state.reached = old.reached;
    state.extrasTouched = old.extrasTouched === true;
    state.editing = old.editing === true;
    // Не дальше первого вопроса без ответа
    const gap = STEPS.findIndex((s) => ['photos', 'tiles', 'rows'].includes(s.type) && !state[s.id]);
    const limit = gap === -1 ? FINAL : gap;
    state.step = Number.isInteger(old.step) ? clamp(old.step, 0, Math.min(limit, FINAL)) : 0;
  }

  function goal(name) {
    if (state.reached.includes(name)) return;
    state.reached.push(name);
    sendGoal(name);
  }

  const optionOf = (step, id) => optionsOf(step).find((o) => o.id === id);
  const answered = (step) => step.type === 'size' || step.type === 'checks' || !!state[step.id];

  // Для сводки и заявки — в том же порядке, что на экране
  const pickedExtras = () => extrasStep.options.filter((o) => state.extras.includes(o.id));

  function extrasSummary() {
    const names = pickedExtras().map((o) => o.summary || o.value);
    return names.length ? names.map((n, i) => (i ? n.toLowerCase() : n)).join(' + ') : extrasStep.empty;
  }

  /* ===================== Схема бассейна ===================== */

  let schemeCount = 0;

  class PoolScheme {
    constructor(host, { indoor }) {
      const id = 'scheme-' + ++schemeCount;
      this.indoor = indoor;
      host.innerHTML = `
        <svg class="scheme" viewBox="0 0 280 186" role="img">
          <defs>
            <linearGradient id="${id}-w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4FC3DC"/><stop offset="1" stop-color="#27A9CB"/></linearGradient>
            <pattern id="${id}-c" width="60" height="60" patternUnits="userSpaceOnUse">
              <path d="M0 14Q12 12 22 20Q30 10 40 8Q50 14 60 14M22 20Q20 32 28 42Q40 44 50 38Q54 42 60 44M0 44Q14 48 28 42M40 8Q44 4 44 0M44 60Q50 50 50 38M14 0Q14 12 22 20M14 60Q18 50 28 42" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="1.5" stroke-linecap="round"/>
            </pattern>
            <pattern id="${id}-t" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 0v14M0 0h14" stroke="#D3C2A8" stroke-width="1"/></pattern>
            <clipPath id="${id}-clip"><rect data-r="clip" rx="3"/></clipPath>
          </defs>
          <g data-walls ${indoor ? '' : 'hidden'}><rect data-r="wall" rx="2" fill="none" stroke="#7C8AA0" stroke-width="5"/><path data-window stroke="#A9E3EE" stroke-width="5"/></g>
          <rect data-r="deck" rx="3" fill="#F1E6D5" stroke="#BBA98C"/>
          <rect data-r="tile" rx="3" fill="url(#${id}-t)"/>
          <g clip-path="url(#${id}-clip)">
            <rect data-r="water" fill="url(#${id}-w)"/>
            <g class="scheme__waves"><rect x="-60" y="-60" width="420" height="320" fill="url(#${id}-c)"/></g>
            <g data-stairs fill="#D8F3F9" fill-opacity=".55" stroke="#fff" stroke-width="1"><path d="M0 0h26a26 26 0 0 1-26 26Z"/><path d="M0 0h17a17 17 0 0 1-17 17Z"/></g>
          </g>
          <rect data-r="edge" rx="3" fill="none" stroke="#2386A6" stroke-width="1.5"/>
          <g class="scheme__dims"><path data-dims fill="none" stroke-width="1"/><text data-len text-anchor="middle"></text><text data-wid text-anchor="middle"></text></g>
        </svg>`;
      this.svg = host.firstElementChild;
      this.parts = {};
      this.svg.querySelectorAll('[data-r]').forEach((r) => { this.parts[r.dataset.r] = r; });
      this.now = null;
    }

    set(length, width, smooth = true) {
      this.goal = [length, width];
      this.svg.setAttribute('aria-label', `Схема бассейна ${num(length)} на ${num(width)} м`);
      if (!this.now || !smooth || calm) { this.now = [length, width]; this.draw(); return; }
      if (this.raf) return;
      const tick = () => {
        this.now = this.now.map((v, i) => v + (this.goal[i] - v) * 0.2);
        const still = this.now.every((v, i) => Math.abs(v - this.goal[i]) < 0.02);
        if (still) this.now = this.goal.slice();
        this.draw();
        this.raf = still || !this.svg.isConnected ? 0 : requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }

    draw() {
      const [L, W] = this.now, [goalL, goalW] = this.goal;
      const rim = 8, boxW = this.indoor ? 188 : 206, boxH = this.indoor ? 104 : 122;
      const scale = Math.min(boxW / L, boxH / W);
      const w = L * scale, h = W * scale;
      const x = 128 - w / 2, y = 102 - h / 2;
      const put = (name, px, py, pw, ph) => {
        for (const [k, v] of Object.entries({ x: px, y: py, width: pw, height: ph })) this.parts[name].setAttribute(k, v.toFixed(2));
      };
      for (const n of ['deck', 'tile']) put(n, x - rim, y - rim, w + rim * 2, h + rim * 2);
      for (const n of ['clip', 'water', 'edge']) put(n, x, y, w, h);
      const $s = (sel) => this.svg.querySelector(sel);
      const k = clamp(Math.min(w, h) / 70, 0.12, 1);
      $s('[data-stairs]').setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(3)})`);

      const gap = this.indoor ? 18 : rim;
      if (this.indoor) {
        put('wall', x - gap, y - gap, w + gap * 2, h + gap * 2);
        const a = x + w * 0.25, b = x + w * 0.75;
        $s('[data-window]').setAttribute('d', `M${a} ${y - gap}H${b}`);
      }
      const l = x - rim, r = x + w + rim, t = y - rim, btm = y + h + rim;
      const dy = y - gap - 10, dx = x + w + gap + 11;
      $s('[data-dims]').setAttribute('d',
        `M${l} ${dy}H${r}M${l} ${dy - 5}v10M${r} ${dy - 5}v10M${l + 5} ${dy - 3}l-5 3 5 3M${r - 5} ${dy - 3}l5 3-5 3` +
        `M${dx} ${t}V${btm}M${dx - 5} ${t}h10M${dx - 5} ${btm}h10M${dx - 3} ${t + 5}l3-5 3 5M${dx - 3} ${btm - 5}l3 5 3-5`);
      const len = $s('[data-len]'), wid = $s('[data-wid]');
      len.textContent = num(goalL) + ' м';
      len.setAttribute('x', 128); len.setAttribute('y', dy - 6);
      wid.textContent = num(goalW) + ' м';
      wid.setAttribute('transform', `translate(${dx + 8} 102) rotate(90)`);
    }
  }

  /* ===================== Экраны ===================== */

  const option = (type, name, o, checked, box) => `
    <label class="opt opt--${box.kind}">
      <input class="vh" type="${type}" name="${name}" value="${o.id}" ${checked ? 'checked' : ''}>
      <span class="opt__box">${box.body}</span>
    </label>`;

  const views = {
    photos: (s) => `<div class="opts opts--photos">${s.options.map((o) => option('radio', s.id, o, state[s.id] === o.id, {
      kind: 'photo',
      body: `<span class="opt__photo"><img data-src="${o.img}" data-srcset="${o.srcset || ''}" sizes="(max-width: 768px) calc(100vw - 100px), (max-width: 1024px) 44vw, min(30vw, 390px)" decoding="async" alt="" width="1200" height="900"></span><span class="opt__check">${icon('i-check')}</span><b>${o.value}</b><small>${o.note}</small>`,
    })).join('')}</div>`,

    tiles: (s) => `<div class="opts opts--tiles">${optionsOf(s).map((o) => option('radio', s.id, o, state[s.id] === o.id, {
      kind: 'tile',
      body: `${o.badge ? `<span class="opt__badge">${o.badge}</span>` : ''}<span class="opt__icon"><img data-src="${o.img}" alt="" width="512" height="512"></span><span class="opt__check">${icon('i-check')}</span><span class="opt__text">${o.value.replaceAll(' / ', '\u00A0/ ')}</span>`,
    })).join('')}</div>`,

    checks: (s) => `<div class="opts opts--checks">${s.options.map((o) => option('checkbox', s.id, o, state.extras.includes(o.id), {
      kind: 'check',
      body: `<span class="opt__tick">${icon('i-tick')}</span><span class="opt__icon"><img data-src="${o.img}" alt="" width="512" height="512"></span><span class="opt__text">${o.value}</span>`,
    })).join('')}</div><button class="q-skip" type="button" data-skip>${s.skip}</button>`,

    rows: (s) => `<div class="opts opts--rows">${s.options.map((o) => option('radio', s.id, o, state[s.id] === o.id, {
      kind: 'row',
      body: `${icon(o.icon)}<span class="opt__text">${o.value}</span><span class="opt__radio"></span>`,
    })).join('')}</div>`,

    size: (s) => {
      const slider = (key, label) => `
        <div class="slider" data-key="${key}">
          <label for="q-${key}">${label}</label>
          <div class="slider__track"><output for="q-${key}"></output>
            <input id="q-${key}" type="range" min="${s.limits[key][0]}" max="${s.limits[key][1]}" step="${s.step}" value="${state[key]}"></div>
          <div class="slider__ends" aria-hidden="true"><span>${s.limits[key][0]} м</span><span>${s.limits[key][1]} м</span></div>
        </div>`;
      return `<div class="size">
        <div class="size__sliders">${slider('length', 'Длина')}${slider('width', 'Ширина')}<button class="size__more" type="button" data-open="callback">${s.more}</button></div>
        <div class="size__scheme"><div data-scheme></div><p>Площадь воды: <span data-area></span> м²</p></div>
        <div class="size__chips">${s.chips.map((c, i) => `<button class="chip" type="button" data-chip="${i}" aria-pressed="false">${num(c.length)}×${num(c.width)} ${c.text}</button>`).join('')}</div>
      </div>`;
    },
  };

  function questionView(index) {
    const s = STEPS[index];
    const node = html(`<div class="q-step" data-view="${s.type}">
      <p class="q-chip">Вопрос ${index + 1} из ${STEPS.length}</p>
      <fieldset>
        <legend><span class="q-title" tabindex="-1"><span>${s.title}</span>${s.note ? ` <span class="q-chip">${s.note}</span>` : ''}</span></legend>
        ${views[s.type](s)}
      </fieldset>
    </div>`);
    if (s.type === 'size') bindSize(node, s);
    else bindOptions(node, s);
    return node;
  }

  function bindOptions(node, s) {
    node.addEventListener('change', (e) => {
      if (s.type === 'checks') {
        const { value, checked } = e.target;
        state.extras = state.extras.filter((id) => id !== value);
        if (checked) state.extras.push(value);
        state.extrasTouched = true;
      } else {
        state[s.id] = e.target.value;
        // Сменили улицу на помещение или наоборот: прежнего материала в новом списке может не быть
        const material = stepById('material');
        if (state.material && !optionOf(material, state.material)) state.material = null;
      }
      goal('quiz_start');
      save();
      syncNav();
      updateHint();
    });
    if (s.type === 'checks') {
      $('[data-skip]', node).addEventListener('click', () => {
        state.extras = [];
        state.extrasTouched = true;
        $$('input', node).forEach((i) => { i.checked = false; });
        goal('quiz_start');
        next();
      });
    }
  }

  function bindSize(node, s) {
    const scheme = new PoolScheme($('[data-scheme]', node), { indoor: isIndoor() });
    const keys = ['length', 'width'];
    const inputs = Object.fromEntries(keys.map((k) => [k, $('#q-' + k, node)]));
    let raf = 0;

    const paint = (shown, smooth) => {
      for (const k of keys) {
        const box = inputs[k].closest('.slider');
        const [min, max] = s.limits[k];
        box.style.setProperty('--p', (shown[k] - min) / (max - min));
        $('output', box).textContent = num(Math.round(shown[k] * 2) / 2) + ' м';
        inputs[k].setAttribute('aria-valuetext', num(state[k]) + ' м');
      }
      scheme.set(state.length, state.width, smooth);
      $('[data-area]', node).textContent = area(state.length, state.width);
      $$('.chip', node).forEach((chip, i) => {
        const c = s.chips[i];
        chip.setAttribute('aria-pressed', String(c.length === state.length && c.width === state.width));
      });
    };

    const settle = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      for (const k of keys) { inputs[k].step = s.step; inputs[k].value = state[k]; }
    };

    node.addEventListener('input', (e) => {
      const key = e.target.closest('.slider')?.dataset.key;
      if (!key) return;
      const value = Number(e.target.value);
      settle();
      state[key] = Math.round(value / s.step) * s.step;
      e.target.value = state[key];
      goal('quiz_start');
      save();
      paint(state, true);
      updateHint(300);
    });

    // Плавно передвигает оба ползунка к новым значениям
    const moveTo = (length, width) => {
      const from = Object.fromEntries(keys.map((k) => [k, Number(inputs[k].value)]));
      settle();
      state.length = length;
      state.width = width;
      goal('quiz_start');
      save();
      updateHint();
      if (calm) { settle(); paint(state, false); return; }
      const start = performance.now();
      keys.forEach((k) => { inputs[k].step = 'any'; });
      const tick = (now) => {
        const t = clamp((now - start) / 350, 0, 1), ease = 1 - Math.pow(1 - t, 3), shown = {};
        for (const k of keys) { shown[k] = from[k] + (state[k] - from[k]) * ease; inputs[k].value = shown[k]; }
        paint(shown, true);
        if (t < 1 && node.isConnected) raf = requestAnimationFrame(tick); else settle();
      };
      raf = requestAnimationFrame(tick);
    };

    node.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (chip) moveTo(s.chips[chip.dataset.chip].length, s.chips[chip.dataset.chip].width);
    });
    el.swap.onclick = () => {
      moveTo(state.width, state.length);
      // Кнопка исчезает, поэтому фокус переносим на ползунок
      inputs.length.focus({ preventScroll: true });
    };

    paint(state, false);
  }

  function finalView() {
    const f = CFG.final;
    const node = html(`<div class="q-step q-final" data-view="final">
      <div class="q-final__bar" role="progressbar" aria-label="Прогресс" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${f.progress}"><span style="width:${f.progress}%">${f.progress}%</span></div>
      <div class="q-final__top"><button class="round" type="button" data-back aria-label="Назад">${icon('i-arrow')}</button><p class="q-chip q-chip--accent">${f.badge}</p></div>
      <h3 class="q-title q-title--final" tabindex="-1">${f.title}</h3>
      <fieldset><legend class="vh">Подарок</legend>
        <div class="opts opts--gifts">${CFG.gifts.map((g) => option('radio', 'gift', g, state.gift === g.id, {
          kind: 'gift',
          body: `<span class="opt__picked">${icon('i-tick')}Выбрано</span><span class="opt__icon"><img data-src="${g.img}" alt="" width="512" height="512"></span><span class="opt__text">${g.value}</span>`,
        })).join('')}</div>
      </fieldset>
      <fieldset><legend class="q-subtitle">Куда прислать смету?</legend>
        <div class="opts opts--channels">${CFG.channels.map((c) => option('radio', 'channel', c, state.channel === c.id, {
          kind: 'channel', body: `${icon(c.icon)}<span>${c.value}</span>`,
        })).join('')}</div>
      </fieldset>
      <div class="q-send">
        <div class="q-phone">${icon('i-phone')}<input class="ym-disable-keys" type="tel" name="phone" autocomplete="tel" inputmode="tel" placeholder="+7 (___) ___-__-__" aria-label="Телефон" aria-describedby="q-phone-error"></div>
        <button class="btn btn--primary" type="submit">${f.button} ${icon('i-arrow')}</button>
        <p class="q-error" id="q-phone-error" role="alert"></p>
      </div>
      <p class="q-legal">Без спама. Нажимая кнопку, вы соглашаетесь с <a href="/privacy" target="_blank">политикой конфиденциальности</a></p>
    </div>`);
    node.addEventListener('change', (e) => {
      if (e.target.name === 'gift' || e.target.name === 'channel') { state[e.target.name] = e.target.value; save(); }
    });
    $('[data-back]', node).addEventListener('click', back);
    const phone = $('[name="phone"]', node);
    attachPhoneMask(phone);
    phone.addEventListener('input', () => { $('.q-error', node).textContent = ''; });
    return node;
  }

  let leadSent = false;
  function doneView() {
    const gift = CFG.gifts.find((g) => g.id === state.gift), channel = CFG.channels.find((c) => c.id === state.channel);
    const node = html(`<div class="q-step q-done" data-view="done">
      <svg class="q-done__check" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="44"/><path d="m29 49 13 13 26-27"/></svg>
      <h3 class="q-title q-title--final" tabindex="-1">${CFG.thanks.title}</h3>
      <p>${channel.thanks.replace('{менеджер}', CFG.manager.name)}</p>
      <p class="q-done__gift">${icon('i-gift')}<span>${CFG.thanks.gift.replace('{подарок}', `<b>${gift.value}</b>`)}</span></p>
      <button class="btn btn--outline" type="button">${CFG.thanks.button}</button>
    </div>`);
    if (!leadSent) {
      $('.q-done__check', node).remove();
      $('.q-done__gift', node).remove();
      $('.q-title', node).textContent = 'Опрос завершён';
      $('p', node).textContent = demoNotice;
    }
    $('button', node).addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
    return node;
  }

  /* ===================== Правая колонка ===================== */

  let hintTimer = 0, hintDelay = 0, currentHint = '';

  function answers() {
    const { place, length, width, material, extras, when } = state;
    return { place, length, width, material, extras: extras.slice(), when, area: length * width, lastExtra: extras[extras.length - 1] };
  }

  function hintText(text, a) {
    return (typeof text === 'function' ? text(a) : text)
      .replaceAll('{L}', num(a.length)).replaceAll('{W}', num(a.width))
      .replace(/(\d) м(?![а-яё])/g, '$1\u00A0м');   // число и «м» не разрываются
  }

  // Подсказка к текущему вопросу; delay — подождать, пока ползунок остановится
  function updateHint(delay = 0) {
    clearTimeout(hintDelay);
    if (delay) { hintDelay = setTimeout(updateHint, delay); return; }
    const s = STEPS[state.step];
    if (!s) return;
    const a = answers(), rule = s.hintRules?.find((r) => r.when(a));
    setHint(hintText(rule ? rule.text : s.hint, a), !!rule?.swap);
  }

  // Высота облачка — по самой длинной подсказке вопроса, чтобы ответы не сдвигались под пальцем
  function reserveHint() {
    const s = STEPS[state.step];
    if (!s) return;
    const a = answers(), probe = el.bubbleBox.cloneNode(true);
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = `position:absolute;visibility:hidden;box-sizing:border-box;min-height:0;flex:none;width:${el.bubbleBox.offsetWidth}px`;
    el.helper.append(probe);
    const text = $('.bubble__text', probe), swap = $('.bubble__swap', probe);
    const heights = [{ text: s.hint }, ...(s.hintRules || [])].map((r) => {
      text.textContent = hintText(r.text, a);
      swap.hidden = !r.swap;
      return probe.offsetHeight;
    });
    probe.remove();
    el.bubbleBox.style.minHeight = Math.max(...heights) + 'px';
  }

  function setHint(text, swap) {
    if (text === currentHint) return;
    currentHint = text;
    clearTimeout(hintTimer);
    el.bubble.textContent = text;
    el.swap.hidden = !swap || !calm;
    if (calm) return;
    el.bubble.classList.add('is-typing');
    const dots = html('<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>');
    el.bubble.append(dots);
    hintTimer = setTimeout(() => {
      dots.remove();
      el.bubble.classList.remove('is-typing');
      el.swap.hidden = !swap;
    }, 600);
  }

  function finalHint() {
    const o = optionOf(stepById('material'), state.material);
    const material = o.id === 'help' ? CFG.final.hintNoMaterial : o.value.toLowerCase();
    return hintText(CFG.final.hint, answers()).replace('{материал}', material);
  }

  function renderSummary(locked) {
    $('[data-manager="promise"]').textContent = finalHint();
    const place = optionOf(stepById('place'), state.place);
    const text = {
      place: place.value,
      size: `${num(state.length)} × ${num(state.width)} м, ${area(state.length, state.width)} м²`,
      extras: extrasSummary(),
    };
    for (const id of ['material', 'when']) { const o = optionOf(stepById(id), state[id]); text[id] = o.summary || o.value; }
    $('.summary__list').replaceChildren(...STEPS.map((s, i) => {
      const li = html(`<li><button type="button" ${locked ? 'disabled' : `aria-label="${text[s.id]} — изменить"`}>${icon(s.id === 'place' ? place.icon : s.icon)}<span>${text[s.id]}</span></button></li>`);
      li.firstElementChild.addEventListener('click', () => { state.editing = true; go(i, -1); });
      return li;
    }));
    new PoolScheme($('.summary__scheme'), { indoor: isIndoor() }).set(state.length, state.width, false);
  }

  /* ===================== Переходы ===================== */

  let moving = false, settleMove = null;

  function swap(node, dir) {
    if (settleMove) settleMove();
    const old = el.stage.firstElementChild;
    const before = old && dir && !calm ? el.stage.offsetHeight : 0;
    el.stage.append(node);
    if (!old) return;
    if (calm || !dir) { old.remove(); return; }
    moving = true;
    old.inert = true;
    old.classList.add('is-leaving');
    el.stage.classList.add('is-moving');
    const after = el.stage.offsetHeight;
    const opts = { duration: 250, easing: 'cubic-bezier(.3, .1, .3, 1)' };
    const anims = [
      old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 70}px)`, opacity: 0 }], { ...opts, fill: 'forwards' }),
      node.animate([{ transform: `translateX(${dir * 70}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], opts),
      el.stage.animate([{ height: before + 'px' }, { height: after + 'px' }], opts),
    ];
    settleMove = () => {
      settleMove = null;
      moving = false;
      anims.forEach((a) => a.cancel());
      old.remove();
      el.stage.classList.remove('is-moving');
    };
    const finish = settleMove;
    anims[1].onfinish = () => { if (settleMove === finish) finish(); };
  }

  function applyNightDefault() {
    // Ночной режим на первом экране = человек смотрел подсветку, поэтому она отмечена заранее.
    // Только пока он сам не менял ответы этого вопроса.
    if (!state.extrasTouched) state.extras = theme.get() === 'night' && extrasStep.nightDefault ? [extrasStep.nightDefault] : [];
  }

  function syncNav() {
    const s = STEPS[state.step];
    if (!s) return;
    el.next.disabled = !answered(s);
    el.nextText.textContent = s.next || 'Далее';
    el.back.hidden = state.step === 0;
    el.percent.textContent = `Готово: ${s.progress}%`;
    el.bar.style.setProperty('--fill', s.progress + '%');
    el.bar.setAttribute('aria-valuenow', s.progress);
    el.dots.forEach((dot, i) => dot.classList.toggle('is-on', i <= state.step));
  }

  function show(dir) {
    const i = state.step, isQuestion = i < FINAL;
    if (STEPS[i]?.type === 'checks') applyNightDefault();
    el.foot.hidden = !isQuestion;
    el.helper.hidden = el.gets.hidden = !isQuestion;
    el.summary.hidden = isQuestion;
    root.dataset.screen = isQuestion ? 'question' : i === FINAL ? 'final' : 'done';
    if (!isQuestion) renderSummary(i === DONE);
    syncNav();
    swap(isQuestion ? questionView(i) : i === FINAL ? finalView() : doneView(), dir);
    if (nearQuiz) loadImages();
    if (isQuestion) { reserveHint(); updateHint(); }
  }

  function go(step, dir) {
    state.step = step;
    save();
    show(dir);
    el.live.textContent = step < FINAL ? `Вопрос ${step + 1} из ${STEPS.length}. Готово: ${STEPS[step].progress}%` : step === FINAL ? CFG.final.badge : '';
    $('.q-step:not(.is-leaving) .q-title').focus({ preventScroll: true });
    // Возвращаем начало шага в видимую область под закреплённой шапкой.
    if (el.grid.getBoundingClientRect().top < document.querySelector('.header').getBoundingClientRect().bottom) {
      el.grid.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function next() {
    const s = STEPS[state.step];
    if (!s || !answered(s)) return;
    if (s.type === 'checks') state.extrasTouched = true;
    goal('quiz_start');
    goal('quiz_step_' + (state.step + 1));
    // Правка из сводки возвращает к контактам, но сначала — к вопросу, который остался без ответа
    const gap = STEPS.findIndex((step) => !answered(step));
    const to = !state.editing ? state.step + 1 : gap === -1 ? FINAL : gap;
    if (to === FINAL || !state.editing) state.editing = false;
    go(to, 1);
  }

  function back() {
    state.editing = false;
    if (state.step > 0) go(state.step - 1, -1);
  }

  async function send() {
    const node = $('.q-final'), phone = $('[name="phone"]', node), error = $('.q-error', node), button = $('[type="submit"]', node);
    if (button.disabled) return;
    if (phoneDigits(phone.value).length !== 10) {
      error.textContent = 'Укажите телефон полностью — 10 цифр после +7';
      phone.setAttribute('aria-invalid', 'true');
      phone.focus();
      return;
    }
    el.summary.inert = true;
    try {
      leadSent = await submitWithStatus(button, {
        source: 'quiz',
        answers: {
          place: optionOf(stepById('place'), state.place).value,
          length: state.length,
          width: state.width,
          area: Math.round(state.length * state.width * 100) / 100,
          material: optionOf(stepById('material'), state.material).value,
          extras: pickedExtras().map((o) => o.value),
          when: optionOf(stepById('when'), state.when).value,
        },
        gift: CFG.gifts.find((g) => g.id === state.gift).value,
        channel: CFG.channels.find((c) => c.id === state.channel).value,
        phone: '+7' + phoneDigits(phone.value),
      });
    } catch (e) {
      error.textContent = 'Не удалось отправить. Позвоните нам: +7 (8422) 44-55-98';
      return;
    } finally {
      el.summary.inert = false;
    }
    error.textContent = '';
    if (leadSent) goal('quiz_lead');
    go(DONE, 1);
    try { sessionStorage.removeItem(STORE); } catch (e) { /* хранилище закрыто */ }
  }

  el.form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (moving) return;
    if (state.step === FINAL) send(); else next();
  });
  el.back.addEventListener('click', back);

  document.addEventListener('themechange', () => {
    if (state.extrasTouched || STEPS[state.step]?.type !== 'checks') return;
    applyNightDefault();
    $$('input[name="extras"]').forEach((i) => { i.checked = state.extras.includes(i.value); });
    save();
    updateHint();
  });

  // При приближении показываем текущий шаг и готовим только следующий.
  let nearQuiz = false;
  function loadImages() {
    for (const img of $$('img[data-src]')) {
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      delete img.dataset.src;
    }
    const next = state.step + 1;
    const options = next === FINAL ? CFG.gifts : STEPS[next] && optionsOf(STEPS[next]);
    for (const option of options || []) {
      if (!option.img || option.srcset) continue;
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = option.img;
    }
  }

  function approachQuiz() {
    if (nearQuiz) return;
    nearQuiz = true;
    $$('.person__photo img').forEach((img) => { img.src = person.photo; });
    loadImages();
  }

  const person = CFG.manager;
  const personText = { name: person.name, role: person.role, short: `${person.name}, ${person.shortRole}` };
  $$('[data-manager]').forEach((n) => { n.textContent = personText[n.dataset.manager] ?? ''; });

  restore();
  show(0);
  addEventListener('resize', reserveHint);
  document.fonts?.ready.then(reserveHint);
  document.addEventListener('click', (e) => { if (e.target.closest('a[href="#quiz"]')) approachQuiz(); });
  root.addEventListener('focusin', approachQuiz, { once: true });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      root.classList.toggle('is-distant', !visible);
      if (visible) approachQuiz();
    }, { rootMargin: '600px' });
    observer.observe(root);
  } else approachQuiz();
})();
