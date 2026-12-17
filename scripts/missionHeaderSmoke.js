/* Mission Control blocks export. Standard Artemis II themes keep exports and About credits. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8000';
const evidence = process.env.RPI_HEADER_EVIDENCE || '/tmp/rpi-header-order-evidence';
const ready = target => target.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();

async function checkExportBlocked(target, activate) {
  const trigger = target.locator('#save-button');
  assert.equal(await trigger.getAttribute('aria-disabled'), 'true');
  await activate(trigger);
  assert.equal(await target.locator('#save-menu').isVisible(), false);
  const note = target.locator('#export-blocked-note');
  assert.equal(await note.isVisible(), true);
  assert.match(await note.textContent(), /Choose another color pair/);
  // Editable links share the menu but do not export files.
  const files = target.locator('#save-menu .export_actions button.save-option');
  assert.deepEqual(await files.evaluateAll(buttons => buttons.map(button => button.id)),
    ['save-png', 'copy-png', 'save-svg', 'copy-svg', 'save-jpg', 'save-loop-gif', 'save-all']);
  assert.deepEqual(await files.evaluateAll(buttons => buttons.filter(button => !button.disabled).map(button => button.id)), []);
  assert.equal(await target.locator('#design-actions').isVisible(), false);
}

(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch();
  const results = [];
  await fs.mkdir(evidence, { recursive: true });
  try {
    for (const [width, height, touch] of [[320, 568, true], [390, 844, true], [844, 390, true],
      [901, 360, false], [1024, 768, false], [1440, 900, false], [3840, 2160, false]]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
        isMobile: touch, deviceScaleFactor: touch ? 2 : 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = []; let popups = 0;
      page.on('pageerror', e => errors.push(e.message));
      page.on('popup', () => popups++);
      await page.goto(`${base}/generator/lunar/?colorMode=lunar`); await ready(page);
      await page.evaluate(() => { noLoop(); return document.fonts.ready; });
      assert.equal(await page.locator('#save-button-label').innerText(), 'Export');
      assert.equal(await page.locator('#save-button .icon-download').isVisible(), true);
      const activateBlockedTrigger = touch ? trigger => trigger.tap({ force: true }) : trigger => trigger.press('Enter');
      await checkExportBlocked(page, activateBlockedTrigger);
      await page.keyboard.press('Escape');
      await page.selectOption('#color-mode-select', 'black', { force: true });
      assert.equal(await page.locator('#save-button').getAttribute('aria-disabled'), 'false');
      const expected = await page.evaluate(() => {
        const { svgSource, dimensions } = captureLogoExportSnapshot();
        return { svgSource, dimensions };
      });
      for (const format of ['svg', 'png']) {
        if (!await page.locator('#save-menu').isVisible()) await page.locator('#save-button').click();
        assert.equal(await page.locator('#export-settings').isVisible(), true);
        assert.equal(await page.locator('#save-loop-gif').isVisible(), false);
        const download = page.waitForEvent('download');
        await page.locator(`#save-${format}`).click();
        const bytes = await fs.readFile(await (await download).path());
        if (format === 'svg') assert.equal(bytes.toString('utf8'), expected.svgSource);
        else {
          assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
          assert.equal(bytes.readUInt32BE(16), expected.dimensions.width);
          assert.equal(bytes.readUInt32BE(20), expected.dimensions.height);
        }
        await page.waitForFunction(() => !logoExportUI.isBusy());
      }
      assert.equal(popups, 0, 'export actions must not open former credits links');
      await page.selectOption('#color-mode-select', 'lunar', { force: true });
      const toggle = page.locator('#mobile-menu-toggle');
      if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
      const about = page.locator('#bar-information');
      if (!await about.evaluate(el => el.open)) await page.locator('#bar-information-toggle').click();
      const paragraph = page.locator('#bar-information-description');
      const alumni = paragraph.locator('a[href^="https://news.rpi.edu/"]');
      assert.equal(await about.locator('details').count(), 0);
      assert.ok(await paragraph.evaluate(el => el.scrollWidth <= el.clientWidth), 'credit links stay inside the About paragraph');
      assert.deepEqual(await alumni.allTextContents(), ['Reid Wiseman ’97', 'Paul McKee ’17, ’18G, ’23G', 'Maeve Marshall ’23, ’24G']);
      assert.equal(await paragraph.getByRole('link', { name: 'BOROMIR' }).isVisible(), true);
      for (const link of await paragraph.locator('a').all()) {
        await link.scrollIntoViewIfNeeded(); await link.focus();
        assert.equal(await link.evaluate(el => document.activeElement === el), true);
      }
      assert.equal(await page.locator('.sidebar-footer').evaluate(el => getComputedStyle(el).position), 'relative');
      await page.locator('#report-problem-btn').scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(evidence, `${engine}-mission-info-${width}.png`), scale: 'css' });
      await page.selectOption('#color-mode-select', 'black', { force: true });
      assert.equal(await alumni.count(), 3, 'Artemis context follows its bar in any theme');
      await page.selectOption('#style-select', 'solid', { force: true });
      assert.equal(await paragraph.locator('a').count(), 0);
      await page.selectOption('#style-select', 'lunar', { force: true });
      assert.equal(await alumni.count(), 3);
      assert.deepEqual(errors, []); results.push({ width, height, touch, missionControlExportDisabled: true, otherThemeDownloads: ['svg', 'png'], credits: 3 });
      await context.close();
    }
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      await page.setContent(`<iframe style="width:${width}px;height:800px;border:0" sandbox="allow-scripts allow-same-origin" src="${base}/generator/lunar/?colorMode=lunar"></iframe>`);
      const frame = await (await page.locator('iframe').elementHandle()).contentFrame(); await ready(frame);
      assert.equal(await frame.locator('#save-button-label').innerText(), 'Export');
      await checkExportBlocked(frame, trigger => trigger.click({ force: true }));
      await frame.locator('#color-mode-select').selectOption('black', { force: true });
      for (const format of ['svg', 'png']) {
        if (!await frame.locator('#save-menu').isVisible()) await frame.locator('#save-button').click();
        await frame.locator(`#save-${format}`).click();
        await frame.waitForFunction(() => !logoExportUI.isBusy());
        assert.match(await frame.locator('#export-message').textContent(), /download requested/);
        assert.equal(await frame.locator('#save-menu').isVisible(), true);
        assert.equal(await frame.locator('#save-preview-dialog, #save-preview-image').count(), 0);
        await frame.locator('#save-button').click();
        assert.equal(await frame.locator('#save-menu').isVisible(), false);
      }
      results.push({ embedded: true, width, requestedFormats: ['svg', 'png'] }); await page.close();
    }
    await fs.writeFile(path.join(evidence, `${engine}-mission-header-results.json`), JSON.stringify(results, null, 2));
    console.log(`${engine}: ${results.length} mission header/info/export cases passed`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
