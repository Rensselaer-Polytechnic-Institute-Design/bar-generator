const { createRuntime, shaders } = require('./helpers/exportCompositionRuntime');
const print = require('../js/utils/logoPrint');
const { COLOR_SCHEMES } = require('../js/utils/themeMode');
const geometry = require('../js/utils/logoGeometry').RPI_LOGO_GEOMETRY;

test.each(['logo', 'bar'])('%s artwork keeps the 0.25 in print clear space on every sheet', composition => {
  const height = composition === 'bar' ? geometry.barHeight : geometry.totalHeight;
  for (const sheet of Object.values(print.PAPERS)) {
    const { mmPerUnit, x, y, width, height: pageHeight } = print.layout(geometry, composition, sheet);
    const top = composition === 'bar' ? geometry.barY : 0;
    const sides = [-x, x + width - geometry.width, top - y, y + pageHeight - top - height].map(units => units * mmPerUnit);
    for (const side of sides) expect(side).toBeGreaterThanOrEqual(6.35);
    expect(sides[0]).toBeCloseTo(sides[1]);
    expect(sides[2]).toBeCloseTo(sides[3]);
    // The solid-bar print minimum is 0.75 in wide.
    expect(geometry.width * mmPerUnit).toBeGreaterThanOrEqual(19.05);
    // One scale in both directions: the page and viewBox share a ratio.
    expect(width / pageHeight).toBeCloseTo(sheet.width / sheet.height);
  }
});

test('an unknown paper falls back to the card sticker', () => {
  expect(print.paper('letter')).toBe(print.PAPERS.card);
  expect(print.paper('toString')).toBe(print.PAPERS.card);
});

test('print captures the theme background without changing transparent downloads', () => {
  const r = createRuntime();
  for (const ink of Object.keys(COLOR_SCHEMES).filter(name => name !== 'lunar')) {
    r.currentColorMode = ink;
    expect(r.captureLogoExportSnapshot({ format: 'print' }).background).toBe(COLOR_SCHEMES[ink].bg);
    expect(r.captureLogoExportSnapshot({ format: 'png' }).background).toBeNull();
  }
});

test('print uses the same artwork as SVG for every family, and Mission Control stays blocked', () => {
  const r = createRuntime();
  const art = source => source.slice(source.indexOf('</title>') + 8).replace(/<rect data-export-background[^>]*\/>/, '');
  for (const family of Object.keys(shaders)) {
    r.select(family);
    expect(art(r.captureLogoExportSnapshot({ format: 'print' }).svgSource)).toBe(art(r.captureLogoExportSnapshot({ format: 'svg' }).svgSource));
  }
  r.currentColorMode = 'lunar';
  expect(() => r.captureLogoExportSnapshot({ format: 'print' })).toThrow(/Mission Control/);
});
