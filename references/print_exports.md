# Printing from the Export menu

December 21, 2026. Requested by the project owner for stickers at admissions
events, printed from a laptop to a Canon SELPHY CP1500.

## Behavior

Export → Print offers three sheets and opens the browser's print dialog.

| Choice | Page | Canon stock | Bar + RPI width |
| --- | --- | --- | --- |
| Card sticker (default) | 86 × 54 mm | KC-18IF full-page label | about 63 mm |
| Square sticker | 54 × 54 mm | KC-18IS square label | 38 mm |
| Postcard | 148 × 100 mm | KP-36IP, KP-108IN, RP-108 | 132 mm |

Sizes come from Canon's [CP1500 specifications](https://cam.start.canon/en/P001/manual/html/UG-07_Reference_0070.html),
after the perforated ends are removed. Card stock needs the card cassette,
[PCC-CP400](https://cam.start.canon/en/P001/manual/html/UG-00_Before_0040.html).
The 8-label sheet (KC-18IL, 22 × 17.3 mm) is left out. After 0.25 in of clear
space on each side, under 10 mm remains, below the 0.75 in minimum logo width.

- The artwork is the same vector capture used by Download SVG, scaled uniformly
  and centred. Motion prints at its resting phase. Pattern coordinates and the
  official geometry do not change. Bar + RPI and Bar only both work.
- Margins are 8 mm: the 0.25 in (6.35 mm) brand clear space plus an allowance
  for the enlargement and trimming of borderless printing. The allowance is an
  estimate until it is measured on the printer.
- The color pair's background always fills the paper, whatever Background says.
  White ink on a transparent page would disappear on white stock, and other
  inks on bare paper would not be a documented color pair.
- Print appears only in event mode, described below.
- Mission Control stays preview only.

`js/utils/logoPrint.js` builds one page in a hidden frame, so the editor's own
layout never reflows for print. The browser does not report whether a sheet was
printed, so the status says only that the dialog opened.

## Event mode

The owner asked to keep Print out of the Brand Hub and the everyday public site.
Staff open `/event/`, which turns on event mode and continues to the launcher.
The mode is a `sessionStorage` flag, so it follows style changes in that tab and
ends when the tab closes. An Event mode label with an Exit button shows while it
is on. Links copied from Export are normal links and open without Print.

- `js/utils/eventMode.js` owns the flag. Tools for events check
  `eventMode.isActive()`; there is one codebase and no event branch.
- The mode never activates in an embedded page, including an embedded `/event/`.
  The Brand Hub block's sandbox also omits `allow-modals`, and browsers ignore
  `print()` without it. No block change is needed.
- The address is unlisted (`noindex`), not private. Anyone who has it can use it.

## Limits

Browsers print RGB. The printer's colors are not matched to CMYK or PMS values.
Chromium rounds its page to printer units and can leave one or two 300 dpi dots
unpainted at the right or bottom edge. Borderless trimming should cover them.
Detailed bars need review at sticker size; the bar is about 2.7 mm tall on the
square sticker.

## Checks

Chromium 1440 × 900: the real Print button, run through the browser's silent
Save as PDF destination, produced one page per sheet at the expected size with
page backgrounds switched off. The owner tried Print and
reported on December 21 that it looks good, without naming the sheet, paper or
dialog settings. Event mode was added afterwards and awaits their test. Not yet
tested by us: macOS or Windows print dialogs, Safari, Firefox and phones.

Event mode in Chromium: absent on the normal site, on after `/event/`, kept
across styles, absent from a copied link in a new session, absent when embedded,
and cleared by Exit from the keyboard.
