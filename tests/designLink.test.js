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
  const graph = snapshot('graph', { 'graph-multi-toggle': false, 'graph-data-2': '1'.repeat(7000) });
  expect(designCode(graph)).toBe('2.FgAA');
  graph.controls['graph-multi-toggle'] = true;
  expect(() => designCode(graph)).toThrow(/too long/);
});
