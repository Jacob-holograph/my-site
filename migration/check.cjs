const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');

const origin = 'http://127.0.0.1:3000';
const pages = JSON.parse(fs.readFileSync('assets/danone/search.json'));
const paths = [...pages.map((page) => page.path), '/search', '/missing-page'];
const problems = [];
async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const page = await browser.newPage();
    await page.route('**/.rum/**', (request) => request.fulfill({ status: 204 }));
    await page.route('https://promo.danoneskyr.co.uk/**', (request) => request.fulfill({
      contentType: 'text/html',
      body: '<script>parent.postMessage({type:"height",value:725},"*")</script>',
    }));
    page.setDefaultTimeout(4000);
    page.on('pageerror', (err) => problems.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().endsWith('/missing-page')) problems.push(res.url());
    });
    const open = async (path) => {
      await page.goto(origin + path);
      await page.waitForSelector('.danone[data-block-status=loaded]');
      await page.evaluate(() => document.fonts.ready);
    };
    for (const width of [390, 1366]) {
      await page.setViewportSize({ width, height: 830 });
      for (const path of paths) {
        await open(path);
        const { broken, links, text, overflow } = await page.evaluate(async () => {
          const images = [...document.images];
          await Promise.all(images.map((img) => {
            img.loading = 'eager';
            return img.src ? img.decode().catch(() => {}) : null;
          }));
          return {
            broken: images.filter((img) => img.src && !img.naturalWidth).map((img) => img.src),
            links: [...document.links].filter((a) => a.origin === location.origin).map((a) => a.pathname),
            text: document.querySelector('main').textContent,
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        });
        const clean = (s) => s.replace(/\s/g, '');
        const expected = pages.find((entry) => entry.path === path);
        if (expected && !clean(text).includes(clean(expected.text))) {
          const a = clean(text);
          const b = clean(expected.text);
          let i = 0;
          while (i < b.length && a[i] === b[i]) i += 1;
          problems.push([path, 'copy', a.slice(i, i + 40), b.slice(i, i + 40)]);
        }
        const bad = links.filter((link) => !paths.includes(link));
        if (broken.length || bad.length || overflow > 1) problems.push([path, width, broken, bad, overflow]);
        if (path === '/') {
          await page.waitForTimeout(800);
          fs.mkdirSync('.hlx/danone-preview', { recursive: true });
          await page.screenshot({ path: '.hlx/danone-preview/home-' + width + '.png', fullPage: true });
          if (width === 390) await page.click('.menu-toggle');
          else await page.hover('.cmp-navigation__bottombar .cmp_navigation > ul > li:first-child');
          await page.waitForTimeout(350);
          await page.screenshot({ path: '.hlx/danone-preview/menu-' + width + '.png' });
          const product = page.locator('.cmp_navigation a[href$="800g"]').first();
          await product.click({ trial: true }).catch(() => problems.push(['nav', width]));
        }
        if (path === '/try-danone-skyr-for-free') {
          await page.click('.campaign a');
          await page.waitForFunction(() => document.querySelector('.coupon-frame')?.style.height === '725px');
        }
        if (path === '/faq') {
          await page.locator('[role=tab]').last().click();
          await page.locator('.cmp-accordion__button:visible').first().click();
          assert(await page.locator('.cmp-accordion__panel:visible').count());
        }
        if (path === '/search') {
          await page.fill('input[name=keyword]', 'Skyr');
          await page.waitForSelector('.cmp-search-result a');
        }
        if (path.endsWith('450g')) {
          await page.locator('.cmp-product-header__image img').first().click();
          await page.click('dialog button:last-child');
          await page.keyboard.press('Escape');
        }
        if (path === '/articles') {
          await page.click('#button-2c31320198');
          assert.equal(await page.locator('.teaser__type--content-medium:visible').count(), 5);
        }
      }
      console.log(width, paths.length, 'routes checked');
    }
  } finally {
    await browser.close();
    console.log(JSON.stringify(problems));
  }
  assert.equal(problems.length, 0);
}
run();
