# SplitBeat v2 Visual Redesign Spec

Status: approved art direction, ready to implement.
Scope: complete visual reskin. Game mechanics, timing values, scoring, and DOM
game logic are FROZEN. This spec changes layout, CSS, copy strings, three.js
scene dressing, and synth tone character only.
Audience: implementing engineer. Every value is concrete; do not invent values.

---

## 0. Product frame: The Meatbag Multiband

SplitBeat v2 presents itself as a salvaged multiband receiver that only picks
up three channels, and every channel turns out to be the same divided-attention
duel wearing a different world. The theme picker is styled as a channel dial:
CH 01 HOT PRESS, CH 02 NIGHT SIGNAL, CH 03 PRIMETIME.

- Default theme: `hot-press` (CH 01). A daylight letterpress rhythm game is
  the boldest, most memorable statement this product can make; nobody expects
  a rhythm highway made of paper and ink.
- Theme is a single `data-theme` attribute on `<html>`
  (`data-theme="hot-press" | "night-signal" | "primetime"`). All CSS tokens in
  section 1.4 get theme values from sections 2 to 4. Persist choice in
  `localStorage["splitbeat.theme"]`.
- Meta copy shown once in Settings, above the channel dial (shared across
  themes): "One receiver. Three channels. Same signal underneath."

---

## 1. Shared foundation

### 1.1 Brand direction

SplitBeat v2 drops the "app in a floating card" prototype look. The game IS
the screen. Brand attitude: a precision instrument with a sense of humor.
Every theme keeps three invariants so the product reads as one thing:

1. The SPLIT: a hard vertical seam between the two zones, always visible,
   always celebrated (each theme decorates it differently, but it is always a
   literal drawn line, never just whitespace).
2. The Focus Spine: the shared health bar is a full-width strip at the very
   top edge of the viewport, above everything, readable in peripheral vision
   from either zone. It is the single most important UI element.
3. The brand glyph: a 2x2 grid of four squares (one per lane color), 20x20px
   at 3px gap, used as favicon, menu mark, and loading mark. Colors come from
   `--lane-1..4`, so the glyph retunes with the theme.

Wordmark: "SPLITBEAT" set in the active theme's display font, with the seam
drawn through it: "SPLIT" in `--ink`, a 2px vertical rule in `--accent`, then
"BEAT" in `--accent`. No italic, no gradient text.

### 1.2 Layout system (full viewport)

Delete `.app-frame` fixed card (width/height clamps, border, radius, outer
shadow). New root layout:

```
body                    display:grid; grid-template-rows: 10px 64px 1fr;
                        height:100dvh; overflow:hidden;
  .focus-spine          row 1: full-width Focus meter strip
  .hud-bar              row 2: HUD
  .split-stage          row 3: main split
      grid-template-columns: minmax(0, 1fr) clamp(380px, 34vw, 520px);
      column-gap: 0;    the seam is drawn, not spaced
```

- Focus Spine (10px tall): fill = `--focus-fill` gradient; track =
  `--focus-track`. Fill width animates 320ms `--ease-standard`. States:
  focus >= 60: normal fill; 25 to 59: caution color; < 25: danger color plus
  2Hz opacity pulse between 1.0 and 0.62 (pulse removed under reduced
  motion). Numeric percent is NOT shown on the spine; it lives in the HUD.
- HUD bar (64px): single row, `padding: 0 var(--sp-4)`, columns left to right:
  1. Brand glyph (20px) + status line (caps label style, `--text-muted`).
  2. Section chip: pill, `--panel-2` bg, `--accent` 1px border, caps label.
  3. Spacer (flex).
  4. Score: 7 digits, each digit in a fixed `1ch` cell (`display:inline-grid;
     grid-auto-columns:1ch`) so ANY theme font stays jitter-free. Numeral
     style per theme (1.5).
  5. Combo: number + `x1..x4` multiplier as smaller superscript chip; chip bg
     tints toward `--accent` as multiplier rises (x1 transparent, x4 solid
     `--accent` with `--bg` text).
  6. Focus percent: small numeric readout, color follows spine state.
  7. Time remaining `m:ss`, numeral style.
  8. Pause and Sound: 32px square icon buttons (pause bars / speaker glyph as
     inline SVG using `currentColor`), `--panel` bg, `--line` border.
- Song progress: 2px line pinned to the bottom edge of the HUD bar, full
  width, fill = `--accent`, track = `--line`.
- The seam: `.split-stage::before`, absolute, 2px wide, full height, at the
  column boundary, painted per theme (see theme sections).
