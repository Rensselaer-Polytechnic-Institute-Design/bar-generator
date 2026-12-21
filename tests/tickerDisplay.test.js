const {
  applyTickerWidthRatioBounds,
  getTickerWidthRatioMax,
  getTickerBottomSpan,
  setTickerWidthRatioDisplayValue
} = require('../js/utils/tickerDisplay');

describe('Ticker Bottom Ticks', () => {
  test('shows the bottom tick count from the slider value', () => {
    const attributes = {};
    const slider = { value: '3', setAttribute: (name, value) => { attributes[name] = value; } };
    const display = { textContent: '' };

    setTickerWidthRatioDisplayValue(slider, display);

    expect(display.textContent).toBe('3');
    expect(attributes['aria-valuetext']).toBe('3 bottom ticks per repeat');
    expect(['1', '2', '3', '4', '5'].map(getTickerBottomSpan)).toEqual([1, 2, 3, 4, 5]);
  });

  test('does nothing when elements are missing', () => {
    expect(() => setTickerWidthRatioDisplayValue(null, null)).not.toThrow();
  });

  test('allows one to five bottom ticks whatever the top count', () => {
    for (const top of [1, 2, 3, 4, 5]) expect(getTickerWidthRatioMax(top)).toBe(5);
  });

  test('keeps the slider enabled and clamps invalid counts', () => {
    const countRatio = { value: '1' };
    const widthRatio = { max: '9', value: '9' };

    applyTickerWidthRatioBounds(countRatio, widthRatio);

    expect(widthRatio.max).toBe('5');
    expect(widthRatio.value).toBe('5');
    expect(widthRatio.disabled).toBe(false);

    widthRatio.value = '0';
    applyTickerWidthRatioBounds(countRatio, widthRatio);
    expect(widthRatio.value).toBe('1');
  });
});
