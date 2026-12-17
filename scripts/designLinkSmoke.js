// Exercise the public editor with a synthetic cross-origin parent.
// No request to the Brand Hub or authentication service leaves the browser.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const browserName = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const parent = 'https://brand.rpi.edu/document/4#/-/the-bar-generator';
const site = 'https://generator.example';

(async () => {
  const browser = await ({ chromium, webkit }[browserName]).launch(browserName === 'chromium' ? { executablePath: process.env.CHROMIUM_PATH } : {});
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
              if (event.data.code === null) url.searchParams.delete('b');
              else url.searchParams.set('b', event.data.code);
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
    await editor.locator('#brand-title').click();
    await page.waitForFunction(() => !location.search);
    assert.equal(new URL(frame.url()).pathname, '/');

    // The parent query uses the same frozen IDs as standalone share links.
    for (const index of [11, 17, 18, 21, 22]) {
      const old = new URL(parent);
      old.searchParams.set('b', '2.' + Buffer.from([index, 0, 0]).toString('base64url'));
      await page.goto(old.href);
      await page.frames()[1].waitForFunction(() => window.barShareController);
      assert.equal(await editor.locator('#style-select').inputValue(), 'solid');
      await page.waitForFunction(() => location.search === '?b=2.AAAA');
    }

    // An old block never acknowledges the protocol. Even if an untrusted parent
    // sends a ready message, the production editor must keep its design private.
    for (const [origin, ready] of [['https://brand.rpi.edu', false], ['http://127.0.0.1:8888', true]]) {
      const url = origin + '/unpaired';
      await page.route(url, route => route.fulfill({
        contentType: 'text/html',
        body: '<iframe src="' + site + '/generator/binary/" width="1000" height="680"></iframe>' +
          '<script>addEventListener("message",e=>{if(e.data?.type==="rpi:design:update") window.leak=true})</script>'
      }));
      await page.goto(url);
      const unpaired = page.frames()[1];
      await unpaired.waitForFunction(() => window.barShareController);
      if (ready) await page.evaluate(site => document.querySelector('iframe').contentWindow.postMessage({ type: 'rpi:design:ready' }, site), site);
      await unpaired.locator('#save-button').click();
      await unpaired.locator('#save-menu').waitFor();
      assert.equal(await unpaired.locator('#design-actions').isVisible(), false);
      assert.equal(await page.evaluate(() => Boolean(window.leak)), false);
    }
    console.log('Branded copy, reload, all routed codes, unpublished link recovery, launcher reset and unpaired hosts passed.');
  } finally {
    await browser.close();
  }
})();
