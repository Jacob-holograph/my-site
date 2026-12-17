import setupInteractions from '../../scripts/danone.js';

async function render(block) {
  const fields = new Map([...block.children].map((row) => [
    row.firstElementChild?.textContent.trim(), row.children[1],
  ]));
  const name = fields.get('layout')?.textContent.trim();
  if (!name || !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(name)) throw Error('Invalid Danone layout');
  const response = await fetch(`/assets/danone/layouts/${name}.json`);
  if (!response.ok) throw Error(`Missing layout ${name}`);
  const { markup, classes, schema } = await response.json();
  const template = document.createElement('template');
  template.innerHTML = markup;
  template.content.querySelectorAll('[data-field]').forEach((slot) => {
    const field = fields.get(slot.dataset.field);
    if (!field) {
      slot.remove();
      return;
    }
    if (slot.matches('img')) {
      const img = field.querySelector('img');
      if (!img) {
        slot.remove();
        return;
      }
      // Edge Delivery can replace imported repository image URLs with about:error.
      if (img.getAttribute('src') === 'about:error' && slot.hasAttribute('src')) {
        slot.alt = img.alt;
        return;
      }
      img.className = slot.className;
      img.loading = slot.loading;
      slot.replaceWith(img.closest('picture') || img);
    } else if (slot.matches('a')) {
      const link = field.querySelector('a');
      if (link) {
        link.className = slot.className;
        slot.replaceWith(link);
      } else slot.textContent = field.textContent;
    } else if (slot.matches('h1,h2,h3,h4,h5,h6,span,li,p')) {
      slot.replaceChildren(...(field.querySelector('h1,h2,h3,h4,h5,h6,p') || field).childNodes);
    } else slot.replaceChildren(...field.childNodes);
  });
  if (!['nav', 'footer'].includes(name)) {
    document.body.className = classes;
    const questions = [...template.content.querySelectorAll('.cmp-accordion__item')]
      .map((item) => ({
        '@type': 'Question',
        name: item.querySelector('.cmp-accordion__title')?.textContent.trim(),
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.querySelector('.cmp-accordion__panel')?.textContent.trim(),
        },
      })).filter((item) => item.name?.endsWith('?') && item.acceptedAnswer.text);
    if (questions.length) {
      schema.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: questions });
    }
    if (schema.length) {
      const metadata = document.createElement('script');
      metadata.type = 'application/ld+json';
      metadata.textContent = JSON.stringify(schema);
      document.head.append(metadata);
    }
  }
  return template.content;
}

async function shared(name, target) {
  const response = await fetch(`/${name}.plain.html`);
  if (!response.ok) throw Error(`Missing ${name} content`);
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const content = await render(doc.querySelector('.danone'));
  document.querySelector(target).replaceWith(content);
}

export default async function decorate(block) {
  document.documentElement.classList.add('danone');
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.href = '/icons/danone.svg';
  document.head.append(icon);
  const [page] = await Promise.allSettled([
    render(block),
    shared('nav', 'body > header'),
    shared('footer', 'body > footer'),
  ]);
  if (page.status === 'rejected') throw page.reason;
  block.replaceChildren(page.value);
  setupInteractions(block);
}