- Rhythm zone (left): three.js canvas is full-bleed within the column, no
  inner card, no rounded frame. Overlaid children (all absolutely
  positioned): key deck (bottom, 4 keycaps A S D F, 44px squares, 8px gap,
  centered under their lanes), judgment word (centered, 38% from bottom),
  countdown (centered), chart readout + Esc hint (bottom-left caps label, one
  line: "A S D F strike / Esc pause / N notes").
- Trivia zone (right): `padding: var(--sp-5)`; vertical stack: question meta
  row (kicker + question counter left, clock right), timer track (4px),
  question copy (lead type size, max 3 lines, `min-height: 3lh` to stop
  layout shift), 2x2 answer grid (`gap: var(--sp-3)`, buttons min-height
  64px, number badge 24px square top-left, answer text left-aligned),
  feedback strip pinned to the bottom.
- Urgency (last 2400ms of a question): clock and timer fill switch to
  `--danger`; timer fill pulses opacity 1.0 to 0.55 at 2Hz; question copy
  gains a 1px `--danger` left rule. Reduced motion: color change only.

### 1.3 Screen inventory

All full-screen states render as overlays above the split stage. The idle
attract mode (ghost notes drifting down the empty highway) stays live behind
the menu at all times; overlays therefore use translucent scrims, never
opaque fills.

MAIN MENU
- Scrim: `--scrim` over the attract-mode highway.
- Layout: left nav rail 300px + content region, both inset by `--sp-7` top,
  `--sp-6` sides.
- Top-left: brand glyph + SPLITBEAT wordmark (display size), under it the
  theme's premise copy (lead size, `--text-muted`, max 44ch). The premise IS
  the hero copy; no other tagline.
- Nav rail: vertical list, display font, h2 size, items: Play / How to /
  Archive / Settings. Active item: `--ink` with an `--accent` 3px left rule;
  inactive: `--text-muted`. Keyboard: up/down arrows + Enter.
- Play panel: difficulty picker (3 segmented buttons, selected = `--accent`
  bg + `--bg` text), difficulty detail line (body-s, `--text-muted`), then
  the start button: the largest interactive element on the screen, full
  content-column width, 64px tall, display font, label per theme (2 to 4).
- How to panel: 3 cards in a row (stack at <1200px), card = numbered badge +
  title (h3) + body (2 lines max). Copy per theme.
- Footer line, bottom-left, caps label: "WE ARE MEATBAGS / SPLITBEAT V2" plus
  current build id in numerals.

SETTINGS
- Heading per theme (2 to 4). Two blocks:
- Channel dial (theme picker): 3 cards in a row, 200px min width. Each card
  is a LIVE PREVIEW rendered entirely in its own theme's tokens regardless
  of active theme (scope by `data-theme` on the card): card bg = that
  theme's `--panel`, name in that theme's display font, "Aa 0123456" sample
  line in its numeral font, a 4-dot lane palette strip, channel number
  "CH 01/02/03" caps label, one-line mood word. Selected card: 2px
  `--accent` ring of the ACTIVE theme + a check chip. Clicking retunes
  instantly (whole app transitions colors over 320ms; instant under reduced
  motion).
- Sound: single labeled switch, "Sound" + on/off state text, switch knob
  uses `--accent`.

ARCHIVE (version picker)
- Heading per theme (2 to 4). Subtitle caps label: "Every deployed build".
- Vertical list, newest first, one row per build: build id (7-char, numeral
  font, `--accent`), date (body-s, `--text-muted`), commit message (body,
  `--ink`, single line, ellipsis), right-aligned external-link arrow glyph
  (visible on hover/focus, always visible on touch).
- The currently running build's row: `--panel-2` bg, `--accent` left rule
  3px, and a chip reading "PLAYING NOW".
- Rows are links (open in new tab). Row height 56px, divider `--line`.

PAUSE OVERLAY
- Scrim + centered column (max 420px): themed pause title (display, h1
  size), one line of pause copy (body, `--text-muted`), then buttons stacked
  full-width: Resume (primary), Restart round (secondary), Main menu
  (secondary). Esc resumes.

RESULTS / GAME OVER
- Scrim + centered column (max 720px).
- Row 1: kicker (caps label, win = `--success`, lose = `--danger`, string per
  theme) over the 7-digit score (giant numeral size, fixed 1ch cells);
  right-aligned: the grade letter S A B C D at giant display size (min
  160px), colored: S `--accent`, A `--success`, B `--ink`, C `--text-muted`,
  D `--danger`. Grade animates in per theme motion character.
- Row 2: flavor copy line (lead, `--text-muted`), string per theme.
- Row 3: 6 stat tiles, `grid-template-columns: repeat(6, 1fr)` (3x2 under
  1100px): label (caps label) + value (h2 numerals). Labels per theme (2 to
  4).
- Row 4: actions: Play again (primary), Change difficulty (secondary), Main
  menu (secondary).

