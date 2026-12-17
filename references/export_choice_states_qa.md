# Export choice-state consistency

## December 17, 2026

The dock commits a single switch to or from Export. To check by hand, open
each of Bar style, Color pair and Adjust, tap Export once, then tap the
original tool. Check that the selected row stays visible. With Black on
Gold, Background offers Transparent and Gold. JPG identifies Gold as its
requirement. Choose Gold to enable it. In Mission Control the dashed Export
button explains how to switch color pairs while the current panel stays open.

In Chromium and WebKit, editorDockSmoke.js checks state during pointerdown
and after click, slide direction, rapid changes, focus return, disabled
actions and recovery at 390 × 844, 844 × 390 and 320 × 568 with reduced
motion at the smallest size. The export choice checks also exercise both
control sizes at 320, 390 and 1440 pixels wide. Grid SVG downloads on Gold
and Silver matched the captured SVG source in both engines. Physical-device
acceptance is pending.

## December 16, 2026

Compact Export keeps its heading separate from a single scroll area. The
composition cards retain their diagrams. Background and size use grouped
segments with a bold selected label and a contrasting surface. Keyboard
focus draws inside the segment to avoid clipping. Larger controls and
native radio keyboard behavior remain available. The menu height stays
stable across changes to the chosen format, background and progress state.
In Chromium and WebKit at 320, 390 and 1440 pixels wide, checked both
editor sizes for stable label positions, keyboard navigation, focus after
arrow keys, disabled states and cancellation. On macOS, Option-Tab includes
native controls in WebKit. Preview-frame checks covered all six available
sizes. Physical devices and screen readers remain unverified.

The earlier notes describe the previous layout.

## November 11, 2026

Scope: export composition cards, image-size choices and adjacent
export action surfaces. The separate three-dot menu/dialog work in #184 is not
included.

## Evidence and change

The current public Waveform export menu was inspected in the cloud browser.
Composition used native radio rendering and an extra inset selected border;
image size used a custom radio with a single selected border. Hover and focus
colors differed, and both selected labels remained medium weight. Native Tab,
arrow-key selection, composition/size dimension updates and Escape-to-trigger
focus worked in that baseline.

Both groups now use one shared export choice class. They share a 1px border,
control radius, neutral hover surface, native radio semantics with one drawn
radio glyph, and the existing menu selected background/text tokens. Selection
uses the app's existing red/white menu fill and bold primary label. The decorative
schematic inherits the selected ink; official paths and exported artwork do not
change. Hidden, aria-hidden bold copies reserve each label's layout footprint,
so font weight can change without moving nearby text or wrapping the card anew.

Every choice/action uses the same outside 2px keyboard ring; it remains distinct
from the selected fill. Action icons and text share pressed colors. Disabled
controls do not acquire enabled hover/pressed states. Forced colors restores
native radio rendering and system selection/focus colors. No new animation,
font, palette, renderer, export dimensions or behavior is introduced.

Shell, route first-paint stylesheets, bootstrap/fallback and Home prefetch cache
versions advance together. Larger-controls sizing remains in its existing
stylesheet. #184's three-dot menu changes are neither copied nor merged here.

## Verification and limits

- Automated source/regression checks cover four native radio choices, accessible
  label copies, shared states, dimension-stable selected CSS, disabled guards,
  forced-color fallback, and selected text/radio contrast (over 4.5:1).
- Existing export snapshot, clipboard, GIF, busy/cancel and keyboard-dismissal
  unit tests remain applicable and unchanged.
- `scripts/exportChoiceStatesSmoke.js` supplies optional rendered checks for
  desktop/390px/320px, light/dark/Mission Control, both editor sizes, label/box
  stability, keyboard selection, focus, busy recovery, reopen and forced colors.
- The modified candidate could not be opened in the available browser environment.
  The optional rendered test has not been run. Candidate screenshots, native
  screen-reader output, touch, browser high-contrast rendering and aesthetic
  acceptance remain unverified. Baseline inspection is not candidate validation.
- The complete local suite passes 1,130 tests in 96 suites. All 81 inline scripts
  and the changed bootstrap/optional smoke script parse; whitespace checks pass.
  Exact-head CI results are recorded in the pull request. Passing
  software checks do not imply formal RPI approval.
