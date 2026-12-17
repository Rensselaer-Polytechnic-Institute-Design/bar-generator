const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, webkit } = require('playwright');
const engine = process.env.RPI_BROWSER || 'chromium';
const base = process.env.RPI_SITE_URL || 'http://127.0.0.1:8765';
const evidence = `/tmp/rpi-bar-information-${engine}`;
async function checkReadingAndMenus(browser) {
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 540], [1280, 800]]) {
    const mobile = width < 900;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    await page.goto(base + '/generator/well-modes/?colorMode=gold');
    await page.locator('#p5-container canvas').waitFor();
    if (mobile) await page.locator('#mobile-menu-toggle').tap();
    const cue = page.locator('[data-scroll-cue]');
    const more = page.locator('#sidebar-more-toggle');
    const menu = page.locator('.sidebar_more-panel');
    const preference = page.locator('#editor-size-toggle');
    const about = page.locator('#bar-information-toggle');
    const content = page.locator('#bar-information-content');
    const reader = page.locator('.bar_information-reader');
    const activate = target => mobile ? target.tap() : target.click();
    const checkMenu = async () => {
      const box = await menu.boundingBox();
      const anchor = await more.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height
        && (box.y + box.height < anchor.y || box.x + box.width < anchor.x),
        JSON.stringify({ width, height, box, anchor }));
      assert.ok(await menu.evaluate(el => el.scrollHeight <= el.clientHeight + 1), 'all four actions fit');
      assert.equal(await cue.isVisible(), false, 'More must hide the control fade');
    };
    for (const expanded of [false, true]) {
      if (expanded) await activate(about);
      await cue.waitFor({ state: 'visible' });
      await activate(more);
      await checkMenu();
      await activate(preference);
      assert.equal(await preference.getAttribute('aria-checked'), 'true');
      await checkMenu();
      await preference.press('Space');
      assert.equal(await preference.getAttribute('aria-checked'), 'false');
      await activate(more);
      await menu.waitFor({ state: 'hidden' });
    }
    if (height === 800) {
      assert.equal(await reader.getAttribute('data-overflow'), null, 'no cue on fully visible text');
    } else {
      await page.locator('.bar_information-reader[data-overflow]').waitFor();
      const read = () => reader.evaluate(el => ['--read-above', '--read-below'].map(key => parseFloat(el.style.getPropertyValue(key))));
      const [above, below] = await read();
      assert.ok(above === 0 && below > 0);
      const position = () => page.evaluate(() => [scrollY, document.getElementById('sidebar-scroll').scrollTop,
        document.getElementById('bar-information-toggle').getBoundingClientRect().top]);
      const start = await position();
      await content.focus();
      await page.keyboard.press('End');
      await page.waitForFunction(() => document.querySelector('.bar_information-reader').style.getPropertyValue('--read-below') === '0px');
      assert.ok((await read())[0] > 0, 'the top edge indicates hidden text');
      assert.deepEqual(await position(), start, 'only the paragraph moved');
    }
    await activate(about);
    const reverse = page.locator('#well-reverse-toggle');
    const initial = await reverse.isChecked();
    assert.ok((await reverse.boundingBox()).height >= (mobile ? 44 : 32));
    await activate(page.locator('label[for="well-reverse-toggle"]'));
    assert.equal(await reverse.isChecked(), !initial);
    await reverse.press('Space');
    assert.equal(await reverse.isChecked(), initial);
    console.log(engine, width, height, 'About, More and switches passed');
    await page.close();
  }
}

