/* Full-color theme rows, neutral control contrast, transparent mark exports, and
   contextual native guidance. Run when a supported browser environment is available. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const { COLOR_SCHEMES } = require('../js/utils/themeMode');
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8140';
const engine = process.env.RPI_BROWSER || 'chromium';
const evidence = process.env.RPI_EVIDENCE_DIR || '/tmp/bar-brand-color-evidence';
const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(v => parseInt(v, 16)).join(', ') + ')';
function luminance(values) {
  return values.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
}
function contrast(a, b) {
  const [hi, lo] = [a, b].map(luminance).sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}
async function checkCurrentBarThumbnail(row, mode) {
  const result = await row.locator('[data-color-theme-preview] > svg').evaluate((svg, mode) => {
    const expected = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    expected.innerHTML = buildCurrentBarPatternSVGFragment({ barY: 0, colorMode: mode });
    const link = svg.querySelector(':scope > use');
    const source = link ? document.getElementById(link.getAttribute('href').slice(1)) : svg.firstElementChild;
    const actual = source.innerHTML.replace(/(id="|url\(#)color-mode-select-option-\d+-/g, '$1');
    return { width: svg.getBoundingClientRect().width, viewBox: svg.getAttribute('viewBox'),
      matches: actual === expected.innerHTML };
  }, mode);
  assert.ok(result.width > 48);
  assert.equal(result.viewBox, '0 0 250 18');
  assert.equal(result.matches, true);
}

async function themeRowCheck(page, mode, scheme) {
  const wrapper = page.locator('#color-mode-select').locator('..');
  const trigger = wrapper.locator('.custom-select-trigger');
  await trigger.click();
  const row = wrapper.locator('.custom-option[data-value="' + mode + '"]');
  const read = element => {
    const css = getComputedStyle(element), mark = element.querySelector('.color_theme-ink');
    return { bg: css.backgroundColor, ink: css.color, focusInk: css.getPropertyValue('--theme-option-focus-foreground').trim(),
      labelInk: mark ? getComputedStyle(element.querySelector('.color_theme-label')).color : null,
      markInk: mark ? getComputedStyle(mark).color : null, markVisibility: mark ? getComputedStyle(mark).visibility : null, font: parseFloat(css.fontSize),
      family: css.fontFamily, height: element.getBoundingClientRect().height,
      shadow: css.boxShadow, outline: css.outlineStyle, outlineColor: css.outlineColor,
      outlineWidth: css.outlineWidth, transform: css.textTransform };
  };
  const expectedBackground = mode === 'lunar' ? '#0b1422' : scheme.bg;
  const selected = await row.evaluate(read);
  assert.equal(selected.bg, rgb(expectedBackground));
  assert.equal(selected.ink, rgb(scheme.fg));
  assert.equal(selected.markInk, rgb(scheme.fg));
  const channels = rgb => rgb.match(/\d+/g).map(Number);
  assert.ok(contrast(channels(selected.labelInk), channels(selected.bg)) >= 4.5);
  assert.equal(selected.markVisibility, 'visible');
  await checkCurrentBarThumbnail(row, mode);
  assert.equal(await row.locator('.color_theme-ink').getAttribute('aria-hidden'), 'true');
  assert.equal(selected.font, 12);
  assert.ok(selected.family.includes('RPIGeistMono'));
  assert.ok(selected.height >= 44);
  assert.equal(selected.transform, 'uppercase');
  assert.equal(selected.shadow, 'none');
  assert.equal(await wrapper.locator('[data-color-theme-swatch]').count(), 0);
  assert.equal(await row.getAttribute('aria-selected'), 'true');
  assert.notEqual(await row.evaluate(el => getComputedStyle(el, '::after').content), 'none');
  assert.equal(await row.locator('.color_theme-indicator').count(), 0);

  const idleValue = await wrapper.locator('.custom-option:not(.selected):not(.is-active):not(.is-hidden)').first().getAttribute('data-value');
  const idle = wrapper.locator(`.custom-option[data-value="${idleValue}"]`);
  const idleScheme = COLOR_SCHEMES[idleValue];
  const menu = await wrapper.locator('.custom-select-options').evaluate(read);
  const neutral = await idle.evaluate(read);
  assert.equal(neutral.bg, menu.bg); assert.equal(neutral.ink, menu.ink);
  assert.equal(neutral.shadow, 'none'); assert.equal(neutral.outline, 'none');
  assert.equal(neutral.markVisibility, 'visible');
  assert.equal(neutral.markInk, rgb(idleScheme.fg));
  await checkCurrentBarThumbnail(idle, idleValue);
  await idle.hover();
  const hover = await idle.evaluate(read);
  assert.equal(hover.bg, rgb(idleValue === 'lunar' ? '#0b1422' : idleScheme.bg));
  assert.equal(hover.ink, rgb(idleScheme.fg));
  assert.equal(hover.markInk, rgb(idleScheme.fg)); assert.equal(hover.markVisibility, 'visible');
  await checkCurrentBarThumbnail(idle, idleValue);
  assert.equal(hover.shadow, 'none'); assert.equal(hover.outline, 'none');
  await trigger.hover();
  assert.deepEqual(await idle.evaluate(read), neutral);

  const values = await wrapper.locator('.custom-option:not(.is-hidden):not(.is-disabled)').evaluateAll(rows => rows.map(el => el.dataset.value));
  await trigger.press('Home');
  for (let i = 0; i < values.indexOf(idleValue); i++) await trigger.press('ArrowDown');
  assert.equal(await trigger.getAttribute('aria-activedescendant'), await idle.getAttribute('id'));
  const keyboard = await idle.evaluate(read);
  assert.equal(keyboard.bg, hover.bg); assert.equal(keyboard.ink, hover.ink);
  assert.equal(keyboard.markInk, hover.markInk); assert.equal(keyboard.markVisibility, 'visible');
  await checkCurrentBarThumbnail(idle, idleValue);
  assert.equal(keyboard.shadow, 'none'); assert.equal(keyboard.outline, 'solid');
  assert.equal(keyboard.outlineWidth, '2px'); assert.equal(keyboard.outlineColor, rgb(keyboard.focusInk));
  // Moving active focus away restores the nonselected row to its neutral state.
  await trigger.press(idleValue === values[0] ? 'End' : 'Home');
  assert.deepEqual(await idle.evaluate(read), neutral);
  assert.equal((await row.evaluate(read)).bg, rgb(expectedBackground));
  if (mode === 'lunar') {
    const activeLabel = row.locator('.color_theme-label');
    const labelSurface = label => label.evaluate(el => getComputedStyle(el).backgroundColor);
    assert.equal(await labelSurface(trigger.locator('.color_theme-label')), 'rgba(0, 0, 0, 0)');
    await row.hover();
    const hovered = await row.evaluate(read);
    assert.equal(hovered.bg, rgb('#0b1422'));
    assert.equal(hovered.markInk, rgb('#d6001c'));
    assert.equal(await labelSurface(activeLabel), 'rgba(0, 0, 0, 0)');
    const labelStyle = await activeLabel.evaluate(el => {
      const css = getComputedStyle(el);
      return { ink: css.color, size: parseFloat(css.fontSize), weight: Number(css.fontWeight) };
    });
    assert.equal(labelStyle.ink, rgb('#d6001c'));
    assert.ok(labelStyle.size >= 18.67 && labelStyle.weight >= 700);
    assert.ok(contrast([214, 0, 28], [11, 20, 34]) >= 3);
  }
  if (mode === 'blue') await page.screenshot({ path: path.join(evidence, engine + '-theme-rows.png'), scale: 'css' });
  await trigger.press('Escape');
  assert.equal(await page.locator('#color-mode-select').inputValue(), mode);
}

async function themeScrollCheck(page) {
  const wrapper = page.locator('#color-mode-select').locator('..');
  const trigger = wrapper.locator('.custom-select-trigger');
  const viewport = wrapper.locator('.custom-select-options-scroll');
  await trigger.click();
  const scrollStyle = await viewport.evaluate(el => {
    const css = getComputedStyle(el), webkit = getComputedStyle(el, '::-webkit-scrollbar');
    return { overflow: css.overflowY, scrollbar: css.scrollbarWidth,
      webkitWidth: webkit.width, webkitHeight: webkit.height,
      canScroll: el.scrollHeight > el.clientHeight };
  });
  assert.equal(scrollStyle.overflow, 'auto');
  assert.equal(scrollStyle.scrollbar, 'none');
  assert.equal(scrollStyle.webkitWidth, '0px'); assert.equal(scrollStyle.webkitHeight, '0px');
  assert.equal(scrollStyle.canScroll, true);
  await trigger.press('End');
  const lower = await viewport.evaluate(el => el.scrollTop);
  assert.ok(lower > 0);
  await page.waitForFunction(() => document.querySelector('#color-mode-select-options').classList.contains('has-scroll-top'));
  assert.equal(await wrapper.locator('.custom-select-scroll-fade-top').evaluate(el => getComputedStyle(el).display), 'block');
  assert.equal(await wrapper.locator('.custom-select-scroll-fade-top').evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  const bounds = await viewport.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.wheel(0, -bounds.height);
  await page.waitForFunction(previous => document.querySelector('#color-mode-select-options .custom-select-options-scroll').scrollTop < previous, lower);
  await trigger.press('Home');
  await page.waitForFunction(() => document.querySelector('#color-mode-select-options').classList.contains('has-scroll-bottom'));
  assert.equal(await wrapper.locator('.custom-select-scroll-fade-bottom').evaluate(el => getComputedStyle(el).display), 'block');
  const activeId = await trigger.getAttribute('aria-activedescendant');
  assert.equal(await page.locator('#' + activeId).getAttribute('aria-selected'), 'true');
  assert.notEqual(await page.locator('#' + activeId).evaluate(el => getComputedStyle(el, '::after').content), 'none');
  assert.equal(await page.locator('#' + activeId).evaluate(el => getComputedStyle(el).outlineWidth), '2px');
  await trigger.press('Escape');
}

async function guidanceCheck(page) {
  const help = page.locator('#secondary-color-help');
  const dialog = page.locator('#secondary-color-dialog');
  assert.equal(await help.getAttribute('aria-label'), 'Usage guide for secondary colors');
  assert.equal(await help.locator('svg[aria-hidden=true]').count(), 1);
  const originalSize = await page.evaluate(() => document.documentElement.dataset.editorSize || 'standard');
  const tab = engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  for (const size of ['standard', 'large']) {
    await page.evaluate(value => { document.documentElement.dataset.editorSize = value; }, size);
    await help.scrollIntoViewIfNeeded();
    await help.focus();
    await page.keyboard.press(tab);
    await page.keyboard.press('Shift+' + tab);
    const layout = await help.evaluate(el => {
      const mobile = el.parentElement.id === 'studio-heading';
      const title = document.getElementById(mobile ? 'studio-title' : 'color-mode-select-label');
      const heading = title.getBoundingClientRect(), target = el.getBoundingClientRect();
      const label = el.querySelector('.color_guidance-label'), css = getComputedStyle(el);
      const hit = document.elementFromPoint(target.left + target.width / 2, target.top + target.height / 2);
      const center = box => box.top + box.height / 2;
      return { aligned: heading.right <= target.left && Math.abs(center(heading) - center(target)) < 1,
        mobile, textVisible: !!label.querySelector('span').offsetWidth, labelHeight: label.offsetHeight,
        hit: hit?.closest('button') === el, width: target.width, height: target.height,
        color: css.color, surface: getComputedStyle(document.getElementById('app-sidebar')).backgroundColor,
        size: parseFloat(css.fontSize), focus: document.activeElement === el, outline: getComputedStyle(label).outlineWidth };
    });
    assert.ok(layout.focus && layout.hit && layout.aligned, JSON.stringify(layout));
    assert.ok(layout.height >= (size === 'large' ? 48 : 44) && layout.width >= 44);
    assert.equal(layout.textVisible, !layout.mobile);
    assert.equal(await help.evaluate(el => getComputedStyle(el).borderStyle), 'none');
    assert.ok(layout.labelHeight < layout.height);
    assert.equal(layout.outline, '2px');
    const channels = color => color.match(/\d+/g).slice(0, 3).map(Number);
    assert.ok(contrast(channels(layout.color), channels(layout.surface)) >= 4.5);
    if (!layout.mobile) assert.equal(layout.size, size === 'large' ? 14 : 12);
  }
  await page.evaluate(value => { document.documentElement.dataset.editorSize = value; }, originalSize);
  await help.click();
  assert.equal(await dialog.evaluate(el => el.matches(':modal')), true);
  const corners = await dialog.evaluate(el => ({
    popup: getComputedStyle(el).borderRadius,
    otherDialog: getComputedStyle(document.getElementById('keyboard-shortcuts-dialog')).borderRadius,
    docked: !!document.getElementById('studio-color').offsetWidth,
    export: getComputedStyle(document.getElementById('save-menu')).borderRadius,
    clipping: getComputedStyle(el).overflow,
    innerBorder: getComputedStyle(el.querySelector('.report_dialog-panel')).borderTopWidth
  }));
  assert.equal(corners.popup, corners.otherDialog);
  assert.equal(corners.export, corners.docked ? '0px' : corners.popup);
  assert.equal(corners.clipping, 'hidden');
  assert.equal(corners.innerBorder, '0px');
  await page.locator('#secondary-color-title').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'secondary-color-title');
  assert.equal(await dialog.locator('li').count(), 4);
  assert.equal(await dialog.locator('a').getAttribute('href'),
    'https://brand.rpi.edu/d/pfJS6BKVKBeq/brand-guidelines#/-/color/secondary-colors');
  // Native Tab containment, including wrap in both directions.
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press(tab);
    assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
  }
  await page.keyboard.press('Shift+' + tab);
  assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
  await page.keyboard.press('Escape');
  assert.equal(await dialog.isVisible(), false);
  assert.equal(await help.evaluate(el => el === document.activeElement), true);
  await help.click();
  await page.locator('#secondary-color-close').click();
  assert.equal(await dialog.isVisible(), false);
  await help.click();
  await page.mouse.click(2, 2);
  assert.equal(await dialog.isVisible(), false);
  await help.click();
  const fits = await dialog.evaluate(el => {
    const bounds = el.getBoundingClientRect(), panel = el.querySelector('.report_dialog-panel');
    const close = el.querySelector('#secondary-color-close');
    const top = close.getBoundingClientRect().top;
    panel.scrollTop = panel.scrollHeight;
    return Math.abs(top - close.getBoundingClientRect().top) < 1 && bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0
      && bounds.bottom <= innerHeight && panel.scrollTop > 0 === (panel.scrollHeight > panel.clientHeight);
  });
  assert.equal(fits, true);
  await page.screenshot({ path: path.join(evidence, engine + '-guidance-' + (await page.viewportSize()).width + '.png'), scale: 'css' });
  await page.keyboard.press('Escape');
}
(async () => {
  const browser = await { chromium, webkit }[engine].launch({ headless: true });
  const results = [], errors = [];
  await fs.mkdir(evidence, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    for (const [mode, scheme] of Object.entries(COLOR_SCHEMES)) {
      await page.goto(base + '/generator/' + (mode === 'lunar' ? 'lunar' : 'ruler') + '/?colorMode=' + mode);
      await page.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
      await page.evaluate(() => { noLoop(); return document.fonts.ready; });
      const data = await page.evaluate(mode => {
        const read = selector => getComputedStyle(document.querySelector(selector));
        const control = read('#color-mode-select + .custom-select-trigger');
        const header = read('.app-header');
        const parse = value => (value.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const snapshot = mode === 'lunar' ? null : captureLogoExportSnapshot();
        const previewInk = read('body').getPropertyValue('--preview-foreground').trim();
        return {
          stage: read('.logo-container').backgroundColor,
          header: header.backgroundColor,
          sidebar: read('.app-sidebar').backgroundColor,
          launcherText: parse(read('.header_launcher-link').color), headerRGB: parse(header.backgroundColor),
          controlBg: parse(control.backgroundColor), controlText: parse(control.color),
          fg: (snapshot?.foreground || previewInk).toLowerCase(), svg: snapshot?.svgSource,
          label: document.getElementById('color-mode-select-label').textContent,
          selectedLabel: document.querySelector('#color-mode-select + .custom-select-trigger').textContent,
          overflow: document.documentElement.scrollWidth > innerWidth
        };
      }, mode);
      assert.equal(data.fg, scheme.fg);
      assert.equal(data.overflow, false);
      if (mode === 'lunar') {
        assert.equal(await page.locator('#save-button').getAttribute('aria-disabled'), 'true');
        assert.equal(data.stage, rgb('#03060d'));
      } else {
        assert.ok(data.svg.toLowerCase().includes('fill="' + scheme.fg + '"'));
      }
      assert.equal(await page.locator('#secondary-color-help').isVisible(), scheme.secondary);
      await themeRowCheck(page, mode, scheme);
      if (mode !== 'lunar') {
        assert.equal(data.stage, rgb(scheme.bg));
        assert.equal(data.header, data.stage);
        assert.equal(data.label, 'COLOR PAIR');
        assert.equal(data.selectedLabel, scheme.label);
        assert.ok(contrast(data.launcherText, data.headerRGB) >= 4.5);
        assert.ok(contrast(data.controlText, data.controlBg) >= 4.5);
      }
      // Mark-only downloads retain alpha; colors change the shared ink, not export geometry.
      if (['gold', 'silver', 'gray'].includes(mode)) {
        const png = await page.evaluate(async () => {
          const blob = await createRasterExportBlob(captureLogoExportSnapshot(), new AbortController().signal);
          const url = URL.createObjectURL(blob), image = new Image();
          try {
            image.src = url; await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width; canvas.height = image.height;
            const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
            return { alpha: ctx.getImageData(0, 0, 1, 1).data[3], width: image.width, height: image.height };
          } finally { URL.revokeObjectURL(url); }
        });
        assert.equal(png.alpha, 0);
        data.png = png;
      }
      await page.screenshot({ path: path.join(evidence, engine + '-' + mode + '-desktop.png'), scale: 'css' });
      if (mode === 'blue') await guidanceCheck(page);
      results.push({ mode, ...data, svg: undefined });
    }
    await page.goto(base + '/generator/ruler/?colorMode=red');
    await page.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
    assert.equal(await page.locator('#color-mode-select').inputValue(), 'black');
    assert.equal(await page.locator('#color-mode-select option[value="red"]').count(), 0);
    // Changing themes in place exercises change events and both directions of contextual visibility.
    await page.selectOption('#color-mode-select', 'blue', { force: true });
    assert.equal(await page.locator('#secondary-color-help').isVisible(), true);
    await page.selectOption('#color-mode-select', 'black', { force: true });
    assert.equal(await page.locator('#secondary-color-help').isVisible(), false);
    await page.selectOption('#color-mode-select', 'gold', { force: true });
    await guidanceCheck(page);
    await page.selectOption('#color-mode-select', 'black', { force: true });
    // The whole color list fits at 900px. Exercise the overflow state on a short desktop.
    await page.setViewportSize({ width: 1440, height: 620 });
    await themeScrollCheck(page);
    const mobile = await browser.newPage({
      viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce'
    });
    mobile.on('pageerror', error => errors.push(error.message));
    await mobile.goto(base + '/generator/ruler/?colorMode=blue');
    await mobile.locator('#p5-container canvas[data-preview-ready="true"]').waitFor();
    await mobile.locator('#studio-color').tap();
    assert.equal(await mobile.locator('#studio-title').textContent(), 'Color pair');
    assert.equal(await mobile.locator('.app-header').evaluate(el => getComputedStyle(el).backgroundColor),
      await mobile.locator('.logo-container').evaluate(el => getComputedStyle(el).backgroundColor));
    const rows = mobile.locator('#studio-choices [data-color-theme]');
    assert.equal(await rows.locator('[data-color-theme-preview] > svg').count(), await rows.count());
    const gold = mobile.locator('[data-choice="gold"]');
    await gold.tap();
    await mobile.waitForFunction(() => document.getElementById('color-mode-select').value === 'gold');
    await gold.focus();
    await mobile.keyboard.press(engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
    await mobile.keyboard.press('Enter');
    assert.equal(await mobile.locator('#color-mode-select').inputValue(), 'gray');
    await mobile.keyboard.press('Escape');
    await mobile.locator('#studio-color').tap();
    await mobile.locator('[data-choice="blue"]').tap();
    await guidanceCheck(mobile);
    assert.equal(await mobile.locator('#app-sidebar').evaluate(el => el.classList.contains('active')), true);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(evidence, engine + '-results.json'), JSON.stringify(results, null, 2));
    console.log(engine + ': all brand compositions, guidance, keyboard focus, mobile overflow and mark alpha passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
