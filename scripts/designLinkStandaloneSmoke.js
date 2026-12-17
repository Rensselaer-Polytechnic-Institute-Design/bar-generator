// Real editor and SVG output. Never touch the operating system clipboard or send shares.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const ready = page => page.waitForFunction(() => window.barShareController && document.querySelector('canvas[data-preview-ready=true]'));
const hello = '#bar=2.AwAQWyJIRUxMTyJd';

(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch();
  try {
    const errors = [];
    const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 830 } });
    context.setDefaultTimeout(12000);
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => {
        if (window.denyCopy) throw new DOMException('Denied', 'NotAllowedError');
        window.copied = url;
      } } });
      Object.defineProperty(navigator, 'share', { value: async ({ url }) => {
        window.shared = url;
        if (window.cancelShare) throw new DOMException('Canceled', 'AbortError');
      } });
    });
    const page = await context.newPage();
    await page.goto(base + '/generator/binary/?morseText=Unrelated' + hello);
    await ready(page);
    assert.equal(await page.inputValue('#binary-input'), 'HELLO');
    // Detect any new routed field left out of the compact format.
    await page.evaluate(() => {
      for (const style of GeneratorRoutes.ROUTABLE_STYLE_VALUES) {
        for (const field of document.querySelectorAll('[data-parameter-actions="' + style + '"] :is(input,select)[id]')) {
          if (!barShareController.manifest[field.id]) throw new Error('Missing manifest field ' + field.id);
          const snapshot = barShareController.capture();
          snapshot.controls['style-select'] = style;
          if (field.id === 'numeric-formula-select') snapshot.controls['numeric-source-select'] = 'formula';
          if (/graph-data-/.test(field.id)) snapshot.controls['graph-multi-toggle'] = true;
          const before = BarShareState.designCode(snapshot);
          snapshot.controls[field.id] = field.type === 'checkbox' ? !field.checked : 'coverage-probe';
          if (before === BarShareState.designCode(snapshot)) throw new Error('Missing wire field ' + field.id);
        }
      }
    });
    const copy = async () => {
      await page.locator('#save-button').click();
      await page.locator('#design-copy').focus();
      await page.keyboard.press('Enter');
      const link = await page.evaluate(() => window.copied);
      await page.keyboard.press('Escape');
      assert.equal(new URL(link).search, '');
      assert(new URL(link).hash.startsWith('#bar=2.'));
      return link;
    };
    assert.equal(await copy(), base + '/generator/binary/' + hello);
    const change = style => page.selectOption('#style-select', style, { force: true });
    await change('circles');
    await page.waitForURL(base + '/generator/circles/#bar=2.BQAA');
    assert.equal(await copy(), page.url());
    // Reopen several non-default designs in a separate tab, away from sender state.
    const reopened = await context.newPage();
    const svg = p => p.evaluate(() => captureLogoExportSnapshot().svgSource);
    for (const [style, controls, runtime] of [
      ['circles', { 'circles-density-slider': '37', 'color-mode-select': 'gold' }, { seed: 73219 }],
      ['ticker', { 'ticker-motion-toggle': false, 'ticker-reverse-toggle': true }, { phase: 0.375 }],
      ['wave-quantum', { 'quantum-phase': '0.375', 'quantum-motion-toggle': false }, {}],
      ['well-modes', { 'well-phase': '0.625', 'well-motion-toggle': false }, {}],
      ['rabi', { 'rabi-phase': '0.75', 'rabi-motion-toggle': false }, {}],
      ['graph', { 'graph-source': 'custom', 'graph-data': '0, 455, 4', 'graph-multi-toggle': true, 'graph-data-2': '4, 6, 0' }, {}]
    ]) {
      await page.evaluate(({ style, controls, runtime }) => {
        const state = barShareController.capture();
        Object.assign(state.controls, { 'style-select': style }, controls);
        Object.assign(state.runtime, { seed: 1, phase: 0, time: 0 }, runtime);
        barShareController.restoreLocal(state);
        barShareController.syncUrl();
      }, { style, controls, runtime });
      const before = await svg(page);
      const link = await copy();
      assert.equal(new URL(link).pathname, new URL(base).pathname.replace(/\/$/, '') + '/generator/' + style + '/');
      await reopened.goto(link);
      await ready(reopened);
      const restored = await reopened.evaluate(() => barShareController.capture());
      assert.equal(restored.controls['style-select'], style);
      for (const [key, value] of Object.entries(controls)) assert.equal(restored.controls[key], value, key);
      for (const [key, value] of Object.entries(runtime)) assert.equal(restored.runtime[key], value, key);
      assert.equal(await svg(reopened), before, style + ' SVG');
      console.log('PASS', engine, style, 'controls and captured SVG');
    }
    const series = Array.from({ length: 170 }, (_, i) => '0.' + String(123456789012345 + i)).join(',');
    await page.fill('#graph-data', series);
    await page.fill('#graph-data-2', series);
    await page.waitForURL(base + '/generator/graph/');
    await page.locator('#save-button').click();
    const last = await page.evaluate(() => window.copied);
    await page.locator('#design-copy').click();
    assert.match(await page.innerText('#design-status'), /too long/);
    assert.equal(await page.evaluate(() => window.copied), last);
    await page.keyboard.press('Escape');
    assert.equal(await page.inputValue('#graph-data-2'), series);
    await page.fill('#graph-data-2', '1,2,3');
    await page.waitForURL(url => url.hash.startsWith('#bar=2.'));
    await page.reload();
    await ready(page);
    assert.equal(await page.inputValue('#graph-data'), series);
    assert.equal(await page.inputValue('#graph-data-2'), '1,2,3');
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(base + '/generator/binary/' + hello);
    await ready(page);
    await page.evaluate(() => { window.denyCopy = true; window.cancelShare = true; });
    await page.locator('#studio-style').click();
    await page.locator('#save-button').click();
    const manual = page.locator('#design-manual');
    await page.locator('#design-share').click();
    assert.equal(await page.evaluate(() => window.shared), base + '/generator/binary/' + hello);
    assert.equal(await manual.isVisible(), false);
    await page.locator('#design-copy').click();
    assert.equal(await manual.inputValue(), base + '/generator/binary/' + hello);
    assert(await manual.evaluate(el => el === document.activeElement && !el.hidden && el.selectionStart === 0 && el.selectionEnd === el.value.length));
    const fixed = await page.locator('#studio-export-close').boundingBox();
    await page.locator('#export-scroll').evaluate(el => { el.scrollTop = el.scrollHeight; });
    assert.deepEqual(await page.locator('#studio-export-close').boundingBox(), fixed);
    assert(await page.evaluate(() => scrollY === 0 && document.documentElement.scrollWidth <= innerWidth));
    await page.locator('#studio-export-close').click();
    await page.locator('#save-button').click();
    assert.equal(await manual.inputValue(), '');
    assert.equal(await manual.isVisible(), false);
    await reopened.emulateMedia({ reducedMotion: 'no-preference' });
    await reopened.goto(base + '/generator/ticker/#bar=2.AgAA');
    await ready(reopened);
    await reopened.waitForFunction(() => barShareController.capture().runtime.phase > 0);
    await reopened.locator('#save-button').click();
    await reopened.locator('#design-copy').click();
    const playing = await reopened.evaluate(() => {
      const saved = BarShareState.decodeState(new URL(window.copied).hash, barShareController.manifest);
      return saved.controls['ticker-motion-toggle'] && saved.runtime.phase > 0;
    });
    assert(playing, 'active motion and phase captured at copy time');
    await page.goto(await reopened.evaluate(() => window.copied));
    await ready(page);
    assert.equal(await page.isChecked('#ticker-motion-toggle'), false, 'receiver reduced motion wins');
    const phase = await page.evaluate(() => barShareController.capture().runtime.phase);
    await page.waitForTimeout(160);
    assert.equal(await page.evaluate(() => barShareController.capture().runtime.phase), phase);
    assert.deepEqual(errors, []);
    console.log('PASS', engine, 'schema, routes, keyboard, large data, share cancellation, manual copy, fixed header');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
