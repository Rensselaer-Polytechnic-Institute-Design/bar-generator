const fs = require('node:fs');
const shapes = require('../js/utils/waveformShapes');
const { normalizeState, encodeState, decodeState } = require('../js/utils/shareState');
const read = name => fs.readFileSync(require.resolve(`../${name}`), 'utf8');

test('pure stops are the four whole Type values and match the audio gain mix', () => {
  expect(shapes.NAMES).toEqual(['Sine', 'Sawtooth', 'Square', 'Pulse']);
  for (const [value, name] of [[0, 'SINE'], [1, 'SAWTOOTH'], [2, 'SQUARE'], [3, 'PULSE']]) {
    expect(shapes.isPure(value)).toBe(true);
    expect(shapes.label(String(value))).toBe(name);
    expect(shapes.valueText(value)).toMatch(/, pure$/);
  }
  // waveformAudio.js gains: max(0,1-t), max(0,1-|t-1|), max(0,1-|t-2|), max(0,t-2).
  const gains = t => [Math.max(0, 1 - t), Math.max(0, 1 - Math.abs(t - 1)), Math.max(0, 1 - Math.abs(t - 2)), Math.max(0, t - 2)];
  for (const t of [0, .01, .4, .99, 1, 1.5, 2, 2.25, 2.99, 3]) {
    const expected = gains(t).flatMap((gain, i) => gain > 1e-9 ? [[shapes.NAMES[i], gain]] : []);
    const actual = shapes.parts(t).map(part => [part.name, part.share]);
    expect(actual.map(([name]) => name)).toEqual(expected.map(([name]) => name));
    actual.forEach(([, share], i) => expect(share).toBeCloseTo(expected[i][1], 9));
  }
});

test('blended Type values no longer borrow the nearest pure shape name', () => {
  expect(shapes.isPure('0.6')).toBe(false);
  expect(shapes.label('0.6')).toBe('SINE–SAWTOOTH');
  expect(shapes.valueText('0.6')).toBe('Blend: 40% Sine, 60% Sawtooth');
  expect(shapes.label('2.5')).toBe('SQUARE–PULSE');
});

test('snap returns the nearest whole stop within the authored range', () => {
  expect([-.4, .49, .5, 1.2, 1.51, 2.49, 2.6, 3.7, 'bad'].map(shapes.snap)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 0]);
});

test('Pure Shapes is an authored, labelled, off-by-default Waveform parameter', () => {
  const html = read('generator/index.html');
  const group = html.slice(html.indexOf('<div id="waveform-group"'), html.indexOf('<div id="circles-group"'));
  expect(group).toMatch(/<input type="checkbox" id="waveform-pure-toggle" data-url-parameter="waveformPure" aria-describedby="waveform-pure-hint">/);
  expect(group).toContain('<label for="waveform-pure-toggle" class="control-label control_row-label">PURE SHAPES</label>');
  expect(group).toContain('id="waveform-pure-hint"');
  expect(group).toMatch(/id="waveform-type-slider"[^>]*step="0\.01" data-fine-step="0\.01"/);
  expect(html.indexOf('js/utils/waveformShapes.js')).toBeLessThan(html.indexOf('js/utils/generatorInitialState.js'));
  expect(read('js/generatorBootstrap.js')).toContain("'waveformShapes'");
  for (const name of ['js/utils/generatorRoutes.js', 'js/utils/pagesFallback.js']) expect(read(name)).toContain("'waveformPure'");
});

test('share links keep the fine Type step so blended and pure links both restore', () => {
  expect(read('js/utils/shareState.js')).toContain('field.dataset.fineStep || field.step');
  const manifest = {
    'style-select': { options: ['waveform'] },
    'waveform-type-slider': { type: 'range', min: 0, max: 3, step: .01 },
    'waveform-pure-toggle': { type: 'checkbox' }
  };
  for (const controls of [
    { 'style-select': 'waveform', 'waveform-type-slider': '1', 'waveform-pure-toggle': true },
    { 'style-select': 'waveform', 'waveform-type-slider': '0.6', 'waveform-pure-toggle': false }
  ]) {
    const state = normalizeState({ v: 1, name: '', controls, runtime: {} }, manifest);
    expect(decodeState(encodeState(state, manifest), manifest).controls).toEqual(controls);
  }
});