COUNTDOWN
- Full-stage centered numerals 3, 2, 1 in display font at giant size, one per
  second; each enters per theme motion character and fades by 60% through
  its second. Then the split word (per theme: PRESS / LOCK / LIVE) flashes
  120ms at giant size across BOTH zones with a 1-frame `--accent` full-screen
  tint at 12% opacity. Reduced motion: numerals crossfade only, no tint.

GAMEPLAY HUD
- As specified in 1.2. Status line strings per theme. Dual bonus toast:
  centered pill riding the seam (so it belongs to both zones), `--accent` bg,
  `--bg` text, display font, string per theme, enters per theme motion
  character, holds 900ms, exits 200ms fade.

SMALL-SCREEN WARNING (< 900px or no fine pointer)
- Full-screen, uses ACTIVE theme tokens. Brand glyph, then h1 "Two hands.
  One screen.", body: "SplitBeat needs a keyboard, a mouse, and a screen at
  least 900 pixels wide. Come back on a desktop." Shared across themes.

### 1.4 Token contract

Every theme defines exactly this set (values in sections 2 to 4):

`--bg --bg-deep --panel --panel-2 --ink --text-muted --text-dim --line
--accent --lane-1 --lane-2 --lane-3 --lane-4 --danger --success
--focus-fill --focus-track --focus-caution --focus-ring --scrim
--radius-s --radius-m --radius-l --shadow-1 --shadow-2`

plus judgment colors `--j-perfect --j-great --j-good --j-miss` and any
texture layers (pure CSS, listed per theme). Buttons: primary = `--accent`
bg + `--bg` text; secondary = `--panel` bg + `--ink` text + `--line` border.

### 1.5 Spacing and type scales

Spacing (px): `--sp-1: 4; --sp-2: 8; --sp-3: 12; --sp-4: 16; --sp-5: 24;
--sp-6: 32; --sp-7: 48; --sp-8: 72`. No off-scale values.

Type scale (px, roles; families per theme):
| Role | Size / line-height | Notes |
|---|---|---|
| caps-label | 11 / 16 | letter-spacing 0.14em, uppercase |
| body-s | 13 / 20 | |
| body | 15 / 24 | |
| lead | 19 / 28 | question copy, premise |
| h3 | 22 / 28 | |
| h2 | 28 / 34 | stat values |
| h1 | 40 / 44 | pause title |
| display | 64 / 64 | wordmark, start button |
| giant | clamp(120px, 16vw, 200px) / 1 | grade, countdown, split word |

Numerals (score, clock, time, build ids) always use the theme's numeral
font with digits in fixed 1ch cells where 5+ digits update live.

### 1.6 Motion and easing

Durations: `--t-fast: 120ms; --t-med: 200ms; --t-slow: 320ms;
--t-cine: 600ms`.
Easings: `--ease-standard: cubic-bezier(.2,.8,.2,1);
--ease-snap: cubic-bezier(.6,0,.2,1);
--ease-pop: cubic-bezier(.34,1.56,.64,1)`.

Rules: hover/press = fast; panel and tab changes = med; overlays and theme
retune = slow; countdown and grade = cine. Judgment word: enter fast with the
theme's motion character, hold 260ms, fade 200ms. Each theme overrides only
CHARACTER (which easing, whether scale/flicker/stamp), never durations.

### 1.7 Accessibility

- `:focus-visible`: 2px solid `--focus-ring`, `outline-offset: 3px`, never
  removed. `--focus-ring` is chosen per theme to contrast with `--accent` so
  keyboard focus is never confused with selection state.
- `prefers-reduced-motion: reduce`: no camera sway/bob/shake, no scanline or
  phosphor flicker animation, no pulsing (focus spine and urgency use static
  color change), toast and judgments become opacity fades, countdown scale
  off, ghost attract notes move at 30% speed.
- Contrast: `--ink` on `--bg` and on `--panel` >= 7:1 in every theme;
  `--text-muted` >= 4.5:1; `--text-dim` only for caps-label size decorative
  text. Lane colors are never the sole carrier of meaning (keycaps carry
  letters; answers carry numbers).
- Hit feedback is always triple-channel: color + word + sound.

---

## 2. Theme CH 01: HOT PRESS (default)

Key: `hot-press`. Display name: **Hot Press**.
Mood: warm, mechanical, mid-century deadline energy. A letterpress shop at
6 AM, coffee rings and ink under the fingernails.

Premise copy (exact, shown on menu):
"Deadline at the Meridian Herald. Your left hand runs the letterpress. The
editor keeps shouting fact checks across the floor."

### 2a. Strings

