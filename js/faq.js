/* Блок «Вопросы и ответы». Тексты — в faq-config.js */
(function () {
  'use strict';

  const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
  const items = window.FAQ_CONFIG;

  const html = items.map(({ q, a, todo }, i) => `
<div class="faq__item">
  <h3><button class="faq__q" type="button" id="faq-q${i + 1}" aria-expanded="false" aria-controls="faq-a${i + 1}">${q}<span class="faq__sign" aria-hidden="true"></span></button></h3>
  <div class="faq__a" id="faq-a${i + 1}" role="region" aria-labelledby="faq-q${i + 1}"><div><p>${a.replace(LINK, '<a href="$2">$1</a>')}${todo ? ` <mark class="todo">[${todo}]</mark>` : ''}</p></div></div>
</div>`).join('');

  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a.replace(LINK, '$1') },
    })),
  });

  // При сборке нужны только разметка и schema.org
  if (typeof document === 'undefined') { window.FAQ = { html, schema }; return; }

  const list = document.querySelector('.faq__list');
  if (!list.firstElementChild) list.innerHTML = html;
  if (!document.querySelector('script[type="application/ld+json"]')) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = schema;
    document.head.append(script);
  }

  const buttons = [...list.querySelectorAll('.faq__q')];
  const toggle = (button, open) => {
    button.setAttribute('aria-expanded', String(open));
    button.closest('.faq__item').classList.toggle('is-open', open);
  };

  list.addEventListener('click', (e) => {
    const button = e.target.closest('.faq__q');
    if (!button) return;
    const open = button.getAttribute('aria-expanded') !== 'true';
    buttons.forEach((b) => toggle(b, open && b === button));
    if (!open) return;
    window.Oasis.goal('faq_open', { question: buttons.indexOf(button) + 1 });
    // Выше закрылся длинный ответ — возвращаем вопрос из-под шапки
    setTimeout(() => {
      const top = document.querySelector('.header').getBoundingClientRect().bottom + 12;
      const y = button.getBoundingClientRect().top;
      if (y < top) scrollBy({ top: y - top });
    }, 320);
  });
})();
