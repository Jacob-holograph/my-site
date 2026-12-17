// Offline conversion of the audited public HTML into document-authoring source.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cheerio = require('cheerio');

const source = '.hlx/danone-source';
const assets = 'assets/danone';
const read = (file) => fs.readFileSync(path.join(source, file), 'utf8');
const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};
const routes = read('urls.txt').trim().split('\n').map((url) => new URL(url).pathname);
const index = [];
const media = {};
function local(url) {
  const file = decodeURIComponent(url.replace(/^https:\/\//, ''));
  const data = fs.readFileSync(path.join(source, file));
  const ext = file.endsWith('.svg') ? 'svg' : data[0] === 137 ? 'png' : 'jpg';
  const hash = crypto.createHash('sha256').update(data).digest('hex').slice(0, 16);
  const dest = assets + '/' + hash + '.' + ext;
  write(dest, data);
  media[url] = '/' + dest;
  return media[url];
}
const theme = read('theme.txt').trim().replace('https://', '');
const base = 'etc.clientlibs/core-framework/clientlibs/';
write(assets + '/base.css', read(base + fs.readdirSync(source + '/' + base).find((f) => f.endsWith('.css'))));
write(assets + '/theme.css', read(theme).replaceAll('main.container', '.page-content.container').replace(/@font-face\{[^}]*family:Gotham[^}]*\}/g, ''));
fs.cpSync(path.join(source, path.dirname(theme), 'fonts'), assets + '/fonts', { recursive: true });
write('icons/danone.svg', fs.readFileSync(path.join(source, 'content/dam/edp/local/gbr/danonefoods/website/logos-and-icons/Favicon (smile) 1.svg')));

function convert(route, file) {
  const $ = cheerio.load(read('pages/' + file + '.html'));
  const header = $('header').first();
  const footer = header.siblings('footer');
  const body = header.siblings('.container');
  if (!body.length) throw Error(file);
  const schema = [];
  $('script[type="application/ld+json"]').each((i, el) => {
    const raw = $(el).text();
    // FAQ data contains unescaped line breaks. Regenerate it from authored panels.
    if (raw.includes('FAQPage')) return;
    const data = JSON.parse(raw);
    if (data['@type'] === 'Organization') data.logo.url = 'https://danonefoods.co.uk' + local(data.logo.url);
    if (data['@type'] === 'Product') data.image = 'https://danonefoods.co.uk' + local($('.cmp-product-header__image img').first().attr('src'));
    schema.push(data);
  });
  $('script, style, link, meta[itemprop], .cmp-product-header__modal').remove();
  $('iframe').replaceWith('<p class="campaign"><a href="https://promo.danoneskyr.co.uk/coupon-2025/">Try Danone Skyr for free</a></p>');
  $('form').attr('action', '/search');
  $('.cmp-searchbar__clear').attr('type', 'reset');
  $('.cmp-searchbar__input').attr('aria-label', 'Search').removeAttr('role aria-autocomplete aria-haspopup aria-expanded');
  $('img').each((i, el) => {
    el.attribs.src = local(el.attribs.src);
    if (i < 2) el.attribs.loading = 'eager';
  });
  $('a[href]').each((i, el) => {
    const href = el.attribs.href;
    if (/\.506036050\d+/.test(href)) {
      $(el).removeAttr('href');
    } else if (href.startsWith('javascript:')) {
      el.attribs.href = '/cookie-policy';
      el.attribs['data-cookie-settings'] = '';
    }
    else if (href.startsWith('https://danonefoods.co.uk')) el.attribs.href = new URL(href).pathname;
  });
  $('*').each((i, el) => {
    Object.keys(el.attribs).forEach((key) => {
      if (/^(on|data-(?!bv-|cookie-settings)|style$|srcset$)/.test(key)) $(el).removeAttr(key);
    });
  });
  const title = $('title').text().trim();
  const description = $('meta[name=description]').attr('content') || '';
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  if (route !== '/search' && route !== '/404') index.push({ path: route, title, description, text: clean(body.text()) });

  function documentSource(name, root, pageTitle, summary) {
    const rows = [];
    const layout = $('<div></div>').append(root.clone());
    layout.find('main').addClass('page-content').each((i, el) => { el.name = 'div'; });
    // Stable field names keep optional rows independent of their neighbours.
    layout.find('img, .cmp-traffic-light__text, .cmp-product-ingredients__content, .list-item__title, .list-item__energy, .list-item__percentage, .list-item__grams, .list-item__risk, .static-text, .cmp-text, .cmp-teaser__pretitle, .cmp-teaser__description, .cmp-product-header__description, h1,h2,h3,h4,h5,h6, .cmp-accordion__title, [role=tab], .cmp-button__text, .cmp-teaser__action-link, .cmp-product-header__tag-name, .cmp-product-teaser__title, .cmp-navigation__item-link, .cmp-breadcrumb__item-link, .campaign').each((i, el) => {
      const node = $(el);
      if (!node.parents().is(layout) || node.find('button,img').length || (!node.is('img') && !clean(node.text()))) return;
      const id = (node.is('img') ? 'image' : el.name) + '-' + (rows.length + 1);
      let value = node.html().trim();
      if (node.is('img')) {
        value = $.html(node);
        node.removeAttr('src alt title');
      } else if (node.is('a')) {
        value = $.html(node.clone().removeAttr('class id'));
        node.empty().removeAttr('href');
      } else {
        if (/^h[1-6]$/.test(el.name)) value = '<' + el.name + '>' + value + '</' + el.name + '>';
        node.empty();
      }
      node.attr('data-field', id);
      rows.push('<div><div>' + id + '</div><div>' + value + '</div></div>');
    });
    const markup = layout.html().replace(/\s*\n\s*/g, ' ').trim();
    write(assets + '/layouts/' + name + '.json', JSON.stringify({ markup, schema: ['nav', 'footer', '404'].includes(name) ? [] : schema, classes: $('body').attr('class') }));
    const escape = (s) => $('<span>').text(s).html();
    const metadata = '<div class="metadata"><div><div>Title</div><div>' + escape(pageTitle) + '</div></div><div><div>Description</div><div>' + escape(summary) + '</div></div></div>';
    write('migration/content/' + name + '.html', '<body><header></header><main><div><div class="danone">\n<div><div>layout</div><div>' + name + '</div></div>\n' + rows.join('\n').replace(/[ \t]+$/gm, '') + '\n</div>' + metadata + '</div></main><footer></footer></body>\n');
  }
  if (route === '/') {
    documentSource('nav', header, 'Navigation', '');
    documentSource('footer', footer, 'Footer', '');
  }
  documentSource(route === '/' ? 'index' : route.slice(1), header.siblings('.cmp-progressbar__wrapper').add(body), title, description);
}
routes.forEach((route) => convert(route, route === '/' ? 'index' : route.replaceAll('/', '_')));
convert('/404', '_products.5060360508672');
write(assets + '/search.json', JSON.stringify(index));
write('migration/media.json', JSON.stringify(media, null, 2));
// Edge Delivery serves the error page directly from the code repository.
const errorBody = fs.readFileSync('migration/content/404.html', 'utf8').split('<div class="metadata">')[0];
write('404.html', '<!doctype html>\n<html lang="en-GB"><head><meta charset="utf-8"><title>404 error page | Danone foods</title>\n'
  + fs.readFileSync('head.html', 'utf8') + '</head>\n' + errorBody + '</div></main><footer></footer></body></html>\n');
