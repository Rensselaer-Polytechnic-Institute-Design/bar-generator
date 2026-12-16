// Checks the visible spacing rhythm between sidebar controls for every bar style.
// Gaps are measured between painted content (text, borders, form controls and
// slider thumbs), not layout boxes, so taller hit areas do not count as space.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8000';
const ready = page => page.waitForFunction(() => window.barShareController && document.querySelector('#p5-container canvas'));
const tolerance = 0.75;

const layouts = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 } },
  { name: 'touch', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: 'large controls', viewport: { width: 1440, height: 1000 }, large: true }
];

function measure() {
  const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const px = value => {
    const probe = document.createElement('div');
    probe.style.height = value;
    document.querySelector('#app-sidebar').appendChild(probe);
    const height = probe.getBoundingClientRect().height;
    probe.remove();
    return height;
  };
  const tokens = { field: px('var(--control-field-gap)'), section: px('var(--control-section-gap)'), thumb: px('var(--slider-thumb-height)') };
  const painted = el => {
    if (!el.classList.contains('control')) return el.getBoundingClientRect();
    let top = Infinity, bottom = -Infinity;
    const add = rect => { if (rect.height) { top = Math.min(top, rect.top); bottom = Math.max(bottom, rect.bottom); } };
    el.querySelectorAll('*').forEach(node => {
      if (!visible(node) || node.closest('input[type=range], .u-sr-only')) return;
      const style = getComputedStyle(node);
      const text = [...node.childNodes].some(child => child.nodeType === 3 && child.textContent.trim());
      const border = ['Top', 'Bottom'].some(side => parseFloat(style[`border${side}Width`]) > 0 && style[`border${side}Style`] !== 'none');
      const fill = !['rgba(0, 0, 0, 0)', 'transparent'].includes(style.backgroundColor);
      if (text || border || fill || /^(input|select|textarea|button|progress|svg)$/i.test(node.tagName)) add(node.getBoundingClientRect());
    });
    el.querySelectorAll('input[type=range]').forEach(slider => {
      if (!visible(slider)) return;
      const rect = slider.getBoundingClientRect(), centre = (rect.top + rect.bottom) / 2;
      add({ top: centre - tokens.thumb / 2, bottom: centre + tokens.thumb / 2, height: tokens.thumb });
    });
    return top === Infinity ? el.getBoundingClientRect() : { top, bottom };
  };
  const sidebar = document.querySelector('#app-sidebar');
  const rows = [...sidebar.querySelectorAll('.control, .control-header, .control_subgroup, .sidebar_section-body > p, .sidebar_section-body > .control-hint, .runtime_section > p, [data-parameter-actions] > p')]
    .filter(el => visible(el) && !el.parentElement.closest('.control') && !el.matches('.u-sr-only'));
  const describe = el => `${el.classList.contains('control') ? 'control' : el.className.split(' ')[0]}#${el.querySelector('input, select, textarea')?.id || el.textContent.trim().slice(0, 16)}`;
  const gaps = [];
  for (let i = 1; i < rows.length; i += 1) {
    const previous = rows[i - 1], next = rows[i];
    gaps.push({ previous: describe(previous), next: describe(next), gap: painted(next).top - painted(previous).bottom,
      header: next.classList.contains('control-header'),
      targetRow: [previous, next].some(el => el.matches('.control_row')) });
  }
  return { tokens, gaps };
}

(async () => {
  const browser = await ({ chromium, webkit }[engine]).launch(
    process.env.RPI_BROWSER_EXECUTABLE ? { executablePath: process.env.RPI_BROWSER_EXECUTABLE } : {});
  const failures = [];
  let checked = 0;
  try {
    for (const layout of layouts) {
      const page = await browser.newPage({ viewport: layout.viewport, isMobile: layout.isMobile, hasTouch: layout.hasTouch, reducedMotion: 'reduce' });
      await page.goto(`${base}/generator/waveform/`); await ready(page);
      if (layout.isMobile) await page.locator('#mobile-menu-toggle').click();
      if (layout.large) await page.evaluate(() => { document.documentElement.dataset.editorSize = 'large'; });
      const styles = await page.evaluate(() => [...document.querySelectorAll('#style-select option')].filter(option => !option.disabled).map(option => option.value));
      for (const style of styles) {
        await page.selectOption('#style-select', style, { force: true });
        await page.waitForTimeout(100);
        const { tokens, gaps } = await page.evaluate(measure);
        for (const item of gaps) {
          checked += 1;
          const expected = item.header ? tokens.section : tokens.field;
          // Touch and large layouts keep 3rem toggle rows as tap targets, so their
          // painted content can sit further apart, never closer.
          const ok = item.targetRow && layout.name !== 'desktop'
            ? item.gap >= expected - tolerance
            : Math.abs(item.gap - expected) <= tolerance;
          if (!ok) failures.push(`${layout.name} ${style}: ${item.previous} → ${item.next} is ${item.gap.toFixed(1)}px, expected ${expected}px`);
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(failures, []);
  console.log(`Control spacing smoke passed in ${engine}: ${checked} gaps across ${layouts.length} layouts.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
