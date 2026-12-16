const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8000';
const evidence = process.env.RPI_EVIDENCE_DIR || `/tmp/waveform-snap-${engine}`;
const ready = page => page.waitForFunction(() => window.logoExportUI && window.barShareController && document.querySelector('#p5-container canvas'));
const state = page => page.evaluate(() => {
  const slider = document.querySelector('#waveform-type-slider');
  return { value: slider.value, step: slider.step, label: document.querySelector('#waveform-type-display').textContent,
    valueText: slider.getAttribute('aria-valuetext'), pure: document.querySelector('#waveform-snap-toggle').checked,
    query: new URLSearchParams(location.search).get('waveformSnap'),
    active: Array.from(document.querySelectorAll('.waveform_type-mark.is-active'), mark => Number(mark.dataset.waveformStop)) };
});

// The address bar updates after the control event; allow it a moment to settle.
const expectState = async (page, expected) => {
  let picked;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const actual = await state(page);
    picked = Object.fromEntries(Object.keys(expected).map(key => [key, actual[key]]));
    try { assert.deepEqual(picked, expected); return; } catch (_) { await page.waitForTimeout(100); }
  }
  assert.deepEqual(picked, expected);
};

(async () => {
  await fs.mkdir(evidence, { recursive: true });
  const browser = await ({ chromium, webkit }[engine]).launch(
    process.env.RPI_BROWSER_EXECUTABLE ? { executablePath: process.env.RPI_BROWSER_EXECUTABLE } : {});
  const errors = [];
  try {
    for (const mobile of [false, true]) {
      const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 687 },
        isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}/generator/waveform/`); await ready(page);
      if (mobile) await page.locator('#mobile-menu-toggle').click();
      const slider = page.locator('#waveform-type-slider');
      const toggle = page.locator('#waveform-snap-toggle');
      assert.equal(await toggle.isChecked(), false, 'Snap to Waveform starts off');

      // Off: fine steps blend and the label names both shapes.
      await slider.evaluate(el => { el.value = '0.6'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await expectState(page, { value: '0.6', step: '0.01', label: 'SINE–SAWTOOTH', active: [],
        valueText: 'Blend: 40% Sine, 60% Sawtooth', pure: false });

      // On: snaps to the nearest stop and the keyboard moves one whole shape.
      await page.locator('label.switch:has(#waveform-snap-toggle)').click();
      await expectState(page, { value: '1', step: '1', label: 'SAWTOOTH', valueText: 'Sawtooth, pure', active: [1], pure: true, query: 'true' });
      await slider.focus(); await page.keyboard.press('ArrowRight');
      await expectState(page, { label: 'SQUARE', active: [2] });
      // Each icon is centred under the thumb centre for its whole value.
      const offsets = await page.evaluate(() => {
        const slider = document.querySelector('#waveform-type-slider');
        const box = slider.getBoundingClientRect();
        const thumb = parseFloat(getComputedStyle(slider.closest('.slider-control')).getPropertyValue('--slider-thumb-width'))
          * (getComputedStyle(slider.closest('.slider-control')).getPropertyValue('--slider-thumb-width').trim().endsWith('rem') ? parseFloat(getComputedStyle(document.documentElement).fontSize) : 1);
        return Array.from(document.querySelectorAll('.waveform_type-mark'), mark => {
          const rect = mark.getBoundingClientRect();
          const expected = box.left + thumb / 2 + Number(mark.dataset.waveformStop) / 3 * (box.width - thumb);
          return Math.abs(rect.left + rect.width / 2 - expected);
        });
      });
      for (const offset of offsets) assert.ok(offset < 1, `icon offset ${offsets}`);
      await page.locator('.sidebar-scroll').evaluate(el => {
        el.scrollTop = Math.max(0, document.querySelector('#waveform-group').offsetTop - 40);
      });
      await page.screenshot({ path: `${evidence}/${mobile ? 'mobile' : 'desktop'}-snap-square.png` });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert.equal(overflow, false, 'no horizontal overflow');

      // A share link restores Snap to Waveform and its whole-stop slider.
      const link = await page.evaluate(() => window.barShareController.buildLink());
      const restored = await browser.newPage({ viewport: { width: 1280, height: 687 }, reducedMotion: 'reduce' });
      restored.on('pageerror', error => errors.push(error.message));
      await restored.goto(link); await ready(restored);
      const after = await state(restored);
      assert.equal(after.pure, true); assert.equal(after.value, '2'); assert.equal(after.step, '1'); assert.equal(after.label, 'SQUARE');
      await restored.close();

      // Off again keeps the shape and restores fine steps; Reset returns to defaults.
      await page.locator('label.switch:has(#waveform-snap-toggle)').click();
      await expectState(page, { value: '2', step: '0.01', label: 'SQUARE', valueText: 'Square, pure', pure: false, query: null });
      await page.locator('label.switch:has(#waveform-snap-toggle)').click();
      await page.locator('[data-parameter-style="waveform"][data-parameter-action="reset"]').click();
      await expectState(page, { value: '0', step: '0.01', label: 'SINE', valueText: 'Sine, pure', active: [0], pure: false, query: null });
      await page.close();
    }
    // Existing blended links still restore with Snap to Waveform off.
    const legacy = await browser.newPage({ viewport: { width: 1280, height: 687 }, reducedMotion: 'reduce' });
    legacy.on('pageerror', error => errors.push(error.message));
    await legacy.goto(`${base}/generator/waveform/?waveformType=1.4`); await ready(legacy);
    const legacyState = await state(legacy);
    assert.equal(legacyState.value, '1.4'); assert.equal(legacyState.pure, false); assert.equal(legacyState.label, 'SAWTOOTH–SQUARE');
    await legacy.close();
    assert.deepEqual(errors, []);
    console.log(`Waveform Snap to Waveform smoke passed in ${engine}. Evidence: ${evidence}`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
