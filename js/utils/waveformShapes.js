/* Waveform type labels and pure-shape stops. Audio gains stay in waveformAudio.js. */
(function(root) {
  const NAMES = Object.freeze(['Sine', 'Sawtooth', 'Square', 'Pulse']);
  const MIN_TYPE = 0, MAX_TYPE = NAMES.length - 1, PURE_STEP = 1;
  const clamp = value => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(MIN_TYPE, Math.min(MAX_TYPE, n)) : MIN_TYPE;
  };
  // The slider stores two decimals; treat float noise at a stop as that stop.
  const isPure = value => Math.abs(clamp(value) - Math.round(clamp(value))) < 1e-6;
  const snap = value => Math.round(clamp(value));
  // A blend mixes the two neighboring oscillators with linear gain shares.
  function parts(value) {
    const type = clamp(value);
    if (isPure(type)) return [{ name: NAMES[snap(type)], share: 1 }];
    const lower = Math.floor(type), upper = lower + 1, share = type - lower;
    return [{ name: NAMES[lower], share: 1 - share }, { name: NAMES[upper], share }];
  }
  function label(value) {
    return parts(value).map(part => part.name.toUpperCase()).join('–');
  }
  function valueText(value) {
    const shapes = parts(value);
    if (shapes.length === 1) return `${shapes[0].name}, pure`;
    return `Blend: ${shapes.map(part => `${Math.round(part.share * 100)}% ${part.name}`).join(', ')}`;
  }
  // Highlight the stop icon only when Type sits exactly on that single shape.
  function syncMarks(slider) {
    const marks = slider?.parentElement?.querySelectorAll('[data-waveform-stop]') || [];
    const stop = isPure(slider?.value) ? snap(slider.value) : -1;
    marks.forEach(mark => mark.classList.toggle('is-active', Number(mark.dataset.waveformStop) === stop));
  }
  const api = { NAMES, MIN_TYPE, MAX_TYPE, PURE_STEP, clamp, isPure, snap, parts, label, valueText, syncMarks };
  root.WaveformShapes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
