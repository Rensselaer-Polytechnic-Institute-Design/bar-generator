/* Stable, versioned client-only snapshots. UMD matches the generator's unbundled scripts. */
(function (scope) {
  const routes = typeof require === 'function' && typeof module !== 'undefined' && module.exports
    ? require('./generatorRoutes') : scope.GeneratorRoutes;
  const VERSION = 1;
  const MAX_FRAGMENT_LENGTH = 24000;
  const MAX_NAME_LENGTH = 80;
  const MAX_TEXT_LENGTH = 4096;
  const PREFIX = '#bar=';
  const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const safeText = (value, limit) => Array.from(String(value || '').replace(/[\u0000-\u001f\u007f]/g, '')).slice(0, limit).join('');

  // Numeric samples are quantities, not encoded words. Do not turn 455 into
  // a masked leetspeak word during capture/Undo. Non-numeric drafts still filter.
  function sanitizeControlText(field, value, sanitize) {
    if (/^graph-data(?:-[2-5])?$/.test(field.id) && typeof value === 'string' && /^[0-9eE+.,;\s-]*$/.test(value)) return value;
    return sanitize(value);
  }

  function normalizeRuntime(value) {
    const data = isRecord(value) ? value : {};
    const bounded = (key, fallback, max) => Number.isFinite(data[key]) && data[key] >= 0 && data[key] <= max ? data[key] : fallback;
    const notes = Array.isArray(data.notes) ? data.notes.slice(0, 64).filter(note => isRecord(note)
      && /^(?:C#?4|D#?4|E4|F#?4|G#?4|A#?4|B4|C5|rest)$/.test(note.note) && [0.25, 0.5, 1, 2].includes(note.duration))
      .map(note => ({ note: note.note, duration: note.duration })) : [];
    let duration = 0;
    const boundedNotes = notes.filter(note => { duration += note.duration; return duration <= 16; });
    return {
      seed: Math.floor(bounded('seed', 1, 4294967295)),
      phase: bounded('phase', 0, 1),
      time: bounded('time', 0, 1e9),
      duration: [0.25, 0.5, 1, 2].includes(data.duration) ? data.duration : 1,
      notes: boundedNotes
    };
  }

  function normalizeState(value, manifest) {
    if (!isRecord(value) || value.v !== VERSION) throw new Error('This share link uses an unsupported version.');
    if (!isRecord(value.controls)) throw new Error('This share link has no valid controls.');
    const sourceControls = scope.loopingGifUtils && typeof scope.loopingGifUtils.normalizeMotionSpeedControls === 'function'
      ? scope.loopingGifUtils.normalizeMotionSpeedControls(value.controls)
      : { ...value.controls };
    // Hidden and retired bars recover narrowly to Solid. Unknown styles
    // still fail native-option validation instead of silently losing state.
    const requested = sourceControls['style-select'];
    if ((routes?.UNAVAILABLE_STYLE_VALUES.has(requested) || ['lines', 'point-connect', 'gradient', 'staff'].includes(requested))
      && manifest['style-select']?.options?.includes('solid')) {
      sourceControls['style-select'] = 'solid';
    }
    // A new field distinguishes MIDI notes from the retired linear index.
    if (manifest['waveform-note-slider'] && scope.WaveformNotes) {
      const legacy = sourceControls['waveform-frequency-slider'];
      if (!Object.hasOwn(sourceControls, 'waveform-note-slider')) {
        if (legacy !== undefined && (!Number.isFinite(Number(legacy)) || Number(legacy) < 10 || Number(legacy) > 100)) {
          throw new Error('This share link has an invalid legacy waveform frequency.');
        }
        sourceControls['waveform-note-slider'] = String(scope.WaveformNotes.fromLegacy(legacy));
      }
      delete sourceControls['waveform-frequency-slider'];
    }
    // Retired Red on White saves retain their other controls and use the
    // documented neutral fallback before native-option validation.
    if (['red', 'red-on-white'].includes(sourceControls['color-mode-select'])
      && manifest['color-mode-select']?.options?.includes('black')) {
      sourceControls['color-mode-select'] = 'black';
    }
    if (manifest['triangle-grid-rows']) {
      const variant = Number(sourceControls['triangle-grid-variant-slider'] || 2);
      const defaults = { rows: variant + 1, density: 100, stroke: 100, stagger: 50 };
      for (const [key, value] of Object.entries(defaults)) {
        const id = `triangle-grid-${key}`;
        if (!Object.hasOwn(sourceControls, id)) sourceControls[id] = String(value);
      }
    }
    // The old division slider offered sixths. Restore them as eighths only
    // for its known legacy values; malformed snapshots still fail validation.
    if (manifest['ruler-divisions-select'] && Object.hasOwn(sourceControls, 'ruler-units-slider')) {
      const legacy = sourceControls['ruler-units-slider'];
      if (!['2', '4', '6', '8', '10'].includes(legacy)) throw new Error('This share link has invalid ruler divisions.');
      if (!Object.hasOwn(sourceControls, 'ruler-divisions-select')) {
        sourceControls['ruler-divisions-select'] = legacy === '6' ? '8' : legacy;
      }
      delete sourceControls['ruler-units-slider'];
    }
    // Old gradient shares contain only the preset; restore that preset's
    // authored values instead of applying Reference-row defaults to every one.
    if (manifest['circles-gradient-columns']) {
      const variant = String(sourceControls['circles-gradient-variant-slider'] || '1');
      const defaults = { columns: variant === '1' ? 29 : variant === '2' ? 24 : 28,
        rows: variant === '2' ? 2 : 3, size: 100, contrast: 100, stagger: variant === '1' ? 100 : 0, reverse: false };
      for (const [key, value] of Object.entries(defaults)) {
        const id = `circles-gradient-${key}`;
        if (!Object.hasOwn(sourceControls, id)) sourceControls[id] = key === 'reverse' ? value : String(value);
      }
    }
    // Older encoded-text shares allowed 100 code points. Migrate these fields.
    for (const id of ['binary-input', 'morse-input']) {
      if (manifest[id]?.maxLength === 10 && typeof sourceControls[id] === 'string') {
        if (Array.from(sourceControls[id]).length > 100) throw new Error('Text in this share link is too long.');
        sourceControls[id] = safeText(sourceControls[id], 10);
      }
    }
    if (scope.DataGraph && manifest['graph-data'] && !Object.hasOwn(sourceControls, 'graph-data') && Object.hasOwn(sourceControls, 'graph-input')) {
      scope.DataGraph.keys.forEach((key, index) => {
        sourceControls[`graph-data${index ? '-' + (index + 1) : ''}`] = scope.DataGraph.legacy(sourceControls[`graph-input${index ? '-' + (index + 1) : ''}`]);
      });
      sourceControls['graph-source'] = 'legacy';
    }
    if (scope.NumericControls && manifest['numeric-source-select']) {
      if (!Object.hasOwn(sourceControls, 'numeric-source-select')) {
        const migrated = scope.NumericControls.migrate(sourceControls['numeric-input']);
        sourceControls['numeric-source-select'] = migrated.numericSource;
        sourceControls['numeric-formula-select'] = migrated.numericFormula;
        sourceControls['numeric-input'] = migrated.numericValue;
      }
      if (sourceControls['numeric-input'] !== undefined && !scope.NumericControls.isDraft(sourceControls['numeric-input'])) throw new Error('This share link has an invalid numeric value.');
    }
    const triangleDirectionId = 'triangles-direction-select';
    const triangleDirections = manifest[triangleDirectionId] && manifest[triangleDirectionId].options;
    if (triangleDirections && triangleDirections.includes('up-left')) {
      // Omission identifies historical v1 state; fresh captures always include every native control.
      if (!Object.hasOwn(sourceControls, triangleDirectionId)) sourceControls[triangleDirectionId] = 'down-right';
      else if (sourceControls[triangleDirectionId] === 'up') sourceControls[triangleDirectionId] = 'up-right';
      else if (sourceControls[triangleDirectionId] === 'down') sourceControls[triangleDirectionId] = 'down-right';
    }
    // Variant 2 is the opposite corner of variant 1. Fold it into direction
    // only when the current shell no longer exposes the historical control.
    if (triangleDirections && !manifest['triangles-variant-slider']) {
      const legacyVariant = sourceControls['triangles-variant-slider'];
      if (legacyVariant !== undefined && !['1', '2'].includes(legacyVariant)) throw new Error('This share link has an invalid triangle variant.');
      if (legacyVariant === '2') {
        sourceControls[triangleDirectionId] = { 'down-right': 'up-left', 'up-left': 'down-right', 'up-right': 'down-left', 'down-left': 'up-right' }[sourceControls[triangleDirectionId]] || sourceControls[triangleDirectionId];
      }
      delete sourceControls['triangles-variant-slider'];
    }
    // Before Truss became selectable, saves included dormant roof controls.
    // Those and current saves both omit depth. Only migrate a legacy signature;
    // overlapping valid settings already have their intended modern meaning.
    const panels = Number(sourceControls['truss-segments-slider']);
    const weight = Number(sourceControls['truss-thickness-slider']);
    const bracing = sourceControls['truss-family-select'];
    const bracingOptions = manifest['truss-family-select']?.options;
    const legacyTruss = (bracing !== undefined && !bracingOptions?.includes(bracing))
      || panels > 32 || panels % 2 === 1 || weight > 2;
    if (bracingOptions && legacyTruss && !Object.hasOwn(sourceControls, 'truss-depth-slider')) {
      const oldFamilies = ['flat', 'king-post', 'queen-post', 'howe', 'scissor', 'fink', 'attic',
        'mono', 'hip', 'gable', 'cathedral', 'fan', 'raised-tie', 'cross', 'warren', 'pratt', 'vierendeel'];
      const family = sourceControls['truss-family-select'];
      if (family !== undefined && !oldFamilies.includes(family)) throw new Error('This share link has invalid truss bracing.');
      const legacyNumber = (id, min, max, step) => {
        if (!Object.hasOwn(sourceControls, id)) return undefined;
        const raw = sourceControls[id], value = typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
        if (!Number.isFinite(value) || value < min || value > max || Math.abs((value - min) / step - Math.round((value - min) / step)) > 1e-6) {
          throw new Error('This share link has invalid legacy truss settings.');
        }
        return value;
      };
      const normalize = scope.normalizeTrussSettings || (typeof require === 'function' ? require('./barPattern').normalizeTrussSettings : null);
      if (normalize) {
        const migrated = normalize({ family,
          segments: legacyNumber('truss-segments-slider', 5, 50, 1),
          thickness: legacyNumber('truss-thickness-slider', 0.5, 5, 0.5) });
        sourceControls['truss-family-select'] = migrated.family;
        sourceControls['truss-segments-slider'] = String(migrated.segments);
        sourceControls['truss-thickness-slider'] = String(migrated.thickness);
      }
    }
    const controls = {};
    for (const id of Object.keys(manifest).sort()) {
      if (!Object.hasOwn(sourceControls, id)) continue;
      const tickerCount = id === 'ticker-width-ratio-slider' ? Number(sourceControls['ticker-ratio-slider']) : null;
      const hasTickerLimit = tickerCount !== null && typeof scope.getTickerWidthRatioMax === 'function';
      const spec = hasTickerLimit
        ? { ...manifest[id], max: scope.getTickerWidthRatioMax(sourceControls['ticker-ratio-slider']) }
        : manifest[id];
      const raw = sourceControls[id];
      if (spec.type === 'checkbox') {
        if (typeof raw !== 'boolean') throw new Error('This share link has an invalid toggle.');
        controls[id] = raw;
      } else if (spec.options) {
        if (typeof raw !== 'string' || !spec.options.includes(raw)) throw new Error('This share link has an unavailable option.');
        controls[id] = raw;
      } else if (spec.type === 'range' || spec.type === 'number') {
        let number = typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
        // Older snapshots stored a bottom width ratio (up to 10) in this field.
        // It now holds the bottom tick count; larger legacy values cap at the max.
        if (hasTickerLimit && Number.isFinite(number) && number > spec.max) {
          number = spec.max;
        }
        if (!Number.isFinite(number) || number < spec.min || number > spec.max) throw new Error('This share link has an out-of-range control.');
        if (spec.step && Math.abs((number - spec.min) / spec.step - Math.round((number - spec.min) / spec.step)) > 1e-6) throw new Error('This share link has an invalid control step.');
        controls[id] = String(number);
      } else {
        const limit = id === 'nucleotide-input' ? MAX_TEXT_LENGTH : Math.min(spec.maxLength || MAX_TEXT_LENGTH, MAX_TEXT_LENGTH);
        if (typeof raw !== 'string' || Array.from(raw).length > limit) throw new Error('Text in this share link is too long.');
        controls[id] = id === 'nucleotide-input' ? raw.toUpperCase().replace(/[^ATCGU]/g, '').slice(0, 50) : raw;
      }
    }
    if (controls['color-mode-select'] === 'lunar' && controls['style-select'] !== 'lunar') throw new Error('This share link uses a theme unavailable for this bar.');
    return { v: VERSION, name: safeText(value.name, MAX_NAME_LENGTH), controls, runtime: normalizeRuntime(value.runtime) };
  }

  function encodeState(value, manifest) {
    const state = normalizeState(value, manifest);
    const bytes = new TextEncoder().encode(JSON.stringify(state));
    const encoded = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (encoded.length + PREFIX.length > MAX_FRAGMENT_LENGTH) throw new Error('This configuration is too large for a share link. Shorten its text and try again.');
    return PREFIX + encoded;
  }

  // Wire format 2. Never reorder styles, fields or change these frozen defaults.
  // Each design includes only its own controls, never another style's drafts.
  const designs = [
    ["solid",{}],
    ["ruler",{"ruler-repeats-slider":"10","ruler-divisions-select":"10","ruler-thickness-slider":"1"}],
    ["ticker",{"ticker-slider":"34","ticker-ratio-slider":"2","ticker-width-ratio-slider":"3","ticker-motion-toggle":true,"ticker-reverse-toggle":false,"ticker-speed-slider":"0.4"}],
    ["binary",{"binary-input":"RPI"}],
    ["waveform",{"waveform-type-slider":"0","waveform-snap-toggle":false,"waveform-note-slider":"24","waveform-motion-toggle":true,"waveform-reverse-toggle":false,"waveform-speed-slider":"0.3"}],
    ["circles",{"circles-density-slider":"50","circles-size-variation-slider":"0","circles-fill-select":"stroke"}],
    ["numeric",{"numeric-source-select":"values","numeric-input":"3.14159265358979323846264338327950288419716939937510582097494459230781640628620899862803482534211706","numeric-formula-select":"pi","numeric-mode-select":"dotmatrix"}],
    ["morse",{"morse-input":"RPI"}],
    ["nucleotide",{"nucleotide-input":"GTACTTCCTGACGACCATTTTGTGATGCTCGTCACCACTCGCCGCGTC","nucleotide-preset":"0","nucleotide-variant":"separate"}],
    ["circles-gradient",{"circles-gradient-variant-slider":"1","circles-gradient-columns":"29","circles-gradient-rows":"3","circles-gradient-size":"100","circles-gradient-contrast":"100","circles-gradient-stagger":"100","circles-gradient-reverse":false}],
    ["grid",{"grid-variant-slider":"1"}],
    ["neural-network",{"neural-network-hidden-layers-slider":"3","neural-network-units-slider":"3","neural-network-input-slider":"65","neural-network-seed-slider":"1","neural-network-connectivity-select":"dense","neural-network-activation-select":"tanh"}],
    ["triangle-grid",{"triangle-grid-variant-slider":"2","triangle-grid-rows":"3","triangle-grid-density":"100","triangle-grid-stroke":"100","triangle-grid-stagger":"50","triangle-grid-motion-toggle":false,"triangle-grid-speed-slider":"0.25"}],
    ["triangles",{"triangles-direction-select":"down-right","triangles-count-slider":"14"}],
    ["fibonacci-sequence",{}],
    ["union",{}],
    ["wave-quantum",{"quantum-motion-toggle":true,"quantum-reverse-toggle":false,"quantum-speed-slider":"1","quantum-phase":"0","quantum-zoom":"1"}],
    ["well-modes",{"well-n1":"2","well-n2":"3","well-population":"0.5","well-motion-toggle":true,"well-reverse-toggle":false,"well-speed-slider":"1","well-phase":"0.15"}],
    ["rabi",{"rabi-detuning":"0.45","rabi-span":"4","rabi-motion-toggle":true,"rabi-reverse-toggle":false,"rabi-speed-slider":"1","rabi-phase":"0.12"}],
    ["runway",{}],
    ["lunar",{}],
    ["truss",{"truss-family-select":"warren","truss-segments-slider":"16","truss-thickness-slider":"1.25"}],
    ["graph",{"graph-source":"sine","graph-data":"0, 0.259, 0.5, 0.707, 0.866, 0.966, 1, 0.966, 0.866, 0.707, 0.5, 0.259, 0, -0.259, -0.5, -0.707, -0.866, -0.966, -1, -0.966, -0.866, -0.707, -0.5, -0.259, 0","graph-multi-toggle":false,"graph-data-2":"","graph-data-3":"","graph-data-4":"","graph-data-5":"","graph-variant":"line","graph-domain":"fit","graph-weight":"1.2"}]
  ];
  const maxCode = 8000;

  function designCode(snapshot) {
    const values = snapshot.controls;
    const index = designs.findIndex(([style]) => style === values['style-select']);
    if (index < 0 || !routes?.ROUTABLE_STYLE_VALUES.has(values['style-select'])) throw new Error('This style cannot be shared.');
    const defaults = designs[index][1];
    const { seed, phase, time } = normalizeRuntime(snapshot.runtime);
    const data = [values['color-mode-select'] === 'black' ? null : values['color-mode-select'],
      seed === 1 ? null : seed, phase || null, time || null];
    for (const [id, fallback] of Object.entries(defaults)) {
      const hiddenSeries = /^graph-data-[2-5]$/.test(id) && !values['graph-multi-toggle'];
      const inactiveNumeric = (id === 'numeric-input' && values['numeric-source-select'] === 'formula')
        || (id === 'numeric-formula-select' && values['numeric-source-select'] !== 'formula');
      data.push(hiddenSeries || inactiveNumeric || values[id] === fallback ? null : values[id]);
    }
    // A 16-bit presence mask removes runs of defaults, even for late fields.
    if (data.length > 16) throw new Error('This style needs a newer link format.');
    const mask = data.reduce((bits, v, i) => v == null ? bits : bits | (1 << i), 0);
    const bytes = mask ? new TextEncoder().encode(JSON.stringify(data.filter(v => v != null))) : [];
    const header = String.fromCharCode(index, mask >> 8, mask & 255);
    const code = '2.' + btoa(header + Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (code.length > maxCode) throw new Error('This link is too long. Shorten the data or export an image.');
    return code;
  }

  function expandDesign(bytes) {
    const [index, high, low] = bytes;
    if (bytes.length < 3 || !designs[index]) throw new Error('style');
    const [style, defaults] = designs[index];
    const ids = Object.keys(defaults);
    const mask = (high << 8) | low;
    if (mask >= 2 ** (ids.length + 4)) throw new Error('fields');
    const entries = bytes.length === 3 ? [] : JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(3)));
    if (!Array.isArray(entries) || entries.includes(null)) throw new Error('fields');
    let count = 0;
    const [color, seed, phase, time, ...fields] = Array.from({ length: ids.length + 4 },
      (_, i) => mask & (1 << i) ? entries[count++] : null);
    if (count !== entries.length) throw new Error('fields');
    const runtime = normalizeRuntime({ seed, phase, time });
    if ((seed !== null && runtime.seed !== seed) || (phase !== null && runtime.phase !== phase)
      || (time !== null && runtime.time !== time)) throw new Error('runtime');
    const controls = { 'style-select': style, 'color-mode-select': color ?? 'black', ...defaults };
    fields.forEach((value, i) => { if (value !== null) controls[ids[i]] = value; });
    return { v: VERSION, controls, runtime: { seed, phase, time } };
  }

  function decodeState(fragment, manifest) {
    if (!fragment.startsWith(PREFIX)) return null;
    if (fragment.length > MAX_FRAGMENT_LENGTH) throw new Error('This share link is too long.');
    try {
      const compact = fragment.startsWith(PREFIX + '2.');
      if (compact && fragment.length > PREFIX.length + maxCode) throw new Error('encoding');
      const encoded = fragment.slice(PREFIX.length + (compact ? 2 : 0));
      if (!encoded || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('encoding');
      const bytes = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
      const raw = compact ? expandDesign(bytes) : JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      return normalizeState(raw, manifest);
    } catch (error) {
      if (/share link|Text in/.test(error.message)) throw error;
      throw new Error('This share link is malformed. Use the controls to start again.');
    }
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6D2B79F5) >>> 0;
      let t = Math.imul(value ^ (value >>> 15), 1 | value);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Sharing lives in Export. Keep the old toolbar hook inert for cached route shells.
  function prepareTrigger() { return null; }

  function prepareNameContext(root = document, name = '') {
    let nameContext = root.querySelector('.share_document-context');
    if (!nameContext) {
      nameContext = document.createElement('span');
      nameContext.className = 'share_document-context';
      nameContext.hidden = true;
      const separator = document.createElement('span');
      separator.textContent = ' / ';
      separator.setAttribute('aria-hidden', 'true');
      const loadedName = document.createElement('span');
      loadedName.id = 'share-loaded-name';
      nameContext.append(separator, loadedName);
      const brandTitle = root.querySelector('.brand-title');
      brandTitle.append(nameContext);
    }
    const loadedName = nameContext.querySelector('#share-loaded-name');
    loadedName.textContent = name;
    nameContext.hidden = !name;
    const brandTitle = root.querySelector('.brand-title');
    brandTitle.classList.toggle('has-document-name', !!name);
    brandTitle.title = [name, brandTitle.dataset.actionTitle].filter(Boolean).join(' · ');
    return nameContext;
  }

  function initialize(bridge) {
    const fields = Array.from(document.querySelectorAll('#app-sidebar input[id], #app-sidebar select[id]'))
      .filter(field => !field.closest('[data-share-ui]'));
    const manifest = {};
    for (const field of fields) {
      // A fine step keeps share validation stable while a mode coarsens the slider.
      manifest[field.id] = {
        type: field.type,
        min: Number(field.min || 0), max: Number(field.max || 100), step: Number(field.dataset.fineStep || field.step || 1),
        maxLength: field.id === 'nucleotide-input' ? 50 : Number(field.dataset.maxCodePoints) || (field.maxLength > 0 ? field.maxLength : MAX_TEXT_LENGTH),
        ...(field.tagName === 'SELECT' ? { options: Array.from(field.options).filter(option => field.id !== 'style-select' || !option.disabled).map(option => option.value) } : {})
      };
    }
    const defaultControls = Object.fromEntries(fields.map(field => [field.id, field.type === 'checkbox'
      ? field.defaultChecked : field.tagName === 'SELECT' ? (Array.from(field.options).find(option => option.defaultSelected) || field.options[0]).value : field.defaultValue]));
    defaultControls['style-select'] = 'solid';
    let restoring = false;
    let name = '';
    // Legacy snapshots retain their document title.
    const brandTitle = document.querySelector('.brand-title');
    const nameContext = prepareNameContext();
    const loadedName = nameContext.querySelector('#share-loaded-name');
    const baseDocumentTitle = document.title;
    function updateNameContext() {
      loadedName.textContent = name;
      nameContext.hidden = !name;
      brandTitle.classList.toggle('has-document-name', !!name);
      brandTitle.title = [name, brandTitle.dataset.actionTitle].filter(Boolean).join(' · ');
      document.title = name ? `${name} · ${baseDocumentTitle}` : baseDocumentTitle;
    }
    const sanitize = value => bridge.sanitize ? bridge.sanitize(value) : value;
    const capture = () => ({ v: VERSION, name: sanitize(name), controls: Object.fromEntries(fields.map(field => [field.id,
      field.type === 'checkbox' ? field.checked : (field.type === 'text' ? sanitizeControlText(field, field.value, sanitize) : field.value)])), runtime: bridge.capture() });
    function buildLink() {
      const snapshot = capture();
      const url = new URL(location.href);
      url.pathname = scope.GeneratorRoutes.buildGeneratorPath(snapshot.controls['style-select'], location.pathname);
      url.search = '';
      url.hash = encodeState(snapshot, manifest);
      return url.href;
    }
    function apply(snapshot, options = {}) {
      restoring = true;
      try {
        const values = { ...defaultControls, ...snapshot.controls };
        const countRatio = document.getElementById('ticker-ratio-slider');
        const widthRatio = document.getElementById('ticker-width-ratio-slider');
        if (countRatio) countRatio.value = values[countRatio.id];
        scope.applyTickerWidthRatioBounds?.(countRatio, widthRatio);
        for (const field of fields) {
          if (field.type === 'checkbox') field.checked = values[field.id];
          else field.value = field.type === 'text' ? sanitizeControlText(field, values[field.id], sanitize) : values[field.id];
        }
        name = sanitize(snapshot.name);
        updateNameContext();
        bridge.restore(snapshot.runtime, options);
        for (const field of fields) {
          // The selected sequence and restored phase are already authoritative.
          // Replaying these UI actions would replace the sequence or reset phase.
          if (['style-select', 'color-mode-select', 'nucleotide-preset', 'quantum-motion-toggle', 'well-motion-toggle', 'rabi-motion-toggle'].includes(field.id)) continue;
          field.dispatchEvent(new Event(field.type === 'range' || field.type === 'text' ? 'input' : 'change', { bubbles: true }));
        }
        bridge.refresh();

      } finally { restoring = false; }
    }
    function load() {
      resetSharing();
      compact = location.hash.startsWith(PREFIX + '2.');
      invalidLink = tooLong = false;
      try {
        const snapshot = decodeState(location.hash, manifest);
        if (snapshot) apply(snapshot);
        else {
          restoring = true;
          for (const field of fields) {
            if (field.type === 'checkbox') field.checked = defaultControls[field.id];
            else field.value = defaultControls[field.id];
          }
          bridge.legacy();
          name = ''; updateNameContext();
          restoring = false;
        }
        scheduleDesign();
      } catch (error) {
        invalidLink = true;
        restoring = false;
        scope.Toast?.show(error.message, 'error');
      }
    }
    const embedded = scope.parent !== scope;
    let publish = null;
    let timer;
    let compact = false;
    let tooLong = false;
    let invalidLink = false;
    function sendDesign() {
      if (!publish || restoring || invalidLink) return;
      let code = null;
      try { code = designCode(capture()); } catch { /* Remove a stale code when the design no longer fits. */ }
      publish(code);
    }
    function scheduleDesign() {
      if (!publish || timer) return;
      timer = setTimeout(() => { timer = null; sendDesign(); }, 180);
    }
    function editorUrl(snapshot, code) {
      const url = new URL(location.href);
      url.pathname = scope.GeneratorRoutes.buildGeneratorPath(snapshot.controls['style-select'], location.pathname);
      url.search = '';
      url.hash = code ? PREFIX + code : '';
      return url.href;
    }
    function shareUrl() {
      const snapshot = capture();
      const code = designCode(snapshot);
      if (!publish) return editorUrl(snapshot, code);
      const url = new URL(scope.DesignHost.brandPage);
      url.searchParams.set('b', code);
      return url.href;
    }
    const actions = document.getElementById('design-actions');
    const manual = document.getElementById('design-manual');
    const status = document.getElementById('design-status');
    let request = 0;
    let credits = false;
    function resetSharing() {
      request++;
      if (!actions) return;
      manual.hidden = true;
      manual.value = '';
      status.textContent = '';
    }
    function syncSharing(inCredits = false) {
      credits = inCredits;
      if (!actions) return;
      actions.hidden = credits || (embedded && !publish);
      if (actions.hidden) return;
      const policy = document.permissionsPolicy || document.featurePolicy;
      document.getElementById('design-share').hidden = typeof navigator.share !== 'function'
        || (policy?.features?.().includes('web-share') !== false && policy?.allowsFeature?.('web-share') === false);
    }
    if (actions) {
      syncSharing();
      if (embedded && !bridge.sampling) {
        scope.DesignHost?.connect(send => {
          publish = send;
          syncSharing(credits);
          scheduleDesign();
        });
      }
      actions.addEventListener('click', async event => {
        const button = event.target.closest('button');
        if (!button || button.disabled || actions.hidden) return;
        resetSharing();
        const operation = request;
        let url;
        try {
          url = shareUrl();
          if (button.id === 'design-share') {
            await navigator.share({ title: 'RPI Bar Generator', url });
          } else {
            await navigator.clipboard.writeText(url);
            if (operation === request) scope.Toast?.show('Link copied.', 'success');
          }
        } catch (error) {
          if (operation !== request || (button.id === 'design-share' && error.name === 'AbortError')) return;
          if (!url) {
            status.textContent = error.message;
            return;
          }
          status.textContent = 'Copy the selected link manually.';
          manual.value = url;
          manual.hidden = false;
          manual.focus({ preventScroll: true });
          manual.select();
          manual.scrollIntoView({ block: 'nearest' });
        }
      });
    }
    const controller = {
      capture, manifest, buildLink, resetSharing, syncSharing, getName: () => name,
      restoreLocal(snapshot) {
        // The same validation and renderer bridge as historical snapshots,
        // without writing a share fragment or creating persistent storage.
        apply(normalizeState(snapshot, manifest), { local: true });
      },
      isRestoring: () => restoring,
      syncUrl() {
        if (restoring) return true;
        invalidLink = false;
        scheduleDesign();
        resetSharing();
        if (compact) {
          const snapshot = capture();
          let code;
          try {
            code = designCode(snapshot);
            tooLong = false;
          } catch (error) {
            if (!tooLong) scope.Toast?.show(error.message, 'error');
            tooLong = true;
          }
          // Clear stale links without replacing oversized drafts with query parameters.
          // Continue compact updates when the user shortens the input again.
          const href = editorUrl(snapshot, code);
          if (scope.URLState) scope.URLState.replace(href);
          else history.replaceState(history.state, '', href);
          return true;
        }
        if (!location.hash.startsWith(PREFIX)) return false;
        try {
          if (scope.URLState) scope.URLState.replace(buildLink());
          else history.replaceState(history.state, '', buildLink());
        } catch (error) { scope.Toast?.show(error.message, 'error'); }
        return true;
      }
    };
    scope.barShareController = controller;
    document.getElementById('app-sidebar').addEventListener('input', () => controller.syncUrl());
    document.getElementById('app-sidebar').addEventListener('change', () => controller.syncUrl());
    window.addEventListener('popstate', load);
    window.addEventListener('hashchange', load);
    if (location.hash.startsWith(PREFIX)) load();
    updateNameContext();
    return controller;
  }

  const api = { designCode, sanitizeControlText, VERSION, MAX_FRAGMENT_LENGTH, MAX_NAME_LENGTH, MAX_TEXT_LENGTH, normalizeState, normalizeRuntime, encodeState, decodeState, seededRandom, prepareTrigger, prepareNameContext, initialize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  scope.BarShareState = api;
})(typeof window !== 'undefined' ? window : globalThis);
