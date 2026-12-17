// Run against a local preview with RPI_BROWSER=chromium or webkit.
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');

const engine = process.env.RPI_BROWSER || 'webkit';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const tools = ['studio-style', 'studio-color', 'mobile-menu-toggle'];
const ready = page => page.locator('canvas[data-preview-ready="true"]').waitFor();
const errors = [];

async function checkDock(browser, width, height, reducedMotion) {
  const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width, height }, reducedMotion });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/generator/well-modes/?colorMode=gold');
  await ready(page);
  const tap = id => page.locator('#' + id).tap();
  const expanded = () => page.locator('[data-studio-tool][aria-expanded=true]').evaluateAll(nodes => nodes.map(n => n.id));
  // Read the real events. A final screenshot alone misses an intervening
  // dismissal and the resulting transfer of focus to the previous button.
  await page.evaluate(() => {
    const current = () => document.querySelector('[data-studio-tool][aria-expanded=true]')?.id;
    document.addEventListener('pointerdown', () => { window.previousTool = current(); }, true);
    for (const button of document.querySelectorAll('[data-studio-tool]')) {
      button.addEventListener('click', () => {
        const target = document.getElementById(button.id === 'save-button' ? 'export-scroll' : 'sidebar-scroll');
        const slide = target.getAnimations().flatMap(a => a.effect.getKeyframes())
          .find(frame => frame.transform?.startsWith('translateX'));
        window.lastSwitch = [window.previousTool, current(), slide ? Math.sign(parseFloat(slide.transform.slice(11))) : 0];
      });
    }
  });
  const switchTool = async (from, to) => {
    await tap(to);
    const direction = to === 'save-button' ? 1 : -1;
    assert.deepEqual(await page.evaluate(() => window.lastSwitch),
      [from, to, reducedMotion === 'reduce' ? 0 : direction]);
    assert.deepEqual(await expanded(), [to]);
    assert.deepEqual(await page.evaluate(() => ['app-sidebar', 'save-menu'].map(id => document.getElementById(id).inert)),
      [to === 'save-button', to !== 'save-button']);
  };
  for (const tool of tools) {
    await tap(tool);
    if (tool === 'studio-color') {
      assert.equal(await page.locator('#studio-title').innerText(), 'Color pair');
      const samples = page.locator('#studio-choices [data-color-theme-preview] > svg');
      assert.equal(await samples.count(), 9);
      assert.ok(await samples.evaluateAll(nodes => nodes.every(svg => svg.getBBox().width > 0)));
    }
    const listTop = await page.locator('#sidebar-scroll').evaluate(el => el.scrollTop);
    await switchTool(tool, 'save-button');
    assert.deepEqual(await page.locator('#export-background-name > span').allTextContents(), ['Gold', 'Gold']);
    assert.match(await page.locator('#save-jpg').textContent(), /Choose Gold under Background/);
    assert.equal(await page.locator('#save-jpg').evaluate(e => getComputedStyle(e).borderStyle), 'dashed');
    await switchTool('save-button', tool);
    if (tool !== 'mobile-menu-toggle') {
      const returned = await page.locator('#sidebar-scroll').evaluate(el => el.scrollTop);
      assert.ok(Math.abs(returned - listTop) <= 1, tool + ' lost the selected row on return');
    }
    await tap('mobile-controls-close');
    assert.deepEqual(await expanded(), []);
  }
  // A burst of programmatic activations exercises interrupted animations
  // without waiting for Playwright's pointer stability checks between clicks.
  await page.evaluate(() => {
    for (const id of ['studio-color', 'save-button', 'studio-style', 'save-button']) document.getElementById(id).click();
  });
  assert.deepEqual(await expanded(), ['save-button']);
  await page.keyboard.press('Escape');
  assert.deepEqual(await expanded(), []);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save-button');
  await tap('studio-color');
  await switchTool('studio-color', 'save-button');
  await tap('studio-export-close');
  await page.waitForFunction(() => getComputedStyle(document.getElementById('app-sidebar')).visibility === 'hidden');
  assert.equal(await page.locator('#studio-choices [data-color-theme-preview]').first().isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'save-button');

  await page.goto(base + '/generator/lunar/?colorMode=lunar');
  await ready(page);
  await tap('studio-color');
  const blocked = page.locator('#save-button');
  assert.equal(await blocked.evaluate(el => getComputedStyle(el).borderStyle), 'dashed');
  await blocked.tap({ force: true }); // aria-disabled still explains how to recover.
  assert.deepEqual(await expanded(), ['studio-color']);
  assert.match(await page.locator('#export-blocked-note').innerText(), /Choose another color pair/);
  await page.locator('[data-choice=gold]').tap();
  await tap('save-button');
  assert.deepEqual(await expanded(), ['save-button']);
  console.log(engine, width, height, reducedMotion, 'dock, previews, motion and blocked export passed');
  await page.close();
}

(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch();
  try {
    await checkDock(browser, 390, 844, 'no-preference');
    await checkDock(browser, 844, 390, 'no-preference');
    await checkDock(browser, 320, 568, 'reduce');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
