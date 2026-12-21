# Bar information cards

## December 21, 2026 Fibonacci, Runway and Triangle Grid

At the owner's request:

- **Fibonacci Sequence** drops its last sentence, "This arrangement illustrates
  the sequence, not a measurement from nature." The card now states only the
  segment widths. The drawing still illustrates the sequence and makes no
  claim about measurements from nature.
- **Runway** adds "This design won the student bar design competition during
  the brand launch." This is the owner's statement in the project thread on
  December 21, 2026. No separate published source was checked.
- **Triangle Grid** joins Under Construction. It leaves the editor, Home and
  the style switcher, and old links and saved designs open Solid, like the
  other archived styles. Its model, controls, About text and compact share
  index stay in source so it can return.

## December 21, 2026 Ticker as a two-row ratio

Research for the owner: Ticker began as a count ratio between two rows. Its
controls were "Count Ratio" (N:1 top to bottom ticks) and "Width Ratio" (issue
#217, PR #236), and until November 4 it played polyrhythmic audio (bar science
notes). PR #237 renamed the controls Top Ticks and Bottom Span, and the About
text followed the mechanics instead of the ratio.

At the owner's request, the bottom control is now **Bottom Ticks**: the number
of evenly spaced bottom ticks per repeat, so the two rows read as a ratio such
as 2 against 3. New About text, worded by the owner:

"Ticker compares two rows of repeating units that count at different rates.
Like a polyrhythm, both rows have a number of repeating units, but are
displayed at scale together."

Later the same day, the owner renamed the visible slider labels to **Top Ticks
per Repeat** and **Bottom Ticks per Repeat** (shown in capitals in the control
panel). URL fields and element IDs are unchanged.

## December 21, 2026 Ring Wavefunction simplified

At the owner's request, the Ring Wavefunction card drops the guitar-string
analogy and the closing line "It pictures the math, not a real particle's path
or measured data." New text (42 words):

"Quantum physics says tiny particles also behave like waves. Picture one
particle traveling around a ring, where only certain waves fit. This bar
combines three of those waves. The ribbons show the combined wave from three
angles as it shifts and loops."

The removed caveat still holds and remains documented in
[quantum_model.md](quantum_model.md): the ribbons are phase projections of one
analytic wavefunction, not particle paths, probability density or measured data.
"Shifts and loops" keeps the required disclosure that the view moves. The model
and drawing are unchanged.

## December 17, 2026 Circles plain-language rewrite

The owner found the Circles About text hard to follow. The card now says what
the viewer sees and how it is made in everyday words: circles spaced apart,
larger ones placed first at the most open of several random spots, smaller ones
filling leftover gaps, and what Density and Variation change. It keeps the
qualification that the pattern shows a placement process, not data. The earlier
"best-candidate", "πr²" and "not optimal" wording is dropped from the card; the
non-optimal caveat stays in [bar science notes](bar_science_notes.md).
The copy says "spaced apart", not "never touch": a December 17 browser check
found the smallest rendered circles can overlap by up to about 0.17 px after
bounds fitting (12 Density/Variation settings, 5,569 circles).
Sources inspected: `calculatePhaseParameters`, `executePackingPhase`,
`calculatePlacementScore`, `executeGapFillingPhase` and `hasCollisionFast`
(spacing multiplier 2.0) in `js/main.js`. The algorithm is unchanged.

### Best-candidate and retina references, same day

On request, the card now names the algorithm and its link to vision science:
"Circles are placed largest first, each at whichever of several random spots
has the most open space; smaller ones fill the gaps. This adapts Mitchell's 1991
best-candidate sampling. Its even but irregular spread resembles the cone cells
outside the center of a monkey retina, which Yellott found turn fine detail into
faint noise instead of false ripples." (57 words.)

