const resolveTickerWidthRatioMax = typeof module !== 'undefined' && module.exports
  ? require('./barPattern').getTickerWidthRatioMax
  : window.getTickerWidthRatioMax;

function applyTickerWidthRatioBounds(countRatioElement, widthRatioElement) {
  if (!widthRatioElement) {
    return;
  }

  const max = resolveTickerWidthRatioMax(countRatioElement?.value);
  widthRatioElement.max = String(max);
  widthRatioElement.disabled = false;

  const currentValue = parseInt(widthRatioElement.value, 10);
  if (!Number.isFinite(currentValue) || currentValue < 1) {
    widthRatioElement.value = '1';
  } else if (currentValue > max) {
    widthRatioElement.value = `${max}`;
  }
}

// The legacy name is kept for callers; the value is now the bottom tick count.
function getTickerBottomSpan(bottomTicks) {
  return Number(bottomTicks);
}

function setTickerWidthRatioDisplayValue(sliderElement, displayElement) {
  if (!sliderElement || !displayElement) {
    return;
  }

  const span = getTickerBottomSpan(sliderElement.value);
  displayElement.textContent = String(span);
  sliderElement.setAttribute?.('aria-valuetext', `${span} bottom ${span === 1 ? 'tick' : 'ticks'} per repeat`);
  if (displayElement.getAttribute?.('role') === 'button') {
    displayElement.tabIndex = sliderElement.disabled ? -1 : 0;
    displayElement.setAttribute('aria-disabled', String(sliderElement.disabled));
    displayElement.setAttribute('title', 'Click to enter a value');
    displayElement.classList.toggle('slider_value-text', sliderElement.disabled);
    displayElement.classList.toggle('slider_value-display', !sliderElement.disabled);
  }
}

if (typeof window !== 'undefined') {
  window.applyTickerWidthRatioBounds = applyTickerWidthRatioBounds;
  window.getTickerBottomSpan = getTickerBottomSpan;
  window.setTickerWidthRatioDisplayValue = setTickerWidthRatioDisplayValue;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    applyTickerWidthRatioBounds,
    getTickerWidthRatioMax: resolveTickerWidthRatioMax,
    getTickerBottomSpan,
    setTickerWidthRatioDisplayValue
  };
}