| Slot | String |
|---|---|
| Section 1 / 2 / 3 | Typesetting / Press run / Deadline |
| Focus meter label | Editor patience |
| Judgments P / G / G / M | Crisp / Clean / Smudged / Jam |
| Dual bonus toast | Scoop bonus +500 |
| Status ready | Press idle |
| Status arming | Setting {difficulty} type |
| Status live | {Difficulty} press running |
| Status paused | Press stopped |
| Status complete | Edition out |
| Status failed | Edition spiked |
| Results kicker win / lose | Edition shipped / Presses stopped |
| Results flavor win | The morning edition hits the streets. |
| Results flavor lose | The editor spiked the whole run. |
| Stat tiles 1-6 | Best streak / Clean stamps / Jams / Facts right / Corrections / Scoops |
| Trivia kicker | Fact desk / Mouse only |
| Trivia standby | Desk quiet |
| Answer placeholder | Waiting on copy |
| Trivia feedback idle | Click to answer / Editor watching |
| Trivia correct / wrong / timeout | Checks out / Correction! / Missed it |
| Pause title / copy | Press stop / Type is locked. Timers frozen. |
| Start button | Start the run |
| Split word | PRESS |
| Settings heading | Composing room |
| Archive heading | Back issues |
| How-to card 1 | **Run the press** Each ink color owns one key. Stamp A S D F when the slug hits the brass rule. |
| How-to card 2 | **Answer the desk** Click a numbered answer before the clock runs out. Wrong facts cost patience. |
| How-to card 3 | **Land the scoop** A right answer on a 10 streak prints a Scoop bonus. Deadline pressure is the job. |

### 2b. Tokens

