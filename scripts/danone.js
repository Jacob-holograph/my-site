function navigation() {
  const nav = document.querySelector('.cmp-navigation');
  if (!nav) return;
  nav.querySelector('.button--search')?.setAttribute('aria-label', 'Search');
  const bar = nav.querySelector('.cmp-navigation__bottombar');
  const positionMenu = () => {
    nav.style.setProperty('--danone-menu-bottom', `${Math.round(nav.getBoundingClientRect().bottom)}px`);
  };
  positionMenu();
  window.addEventListener('resize', positionMenu);
  nav.querySelectorAll('.cmp_navigation > ul > li > ul').forEach((group) => {
    const heading = group.querySelector(':scope > li:first-child > a');
    const duplicate = group.querySelector(':scope > li:nth-child(2) > a');
    if (heading && duplicate && heading.getAttribute('href') === duplicate.getAttribute('href')) {
      duplicate.remove();
    }
    group.className = 'subnav';
    group.querySelectorAll('[class]').forEach((el) => el.removeAttribute('class'));
  });
  const menu = document.createElement('button');
  menu.className = 'menu-toggle';
  menu.type = 'button';
  nav.querySelector('.cmp-navigation__icons').append(menu);
  const toggle = (open) => {
    bar.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.textContent = open ? '×' : '☰';
  };
  toggle(false);
  menu.onclick = () => toggle(!bar.classList.contains('menu-open'));
  nav.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      toggle(false);
      menu.focus();
    }
  });
}

function disclosures(block) {
  block.querySelectorAll('.cmp-accordion__button').forEach((button) => {
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    if (!panel) return;
    const show = (open) => {
      button.setAttribute('aria-expanded', open);
      button.closest('.cmp-accordion__item')?.toggleAttribute('data-cmp-expanded', open);
      button.classList.toggle('cmp-accordion__button--expanded', open);
      panel.classList.toggle('cmp-accordion__panel--hidden', !open);
      panel.classList.toggle('cmp-accordion__panel--expanded', open);
      panel.hidden = !open;
    };
    show(button.closest('.cmp-accordion__item')?.id === window.location.hash.slice(1)
      || panel.classList.contains('cmp-accordion__panel--expanded'));
    button.onclick = () => show(panel.hidden);
  });
  block.querySelectorAll('[role=tablist]').forEach((list) => {
    const tabs = [...list.querySelectorAll('[role=tab]')];
    const select = (current) => tabs.forEach((tab) => {
      const active = current === tab;
      tab.classList.toggle('cmp-tabs__tab--active', active);
      tab.setAttribute('aria-selected', active);
      tab.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      if (panel) {
        panel.classList.toggle('cmp-tabs__tabpanel--active', active);
        panel.hidden = !active;
      }
    });
    select(tabs.find((tab) => tab.classList.contains('cmp-tabs__tab--active')) || tabs[0]);
    tabs.forEach((tab, i) => {
      tab.onclick = () => select(tab);
      tab.onkeydown = (event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (step) {
          const next = tabs[(i + step + tabs.length) % tabs.length];
          select(next);
          next.focus();
        }
      };
    });
  });
}

async function search(block) {
  const input = block.querySelector('input[name=keyword]');
  if (!input) return;
  const results = block.querySelector('.cmp-search-result');
  const pages = await fetch('/assets/danone/search.json').then((res) => res.json());
  input.value = new URLSearchParams(window.location.search).get('keyword') || '';
  results.setAttribute('aria-live', 'polite');
  const update = () => {
    const query = input.value.trim().toLowerCase();
    results.replaceChildren();
    if (!query) return;
    const matches = pages.filter(({ title, text }) => `${title} ${text}`.toLowerCase().includes(query));
    results.textContent = matches.length ? `${matches.length} results` : 'No results found';
    matches.forEach(({ path, title, description }) => {
      const link = document.createElement('a');
      link.href = path;
      link.textContent = title;
      const summary = document.createElement('p');
      summary.textContent = description;
      results.append(link, summary);
    });
  };
  input.oninput = update;
  input.form.onreset = () => setTimeout(update);
  update();
}

function gallery(block) {
  const images = [...block.querySelectorAll('.cmp-product-header__image img')];
  if (!images.length) return;
  const modal = document.createElement('dialog');
  modal.className = 'product-viewer';
  const photo = document.createElement('img');
  let index = 0;
  const show = (i) => {
    index = (i + images.length) % images.length;
    photo.src = images[index].currentSrc || images[index].src;
    photo.alt = images[index].alt;
  };
  const control = (label, handler) => {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = handler;
    modal.append(button);
  };
  modal.append(photo);
  control('Previous', () => show(index - 1));
  control('Close', () => modal.close());
  control('Next', () => show(index + 1));
  block.append(modal);
  images.forEach((img, i) => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.onclick = () => {
      show(i);
      modal.showModal();
    };
    img.onkeydown = (event) => {
      if (event.key === 'Enter' || event.key === ' ') img.click();
    };
  });
}

function campaign(block) {
  const link = block.querySelector('.campaign a');
  if (!link || link.origin !== 'https://promo.danoneskyr.co.uk') return;
  link.addEventListener('click', (click) => {
    if (click.ctrlKey || click.metaKey || click.shiftKey || block.querySelector('.coupon-frame')) return;
    click.preventDefault();
    const frame = document.createElement('iframe');
    frame.title = link.textContent.trim();
    frame.className = 'coupon-frame';
    frame.referrerPolicy = 'no-referrer';
    frame.src = link.href;
    const { origin } = link;
    window.addEventListener('message', ({ source, origin: sender, data }) => {
      if (sender !== origin || source !== frame.contentWindow || !data) return;
      const size = Number(data.value);
      if (data.type === 'height' && Number.isFinite(size)) {
        frame.style.height = `${Math.max(320, Math.min(size, 10000))}px`;
      }
      if (data.type === 'scroll' && Number.isFinite(size)) {
        window.scrollTo(0, frame.offsetTop + Math.max(0, Math.min(size, frame.offsetHeight)));
      }
      if (data.type === 'init') {
        source.postMessage({ type: 'referrer', value: 'direct' }, origin);
        source.postMessage({ type: 'source', value: window.location.origin + window.location.pathname }, origin);
      }
    });
    link.parentElement.before(frame);
    link.textContent = 'Open campaign in a new tab';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  });
}

export default function setupInteractions(block) {
  campaign(block);
  const settings = document.querySelector('footer a[data-cookie-settings]');
  settings?.addEventListener('click', (event) => {
    if (window.OneTrust?.ToggleInfoDisplay) {
      event.preventDefault();
      window.OneTrust.ToggleInfoDisplay();
    }
  });
  navigation();
  disclosures(block);
  gallery(block);
  search(block);
  const progress = block.querySelector('.cmp-progressbar__bar');
  if (progress) {
    const refresh = () => {
      const percent = Math.min(100, Math.round((100 * window.scrollY)
        / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)));
      progress.style.width = `${percent}%`;
      progress.setAttribute('aria-valuenow', percent);
      progress.setAttribute('aria-label', `${percent}% completed`);
    };
    window.addEventListener('scroll', refresh, { passive: true });
    refresh();
  }
  const more = block.querySelector('#button-2c31320198');
  if (more) {
    const cards = [...block.querySelectorAll('.teaser__type--content-medium')].slice(3);
    cards.forEach((card) => { card.hidden = true; });
    more.onclick = () => {
      cards.forEach((card) => { card.hidden = false; });
      more.hidden = true;
    };
  }
}
