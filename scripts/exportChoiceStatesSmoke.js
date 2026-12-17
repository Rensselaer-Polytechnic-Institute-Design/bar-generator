// Optional rendered coverage. Run only in an environment with permitted browser access.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, firefox, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
// macOS WebKit's default Tab mode skips native radio groups and buttons.
// Option-Tab traverses all controls without changing the host preference.
const tabKey = engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8000';
const evidence = process.env.RPI_EVIDENCE_DIR;
(async () => {
  const browser = await ({ chromium, firefox, webkit }[engine]).launch();
  try {
    if (evidence) await fs.mkdir(evidence, { recursive: true });
    for (const width of [1440, 390, 320]) for (const theme of ['black', 'white', 'white-on-red']) for (const large of [false, true]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      const errors = []; page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}/generator/waveform/?colorMode=${theme}`);
      await page.waitForFunction(() => window.logoExportUI && document.getElementById('export-composition-logo'));
      if (large) await page.evaluate(() => { document.documentElement.dataset.editorSize = 'large'; });
      await page.locator('#save-button').click();
      const appearance = () => page.locator('.export_choice').evaluateAll(choices => choices.map(el => {
        const style = getComputedStyle(el), input = el.querySelector('input');
        return { id: input.id, checked: input.checked, x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight,
          bg: style.backgroundColor, fg: style.color, borderWidth: style.borderWidth, border: style.borderColor,
          weight: getComputedStyle(el.querySelector('.export_choice-text')).fontWeight,
          radio: [getComputedStyle(input).width, getComputedStyle(input).height],
          ring: [style.outlineWidth, style.outlineOffset, style.outlineColor, style.outlineStyle] };
      }));
      const before = await appearance();
      assert.equal(before.length, 7);
      const compact = width <= 900;
      for (const row of before) {
        const segment = compact && !row.id.startsWith('export-composition');
        assert.equal(row.borderWidth, segment ? '0px' : '1px');
        if (compact) assert.ok(row.height >= 44);
        assert.deepEqual(row.radio, ['16px', '16px']);
        assert.equal(row.weight, row.checked ? '700' : '500');
      }
      const selected = before.filter(row => row.checked);
      assert.equal(selected.length, 3);
      const [first, ...others] = compact ? selected.slice(1) : selected;
      for (const row of others) {
        assert.equal(row.bg, first.bg);
        assert.equal(row.fg, first.fg);
        assert.equal(row.border, first.border);
      }
      if (compact) assert.notEqual(first.bg, before.find(row => row.id === 'export-size-medium').bg);
      await page.locator('#export-composition-logo').focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#export-composition-bar').isChecked(), true);
      await page.keyboard.press(tabKey);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'export-background-transparent');
      assert.equal(await page.locator('#save-jpg').isDisabled(), true);
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#save-jpg').isEnabled(), true);
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press(tabKey);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'export-size-large');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      assert.equal(await page.locator('#export-size-standard').isChecked(), true);
      assert.equal(await page.locator('#export-dimensions').textContent(), 'PNG / GIF · 1160 × 232 px');
      const after = await appearance();
      for (let i = 0; i < before.length; i += 1) {
        for (const prop of ['x', 'y', 'width', 'height']) assert.equal(after[i][prop], before[i][prop], `layout shifted: ${after[i].id} ${prop}`);
        assert.equal(after[i].weight, after[i].checked ? '700' : '500');
      }
      const ring = after.find(row => row.id === 'export-size-standard').ring;
      assert.equal(ring[0], '2px');
      assert.equal(ring[1], compact ? '-2px' : '2px');
      assert.equal(ring[3], 'solid');
      await page.locator('#export-size-standard').hover();
      assert.equal((await appearance()).find(row => row.id === 'export-size-standard').border, selected[2].border);
      await page.keyboard.press(tabKey);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'save-png');
      for (const selector of ['#save-menu', '#export-scroll']) {
        assert.equal(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth), true);
      }
      assert.equal(await page.getByRole('radio', { name: 'Bar + RPI', exact: true }).count(), 1);
      assert.equal(await page.getByRole('radio', { name: 'High resolution', exact: true }).count(), 1);
      // Busy jobs retain selection, block changes, and recover on cancel/finish.
      await page.evaluate(() => { window.exportChoiceTestJob = logoExportUI.begin('gif'); });
      for (const id of ['export-composition-logo', 'export-composition-bar', 'export-size-large', 'export-size-medium', 'export-size-standard', 'export-background-transparent', 'export-include-background', 'save-png', 'save-jpg']) {
        assert.equal(await page.locator(`#${id}`).isDisabled(), true);
      }
      await page.locator('#export-cancel').click();
      await page.evaluate(() => { logoExportUI.finish(window.exportChoiceTestJob, 'cancelled', 'Export cancelled.'); delete window.exportChoiceTestJob; });
      await page.locator('#save-button').press('Escape');
      assert.equal(await page.locator('#save-menu').isVisible(), false);
      await page.locator('#save-button').click();
      assert.equal(await page.locator('#export-composition-bar').isChecked(), true);
      assert.equal(await page.locator('#export-size-standard').isChecked(), true);
      if (evidence) await page.screenshot({ path: `${evidence}/${engine}-${theme}-${width}-${large ? 'large' : 'regular'}.png` });
      await page.emulateMedia({ forcedColors: 'active' });
      assert.equal(await page.locator('#export-size-standard').evaluate(el => getComputedStyle(el).appearance), 'auto');
      assert.deepEqual(errors, []);
      await page.close();
    }
    // Mission Control does not offer Export. Check that restriction separately.
    const mission = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await mission.goto(base + '/generator/lunar/?colorMode=lunar');
    await mission.waitForFunction(() => window.logoExportUI && window.barShareController);
    await mission.locator('#save-button').evaluate(button => button.click());
    assert.equal(await mission.locator('#save-menu').isVisible(), false);
    assert.ok(await mission.locator('#export-blocked-note').isVisible());
    await mission.close();
    console.log(`PASS ${engine}: shared selection, bold labels without shifts, radios, keyboard, focus, disabled/recovery, close/reopen and forced colors at three widths, three themes and both editor sizes`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
