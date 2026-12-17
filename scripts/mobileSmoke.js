const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright');

const baseUrl = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const browserName = process.env.RPI_BROWSER || 'webkit';
const evidence = process.env.RPI_MOBILE_EVIDENCE;
const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function main() {
  const browser = await ({ chromium, webkit }[browserName]).launch({ headless: true });
  const errors = [];
  if (evidence) await fs.mkdir(evidence, { recursive: true });
  try {
    const context = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    // Reproduce editing before the delayed sidebar-opening focus callback.
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`${baseUrl}/generator/ruler/`);
    await page.waitForFunction(() => window.barShareController);
    await page.evaluate(() => {
      toggleMobileMenu();
      document.getElementById('ruler-repeats-display').click();
      const input = document.querySelector('.slider_value-input');
      input.focus(); input.value = '12';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(150);
    assert.equal(await page.locator('.slider_value-input').count(), 1, 'opening focus must retain a fast editor');
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains('slider_value-input')), true);
    await page.locator('.slider_value-input').press('Enter');
    assert.equal(await page.inputValue('#ruler-repeats-slider'), '12');
    await page.locator('#mobile-controls-close').tap();

    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 664 },
      { width: 837, height: 785 }, { width: 844, height: 290 }, { width: 932, height: 360 }, { width: 1024, height: 768 }]) {
      await page.setViewportSize(viewport);
      await page.goto(`${baseUrl}/generator/ruler/`);
      await page.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
      await page.locator('#mobile-menu-toggle').tap();
      await page.waitForFunction(() => {
        const panel = document.getElementById('app-sidebar').getBoundingClientRect();
        const main = document.querySelector('.app-main').getBoundingClientRect();
        return panel.width > 0 && panel.bottom <= innerHeight + 1 && panel.right <= innerWidth + 1
          && (main.right <= panel.left + 1 || main.bottom <= panel.top + 1)
          && Math.abs(document.querySelector('#p5-container canvas[data-preview-ready="true"]').width / devicePixelRatio - main.width) < 2;
      });
      const layout = await page.evaluate(() => {
        const panel = document.getElementById('app-sidebar');
        const rect = panel.getBoundingClientRect();
        return { right: rect.right, bottom: rect.bottom, hidden: panel.inert,
          pickerVisible: document.getElementById('studio-style').getBoundingClientRect().height >= 44,
          sliderHeight: document.getElementById('ruler-repeats-slider').getBoundingClientRect().height,
          targetHeight: document.getElementById('mobile-controls-close').getBoundingClientRect().height,
          overflow: document.documentElement.scrollWidth > innerWidth,
          motion: getComputedStyle(panel).transitionDuration };
      });
      assert.equal(layout.hidden, false);
      assert.equal(layout.overflow, false);
      assert.equal(layout.pickerVisible, true);
      assert.ok(layout.sliderHeight >= 44);
      assert.ok(layout.targetHeight >= 44);
      assert.ok(layout.right <= viewport.width + 1 && layout.bottom <= viewport.height + 1);
      assert.ok(parseFloat(layout.motion) < 0.001, 'reduced motion must apply to the panel');
      if (evidence) await page.screenshot({ path: path.join(evidence, `${browserName}-${viewport.width}x${viewport.height}-panel.png`), scale: 'css' });
      await page.locator('#ruler-repeats-display').tap();
      const editor = page.locator('.slider_value-input');
      assert.equal(await editor.evaluate(e => getComputedStyle(e).boxShadow), 'none');
      assert.ok(await editor.evaluate(e => parseFloat(getComputedStyle(e).fontSize) >= 16));
      await editor.press('1');
      assert.equal(await editor.evaluate(e => getComputedStyle(e).outlineStyle), 'none',
        'ordinary text entry must not restore the tapped input ring');
      await editor.fill('12');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#ruler-repeats-slider').inputValue(), '12');
      assert.equal(await page.locator('#ruler-group [data-parameter-summary], #ruler-group .parameter_marker').count(), 0);
      await page.locator('#mobile-controls-close').tap();
      assert.equal(await page.locator('#mobile-menu-toggle').getAttribute('aria-expanded'), 'false');
      await page.locator('#mobile-menu-toggle').tap();
      assert.equal(await page.locator('#ruler-repeats-slider').inputValue(), '12',
        'reopening the sheet preserves the edited value');
      await page.locator('#mobile-controls-close').tap();
      if (viewport.height > viewport.width) {
        const activeMark = () => page.evaluate(() => {
          const styles = [...document.querySelector('#style-select').options].filter(option =>
            !option.disabled && !option.hidden && !option.parentElement.disabled);
          const marks = [...document.getElementById('studio-position').children];
          const selected = marks.filter(mark => mark.classList.contains('is-current'));
          return [selected.length, marks.length === styles.length,
            marks.indexOf(selected[0]) === styles.findIndex(option => option.selected),
            document.getElementById('studio-ordinal').textContent ===
              (marks.indexOf(selected[0]) + 1) + ' of ' + styles.length];
        });
        assert.deepEqual(await activeMark(), [1, true, true, true]);
        for (const [label, arrow] of [['Previous bar style', '←'], ['Next bar style', '→']]) {
          const button = page.getByRole('button', { name: label, exact: true });
          assert.equal(await button.innerText(), arrow);
          const bounds = await button.boundingBox();
          assert.ok(bounds.width >= 44 && bounds.height >= 44);
          assert.equal(await button.evaluate(el => getComputedStyle(el).borderTopWidth), '0px');
        }
        await page.locator('#studio-previous').tap();
        assert.deepEqual(await activeMark(), [1, true, true, true]);
        assert.notEqual(await page.inputValue('#style-select'), 'ruler');
        await page.locator('#studio-next').tap();
        assert.deepEqual(await activeMark(), [1, true, true, true]);
        assert.equal(await page.inputValue('#style-select'), 'ruler');
        await page.locator('#studio-current').tap();
        const grip = page.locator('#studio-grip');
        const panelHeight = () => page.locator('#app-sidebar').evaluate(e => e.offsetHeight);
        const original = await panelHeight();
        await grip.tap();
        assert.ok(await panelHeight() > original);
        await grip.tap();
        assert.equal(await panelHeight(), original, 'a second tap restores the previous height');
      } else await page.locator('#studio-style').tap();
      const current = page.locator('#studio-choices [aria-pressed="true"]');
      assert.equal(await current.getAttribute('data-choice'), 'ruler');
      await page.locator('[data-choice="triangles"]').tap();
      assert.equal(await page.inputValue('#style-select'), 'triangles');
      await page.locator('[data-choice="ruler"]').tap();
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement.id),
        viewport.height > viewport.width ? 'studio-current' : 'studio-style');
      const zoom = page.locator('#zoom-controls summary');
      await zoom.tap();
      await page.locator('[data-zoom="200"]').tap();
      assert.equal(await zoom.innerText(), '200%');
      assert.equal(await page.locator('#zoom-menu [aria-current="true"]').getAttribute('data-zoom'), '200');
      assert.equal(await page.locator('#zoom-menu').isVisible(), false);
      await zoom.tap();
      await page.locator('#zoom-reset-btn').tap();
      assert.equal(await zoom.innerText(), '100%');
      assert.equal(await page.locator('#zoom-menu [aria-current="true"]').getAttribute('id'), 'zoom-reset-btn');
      await zoom.tap();
      await page.locator('#zoom-level').tap();
      assert.equal(await page.locator('#zoom-level').evaluate(e => getComputedStyle(e).boxShadow), 'none');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#zoom-level').evaluate(e => getComputedStyle(e).outlineStyle), 'solid');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#zoom-menu').isVisible(), false);
      await page.locator('#mobile-menu-toggle').tap();
      const divisions = page.locator('#ruler-divisions-select + button');
      await divisions.tap();
      const option = page.locator('#ruler-divisions-select-options [data-value="4"]');
      assert.equal(await option.evaluate(e => getComputedStyle(e).textTransform), 'none');
      assert.ok((await option.boundingBox()).height >= 44);
      await option.tap();
      assert.equal(await page.inputValue('#ruler-divisions-select'), '4');
      await divisions.press('Enter');
      await divisions.press('Escape');
      assert.equal(await divisions.getAttribute('aria-expanded'), 'false');
      assert.equal(await page.locator('#mobile-menu-toggle').getAttribute('aria-expanded'), 'true');
      await page.locator('#mobile-controls-close').tap();
      console.log(`${browserName} ${viewport.width}x${viewport.height}: separate preview/panel, bar picker, touch editor, keyboard ring`);
    }

    await page.setViewportSize({ width: 390, height: 664 });
    if (browserName === 'chromium') {
      await page.locator('#mobile-menu-toggle').tap();
      const slider = page.locator('#ruler-repeats-slider');
      await slider.scrollIntoViewIfNeeded();
      const rect = await slider.boundingBox();
      const cdp = await context.newCDPSession(page);
      const swipe = async (start, end) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 1 }] });
        for (let step = 1; step <= 8; step++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{
            x: start.x + (end.x - start.x) * step / 8,
            y: start.y + (end.y - start.y) * step / 8, id: 1 }] });
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const beforeValue = await slider.inputValue();
      await swipe({ x: rect.x + rect.width * 0.25, y: rect.y + rect.height / 2 },
        { x: rect.x + rect.width * 0.8, y: rect.y + rect.height / 2 });
      assert.notEqual(await slider.inputValue(), beforeValue, 'horizontal touch drag changes the native range');
      const scroller = page.locator('#sidebar-scroll');
      await scroller.evaluate(element => { element.scrollTop = 0; });
      const scrollArea = await scroller.boundingBox();
      const scrollX = scrollArea.x + 12;
      await swipe({ x: scrollX, y: scrollArea.y + scrollArea.height - 12 }, { x: scrollX, y: scrollArea.y + 12 });
      await page.waitForTimeout(150);
      assert.ok(await scroller.evaluate(element => element.scrollTop) > 0,
        'vertical touch swipe scrolls the control sheet');
      const title = await page.locator('#studio-title').boundingBox();
      await swipe({ x: title.x + 10, y: title.y + 8 }, { x: title.x + 10, y: title.y + 100 });
      assert.equal(await page.locator('#app-sidebar').evaluate(e => e.inert), false, 'dragging a title cannot dismiss its sheet');
      const grip = page.locator('#studio-grip');
      const center = async () => {
        const bounds = await grip.boundingBox();
        return { x: bounds.x + bounds.width / 2, y: bounds.y + 8 };
      };
      const start = await center();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, y: start.y + 40, id: 1 }] });
      await page.waitForSelector('.canvas-viewport[data-resizing]');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      assert.deepEqual(await center(), start, 'a canceled touch restores the last settled height');
      await swipe(start, { x: start.x, y: start.y - 70 });
      const expanded = await center();
      assert.ok(expanded.y < start.y && expanded.y > 60);
      await swipe(expanded, { x: expanded.x, y: expanded.y + 90 });
      assert.equal(await page.locator('#app-sidebar').evaluate(e => e.inert), false);
      assert.ok(Math.abs((await center()).y - expanded.y - 90) <= 1, 'free resize keeps the release point');
      await page.locator('#mobile-controls-close').tap();
      const still = () => page.evaluate(() => [
        scrollY, document.body.scrollTop, document.getElementById('studio-dock').getBoundingClientRect().top,
        document.querySelector('.canvas-viewport').getBoundingClientRect().top
      ]);
      const editor = await still();
      await swipe({ x: 100, y: 200 }, { x: 100, y: 400 });
      assert.deepEqual(await still(), editor);
      await page.locator('#save-button').tap();
      const done = page.locator('#studio-export-close');
      const heading = await done.boundingBox();
      const list = page.locator('#export-scroll');
      const top = (await list.boundingBox()).y;
      await swipe({ x: 45, y: heading.y + 18 }, { x: 45, y: top + 120 });
      await swipe({ x: 10, y: top + 30 }, { x: 10, y: top + 190 });
      assert.equal(await list.evaluate(el => el.scrollTop), 0);
      assert.deepEqual(await done.boundingBox(), heading);
      await swipe({ x: 10, y: top + 190 }, { x: 10, y: top + 30 });
      await page.waitForFunction(() => document.getElementById('export-scroll').scrollTop > 0);
      assert.deepEqual(await done.boundingBox(), heading);
      assert.deepEqual(await still(), editor);
      await done.tap();
      await cdp.detach();
      console.log('chromium: dispatched touch swipe scrolls sheet and horizontal drag edits slider');
    }
    for (const theme of ['white', 'white-on-red', 'black', 'blue', 'white', 'black']) {
      await page.evaluate(theme => applyColorMode(theme), theme);
      await settle(page);
      const surfaces = await page.evaluate(() => ({
        body: getComputedStyle(document.body).backgroundColor,
        dock: getComputedStyle(document.getElementById('studio-dock')).backgroundColor,
        root: getComputedStyle(document.documentElement).backgroundColor,
        header: getComputedStyle(document.querySelector('.app-header')).backgroundColor,
        hint: document.querySelector('meta[name="theme-color"]').content
      }));
      assert.equal(surfaces.root, surfaces.header);
      assert.equal(surfaces.dock, surfaces.body);
      assert.equal(surfaces.hint, surfaces.header);
    }
    await page.locator('#zoom-controls summary').tap();
    await page.locator('#zoom-in-btn').tap();
    await page.waitForFunction(() => zoomLevel > 1);
    const cancelState = await page.evaluate(() => {
      const canvas = document.querySelector('.canvas-viewport');
      // This injected cancellation check has no OS pointer to capture.
      const capture = canvas.setPointerCapture;
      canvas.setPointerCapture = () => {};
      canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 17, pointerType: 'touch', clientX: 100, clientY: 100, bubbles: true }));
      canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 17, pointerType: 'touch', bubbles: true }));
      canvas.setPointerCapture = capture;
      return { dragging: canvas.classList.contains('is-dragging'), pointer: panPointerId,
        touchAction: getComputedStyle(canvas).touchAction };
    });
    assert.equal(cancelState.dragging, false);
    assert.equal(cancelState.pointer, null);
    assert.equal(cancelState.touchAction, 'none', 'viewer owns touch pinch; page outside stays zoomable');
    assert.equal(await page.locator('#zoom-menu').isVisible(), false, 'outside press dismisses zoom');
    await page.locator('#zoom-controls summary').tap();
    await page.locator('#zoom-reset-btn').tap();
    await page.locator('#save-button').tap();
    const menu = page.locator('#export-scroll');
    await page.waitForSelector('#save-menu[data-more]');
    const fixedPositions = () => page.evaluate(() => [
      scrollY, document.body.scrollTop, document.documentElement.scrollTop,
      ...['#studio-dock', '#save-menu', '.studio_export-heading', '#studio-export-close', '.canvas-viewport']
        .map(selector => document.querySelector(selector).getBoundingClientRect().top)
    ]);
    const fixed = await fixedPositions();
    assert.deepEqual(fixed.slice(0, 3), [0, 0, 0]);
    await menu.evaluate(element => {
      window.scrollBy(0, 600);
      document.getElementById('save-menu').scrollTop = 400;
      element.scrollTop = element.scrollHeight;
    });
    await page.waitForSelector('#save-menu:not([data-more])');
    assert.ok(await menu.evaluate(element => element.scrollTop > 0));
    assert.deepEqual(await fixedPositions(), fixed);
    assert.equal(await page.locator('#save-menu').evaluate(el => el.scrollTop), 0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.getElementById('studio-dock').getBoundingClientRect().bottom === innerHeight);
    await settle(page);
    assert.ok((await page.locator('.canvas-viewport').boundingBox()).height >= 170,
      'Export preserves the preview even on a tall phone');
    await menu.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await page.waitForSelector('#save-menu:not([data-more])');
    assert.ok(await page.locator('#save-all').evaluate(el =>
      el.getBoundingClientRect().bottom <= document.getElementById('studio-dock').getBoundingClientRect().top));
    await menu.evaluate(el => { el.scrollTop = 0; });
    await page.setViewportSize({ width: 390, height: 664 });
    await page.waitForSelector('#save-menu[data-more]');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#save-svg').tap();
    const download = await downloadPromise;
    const svg = await fs.readFile(await download.path(), 'utf8');
    assert.match(svg, /<svg[^>]*viewBox=/);
    assert.match(svg, /<path/);
    await page.locator('#studio-export-close').tap();
    assert.equal(await page.locator('#save-menu').isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'save-button');

    // A visual viewport can shrink during OS keyboard presentation. During a
    // native pinch, however, the app must not re-fit to the magnified viewport.
    const viewportBehavior = await page.evaluate(() => {
      const viewport = window.visualViewport;
      Object.defineProperty(viewport, 'height', { configurable: true, value: 300 });
      Object.defineProperty(viewport, 'scale', { configurable: true, value: 1 });
      const keyboardHeight = getViewportHeight();
      Object.defineProperty(viewport, 'scale', { configurable: true, value: 2 });
      const pinchHeight = getViewportHeight();
      delete viewport.height;
      delete viewport.scale;
      return { keyboardHeight, pinchHeight, layoutHeight: innerHeight };
    });
    assert.equal(viewportBehavior.keyboardHeight, 300);
    assert.equal(viewportBehavior.pinchHeight, viewportBehavior.layoutHeight);

    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await desktop.goto(`${baseUrl}/generator/solid/`);
    await desktop.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
    assert.equal(await desktop.locator('.mobile_controls-header').isVisible(), false);
    assert.equal(await desktop.locator('#style-select').isVisible(), false);
    assert.equal(await desktop.locator('#style-select + .custom-select-trigger').isVisible(), true);
    await desktop.locator('#zoom-controls summary').click();
    await desktop.locator('#zoom-level').click();
    await desktop.keyboard.press('ArrowRight');
    assert.equal(await desktop.locator('#zoom-level').evaluate(e => getComputedStyle(e).outlineStyle), 'solid');
    if (evidence) await desktop.screenshot({ path: path.join(evidence, `${browserName}-desktop.png`), scale: 'css' });
    assert.deepEqual(errors, []);
    console.log(`${browserName}: repeated theme surfaces, pointercancel, SVG download, viewport keyboard/pinch distinction, desktop controls passed`);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
