const { limits, snap, release } = require('../js/utils/mobilePanelSize');
const { getFitLayout } = require('../js/utils/viewportZoom');

test.each([
  [320, 568], [390, 664], [390, 844], [430, 932], [768, 1024], [1024, 1366],
  [568, 320], [844, 290], [844, 390], [768, 720], [1024, 768]
])('compact panels leave a useful Fit preview at %i × %i', (width, height) => {
  const vertical = width <= height;
  const room = height - 56 - 76;
  const { min, max, standard } = limits(vertical, width, room, 16);
  expect(min).toBeLessThan(standard);
  expect(standard).toBeLessThan(max);
  const full = getFitLayout(width, room, 0);
  const smallest = vertical ? getFitLayout(width, room - max, 0) : getFitLayout(width - max, room, 0);
  expect(smallest.scale / full.scale).toBeGreaterThanOrEqual(0.45);
});

test('dragging is continuous except within reach of a magnet', () => {
  const bounds = limits(true, 390, 712, 16);
  const { min, standard, max } = bounds;
  expect(snap(min - 500, bounds)).toBe(min);
  expect(snap(min + 10, bounds)).toBe(min);
  expect(snap(standard - 54, bounds)).toBe(standard - 54);
  expect(snap(standard - 15, bounds)).toBe(standard);
  expect(snap(standard + 15, bounds)).toBe(standard);
  expect(snap(standard + 55, bounds)).toBe(standard + 55);
  expect(snap(max - 9, bounds)).toBe(max);
  expect(snap(max + 500, bounds)).toBe(max);
});

test('short viewports keep free travel between the magnets', () => {
  const bounds = limits(true, 320, 358, 16);
  const mid = Math.round((bounds.min + bounds.standard) / 2);
  expect(snap(mid, bounds)).toBe(mid);
});

test('size follows the hand, coasts after a flick and closes only on a deliberate pull', () => {
  const bounds = limits(true, 390, 712, 16);
  const { standard, min, max } = bounds;
  expect(712 - max).toBe(148);
  expect(release(standard + 40, 0.12, bounds)).toBe(standard + 40);
  expect(release(standard + 40, 0.6, bounds)).toBeGreaterThan(standard + 40);
  expect(release(max - 35, 2, bounds)).toBe(max);
  expect(release(min + 30, -2, bounds)).toBe(min);
  expect(release(min - 50, 0, bounds)).toBe(min);
  expect(release(min - 50, -1.2, bounds)).toBe(0);
  expect(release(min / 2, 0, bounds)).toBe(0);
});
