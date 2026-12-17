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
  await page.goto(base + '/generator/wave-quantum/?colorMode=gold');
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

async function checkResizing(browser) {
  const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/generator/waveform/');
  await ready(page);
  const sidebar = page.locator('#app-sidebar');
  const grip = page.locator('#studio-grip');
  const menu = page.locator('#save-menu');
  const exportGrip = page.locator('#studio-export-grip');
  const height = panel => panel.evaluate(el => el.offsetHeight);
  const settled = () => page.waitForFunction(() => !document.querySelector('[data-resizing]'));
  const drag = async (button, dx, dy) => {
    const box = await button.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.waitForFunction(() => document.querySelector('[data-resizing]'));
    // Wait for a deliberate hold so these measurements test fine placement
    // independent of the varying input rates of the browser drivers.
    await page.waitForTimeout(150);
  };
  await page.locator('#mobile-menu-toggle').tap();
  await page.waitForFunction(() => !document.getElementById('app-sidebar').getAnimations().length);
  const standard = await height(sidebar);
  const dock = await page.locator('#studio-dock').boundingBox();
  const pixelHeight = () => page.locator('#p5-container canvas').evaluate(el => el.height);
  const initialPixels = await pixelHeight();
  await drag(grip, 0, -67);
  assert.equal(await height(sidebar), standard + 67);
  const tracking = await page.locator('#zoom-percent').innerText();
  assert.notEqual(tracking, '100%');
  assert.equal(await pixelHeight(), initialPixels, 'tracking must not reallocate the canvas');
  await page.mouse.up();
  await settled();
  assert.equal(await height(sidebar), standard + 67, 'free release');
  assert.equal(await page.locator('#zoom-percent').innerText(), tracking);
  assert.ok(await pixelHeight() < initialPixels, 'commit the new canvas size on release');
  for (const id of ['studio-color', 'studio-style', 'save-button']) {
    await page.locator('#' + id).tap();
    assert.equal(await height(id === 'save-button' ? menu : sidebar), standard + 67);
  }
  await drag(exportGrip, 0, 56);
  assert.equal(await height(menu), standard + 11);
  await page.mouse.up();
  await settled();
  assert.equal(await height(menu), standard, 'magnetic release');
  await drag(exportGrip, 0, -55);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await settled();
  assert.equal(await menu.evaluate(el => el.inert), false);
  assert.equal(await height(menu), standard, 'Escape cancels the drag without closing Export');
  await exportGrip.press('ArrowUp');
  await settled();
  assert.equal(await height(menu), standard + 16);
  await exportGrip.press('End');
  await settled();
  assert.equal((await page.locator('.canvas-viewport').boundingBox()).height, 148);
  const fitted = await page.locator('#zoom-percent').innerText();
  assert.match(fitted, /^5[0-9]%$/);
  await page.locator('#zoom-controls summary').tap();
  await page.locator('[data-zoom="100"]').tap();
  assert.equal(await page.locator('#zoom-percent').innerText(), '100%');
  await page.locator('#zoom-controls summary').tap();
  await page.locator('#zoom-reset-btn').tap();
  assert.equal(await page.locator('#zoom-percent').innerText(), fitted);
  assert.deepEqual(await page.locator('#studio-dock').boundingBox(), dock);
  await exportGrip.tap();
  await settled();
  assert.equal(await height(menu), standard + 16, 'tap restores custom size');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() => document.getElementById('save-menu').offsetWidth === 400);
  await drag(exportGrip, 51, 0);
  await page.mouse.up();
  await settled();
  assert.equal(await menu.evaluate(el => el.offsetWidth), 349);
  await page.locator('#studio-color').tap();
  assert.equal(await sidebar.evaluate(el => el.offsetWidth), 349);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(size => document.getElementById('app-sidebar').offsetHeight === size, standard + 16);
  assert.equal(await page.evaluate(() => scrollX + scrollY), 0);
  for (const id of [...tools, 'save-button']) {
    const button = page.locator('#' + id);
    if (await button.getAttribute('aria-expanded') !== 'true') await button.tap();
    const exporting = id === 'save-button';
    const panel = exporting ? menu : sidebar;
    const handle = exporting ? exportGrip : grip;
    await page.waitForFunction(el => !el.getAnimations().length, await panel.elementHandle());
    const previous = await height(panel);
    await drag(handle, 0, previous - 90);
    assert.ok(Math.abs((await panel.boundingBox()).y - (dock.y - 90)) < 2);
    await page.mouse.up();
    await settled();
    assert.equal(await button.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('#zoom-percent').innerText(), '100%');
    assert.equal(await page.evaluate(() => document.activeElement.id), id);
    await button.tap();
    assert.equal(await height(panel), previous, 'dismissal preserves last usable size');
    await button.tap();
  }
  console.log(engine, 'resize, zoom, drag dismissal, magnets, keyboard, tool switches and rotation passed');
  await page.close();
}

(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch();
  try {
    await checkResizing(browser);
    await checkDock(browser, 390, 844, 'no-preference');
    await checkDock(browser, 844, 390, 'no-preference');
    await checkDock(browser, 320, 568, 'reduce');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