| Token | Value |
|---|---|
| --bg | #f3e9d7 |
| --bg-deep | #e9dcc2 |
| --panel | #faf3e4 |
| --panel-2 | #ede1c8 |
| --ink | #1f1a14 |
| --text-muted | #6b5f4d |
| --text-dim | #a2937c |
| --line | rgba(31, 26, 20, 0.18) |
| --accent | #c8342a |
| --lane-1 (A) | #c8342a |
| --lane-2 (S) | #2456a8 |
| --lane-3 (D) | #b3830f |
| --lane-4 (F) | #2e6b45 |
| --danger | #a8231b |
| --success | #2e6b45 |
| --focus-fill | linear-gradient(90deg, #2e6b45, #4b8a5f) |
| --focus-track | rgba(31, 26, 20, 0.12) |
| --focus-caution | #b3830f |
| --focus-ring | #2456a8 |
| --scrim | rgba(243, 233, 215, 0.82) |
| --radius-s / m / l | 3px / 6px / 10px |
| --shadow-1 | 0 1px 0 rgba(31, 26, 20, 0.28) |
| --shadow-2 | 0 10px 26px rgba(84, 66, 42, 0.22) |
| --j-perfect / great / good / miss | #1f1a14 / #2456a8 / #b3830f / #a8231b |

Textures (pure CSS): (1) paper fiber: two crossed
`repeating-linear-gradient`s (0deg and 90deg, 1px rgba(31,26,20,0.03) every
3px) on `body::before`; (2) halftone: `radial-gradient(rgba(31,26,20,0.05)
1px, transparent 1px)` background-size 6px on `--panel-2` surfaces; (3) warm
vignette `radial-gradient(ellipse at center, transparent 62%,
rgba(84,66,42,0.16))`; (4) registration cross marks (2 pseudo-elements, 10px
`+` in `--line`) in stage corners. The seam: 2px dashed `--ink` (dash 6/4),
like a fold guide. Buttons press with `--shadow-1` collapsing to inset
(letterpress deboss). All borders 2px solid `--ink` on primary elements.

### 2c. Typography

- Display: **Abril Fatface** 400 (wordmark, nav, start button, grade,
  countdown, pause title).
- Body + numerals: **Courier Prime** 400 / 700 (everything else; numerals
  are natively monospaced). Question copy: Courier Prime 700 at lead size.

### 2d. three.js art direction (primitives only)

- `scene.background` 0xf2e7d3; fog 0xefe2ca, near 14, far 42.
- Lights: AmbientLight 0xfff3dd @ 1.25; DirectionalLight 0xffe8c0 @ 2.3 at
  (4, 9, 6) (afternoon window light); DirectionalLight 0xcfd8ff @ 0.55 at
  (-5, 4, -2) (cool fill); PointLight 0xffd28a @ 8, distance 26, at
  (0, 3, -20).
- Road: PlaneGeometry 8x34, MeshStandardMaterial color 0xe9dcc2, roughness
  0.95, metalness 0.0 (paper sheet). Grid bars: 0x8a7a5f, opacity 0.35
  (major) / 0.18 (minor): printed rules on the page.
- Lane glow planes: 0xc8342a, 0x2456a8, 0xd9a41c, 0x2e6b45 at opacity 0.10
  (light scene needs stronger tint stripes).
- Rails: ink rules, 0x221c16, emissiveIntensity 0 (no glow; matte).
- Notes: lead type slugs: BoxGeometry 1.3 x 0.34 x 0.6 (taller than v1),
  MeshStandardMaterial color = lane color, roughness 0.65, metalness 0.15,
  emissive 0x000000. They read as solid stamps, not lights.
- Strike line: brass rule: BoxGeometry 7.72 x 0.08 x 0.14, color 0x8f7a3d,
  metalness 0.85, roughness 0.3, emissive 0x3d3110 @ 0.4.
- Pads: ink pads: BoxGeometry 1.54 x 0.1 x 0.72, color 0x2a241d, emissive =
  lane color @ 0.25 (rises to 0.9 on flash).
- Props: drying prints: 10 thin PlaneGeometry 1.6x2.2 sheets (0xfaf3e4,
  double-sided, slight random y-rotation) hung along both sides at x = ±5.2,
  y = 1.6, every 4.5 in z; two large cylinders (press rollers, 0x3a322a,
  metalness 0.6) lying horizontally at the horizon (z = -24, y = 1.2); dust
  motes: Points, 220 particles, 0xfff2d0, size 0.05, drifting +y at 0.05/s.
- Hit burst: ink splat: SphereGeometry flattened (scale y 0.15) in lane
  color scaling 0.3 to 1.6 over 430ms while fading; plus a paper-white ring.
  Miss: black ink blot 0x1a1613 splat + pad flashes 0xc8342a for 270ms.
- Camera: base (0.25, 5.65, 10.5) as v1; gentle press bob, y += sin(t at
  112 BPM) * 0.035, nothing else. No shake ever. Reduced motion: static.
- Idle attract notes: slugs at 25% opacity drifting, dust motes active.

### 2e. Sound character

| Cue | Waveform / character |
|---|---|
| Metronome | triangle, 220 Hz, 40ms decay, woodblock tick |
| Hit | triangle "thunk", lane tone one octave DOWN, 80ms; Crisp adds a 1760 Hz sine ping at 0.3 volume |
| Miss | sawtooth 92 Hz, 180ms, press jam clunk |
| Correct | sine 1320 Hz, 350ms long decay: desk bell ding |
| Wrong | two square thuds 130 Hz, 70ms apart |
| Countdown | triangle 440 / 440 / 440 then PRESS = 220+440 stacked, 200ms |

---

## 3. Theme CH 02: NIGHT SIGNAL

Key: `night-signal`. Display name: **Night Signal**.
Mood: tense, austere, procedural. Alone at a cold-war listening post at
3 AM; every sound matters.

Premise copy (exact):
"03:12 at Listening Post K-9. Your left hand holds the carrier lock. HQ
keeps sending challenge questions to prove you are still awake."

### 3a. Strings

| Slot | String |
|---|---|
| Section 1 / 2 / 3 | Carrier lock / Interference / Final burst |
| Focus meter label | Signal lock |
| Judgments P / G / G / M | Locked / Clear / Faint / Lost |
| Dual bonus toast | Dual lock +500 |
| Status ready | Receiver idle |
| Status arming | Tuning {difficulty} band |
| Status live | {Difficulty} carrier live |
| Status paused | Carrier held |
| Status complete | Transmission logged |
| Status failed | Signal lost |
| Results kicker win / lose | Transmission decoded / Signal lost |
| Results flavor win | You held the carrier to the last burst. |
| Results flavor lose | The signal drowned in the noise. |
| Stat tiles 1-6 | Best chain / Pulses locked / Pulses lost / Checks passed / Checks failed / Dual locks |
| Trivia kicker | HQ channel / Mouse only |
| Trivia standby | Channel quiet |
| Answer placeholder | No traffic |
| Trivia feedback idle | Click to respond / HQ listening |
| Trivia correct / wrong / timeout | Verified / Rejected / Window closed |
| Pause title / copy | Standby / Carrier held. All clocks frozen. |
| Start button | Open channel |
| Split word | LOCK |
| Settings heading | Receiver |
| Archive heading | Transmission log |
| How-to card 1 | **Hold the carrier** Each phosphor color owns one key. Press A S D F when the blip crosses the scanline. |
| How-to card 2 | **Answer HQ** Click a numbered reply before the window closes. Rejected replies cost lock. |
| How-to card 3 | **Stay awake** A verified reply on a 10 chain earns a Dual lock. Silence is failure. |

### 3b. Tokens

| Token | Value |
|---|---|
| --bg | #030805 |
| --bg-deep | #010402 |
| --panel | #06110a |
| --panel-2 | #0a1c11 |
| --ink | #d6ffe2 |
| --text-muted | #6fae86 |
| --text-dim | #3f7a57 |
| --line | rgba(61, 255, 110, 0.16) |
| --accent | #3dff6e |
| --lane-1 (A) | #3dff6e |
| --lane-2 (S) | #ffb84d |
| --lane-3 (D) | #41e8d2 |
| --lane-4 (F) | #6ea8ff |
| --danger | #ff4d3d |
| --success | #3dff6e |
| --focus-fill | linear-gradient(90deg, #1f9e48, #3dff6e) |
| --focus-track | rgba(61, 255, 110, 0.10) |
| --focus-caution | #ffb84d |
| --focus-ring | #ffb84d |
| --scrim | rgba(1, 4, 2, 0.78) |
| --radius-s / m / l | 2px / 2px / 4px |
| --shadow-1 | 0 0 12px rgba(61, 255, 110, 0.22) |
| --shadow-2 | 0 0 28px rgba(61, 255, 110, 0.14) |
| --j-perfect / great / good / miss | #3dff6e / #41e8d2 / #6fae86 / #ff4d3d |

Textures (pure CSS): (1) scanlines: `repeating-linear-gradient(to bottom,
transparent 0 2px, rgba(0,0,0,0.28) 3px)` full-screen overlay, opacity 0.5;
(2) phosphor breathing: 7s opacity animation 0.985 to 1 on the overlay (off
under reduced motion); (3) curved-tube vignette: `radial-gradient(ellipse
120% 100% at center, transparent 55%, rgba(0,0,0,0.55))`; (4) every panel
gets `box-shadow: --shadow-1` glow instead of drop shadow. The seam: 2px
solid `--accent` at 45% opacity with a 6px blur glow, like a scope trace.
Motion character: steppy and instant; UI text appears with a single-frame
flicker (opacity 0 to 1 via `steps(2)`), transitions use `--ease-snap`.

### 3c. Typography

- Display: **VT323** 400 (wordmark, grade, countdown, split word, nav).
  Never below h2 size (it degrades small).
- Body + numerals: **IBM Plex Mono** 400 / 600 (everything else; natively
  monospaced numerals). All caps-labels get letter-spacing 0.2em here.

### 3d. three.js art direction (primitives only)

- `scene.background` 0x010502; fog 0x010502, near 10, far 38.
- Lights: AmbientLight 0x1c3324 @ 1.2; DirectionalLight 0x66ff99 @ 1.6 at
  (-2, 7, 5); PointLight 0x33ff66 @ 14, distance 18, at (0, 2.1, 4.6);
  PointLight 0xffb84d @ 8, distance 24, at (0, 3.2, -20) (amber horizon).
- Road: MeshStandardMaterial 0x03120a, roughness 0.9, metalness 0.1; add a
  second PlaneGeometry same size with `wireframe: true` MeshBasicMaterial
  0x0f4d26, opacity 0.35, y +0.001: radar grid.
- Lane glows: 0x3dff6e, 0xffb84d, 0x41e8d2, 0x6ea8ff at opacity 0.045.
- Rails: 0x1f9e48 emissive 0x1f9e48 @ 0.5 (edges), inner rails 0x0f2c1a.
- Notes: radar contacts: OctahedronGeometry radius 0.42, scaled (1.4, 0.55,
  1.0), MeshStandardMaterial color = lane color, emissive = lane color @
  1.6, roughness 0.3. They read as glowing blips.
- Strike line: the scanline: BoxGeometry 7.72 x 0.05 x 0.1, 0xeafff2,
  emissive 0x3dff6e @ 2.2. Pads: BoxGeometry 1.54 x 0.1 x 0.72, 0x06110a,
  emissive = lane color @ 0.55.
- Props: antenna masts: 8 per side, BoxGeometry 0.07 x 3.2 x 0.07,
  MeshBasicMaterial 0x0f4d26 opacity 0.5, at x = ±4.8, z = 4 - i*4.2, each
  topped with a SphereGeometry 0.09 bulb (emissive lane-1 color) that blinks
  in sequence toward the horizon every 4 beats; static field: Points, 300
  particles, 0x3dff6e, size 0.03, jittering ±0.02 per frame (still under
  reduced motion).
- Hit burst: expanding TorusGeometry ring (radius 0.4 to 1.4, tube 0.03) in
  lane color, flat on the road, fading over 430ms: a radar ping. Miss: pad
  flashes 0xff4d3d, plus a brief 0xff4d3d wire ring that collapses inward
  (1.2 to 0.2) over 520ms.
- Camera: static; 0.006-amplitude vertical hum jitter at 60 Hz feel
  (sin(t*40)); on Miss only, 2-frame shake amplitude 0.06. Reduced motion:
  perfectly static.
- Idle attract notes: dim blips at emissive 0.4 with the static field.

### 3e. Sound character

| Cue | Waveform / character |
|---|---|
| Metronome | sine 880 Hz, 25ms, dry pip |
| Hit | sine blip at lane tone, 60ms, tight; Locked adds +1 octave layer |
| Miss | square 70 Hz burr, 220ms |
| Correct | two ascending sine pips 660 then 990 Hz, 70ms each |
| Wrong | descending square 330 to 165 Hz slide, 200ms |
| Countdown | sine 660 / 660 / 660 pips; LOCK = 1320 Hz, 250ms |

---

## 4. Theme CH 03: PRIMETIME

Key: `primetime`. Display name: **Primetime**.
Mood: loud, saturated, 90s Saturday-night game show. Studio lights, buzzer
dread, a crowd that loves you conditionally.

Premise copy (exact):
"You are live on Split Second, the only game show where the contestant is
also the band. Drum for the house with your left hand while the host fires
questions. The crowd decides if you stay."

### 4a. Strings

| Slot | String |
|---|---|
| Section 1 / 2 / 3 | Round one / Double down / Grand finale |
| Focus meter label | Crowd hype |
| Judgments P / G / G / M | Gold! / Great! / Okay / Dead air |
| Dual bonus toast | Double act +500 |
| Status ready | Studio dark |
| Status arming | Cue {difficulty} lights |
| Status live | {Difficulty} on air |
| Status paused | Cut to break |
| Status complete | That's a wrap |
| Status failed | Off the air |
| Results kicker win / lose | Studio champion / Cancelled |
| Results flavor win | The crowd is on its feet. |
| Results flavor lose | The network cut to commercial. |
| Stat tiles 1-6 | Hot streak / Beats hit / Beats dropped / Right answers / Wrong answers / Double acts |
| Trivia kicker | Host's podium / Mouse only |
| Trivia standby | Host waiting |
| Answer placeholder | Cards face down |
| Trivia feedback idle | Click to answer / Crowd watching |
| Trivia correct / wrong / timeout | Correct! / Wrong! / Time! |
| Pause title / copy | Commercial break / Lights hold. Clocks hold. Crowd waits. |
| Start button | Go live |
| Split word | LIVE |
| Settings heading | Control booth |
| Archive heading | Past episodes |
| How-to card 1 | **Drum the intro** Each stage color owns one key. Hit A S D F when the coin crosses the marquee line. |
| How-to card 2 | **Beat the buzzer** Click a numbered answer before time is up. Wrong answers kill the hype. |
| How-to card 3 | **Work the crowd** A right answer on a 10 streak is a Double act. Do both. On camera. |

### 4b. Tokens

| Token | Value |
|---|---|
| --bg | #180733 |
| --bg-deep | #0e0420 |
| --panel | #241047 |
| --panel-2 | #2e1657 |
| --ink | #fff4e6 |
| --text-muted | #b9a3e0 |
| --text-dim | #7d64ab |
| --line | rgba(255, 199, 61, 0.22) |
| --accent | #ffc73d |
| --lane-1 (A) | #ff4fa0 |
| --lane-2 (S) | #ffc73d |
| --lane-3 (D) | #35d6ff |
| --lane-4 (F) | #9dff3d |
| --danger | #ff3355 |
| --success | #4dff88 |
| --focus-fill | linear-gradient(90deg, #ff4fa0, #ffc73d) |
| --focus-track | rgba(255, 244, 230, 0.10) |
| --focus-caution | #ff9d3d |
| --focus-ring | #35d6ff |
| --scrim | rgba(14, 4, 32, 0.80) |
| --radius-s / m / l | 8px / 14px / 22px |
| --shadow-1 | 0 6px 18px rgba(10, 2, 26, 0.5) |
| --shadow-2 | 0 16px 44px rgba(10, 2, 26, 0.6), 0 0 24px rgba(255, 199, 61, 0.12) |
| --j-perfect / great / good / miss | #ffc73d / #35d6ff / #b9a3e0 / #ff3355 |

Textures (pure CSS): (1) spotlight wash: two large
`radial-gradient(circle at 20% 0% / 80% 0%, rgba(255,79,160,0.14) /
rgba(53,214,255,0.12), transparent 45%)` on body; (2) marquee borders: hero
panels (start button, dual toast, grade) get `border: 3px dotted --accent`
suggesting bulb rows; (3) vignette `radial-gradient(transparent 60%,
rgba(10,2,26,0.5))`. The seam: 2px solid `--accent` flanked by a 1px dotted
`--accent` line on each side (a lit marquee strip). Motion character:
springy: interactive elements use `--ease-pop` with scale 0.94 to 1
overshoot; the grade letter slams in with `--ease-pop` from scale 1.6; toast
bounces in from above.

### 4c. Typography

- Display + numerals: **Bungee** 400 (wordmark, nav, grade, countdown, split
  word, start button, score and clock digits; digits live in fixed 1ch cells
  per 1.5, letter-spacing 0.02em).
- Body: **Rubik** 400 / 600 / 800 (question copy at 600, answers 400, stat
  labels 600 caps).

### 4d. three.js art direction (primitives only)

- `scene.background` 0x14042b; fog 0x1b0636, near 12, far 44.
- Lights: AmbientLight 0x5f3fa8 @ 1.1; DirectionalLight 0xfff1c4 @ 2.0 at
  (0, 10, 8) (key light); PointLight 0xff3fa4 @ 16, distance 26, at
  (-6, 4, -8); PointLight 0x2fd4ff @ 16, distance 26, at (6, 4, -8);
  PointLight 0xffc73d @ 12, distance 24, at (0, 3, -22) (gold horizon).
- Road: glossy stage floor: MeshStandardMaterial 0x1d0a38, roughness 0.15,
  metalness 0.6 (specular streaks from the colored points sell "polished
  stage").
- Lane glows: 0xff4fa0, 0xffc73d, 0x35d6ff, 0x9dff3d at opacity 0.05.
- Rails: 0xffc73d emissive @ 0.7 (edges), inner 0x3a2266.
- Notes: show coins: CylinderGeometry radius 0.5, height 0.14, rotated to
  face the camera, spinning around their travel axis at 1 rev / 2 beats,
  MeshStandardMaterial color = lane color, emissive = lane color @ 1.2,
  metalness 0.7, roughness 0.25.
- Strike line: marquee bar: BoxGeometry 7.72 x 0.07 x 0.12, 0xfff6e0,
  emissive 0xffc73d @ 2.0. Pads: buzzer plates 1.54 x 0.12 x 0.72, 0x241047,
  emissive = lane color @ 0.9, pulsing +0.25 on every beat.
- Props: marquee bulb columns: per side, 8 columns of 5 stacked
  SphereGeometry 0.09 bulbs (MeshBasicMaterial 0xffc73d, base opacity 0.25)
  at x = ±4.9, chase-blinking toward the horizon one column per beat
  (opacity 0.25 to 1); confetti: Points, 260 particles, vertex colors
  sampled from the 4 lane colors, size 0.06, falling at 0.4/s, ACTIVE ONLY
  during section 3 (Grand finale) and on the results screen behind the
  scrim.
- Hit burst: gold ring (TorusGeometry 0.4 to 1.5) plus 8 BoxGeometry
  0.08-cube sparks in lane color flying outward with slight gravity, 430ms.
  Miss: pads flash 0xff3355 and ALL bulb columns drop to opacity 0.1 for
  300ms (the lights die: dead air).
- Camera: crane sway, x = sin(t / 8s) * 0.15; on Dual bonus, a 300ms zoom
  pulse (fov 49 to 46 to 49); on Miss, a 2-frame y-dip of 0.08. Reduced
  motion: static, no pulse.
- Idle attract notes: slow gold coins spinning down the empty stage, bulb
  columns idling at 0.25 opacity with a lazy 4-beat chase.

### 4e. Sound character

| Cue | Waveform / character |
|---|---|
| Metronome | square 1200 Hz, 20ms hi-hat tick |
| Hit | sawtooth pluck at lane tone with fast pitch drop (-15%, 90ms) |
| Miss | square 110 Hz, 300ms: the buzzer |
| Correct | rising sine+triangle arpeggio 523 / 659 / 784 Hz, 60ms each |
| Wrong | square 110 Hz buzzer, 300ms, doubled at 55 Hz |
| Countdown | sine 196 Hz timpani thumps; LIVE = 523+659+784 chord, 300ms |

---

## 5. Implementation notes

- Theme switching: all three.js hex numbers, string tables, and sound
  characters live in one `THEMES` config object keyed by theme key; the CSS
  tokens live in `[data-theme="..."]` blocks. Rebuild the three.js scene on
  theme change (it is cheap; the scene is small).
- Fonts: load all six families with `font-display: swap` and preconnect to
  fonts.gstatic.com; total weight budget is acceptable (VT323, Bungee, and
  Abril Fatface are single-weight).
- Section boundaries stay at 23.5s and 49s; only the chip strings change.
- Difficulty names stay Easy / Normal / Hard in every theme (mechanics
  clarity beats flavor here); only the surrounding template text retunes.
- Grade letters stay S A B C D in every theme.
