// Exercise the public editor with a synthetic cross-origin parent.
// No request to the Brand Hub or authentication service leaves the browser.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const parent = 'https://brand.rpi.edu/document/4#/-/the-bar-generator';
const site = 'https://generator.example';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    await page.route('https://brand.rpi.edu/**', route => route.fulfill({
      contentType: 'text/html',
      body: `<iframe width="1050" height="600" sandbox="allow-scripts allow-same-origin"></iframe>
        <script>
          const frame = document.querySelector('iframe');
          const code = new URL(location.href).searchParams.get('b');
          frame.src = '${site}/generator/solid/' + (code ? '#bar=' + code : '');
          addEventListener('message', event => {
            if (event.origin !== '${site}' || event.source !== frame.contentWindow) return;
            if (event.data.type === 'rpi:design:hello') {
              event.source.postMessage({type: 'rpi:design:ready'}, event.origin);
            }
            if (event.data.type === 'rpi:design:update') {
              const url = new URL(location.href);
              url.searchParams.set('b', event.data.code);
              history.replaceState(null, '', url.href);
            }
          });
        </script>`
    }));
    await page.route(site + '/**', async route => route.fulfill({
      response: await page.request.get(route.request().url().replace(site, base))
    }));
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async url => { window.copied = url; } }
    }));
    await page.goto(parent);
    const editor = page.frameLocator('iframe');
    await page.waitForFunction(() => location.search === '?b=2.AAAA');
    await editor.locator('#style-select').selectOption('binary', { force: true });
    await editor.locator('#binary-input').fill('HELLO');
    await page.waitForFunction(() => location.search !== '?b=2.AAAA');
    await editor.locator('#save-button').click();
    await editor.locator('#design-copy').click();
    const copied = await editor.locator('body').evaluate(() => window.copied);
    assert.equal(new URL(copied).origin, new URL(parent).origin);
    await page.waitForURL(copied);
    await page.reload();
    await editor.locator('#design-actions').waitFor({ state: 'attached' });
    const frame = page.frames()[1];
    await frame.waitForFunction(() => window.barShareController);
    assert.equal(await editor.locator('#style-select').inputValue(), 'binary');
    assert.equal(await editor.locator('#binary-input').inputValue(), 'HELLO');
    await frame.evaluate(() => {
      const snapshot = barShareController.capture();
      for (const style of GeneratorRoutes.ROUTABLE_STYLE_VALUES) {
        snapshot.controls['style-select'] = style;
        const code = BarShareState.designCode(snapshot);
        const restored = BarShareState.decodeState('#bar=' + code, barShareController.manifest);
        if (restored.controls['style-select'] !== style) throw new Error(style);
      }
    });
    console.log('Branded copy, address bar, reload and routed style codes passed.');
  } finally {
    await browser.close();
  }
})();
