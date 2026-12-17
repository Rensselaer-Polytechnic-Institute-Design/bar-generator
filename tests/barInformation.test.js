const { descriptions, sync } = require('../js/utils/barInformation');

test('the card can prepare a detached routed shell before insertion', () => {
  const elements = {
    '#style-select': { value: 'wave-quantum' }, '#bar-information': {},
    '#bar-information-title': { textContent: 'Solid' }, '#bar-information-description': { textContent: '' }
  };
  sync({ querySelector: selector => elements[selector] });
  expect(elements['#bar-information-title'].textContent).toBe('Ring Wavefunction');
  expect(elements['#bar-information-description'].textContent).toBe(descriptions['wave-quantum'].text);
});


function descriptionNode() {
  return {
    ownerDocument: { createElement: tagName => ({ tagName }) },
    replaceChildren: jest.fn(function (...children) {
      this.textContent = children.map(child => child.textContent ?? child).join('');
    })
  };
}

test('Artemis credits are inline, safe and stable across repeated syncs', () => {
  const paragraph = descriptionNode();
  const elements = {
    '#style-select': { value: 'lunar' }, '#bar-information': {},
    '#bar-information-title': {}, '#bar-information-description': paragraph
  };
  const root = { querySelector: selector => elements[selector] };
  sync(root);
  sync(root);
  expect(paragraph.replaceChildren).toHaveBeenCalledTimes(1);
  expect(paragraph.textContent).toBe(descriptions.lunar.text);
  const links = paragraph.replaceChildren.mock.calls[0].filter(node => node.tagName === 'a');
  const engineers = 'https://news.rpi.edu/2026/03/31/meet-rpi-engineers-guiding-artemis-ii-moon-and-back';
  expect(links.map(link => [link.textContent, link.href])).toEqual([
    ['Reid Wiseman ’97', 'https://news.rpi.edu/2026/04/13/engineers-who-reached-moon-how-rpi-became-launchpad-stars'],
    ['Paul McKee ’17, ’18G, ’23G', engineers],
    ['Maeve Marshall ’23, ’24G', engineers],
    ['BOROMIR', 'https://github.com/the-astronot/boromir/blob/main/README.md']
  ]);
  for (const link of links) {
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(paragraph.textContent.split(link.textContent)).toHaveLength(2);
  }
  elements['#style-select'].value = 'solid';
  sync(root);
  expect(paragraph.textContent).toBe(descriptions.solid.text);
});

test.each([false, true])('style changes preserve the native About disclosure state (%s)', open => {
  const elements = {
    '#style-select': { value: 'solid' }, '#bar-information': { open },
    '#bar-information-title': {},
    '#bar-information-description': descriptionNode()
  };
  const root = { querySelector: selector => elements[selector] };
  for (const style of [...Object.keys(descriptions), 'unknown', 'music', 'lunar', 'solid']) {
    elements['#style-select'].value = style;
    sync(root);
    expect(elements['#bar-information'].open).toBe(open);
    expect(elements['#bar-information-title'].textContent).toBe((descriptions[style] || descriptions.solid).title);
    expect(elements['#bar-information-description'].textContent).toBe((descriptions[style] || descriptions.solid).text);
  }
  expect(elements['#bar-information-description'].replaceChildren).toHaveBeenCalledWith(
    'Inspired by the painted markings on an airport runway, this bar brings a piece of the airfield into the ',
    { tagName: 'a', href: 'https://fly.union.rpi.edu/', textContent: 'RPI Flying Club' },
    ' identity.'
  );
});


test('new style starts its explanation at the top without resetting ordinary synchronization', () => {
  const elements = {
    '#style-select': { value: 'lunar' }, '#bar-information': { open: true },
    '#bar-information-title': {}, '#bar-information-description': descriptionNode(),
    '#bar-information-content': { dataset: { style: 'lunar' }, scrollTop: 50 }
  };
  const root = { querySelector: selector => elements[selector] };
  sync(root);
  expect(elements['#bar-information-content'].scrollTop).toBe(50);
  elements['#style-select'].value = 'wave-quantum';
  sync(root);
  expect(elements['#bar-information-content'].scrollTop).toBe(0);
  expect(elements['#bar-information'].open).toBe(true);
});

test('every selectable style has an explanation and disabled prototypes stay excluded', () => {
  const fs = require('node:fs');
  const html = fs.readFileSync(require.resolve('../generator/index.html'), 'utf8');
  const select = html.match(/<select id="style-select"[\s\S]*?<\/select>/)[0];
  const selectable = Array.from(select.matchAll(/<option\b([^>]*)>/g))
    .filter(([, attrs]) => !/\bdisabled\b/.test(attrs))
    .map(([, attrs]) => attrs.match(/value="([^"]+)"/)[1]);
  expect(Object.keys(descriptions).sort()).toEqual(selectable.sort());
  for (const { title, text } of Object.values(descriptions)) {
    expect(title.trim()).not.toBe('');
    expect(text.trim()).not.toBe('');
  }
});

test('concise explanations retain scientific and approval qualifications', () => {
  const essentialMeaning = {
    binary: [/UTF-8/, /most-significant bit first/, /Rejected text/],
    morse: [/International Morse/, /relative timing/, /unsupported characters/, /Rejected text/],
    nucleotide: [/30–50 bases/, /not standard molecular symbols/, /not complete genes/],
    numeric: [/approximation/, /dots per column/, /decimal point/],
    'neural-network': [/untrained/, /weighted sums/, /negative weights/],
    'wave-quantum': [/normalized/, /ideal periodic ring/, /−4, 3 and 7/, /0°, 60° and 120°/, /scrolling coordinate/, /4.28 seconds at 1×/, /not particle paths, probability density or measured data/],
    runway: [/painted markings on an airport runway/, /RPI Flying Club identity/],
    lunar: [/April 10, 2026/, /8:07 p.m. EDT/, /BOROMIR/, /Maeve Marshall/]
  };
  for (const [style, qualifications] of Object.entries(essentialMeaning)) {
    for (const qualification of qualifications) expect(descriptions[style].text).toMatch(qualification);
  }
});
