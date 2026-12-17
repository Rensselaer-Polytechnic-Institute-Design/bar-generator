/* SPEED is a multiplier of each style's original default; stored rates keep their units. */
(function (scope) {
  const defaults = Object.freeze({ ticker: 0.4, waveform: 0.3, gradient: 0.1, 'wave-quantum': 1, 'well-modes': 1, rabi: 1, 'triangle-grid': 0.25 });
  const landmarks = Object.freeze([0.25, 0.5, 1, 2, 4]);
  // A narrow multiplier window is independent of each style's physical units.
  function snap(style, value) {
    const multiple = multiplier(style, value);
    const landmark = landmarks.find(point => Math.abs(point - multiple) <= 0.025 + Number.EPSILON);
    return landmark === undefined ? Number(value) : rate(style, landmark);
  }
  function pointerSnapping(style, slider) {
    let pointerId = null;
    const clear = () => { pointerId = null; };
    slider.addEventListener('pointerdown', event => {
      if (event.isPrimary !== false && (event.button === 0 || event.button === undefined)) pointerId = event.pointerId;
    });
    // Capture before the existing input listeners persist or render the value.
    slider.addEventListener('input', () => {
      if (pointerId !== null) slider.value = String(snap(style, slider.value));
    }, true);
    const finish = event => { if (event.pointerId === pointerId) clear(); };
    const target = slider.ownerDocument || slider;
    target.addEventListener('pointerup', finish);
    target.addEventListener('pointercancel', finish);
    slider.addEventListener('lostpointercapture', finish);
    slider.addEventListener('blur', clear);
    slider.addEventListener('keydown', clear, true);
    scope.addEventListener?.('blur', clear);
    scope.addEventListener?.('pagehide', clear);
  }
  function selectSpeed(style, slider, value) {
    slider.value = rate(style, value);
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const presetRows = new WeakMap();
  function mountMarks(style, slider) {
    const doc = slider.ownerDocument;
    if (!doc) return;
    // The thumb travels between the native range endpoints in stored units.
    const min = Number(slider.min);
    const span = Number(slider.max) - min;
    const marks = doc.createElement('div');
    marks.className = 'motion_speed-marks';
    marks.setAttribute('role', 'group');
    marks.setAttribute('aria-label', 'Speed presets');
    for (const value of landmarks) {
      const tick = doc.createElement('button');
      tick.type = 'button';
      tick.className = 'motion_speed-mark';
      tick.style.left = (rate(style, value) - min) / span * 100 + '%';
      const label = value === 0.25 ? '¼' : value === 0.5 ? '½' : value;
      tick.textContent = label + '×';
      tick.setAttribute('aria-label', value + '× default speed');
      tick.addEventListener('click', () => selectSpeed(style, slider, value));
      marks.appendChild(tick);
    }
    presetRows.set(slider, marks);
    slider.after(marks);
  }
  function multiplier(style, rate) { return Number(rate) / defaults[style]; }
  function rate(style, value) {
    const number = Number(value);
    // A quarter of Triangle Grid's 0.25 cycles/s needs a half-millistep.
    const precision = style === 'triangle-grid' ? 2000 : 1000;
    return Number.isFinite(number) ? Math.round(Math.max(0.2, Math.min(4, number)) * defaults[style] * precision) / precision : null;
  }
  function format(style, value) { return `${Number(multiplier(style, value).toFixed(2))}×`; }
  function sync(style, slider, display) {
    if (!slider || !display) return;
    display.textContent = format(style, slider.value);
    slider.setAttribute('aria-valuetext', `${display.textContent} default speed`);
    if (!slider.dataset.motionSpeedReady) mountMarks(style, slider);
    const marks = presetRows.get(slider);
    if (marks) landmarks.forEach((value, index) => {
      const button = marks.children[index];
      const pressed = String(Number(slider.value) === rate(style, value));
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    });
    if (slider.dataset.motionSpeedReady) return;
    slider.dataset.motionSpeedReady = 'true';
    pointerSnapping(style, slider);
    slider.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const up = ['ArrowRight', 'ArrowUp', 'PageUp'].includes(event.key);
      const down = ['ArrowLeft', 'ArrowDown', 'PageDown'].includes(event.key);
      if (!up && !down && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const current = Number(slider.value);
      const next = up ? landmarks.find(value => rate(style, value) > current)
        : down ? landmarks.findLast(value => rate(style, value) < current)
          : event.key === 'Home' ? landmarks[0] : landmarks.at(-1);
      if (next !== undefined) selectSpeed(style, slider, next);
    });
  }
  function editor(style, slider) {
    return { editorMin: 0.2, editorMax: 4, getEditorValue: () => Number(multiplier(style, slider.value).toFixed(2)).toString(),
      parseValue: value => {
        const text = String(value).trim().replace(/(?:×|x)$/i, '').trim();
        return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text) ? rate(style, Number(text)) : null;
      } };
  }
  const api = { defaults, landmarks, snap, pointerSnapping, multiplier, rate, format, sync, editor };
  scope.MotionSpeed = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
