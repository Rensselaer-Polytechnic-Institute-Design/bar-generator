const { designCode, decodeState } = require('../js/utils/shareState');
const { ROUTABLE_STYLE_VALUES } = require('../js/utils/generatorRoutes');
const manifest = {
  'style-select': { options: [...ROUTABLE_STYLE_VALUES] },
  'color-mode-select': { options: ['black', 'white'] },
  'binary-input': { type: 'text', maxLength: 10 },
  'morse-input': { type: 'text', maxLength: 10 }
};
const snapshot = (style, fields = {}) => ({
  controls: { 'style-select': style, 'color-mode-select': 'black', ...fields },
  runtime: { seed: 1, phase: 0, time: 0 }
});
const decode = code => decodeState('#bar=' + code, manifest);

test('default solid is stable and every routed style has a wire ID', () => {
  expect(designCode(snapshot('solid'))).toBe('2.AAAA');
  for (const style of ROUTABLE_STYLE_VALUES) {
    const code = designCode(snapshot(style));
    expect(decode(code).controls['style-select']).toBe(style);
  }
});

test('only current design text is shared, with its theme and animation state', () => {
  const state = snapshot('binary', { 'binary-input': 'É🚀', 'color-mode-select': 'white' });
  state.runtime = { seed: 4294967295, phase: 0.72, time: 12.45 };
  const code = designCode(state);
  state.controls['morse-input'] = 'private';
  expect(designCode(state)).toBe(code);
  const restored = decode(code);
  expect(restored.controls).toEqual({ 'style-select': 'binary', 'color-mode-select': 'white', 'binary-input': 'É🚀' });
  expect(restored.runtime).toMatchObject(state.runtime);
});

test('malformed, oversized and hidden data do not produce misleading links', () => {
  for (const bad of ['2.AA', '2.____', '2.AAAB', '2.' + 'A'.repeat(8000)]) expect(() => decode(bad)).toThrow();
  expect(() => designCode(snapshot('binary', { 'binary-input': '1'.repeat(7000) }))).toThrow(/too long/);
});

test.each([['neural-network', 11], ['triangle-grid', 12], ['well-modes', 17], ['rabi', 18], ['truss', 21], ['graph', 22]])(
  'unpublished %s cannot be shared or restored from either wire format', (style, index) => {
    const saved = { v: 1, ...snapshot(style, { 'color-mode-select': 'white' }) };
    expect(() => designCode(saved)).toThrow(/cannot be shared/);
    const compact = '2.' + Buffer.concat([Buffer.from([index, 0, 1]), Buffer.from('["white"]')]).toString('base64url');
    const legacy = Buffer.from(JSON.stringify(saved)).toString('base64url');
    for (const code of [compact, legacy]) {
      expect(decode(code).controls).toMatchObject({ 'style-select': 'solid', 'color-mode-select': 'white' });
    }
  });

test('fixed wire fixtures, including the incoming HELLO example, stay compatible', () => {
  expect(designCode(snapshot('binary', { 'binary-input': 'HELLO' }))).toBe('2.AwAQWyJIRUxMTyJd');
  expect(decode('2.AwAQWyJIRUxMTyJd').controls['binary-input']).toBe('HELLO');
  expect(designCode(snapshot('binary', { 'binary-input': 'RPI' }))).toBe('2.AwAA');
  expect(() => designCode(snapshot('music'))).toThrow(/cannot be shared/);
});

test('numeric formulas never transmit the hidden draft and values omit the inactive preset', () => {
  const formula = snapshot('numeric', { 'numeric-source-select': 'formula', 'numeric-formula-select': 'pi' });
  const code = designCode(formula);
  formula.controls['numeric-input'] = '999000123';
  expect(designCode(formula)).toBe(code);
  formula.controls['numeric-source-select'] = 'values';
  const values = designCode(formula);
  expect(values).not.toBe(code);
  formula.controls['numeric-formula-select'] = 'e';
  expect(designCode(formula)).toBe(values);
});

test.each([[1, null], [2, -1], [2, 0.5], [4, 1.1], [8, '0'], [16, null], [32, 'extra']])(
  'reject corrupt compact Binary field at mask %i with value %p', (mask, value) => {
    const bytes = Buffer.concat([Buffer.from([3, 0, mask]), Buffer.from(JSON.stringify([value]))]);
    expect(() => decode('2.' + bytes.toString('base64url'))).toThrow(/malformed/);
  });

test('Ring Wavefunction ZOOM is appended to its compact fields, so earlier codes keep the full-ring view', () => {
  const zoomManifest = { ...manifest, 'quantum-zoom': { type: 'range', min: 1, max: 4, step: 0.1 },
    'quantum-phase': { type: 'range', min: 0, max: 1, step: 0 } };
  const ring = fields => decodeState('#bar=' + designCode(snapshot('wave-quantum', fields)), zoomManifest).controls;
  // A default code is unchanged by the new trailing field.
  const before = designCode(snapshot('wave-quantum', { 'quantum-zoom': '1' }));
  expect(designCode(snapshot('wave-quantum'))).toBe(before);
  expect(decodeState('#bar=' + before, zoomManifest).controls['quantum-zoom']).toBe('1');
  expect(ring({ 'quantum-zoom': '2.5' })['quantum-zoom']).toBe('2.5');
  expect(() => decodeState('#bar=' + designCode(snapshot('wave-quantum', { 'quantum-zoom': '9' })), zoomManifest)).toThrow(/out-of-range/);
});