(async () => {
  await fs.mkdir(evidence, {recursive:true});
  const browser = await ({chromium, webkit}[engine]).launch();
  const errors = [];
  try {
    await checkReadingAndMenus(browser);
    const page = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
    page.on('pageerror' ,error=>{ errors.push(error.message); console.error(error.message); });
    page.on('console',message=>{if(message.type()==='error') console.error(message.text());});
    await page.goto(`${base}/generator/solid/`);
    await page.waitForFunction(()=>window.barShareController);
    const styles = await page.locator('#style-select option:not([disabled])').evaluateAll(options=>options.map(o=>o.value));
    assert.ok(styles.length >= 21);
    const about = page.locator('#bar-information'), summary = page.locator('#bar-information-toggle');
    assert.equal(await about.getAttribute('open'), null);
    assert.equal(await page.locator('#bar-information-description').isVisible(), false);
    for (const style of styles) {
      await page.selectOption('#style-select',style,{force:true});
      const expected=await page.evaluate(style=>BarInformation.descriptions[style],style);
      assert.equal(await page.locator('#bar-information-title').textContent(),expected.title);
      assert.equal(await page.locator('#bar-information-description').textContent(),expected.text);
      assert.equal((await summary.textContent()).trim(), `About ${expected.title}`);
      for (const key of ['Enter', 'Space']) {
        await summary.focus(); await page.keyboard.press(key);
        assert.equal(await about.getAttribute('open'), '');
        assert.equal(await page.locator('#bar-information-description').isVisible(), true);
        await page.keyboard.press(key);
        assert.equal(await about.getAttribute('open'), null);
        assert.equal(await page.locator('#bar-information-description').isVisible(), false);
      }
      await page.locator('#report-problem-btn').scrollIntoViewIfNeeded();
      const card=await page.locator('#bar-information').boundingBox();
      const report=await page.locator('#report-problem-btn').boundingBox();
      assert.ok(card.y+card.height<=report.y);
      assert.equal(await page.locator('#bar-information').count(),1);
    }
    await summary.click();
    await page.selectOption('#style-select', 'wave-quantum', { force: true });
    assert.equal(await about.getAttribute('open'), '');
    assert.equal((await summary.textContent()).trim(), 'About Ring Wavefunction');
    const footer = page.locator('.sidebar-footer'), scroller = page.locator('#sidebar-scroll');
    const before = await footer.boundingBox();
    await scroller.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const after = await footer.boundingBox();
    assert.equal(after.y, before.y, 'footer stays pinned when controls scroll');
    assert.ok(await scroller.evaluate(el => !el.contains(document.querySelector('.sidebar-footer'))));
    await page.selectOption('#style-select', 'lunar', { force: true });
    for(const color of ['black','white','white-on-red','lunar']) {
      await page.selectOption('#color-mode-select',color,{force:true});
      assert.equal(await about.locator('details').count(), 0);
      assert.equal(await about.locator('#bar-information-description a').count(), 4);
      assert.equal(await about.getByRole('link', { name: 'BOROMIR' }).isVisible(), true);
      await page.locator('#bar-information').scrollIntoViewIfNeeded();
      await page.screenshot({path:`${evidence}/desktop-${color}.png`});
    }
    for(const width of [320,390,768]) {
      await page.setViewportSize({width,height:664});
      // Use the real panel trigger where the narrow layout hides controls.
      const toggle=page.locator('#mobile-menu-toggle');
      if(await toggle.isVisible() && await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
      await page.locator('#bar-information').scrollIntoViewIfNeeded();
      const card=await page.locator('#bar-information').boundingBox();
      assert.ok(card.x>=0 && card.x+card.width<=width,JSON.stringify({width,card}));
      await page.screenshot({path:`${evidence}/mobile-${width}.png`});
    }
    await page.setViewportSize({width:1440,height:1000});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(`${base}/generator/wave-quantum/`);
    await page.waitForFunction(()=>window.barShareController);
    assert.equal(await page.locator('#bar-information-title').textContent(),'Ring Wavefunction');
    await page.selectOption('#style-select','lunar',{force:true});
    await page.selectOption('#color-mode-select','lunar',{force:true});
    await page.locator('#bar-information-toggle').click();
    const credit=about.getByRole('link', { name: 'BOROMIR' });
    await credit.focus();
    assert.equal(await credit.evaluate(el=>el===document.activeElement),true);
    assert.deepEqual(errors,[]);
    console.log(`${engine}: ${styles.length} styles, 4 themes, 3 narrow layouts, direct route, motion preferences, and credit focus passed. Evidence: ${evidence}`);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
