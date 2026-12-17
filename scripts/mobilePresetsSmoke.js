// Real controls, physical speed round-trips and post-dismissal frames.
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const rates = [0.25, 0.5, 1, 2, 4];

async function checkSpeeds(page, touch) {
  for (const [style, prefix, original] of [
    ['triangle-grid', 'triangle-grid', 0.25], ['ticker', 'ticker', 0.4],
    ['waveform', 'waveform', 0.3], ['wave-quantum', 'quantum', 1],
    ['well-modes', 'well', 1], ['rabi', 'rabi', 1]
  ]) {
    await page.goto(base + '/generator/' + style + '/');
    await page.locator('canvas[data-preview-ready=true]').waitFor();
    if (touch) await page.locator('#mobile-menu-toggle').tap();
    const slider = page.locator('#' + prefix + '-speed-slider');
    const choices = page.locator('#' + prefix + '-speed-slider + [role=group] button');
    assert.deepEqual(await choices.allTextContents(), rates.map(n => n + '×'), style);
    assert.equal(Number(await slider.inputValue()), original, style);
    const positions = await choices.evaluateAll(items => items.map(item => parseFloat(item.style.left)));
    rates.forEach((multiple, i) => assert.ok(Math.abs(positions[i] - (multiple - 0.2) / 3.8 * 100) < 0.001));
    for (const index of [4, 3, 2, 1, 0]) {
      const choice = choices.nth(index);
      if (touch) await choice.tap();
      else await choice.click();
      assert.equal(Number(await slider.inputValue()), original * rates[index], style);
      assert.equal(await choice.getAttribute('aria-pressed'), 'true', style);
      assert.equal(await slider.getAttribute('aria-valuetext'), rates[index] + '× default speed', style);
      assert.equal(await page.locator('#' + prefix + '-motion-toggle').isChecked(), false, 'preserve reduced motion');
    }
    const link = await page.evaluate(() => barShareController.buildLink());
    await page.goto('about:blank');
    await page.goto(link);
    await page.locator('canvas[data-preview-ready=true]').waitFor();
    assert.equal(Number(await slider.inputValue()), original / 4, style + ' shared rate');
    if (touch) await page.locator('#mobile-menu-toggle').tap();
    await slider.press('ArrowRight');
    assert.equal(Number(await slider.inputValue()), original / 2, style + ' keyboard step');
    await slider.evaluate((el, rate) => {
      el.value = rate;
      el.dispatchEvent(new Event('input', {bubbles:true}));
    }, original * 1.5);
    assert.equal(Number(await slider.inputValue()), Number((original * 1.5).toFixed(4)));
    assert.equal(await page.evaluate(() => scrollY), 0);
    console.log(engine, touch ? 'phone' : 'desktop', style, 'presets, reduced motion, shared rate and keys passed');
  }
}

async function checkAudio(browser) {
  const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(10000);
  // Exercise the actual play/stop path without routing sound to the speakers.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(target, ...args) {
      if (target === this.context.destination) return target;
      return connect.call(this, target, ...args);
    };
  });
  await page.goto(base + '/generator/waveform/');
  await page.locator('canvas[data-preview-ready=true]').waitFor();
  const button = page.locator('#waveform-audio-btn');
  const initial = await button.boundingBox();
  assert.ok(initial.width >= 44 && initial.height >= 44);
  assert.ok((await page.locator('#zoom-controls summary').boundingBox()).x < initial.x);
  await button.tap();
  await page.locator('#waveform-audio-btn[data-preview-icon=audio-on]').waitFor();
  await page.locator('#mobile-menu-toggle').tap();
  assert.deepEqual(await button.boundingBox(), initial);
  await button.tap();
  await page.locator('#waveform-audio-btn[data-preview-icon=audio-off]').waitFor();
  assert.equal(await page.locator('#app-sidebar').evaluate(el => el.inert), false);
  await page.locator('#mobile-controls-close').tap();
  for (const [width, height] of [[390,844],[844,390],[1440,900]]) {
    await page.setViewportSize({width, height});
    await page.waitForFunction(([w, h]) => {
      const b = document.getElementById('waveform-audio-btn');
      if (innerWidth !== w || innerHeight !== h) return false;
      const box = b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }, [width, height]);
  }
  await button.focus();
  await page.keyboard.press('Enter');
  await page.locator('#waveform-audio-btn[data-preview-icon=audio-on]').waitFor();
  await page.keyboard.press('Enter');
  await page.locator('#waveform-audio-btn[data-preview-icon=audio-off]').waitFor();
  await page.close();
  console.log(engine, 'preview audio, dock stability, touch and keyboard passed');
}

async function checkExit(page) {
  await page.goto(base + '/generator/binary/?binaryText=LAB');
  await page.locator('canvas[data-preview-ready=true]').waitFor();
  for (const focus of [true, false]) {
    await page.locator('#mobile-menu-toggle').tap();
    await page.waitForTimeout(430);
    const field = page.locator('#app-sidebar .control-input:visible').first();
    if (focus) await field.focus();
    const frames = await field.evaluate(async input => {
      const panel = document.getElementById('app-sidebar');
      document.getElementById('mobile-controls-close').click();
      const frames = [];
      const start = performance.now();
      let end;

      do {
        await new Promise(requestAnimationFrame);
        const layer = getComputedStyle(panel);
        if (end === undefined && !panel.getAnimations().length) end = performance.now();
        frames.push({ elapsed: performance.now() - start, settled: end !== undefined, opacity: layer.opacity,
          visibility: layer.visibility, field: getComputedStyle(input).visibility,
          inert: panel.inert, y: scrollY });
      } while (performance.now() - start < 2000 && (end === undefined || performance.now() - end < 350));
      return frames;
    });
    assert.ok(frames.every(frame => frame.inert && frame.y === 0));
    const settled = frames.filter(frame => frame.settled);
    assert.ok(settled.length && settled.every(frame => frame.opacity === '0' &&
      frame.visibility === 'hidden' && frame.field === 'hidden'), JSON.stringify(settled));
  }
  console.log(engine, 'focused and unfocused Adjust exit passed');
}

(async () => {
  const browser = await ({chromium, webkit})[engine].launch();
  try {
    await checkAudio(browser);
    for (const touch of [true, false]) {
      const page = await browser.newPage({ ...(touch ? devices['iPhone 13'] : {}),
        viewport: touch ? {width: 375, height: 690} : {width: 1440, height: 920}, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(10000);
      await checkSpeeds(page, touch);
      if (touch) {
        await page.emulateMedia({reducedMotion: 'no-preference'});
        await checkExit(page);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
