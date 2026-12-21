// Analytic, normalized free-particle state on a unit periodic domain.
// Browser globals match the existing p5 script loader; CommonJS supports numerical tests.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.quantumModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const TAU = 2 * Math.PI;
  // Display cycle for the scrolling-coordinate projection, not calibrated seconds.
  const PERIOD_SECONDS = 4.28;
  function normalizePhase(value) {
    const number = Number(value);
    return Number.isFinite(number) ? ((number % 1) + 1) % 1 : 0;
  }
  const MODES = Object.freeze([-4, 3, 7]);
  const AMPLITUDE_BOUND = Math.sqrt(MODES.length);
  function sample(position, phase = 0) {
    // u=x/L, tau=E1*t/hbar. Integer n has energy n²*E1, including negative momentum.
    const u = Number(position);
    const time = TAU * normalizePhase(phase);
    let re = 0, im = 0;
    for (const n of MODES) {
      const angle = TAU * n * u - n * n * time;
      re += Math.cos(angle) / AMPLITUDE_BOUND;
      im += Math.sin(angle) / AMPLITUDE_BOUND;
    }
    return { re, im, density: re * re + im * im };
  }
  function sampleDisplay(position, phase = 0) {
    // psi(u + 3p, p), p = displayPhase/28. Effective frequencies
    // n² - 3n = {28, 0, 28}, so one display cycle is exact.
    const p = normalizePhase(phase) / 28;
    return sample(Number(position) + 3 * p, p);
  }
  // Horizontal view scale. 1 shows the whole ring (u = 0..1) across the bar,
  // the widest possible view. 4 shows a quarter of the ring (90 degrees), which
  // still holds 7/4 wavelengths of the shortest mode (|n| = 7): a crest, a
  // trough and the next crest. Closer views flatten into gentle arcs. This is
  // a readability limit, not a mathematical one; see references/quantum_model.md.
  const ZOOM_MIN = 1;
  const ZOOM_MAX = 4;
  function normalizeZoom(value) {
    const zoom = Number(value);
    return Number.isFinite(zoom) ? Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom)) : ZOOM_MIN;
  }
  function viewPosition(fraction, zoom = ZOOM_MIN) {
    // Zoom about the bar's centre; at 1x this is exactly u = fraction.
    return 0.5 + (Number(fraction) - 0.5) / normalizeZoom(zoom);
  }
  function normalizeSpeed(value) {
    const speed = Number(value);
    return Number.isFinite(speed) ? Math.max(0.2, Math.min(4, speed)) : 1;
  }
  function advancePhase(phase, deltaMs, options = {}) {
    // Cap a stalled frame; never catch up across background/overlay pauses.
    const delta = Math.max(0, Math.min(50, Number(deltaMs) || 0));
    return normalizePhase(normalizePhase(phase) + (options.reverse ? -1 : 1) * normalizeSpeed(options.speed ?? 1) * delta / (PERIOD_SECONDS * 1000));
  }
  return { sample, sampleDisplay, normalizePhase, normalizeSpeed, normalizeZoom, viewPosition, advancePhase,
    PERIOD_SECONDS, MODES, AMPLITUDE_BOUND, ZOOM_MIN, ZOOM_MAX };
});
