/*
 * Содержание квиза: вопросы, варианты, подсказки менеджера, подарки.
 * Тексты можно менять свободно. Поле value уходит в заявку, id менять не нужно.
 */
window.QUIZ_CONFIG = {
  // TODO: номер счётчика Яндекс Метрики, например 12345678. Пока null — цели не отправляются.
  COUNTER_ID: null,

  // Фото менеджера — заглушка: на живом сайте нужны реальные фото и имя
  manager: {
    name: 'Елена',
    role: 'менеджер по работе с клиентами',
    shortRole: 'менеджер',
    photo: 'img/quiz/manager.webp',
  },

  steps: [
    {
      id: 'place',
      type: 'photos',
      title: 'Где нужно построить бассейн?',
      progress: 20,
      hint: 'Уличный — сезонный, крытый — круглый год',
      options: [
        { id: 'outdoor', value: 'На улице', note: 'сезонный, дешевле', img: 'img/quiz/q1-outdoor.webp',
          srcset: 'img/variants/q1-outdoor-480.webp 480w, img/variants/q1-outdoor-832.webp 832w, img/quiz/q1-outdoor.webp 1200w', icon: 'i-outdoor' },
        // indoor: true — вокруг схемы бассейна рисуются стены
        { id: 'indoor', value: 'В помещении', note: 'круглый год', img: 'img/quiz/q1-indoor.webp',
          srcset: 'img/variants/q1-indoor-480.webp 480w, img/variants/q1-indoor-832.webp 832w, img/quiz/q1-indoor.webp 1200w', icon: 'i-house', indoor: true },
      ],
    },
    {
      id: 'size',
      type: 'size',
      title: 'Какого размера нужен бассейн?',
      progress: 40,
      icon: 'i-tape',
      min: 2, max: 30, step: 0.5,
      length: 8, width: 4,
      // Подсказка по длине: берётся первая строка, где длина не больше upTo
      hints: [
        { upTo: 5.5, text: 'Для детей и отдыха хватит 3–5 м' },
        { upTo: 8, text: 'Для плавания — от 8 м, для отдыха — 4–6 м' },
        { upTo: Infinity, text: 'Отличный размер для плавания — подберём противоток' },
      ],
      chips: [
        { length: 3, width: 2, text: 'для детей' },
        { length: 6, width: 3, text: 'для отдыха' },
        { length: 8, width: 4, text: 'для плавания' },
        { length: 10, width: 5, text: 'семейный' },
      ],
    },
    {
      id: 'material',
      type: 'tiles',
      title: 'Из какого материала сделать бассейн?',
      progress: 60,
      icon: 'i-trowel',
      hint: 'Для стационарного бассейна выбирайте бетон',
      options: [
        { id: 'beton', value: 'Бетон / мозаика', img: 'img/quiz/q3-beton.webp', badge: 'рекомендуем' },
        { id: 'composite', value: 'Композитный', img: 'img/quiz/q3-composite.webp' },
        { id: 'blocks', value: 'Блоки / плёнка', img: 'img/quiz/q3-blocks.webp' },
        { id: 'sborny', value: 'Сборный', img: 'img/quiz/q3-sborny.webp' },
        { id: 'help', value: 'Не знаю, нужна помощь специалиста', img: 'img/quiz/q3-help.webp', summary: 'Нужна помощь специалиста' },
      ],
    },
    {
      id: 'extras',
      type: 'checks',
      title: 'Что добавить в бассейн?',
      note: 'можно несколько или пропустить',
      progress: 80,
      icon: 'i-heat',
      hint: 'Базовый набор: подогрев + подсветка',
      skip: 'Пропустить вопрос',
      empty: 'Без доп. оборудования',
      // Вариант, который отмечен заранее, если на первом экране включена «Ночь»
      nightDefault: 'podsvetka',
      options: [
        { id: 'podogrev', value: 'Подогрев воды', summary: 'Подогрев', img: 'img/quiz/q4-podogrev.webp' },
        { id: 'podsvetka', value: 'Подсветка', img: 'img/quiz/q4-podsvetka.webp' },
        { id: 'protivotok', value: 'Противоток', img: 'img/quiz/q4-protivotok.webp' },
        { id: 'gidromassazh', value: 'Гидромассаж', img: 'img/quiz/q4-gidromassazh.webp' },
        { id: 'vodopad', value: 'Водопад', img: 'img/quiz/q4-vodopad.webp' },
      ],
    },
    {
      id: 'when',
      type: 'rows',
      title: 'Когда планируете строительство?',
      progress: 90,
      icon: 'i-calendar',
      hint: 'Зимой удобно спроектировать и занять очередь на весну',
      next: 'Последний шаг',
      options: [
        { id: 'winter', value: 'Этой зимой — хочу зафиксировать цену', summary: 'Строительство этой зимой', icon: 'i-snow' },
        { id: 'spring', value: 'Весной', summary: 'Строительство весной', icon: 'i-flower' },
        { id: 'summer', value: 'Летом', summary: 'Строительство летом', icon: 'i-sun-line' },
        { id: 'later', value: 'Пока изучаю варианты', icon: 'i-help' },
      ],
    },
  ],

  final: {
    progress: 95,
    badge: 'Последний шаг',
    title: 'Отлично! Выберите подарок и\u00A0куда прислать смету',
    hint: 'Пришлём смету в течение рабочего дня',
    button: 'Получить смету и подарок',
  },

  // Первый подарок выбран по умолчанию
  gifts: [
    { id: 'proekt', value: 'Проект бассейна', img: 'img/quiz/gift-proekt.webp' },
    { id: 'skidka', value: 'Индивидуальная скидка', img: 'img/quiz/gift-skidka.webp' },
    // TODO: не подтверждено клиентом
    { id: 'himiya', value: 'Химия на первый сезон', img: 'img/quiz/gift-himiya.webp' },
  ],

  // thanks — фраза на экране благодарности, вместо {менеджер} подставится имя
  channels: [
    { id: 'telegram', value: 'Telegram', icon: 'i-telegram', thanks: '{менеджер} напишет вам в Telegram в течение рабочего дня' },
    { id: 'whatsapp', value: 'WhatsApp', icon: 'i-whatsapp', thanks: '{менеджер} напишет вам в WhatsApp в течение рабочего дня', default: true },
    { id: 'max', value: 'MAX', icon: 'i-max', thanks: '{менеджер} напишет вам в MAX в течение рабочего дня' },
    { id: 'call', value: 'Позвонить', icon: 'i-phone', thanks: '{менеджер} позвонит вам в течение рабочего дня' },
  ],

  thanks: {
    title: 'Спасибо! Мы уже начали расчёт',
    gift: 'Ваш подарок: {подарок} — закреплён за вами',
    button: 'Вернуться к сайту',
  },
};
