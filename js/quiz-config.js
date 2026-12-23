/*
 * Содержание квиза: вопросы, варианты, подсказки менеджера, подарки.
 * Тексты можно менять свободно. Поле value уходит в заявку, id менять не нужно.
 *
 * Подсказки менеджера: hint — вводная, пока ответа нет; hintRules — по ответам.
 * Показывается первое подходящее правило сверху вниз, если не подошло ни одно — hint.
 * a — ответы: place, length, width, material, extras (в порядке отметки), when,
 * а также area (площадь, м²) и lastExtra (последний отмеченный пункт).
 * {L} и {W} в тексте заменяются на длину и ширину. В заявку подсказки не попадают.
 */
window.QUIZ_CONFIG = {
  // Номер счётчика Яндекс Метрики. null — Метрика не подключается.
  // TODO: подключить после приёмки сайта. На старом сайте стоит 109981607, уточнить у клиента: этот или новый
  COUNTER_ID: null,
  // Метрика работает только на этом домене, чтобы проверки на компьютере не портили статистику
  COUNTER_HOST: 'freebankcard.ru',

  // Адрес, по которому сервер отдаёт число заявок за сегодня: {"count": 5}.
  // TODO: включить вместе с отправкой заявок — '/api/leads-today'. Пока null — показывается запасная строка.
  LEADS_API: null,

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
      hint: 'Уличный бассейн — сезонный, в доме можно купаться круглый год',
      hintRules: [
        { when: (a) => a.place === 'outdoor', text: 'Хороший выбор для дачи. Подогрев продлит купальный сезон — отметим его на 4-м шаге' },
        { when: (a) => a.place === 'indoor', text: 'Для бассейна в доме важны вентиляция и осушение воздуха — инженер учтёт их в смете' },
      ],
      options: [
        { id: 'outdoor', value: 'На улице', note: 'сезонный', img: 'img/quiz/q1-outdoor.webp',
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
      // Пределы ползунков в метрах: от и до
      limits: { length: [2, 25], width: [2, 10] }, step: 0.5,
      length: 8, width: 4,
      more: 'Нужен бассейн больше — обсудим с инженером',
      hint: 'Для отдыха всей семьёй обычно хватает 5–6 м. Хотите плавать — добавьте противоток',
      hintRules: [
        // swap: true — рядом с подсказкой появляется кнопка «Поменять»
        { when: (a) => a.width > a.length, text: 'Похоже, ширина больше длины — поменять их местами?', swap: true },
        { when: (a) => a.place === 'indoor' && a.length > 10, text: 'В доме каждый метр бассейна — это ещё и площадь помещения. Инженер подскажет оптимальный размер' },
        { when: (a) => a.length >= 12, text: 'Большой бассейн — до расчёта стоит посмотреть участок и подъезд для техники' },
        { when: (a) => a.area <= 10, text: 'Компактный бассейн для детей и отдыха: быстрее строится и проще в уходе' },
        { when: (a) => a.length >= 8, text: 'Отличный размер для плавания' },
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
      hint: 'Подскажу: бетон — на десятилетия и любой формы, композит — быстрее монтаж, лайнер — бюджетнее мозаики',
      hintRules: [
        { when: (a) => a.material === 'composite' && a.length > 10, text: 'Композитные чаши делают готовых размеров — для {L}×{W} м инженер подберёт ближайшую или предложит бетон' },
        // В помещении
        { when: (a) => a.material === 'beton' && a.place === 'indoor', text: 'Бетон служит дольше всего и подходит для любой формы и размера. Отделку подберём под ваш интерьер: мозаика или керамогранит' },
        { when: (a) => a.material === 'beton-liner' && a.place === 'indoor', text: 'Прочная бетонная чаша, а отделка бюджетнее мозаики. Лайнер — это плотная ПВХ-плёнка, со временем её нужно будет обновлять' },
        { when: (a) => a.material === 'blocks' && a.place === 'indoor', text: 'Бюджетный вариант: стены из блоков, внутри лайнер — плотная ПВХ-плёнка. Со временем её нужно будет обновлять — учтём это в смете' },
        { when: (a) => a.material === 'composite' && a.place === 'indoor', text: 'Готовая чаша ставится быстрее бетонной. Главное — занести её в помещение: проверим проёмы на выезде' },
        { when: (a) => a.material === 'sborny' && a.place === 'indoor', text: 'Самый быстрый и доступный вариант, но служит меньше стационарного. Проверим, подойдёт ли он для вашего помещения' },
        { when: (a) => a.material === 'help' && a.place === 'indoor', text: 'Это нормально — инженер подберёт материал под ваше помещение, бюджет и размер {L}×{W} м' },
        // На улице
        { when: (a) => a.material === 'beton-liner', text: 'Хороший выбор для улицы: прочная бетонная чаша любой формы, а отделка бюджетнее мозаики. Лайнер — плотная ПВХ-плёнка, со временем её обновляют' },
        { when: (a) => a.material === 'beton', text: 'Бетон — самый долговечный вариант любой формы и размера. Отделку подберём: мозаика или плитка' },
        { when: (a) => a.material === 'composite', text: 'Композитная чаша ставится быстрее. Нужен подъезд для крана — проверим на выезде' },
        { when: (a) => a.material === 'blocks', text: 'Бюджетнее бетонной чаши: стены из блоков, внутри лайнер — плотная ПВХ-плёнка. Со временем её нужно будет обновлять — учтём это в смете' },
        { when: (a) => a.material === 'sborny', text: 'Самый быстрый и доступный вариант, но служит меньше стационарного' },
        { when: (a) => a.material === 'help', text: 'Это нормально — инженер подберёт материал под ваш участок, бюджет и размер {L}×{W} м' },
      ],
      options: [
        { id: 'beton-liner', value: 'Бетон / лайнер', img: 'img/quiz/q3-beton-liner.webp', badge: 'рекомендуем' },
        { id: 'blocks', value: 'Блоки / лайнер', img: 'img/quiz/q3-blocks.webp' },
        { id: 'beton', value: 'Бетон / мозаика', img: 'img/quiz/q3-beton.webp' },
        { id: 'sborny', value: 'Сборный', img: 'img/quiz/q3-sborny.webp' },
        { id: 'composite', value: 'Композитный', img: 'img/quiz/q3-composite.webp' },
        { id: 'help', value: 'Не знаю, нужна помощь специалиста', img: 'img/quiz/q3-help.webp', summary: 'Нужна помощь специалиста' },
      ],
      // Показываются вместо options, если в первом вопросе выбрано «В помещении»
      optionsIndoor: [
        { id: 'beton', value: 'Бетон / мозаика / керамогранит', img: 'img/quiz/q3-beton-keramogranit.webp', badge: 'рекомендуем' },
        { id: 'beton-liner', value: 'Бетон / лайнер', img: 'img/quiz/q3-beton-liner.webp' },
        { id: 'blocks', value: 'Блоки / лайнер', img: 'img/quiz/q3-blocks.webp' },
        { id: 'composite', value: 'Композитный', img: 'img/quiz/q3-composite.webp' },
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
      hint: 'Чаще всего добавляют подогрев и подсветку',
      hintRules: [
        { when: (a) => a.extras.length >= 3, text: 'Всё это войдёт в одну смету — без доплат потом' },
        { when: (a) => a.lastExtra === 'podogrev' && a.place === 'indoor', text: 'В доме подогрев нужен круглый год — подберём экономичный вариант' },
        { when: (a) => a.lastExtra === 'podogrev', text: 'Подогрев продлевает купальный сезон уличного бассейна' },
        { when: (a) => a.lastExtra === 'podsvetka', text: 'Подсветку проще заложить при строительстве, чем добавлять потом. Как она выглядит — в ночном режиме вверху страницы' },
        { when: (a) => a.lastExtra === 'protivotok' && a.length >= 10, text: 'При вашей длине противоток не обязателен, но для тренировок пригодится' },
        { when: (a) => a.lastExtra === 'protivotok', text: 'Противоток превращает даже {L}-метровый бассейн в бассейн для плавания' },
        { when: (a) => a.lastExtra === 'gidromassazh', text: 'Массажные форсунки обычно ставят в зону отдыха или на ступени' },
        { when: (a) => a.lastExtra === 'aeromassazh', text: 'Аэромассаж — мягкий массаж пузырьками воздуха. Компрессор и трубы лучше заложить ещё при строительстве' },
        { when: (a) => a.lastExtra === 'vodopad', text: 'Красивый акцент. Трубы и насос заложим заранее, чтобы не переделывать' },
      ],
      skip: 'Пропустить вопрос',
      empty: 'Без доп. оборудования',
      // Вариант, который отмечен заранее, если на первом экране включена «Ночь»
      nightDefault: 'podsvetka',
      options: [
        { id: 'podogrev', value: 'Подогрев воды', summary: 'Подогрев', img: 'img/quiz/q4-podogrev.webp' },
        { id: 'podsvetka', value: 'Подсветка', img: 'img/quiz/q4-podsvetka.webp' },
        { id: 'protivotok', value: 'Противоток', img: 'img/quiz/q4-protivotok.webp' },
        { id: 'gidromassazh', value: 'Гидромассаж', img: 'img/quiz/q4-gidromassazh.webp' },
        { id: 'aeromassazh', value: 'Аэромассаж', img: 'img/quiz/q4-aeromassazh.webp' },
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
      hintRules: [
        { when: (a) => a.when === 'winter', text: 'Зимой готовим проект и смету и фиксируем цену в договоре — к работам приступаем, как позволит погода' },
        { when: (a) => a.when === 'spring', text: 'Весной у строителей очередь — проект лучше утвердить зимой, чтобы начать без ожидания' },
        { when: (a) => a.when === 'summer', text: 'Чтобы купаться уже этим летом, начинать работы лучше весной' },
        { when: (a) => a.when === 'later', text: 'Пришлём смету без обязательств — сравните с другими предложениями' },
      ],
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
    // {материал} — выбранный материал строчными, для «Не знаю» — hintNoMaterial
    hint: 'Бассейн {L}×{W} м, {материал}: инженер-сметчик пришлёт смету в течение рабочего дня',
    hintNoMaterial: 'материал подберём',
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
