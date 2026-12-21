function load({ embedded = false, stored = {}, blocked = false } = {}) {
  jest.resetModules();
  const sessionStorage = {
    getItem: key => { if (blocked) throw new Error('blocked'); return stored[key] ?? null; },
    setItem: (key, value) => { if (blocked) throw new Error('blocked'); stored[key] = value; },
    removeItem: key => { delete stored[key]; }
  };
  global.sessionStorage = sessionStorage;
  global.embedSupport = { isEmbedded: () => embedded };
  return require('../js/utils/eventMode');
}
afterEach(() => { for (const key of ['sessionStorage', 'embedSupport', 'eventMode', 'document', 'logoExportUI']) delete global[key]; });

test('event mode is off until its page turns it on, and lasts for the tab', () => {
  const stored = {};
  const mode = load({ stored });
  expect(mode.isActive()).toBe(false);
  expect(mode.enable()).toBe(true);
  expect(load({ stored }).isActive()).toBe(true);
});

test('an embedded page never activates event mode', () => {
  expect(load({ embedded: true, stored: { 'rpi-event-mode': 'on' } }).isActive()).toBe(false);
});

test('blocked storage leaves the normal generator available', () => {
  const mode = load({ blocked: true });
  expect(mode.enable()).toBe(false);
  expect(mode.isActive()).toBe(false);
});

test('exit clears the mode and refreshes the export menu', () => {
  const stored = { 'rpi-event-mode': 'on' };
  const mode = load({ stored });
  global.document = { getElementById: () => null };
  global.logoExportUI = { sync: jest.fn() };
  mode.disable();
  expect(mode.isActive()).toBe(false);
  expect(global.logoExportUI.sync).toHaveBeenCalledWith(false);
});