- Mitchell, D. P. (1991). [Spectrally optimal sampling for distribution ray
  tracing](https://history.siggraph.org/?p=120583). *Computer Graphics* 25(4),
  SIGGRAPH '91. Section 4 adds each sample by generating several random
  candidates and keeping the one farthest from its nearest existing point, and
  cites Yellott for the same arrangement in monkey photoreceptors.
- Yellott, J. I. Jr. (1983). Spectral consequences of photoreceptor sampling in
  the rhesus retina. *Science* 221(4608), 382-385,
  [doi:10.1126/science.6867716](https://doi.org/10.1126/science.6867716). Extrafoveal
  cones scatter detail above their Nyquist limit into broadband noise rather
  than moiré.

"Adapts" is deliberate: the app uses a fixed candidate count per phase
(25-45, not Mitchell's growing count), scores candidates by weighted nearest
gap, edge distance and local density rather than nearest distance alone, places
circles of varying radii in large-to-small phases and adds a gap-filling pass.
"Resembles" is deliberate: the bar is not a model of a retina and no spectrum
is measured. The Density/Variation sentence and "not data" line were dropped
for length; the controls stay labeled in the sidebar.

### Owner rewrite and "Circles - Blue Noise" name, same day

The owner supplied a rewrite and renamed the style "Circles - Blue Noise" in
the style menu, Home marquee and About title. The route, `circles` value, URL
parameters and saved links are unchanged. Editorial fixes to the owner's
draft: the opening phrase now modifies "the generator" (not "circles"),
"largest first" and "whichever of several random spots" are restored so the
placement and gap-filling steps stay accurate, "effects" became the specific
effect Yellott reported, and "primate" keeps the claim within the rhesus
evidence. Final text (56 words):

"Adapting Mitchell's 1991 best-candidate sampling, the generator places each
circle, largest first, at whichever of several random spots has the most open
space; smaller ones fill the gaps. The even but irregular spread resembles the
cone cells outside the center of a primate retina, whose spacing turns fine
detail into faint noise instead of false patterns."

"Blue noise" names the spectral character of such even-but-irregular point
sets (energy concentrated at high frequencies). Mitchell's paper describes the
same goal as Poisson-disk-like, high-frequency sampling; the app's variant is
not spectrally measured.

### Names "Blue Noise" and "Halftone Gradient", same day

At the owner's request, Circles is now titled "Blue Noise" (replacing the
interim "Circles - Blue Noise") and Circles Gradient is titled "Halftone
Gradient" in the style menu, Home marquee link names, About titles and the
Halftone Gradient control labels. Routes (`circles`, `circles-gradient`), URL
parameters, element IDs, saved links and supplied asset filenames are
unchanged. The owner also removed Halftone Gradient's closing sentence, "This
pattern illustrates the idea without simulating heat flow." The remaining text
still makes no thermal claim beyond the cited NuVision context ("inspired by",
"helps reduce"); the tool has no thermal model or material parameters.

### Ruler printing note, same day

At the owner's request, Ruler adds a closing sentence: "Consider physical scale
representation when printing." It reminds people that the dimensionless scale
gains a physical length only once printed at a chosen size; the generator still
makes no physical-measurement claim.

### Ring Wavefunction, big-picture version, same day

The owner found the high school version still too detailed. The card now gives
the big picture (58 words):

"Quantum physics says tiny particles also behave like waves. Picture one
particle traveling around a ring: only certain waves fit, like notes on a
guitar string. This bar combines three of them. The ribbons show that combined
wave from three angles as it shifts and loops. It pictures the math, not a real
particle's path or measured data."

Mapping: "only certain waves fit" is the periodic boundary allowing integer
modes (the guitar-string analogy is illustrative; a ring's modes travel rather
than stand); "combines three" is modes −4, 3 and 7; "three angles" are the 0°,
60° and 120° phase projections; "shifts and loops" covers time evolution and the
scrolling, looping display required by quantum_model.md. Mode numbers, the
direction split and the other technical caveats now live only in
quantum_model.md. This supersedes the high school version below.

### Neural Network to Under Construction; Nucleotide trim, same day

At the owner's request, Neural Network moves from Dynamic to Under Construction
in the style menu. It stays routable and selectable at
`/generator/neural-network/`, but the Home launcher excludes Under Construction
styles, so it no longer appears there. Its About text is unchanged.

Nucleotide drops "not standard molecular symbols" at the owner's request:
"Shapes represent A–T/U and C–G pairing." The test that required that phrase now
checks only the remaining qualifications (30–50 bases, not complete genes).

### Ring Wavefunction for a high school reader, same day

At the owner's request, the card is rewritten for a high school student:

"Picture one quantum particle moving freely around a perfect ring. Quantum
physics treats it as a wave, and only whole numbers of waves fit around a ring.
This bar mixes three: 3 and 7 waves going one way, 4 going the other. The three
ribbons are three views of one wave, not the particle's path or measured data.
The view scrolls so it loops." (64 words; longer than the 58-word guide because
it keeps the required scrolling-view disclosure from quantum_model.md.)

Mapping to the model in [quantum_model.md](quantum_model.md): "moving freely"
is the free particle (no potential); "whole numbers of waves fit" is the
periodic boundary that allows only integer modes; "3 and 7 ... one way, 4 ...
the other" are modes 3, 7 and −4 with equal weights; "three views of one wave"
are the 0°, 60° and 120° phase projections of one complex amplitude; "the view
scrolls so it loops" is the scrolling coordinate chart. Dropped for readability:
"normalized", the projection angles, the 4.28 s cycle, "phase-convention-
dependent", "not probability density" and the ribbon-thickness note. The model
and drawing are unchanged; those details remain in quantum_model.md. The unit
test now checks the plain-language qualifications instead.

## December 17, 2026 Artemis II credits

One paragraph now links the three RPI graduates and the source of the lunar
imagery in every color pair, including Mission Control. This replaces the nested
disclosure and repeated image credit. The links retain their original destinations.

[NASA’s splashdown record](https://www.nasa.gov/gallery/artemis-ii-splashdown-and-recovery/)
confirms the date, time and crew. RPI describes
[Reid Wiseman’s command of Artemis II](https://news.rpi.edu/2026/04/13/engineers-who-reached-moon-how-rpi-became-launchpad-stars)
and [Paul McKee’s optical navigation work and Maeve Marshall’s support for the docking camera](https://news.rpi.edu/2026/03/31/meet-rpi-engineers-guiding-artemis-ii-moon-and-back).
The [BOROMIR project](https://github.com/the-astronot/boromir/blob/main/README.md)
documents the open-source lunar renderer Marshall developed for her graduate
work at RPI. The image credit is separate from the camera’s mission role.

## November 18, 2026 related issue batch

Issues #212, #213, #216, #219, #222, #223 and #226 revise the About copy
for Circles, Circles Gradient, Numeric, Grid, Triangles, Union and Artemis II.
The final owner direction for #215 retires Gradient entirely, alongside Lines
and Point Connect from #220/#221. All three leave Home, selection and About. Legacy entry routes and snapshots recover to Solid.

Numeric uses the owner's requested Dot Matrix explanation; Height Encoding's
existing control and behavior remain. Grid and Triangles omit their requested
closing disclaimers. Union uses the owner's supplied organizational attribution,
“The official bar of the Rensselaer Union.” This supersedes the older motif-only
copy below without creating a new lockup or asserting institutional approval of
the generator. Artemis credits BOROMIR and Maeve Marshall in its primary About
text in every theme, retaining the existing links and Mission Control credit.

Sources inspected November 18, 2026:

- Circles: `calculatePhaseParameters`, `executePackingPhase`,
  `calculatePlacementScore` and `executeGapFillingPhase` in `js/main.js`;
  bounded output caveats remain in [bar science notes](bar_science_notes.md).
  The existing Collins/Stephenson comment is not used to invent a named theorem.
- Circles Gradient: [NuVision Auto Glass' frit explanation](https://www.nuvisionautoglass.com/guide/what-are-the-black-dots-on-my-windshield/)
  supports ceramic dot transitions and manufacturing distortion context. Copy
  omits the proposed guarantee against cracking in extreme weather; this tool
  has no thermal model or material parameters.
- Gradient is retired under the owner's final instruction. Previous exposure-
  step interpretations remain in Git history and are no longer About copy or
  generator behavior. Original source/reference records remain historical.
- Artemis: [NASA splashdown](https://www.nasa.gov/gallery/artemis-ii-splashdown-and-recovery/),
  [RPI alumni context](https://news.rpi.edu/2026/03/31/meet-rpi-engineers-guiding-artemis-ii-moon-and-back)
  and [BOROMIR's own README](https://github.com/the-astronot/boromir/blob/main/README.md),
  alongside the owner's attribution in #226. No artwork or license is added.

These changes preserve existing disclosure semantics, textContent insertion,
fonts, palette, source links and profanity protections. Existing institutional
approval and asset-permission questions remain open; see the scoped owner
interpretation in [the conflict register](brand_conflicts.md).

## November 11 concise-copy update

The current inventory has 22 selectable styles. Copy now ranges from 14 to 58
words per card, with scientific explanations deliberately longer than simple
geometric motifs. This supersedes the original two-sentence/40-word target below.
See [the app-wide audit](ui_copy_audit.md) for source verification and retained
meaning. Titles, disclosure behavior, source links and artwork remain unchanged.

## Original implementation record

October 28, 2026. One shared sidebar card sits immediately above Report a Problem (Report Anomaly in Mission Control), covering all 21 available bar styles. Each description has two sentences and approximately 40 words. Disabled Music, Data Graph and Truss entries remain unavailable and do not gain cards for unimplemented behavior.

## Copy and sources

The copy follows the curious, humble, specific and approachable institutional voice in the October 27 source record in [RPI brand guidelines](rpi_brand_guidelines.md). The explanations identify the actual system and invite comparison without inventing a scientific interpretation or origin story for decorative geometry.

- Encoding, measurement-inspired and geometric styles: [bar science notes](bar_science_notes.md), `js/utils/barPattern.js`, and the current controls in `generator/index.html` and `js/main.js`. Union describes its five repeated modules and arches without claiming a Student Union affiliation. Runway describes the supplied artwork as inspired by painted runway markings and links to the [RPI Flying Club](https://fly.union.rpi.edu/). The fixed motif is not a navigation aid or evidence of an approved organizational lockup.
- Neural Network: [explicit untrained feedforward model](neural_network_model.md), grounded in Stanford CS231n and Glorot/Bengio. Its two-sentence card describes actual weighted sums, activation, negative weights and input recomputation without a learning claim.
- Quantum: [implemented model](quantum_model.md), including equal-weight modes −4, 3 and 7, periodic ring, projection convention and amplitude interpretation. [David Tong's Cambridge particle-on-a-circle derivation](https://www.damtp.cam.ac.uk/user/tong/qm/qmhtml/S2.html#S2.SS1.SSS1), checked October 28, supports the periodic-mode construction; the chosen modes remain the app's design choice.
- Artemis II: [NASA splashdown and recovery record](https://www.nasa.gov/gallery/artemis-ii-splashdown-and-recovery/), checked October 28, supports April 10, 2026, 8:07 p.m. EDT. The supplied artwork is described as illustration, never telemetry. The card preserves the existing Maeve Marshall thesis imagery / [BOROMIR source](https://github.com/the-astronot/boromir/blob/main/README.md) credit whenever Mission Control is active, replacing the former standalone credit card.

Asset permissions, proposed organizational lockups, gradients and formal RPI approval retain the existing unresolved status recorded in the brand and asset licensing references. This copy change does not establish new permission or approval.

## November 10 compact disclosure

The original card presentation below is superseded by a native, initially closed
**About [current style]** disclosure. The existing copy inventory and source
records remain authoritative. It lives in a pinned footer outside the controls
scroller, above the report and three-dot actions, with one full-width separator.
Its bounded reading region supports keyboard scrolling and preserves open state
on style changes. See [sidebar footer QA](sidebar_footer_qa.md) for current checks
and browser validation limits; historical rendering results below are not
validation of this new layout.

## Implementation

`js/utils/barInformation.js` contains the complete inventory and updates text safely with `textContent`. Its sync function runs after initial state preparation and in the existing style-change synchronization path, covering user selections and restored style state. Integration also loads the utility before routed chrome is inserted and prepares its detached shell, so selected-style copy is present before the renderer initializes. `main.js` retains its existing p5 global-state structure; the new copy remains in a separate utility following the project's browser/CommonJS compatibility convention.

The card uses semantic `aside`/`h2`/`p` markup, existing surface/text/border tokens and rem sizing. There is no card animation or live region. The Mission Control source link remains keyboard reachable with a visible focus outline. Canvas, renderer, export coordinates, motion state and profanity filtering are unchanged.

## Validation

- 305 existing unit tests pass in 30 suites.
- `scripts/barInformationSmoke.js` checks all 21 selectable styles, placement above the report button, four themes, 320/390/768px layouts, direct Quantum routing, both reduced-motion settings and credit keyboard focus. Passed in local Chromium and WebKit. Screenshots are in `/tmp/rpi-bar-information-chromium` and `/tmp/rpi-bar-information-webkit`; desktop and 320px Mission Control images were visually inspected.
- Browser checks fulfill the actual local static files through Playwright because temporary Python HTTP-server runs encountered connection resets during bootstrap. Chromium logs an audio-worklet initialization warning in that fixture; audio playback is outside this copy/layout check. No renderer or motion module is mocked.
- Mac Playwright engines do not establish physical Windows/Android, Safari-app, manual screen-reader or formal brand validation.

### Integrated HTTP verification

After combining the Quantum and motion-preference repairs, the card smoke passed
again in Chromium and WebKit over a real HTTP server, without static-file
fulfillment. The fixture now defaults to actual HTTP. A delayed-main probe found
that the routed card initially showed an empty Solid description; the bootstrap
now prepares the selected-style text before inserting chrome. A regression
checks Quantum copy before the canvas exists. See `scripts/routedStartupSmoke.js`.

Numeric's card now names decimal entry and formula selection as separate sources and explains that signs are not encoded. Formula approximations, sources, limits and historical migration are documented in [Numeric modes](numeric_modes.md). The remaining 20 cards are unchanged.

## Truss — November 11, 2026

The live Under Construction card describes four bracing rules, meaningful panel/
depth/stroke controls and the explicit absence of structural analysis. Its sources,
implementation and limits are recorded in [Truss model](truss_model.md).


## November 11 working quantum studies

Well Modes and Rabi now have separate explanatory cards. Each explicitly states
its idealization and the visual/physical distinction: mirrored density is not a
second dimension; a sliding pulse-duration scan is not a particle path. Cards
identify Under Construction status and do not imply RPI experimental results or
brand-library approval. Model sources and limits: [quantum studies](quantum_studies.md).

## December 16 Music availability

The Music card and composer are retained in the code but unavailable in the
editor, including Under Construction. The card explains semitone lanes,
onset/duration, rests, equal temperament and silent static exports. Sources and
validation limits are recorded in [music_bar.md](music_bar.md).
