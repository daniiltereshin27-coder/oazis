(function () {
  'use strict';

  // Локальные проверки и копии сайта не должны попадать в отчёты.
  if (!['xn--73-6kc2af7ay.xn--p1ai', 'www.xn--73-6kc2af7ay.xn--p1ai'].includes(location.hostname)) return;
  if (window.oasisGoal) return;

  const id = 109981607;
  window.dataLayer = window.dataLayer || [];

  (function (m, e, t, r, i, k, a) {
    m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
    m[i].l = 1 * new Date();
    for (var j = 0; j < document.scripts.length; j++) {
      if (document.scripts[j].src === r) return;
    }
    k = e.createElement(t);
    a = e.getElementsByTagName(t)[0];
    k.async = 1;
    k.src = r;
    a.parentNode.insertBefore(k, a);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + id, 'ym');

  window.ym(id, 'init', {
    ssr: true, webvisor: true, trackHash: true, clickmap: true, ecommerce: 'dataLayer',
    referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true,
  });

  window.oasisGoal = function (name, data) {
    // Блокировщик или сбой счётчика не должен прерывать работу форм.
    try { window.ym(id, 'reachGoal', name, data); } catch (e) {}
  };

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    if (link.protocol === 'tel:') window.oasisGoal('click_phone');
    else if (['t.me', 'wa.me', 'max.ru'].includes(link.hostname)) window.oasisGoal('click_messenger');
  });
})();
