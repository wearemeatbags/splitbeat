# SplitBeat mechanics contract

These behaviors are frozen. Visual themes, copy, and presentation may change
freely; every value and formula below must survive any redesign byte for byte.
The reference implementation is `legacy/splitbeat_prototype.html` (game logic
at the bottom of the file).

## Clock and structure

- Single clock: everything reads from `performance.now()` relative to
  `gameStartTime`.
- BPM 112, `BEAT_MS = 60000 / 112`.
- Run length `SONG_DURATION_MS = 78000`, countdown `COUNTDOWN_MS = 3000`.
- Trivia feedback hold `QUESTION_FEEDBACK_MS = 700`.
- Track geometry: notes spawn at z = -25, strike line at z = 4.1.
- Starting focus 82 (of 100).
- Sections by elapsed ms: < 23500 section 1, < 49000 section 2, else
  section 3 (names are theme copy).
- Pause freezes elapsed time; resume rebases `gameStartTime`. Tab
  `visibilitychange` to hidden auto-pauses during play. Window blur clears
  held lane keys.

## Lanes and chart

- 4 lanes, keys A S D F, indexes 0-3.
- Lane tones (Hz): 261.63, 329.63, 392.0, 523.25.
- The authored timeline is deterministic (no RNG): three phrase loops
  (early beats 5-43 step 2, middle beats 44-90 step 1.5, finale beats
  92-139 step 1) emitting events with `level` 0-2. Port
  `createAuthoredTimeline()` exactly.
- Difficulty rank filters events: easy keeps level 0, normal levels 0-1,
  hard levels 0-2. Chord events spawn one note per lane listed.

## Difficulty table

| key | travelMs | hitWindowMs | questionMs | missPenalty | wrongPenalty | timeoutPenalty | triviaGain |
|---|---|---|---|---|---|---|---|
| easy | 2500 | 235 | 8800 | 1.55 | 8 | 9 | 7 |
| normal | 2200 | 190 | 7500 | 2.15 | 10 | 11 | 6 |
| hard | 1900 | 155 | 6200 | 2.65 | 12 | 13 | 5 |

## Judgment and scoring

- A key press judges the closest pending note in that lane within
  `hitWindowMs`; scan may start 2 notes before the miss cursor.
- Perfect: error <= 0.34 x window, 300 base, +0.34 focus.
- Great: error <= 0.68 x window, 190 base, +0.22 focus.
- Good: otherwise within window, 100 base, +0.10 focus.
- Score adds `base x multiplier`; `multiplier = min(4, 1 + floor(combo / 10))`.
- Hits raise combo by 1 and track best combo.
- A note older than `hitWindowMs` past its time is a miss: combo resets to
  0, focus falls by `missPenalty`.
- Focus is clamped to [0, 100]; reaching 0 during play ends the run with
  reason `focus`.

## Trivia

- Questions shuffle (Fisher-Yates) and recycle when exhausted; a new
  question starts immediately at run start and 700 ms after each
  resolution.
- Correct: +750 score, focus +`triviaGain`. If combo > 10 at the moment of
  answering: additional +500 score, +2 extra focus, dual bonus counter,
  dual toast.
- Wrong: focus -`wrongPenalty`. Timeout: focus -`timeoutPenalty` (also
  counts as wrong for accuracy).
- Urgency presentation state when remaining <= 2400 ms.
- Answers lock during countdown and pause.

## Grade

- rhythmAccuracy = hits / (hits + misses); triviaAccuracy = correct /
  (correct + wrong incl. timeouts); zero denominators give 0.
- S: rhythm >= 0.93 and trivia >= 0.82 and focus >= 45.
- A: rhythm >= 0.82 and trivia >= 0.65.
- B: rhythm >= 0.67 and trivia >= 0.48.
- C: rhythm >= 0.48 or trivia >= 0.4.
- D: otherwise.

## Results

Results report: end reason (complete vs focus depleted), 7-digit
zero-padded score, grade letter, best combo, hits, misses, trivia correct,
trivia wrong, dual bonus count, and accuracy percentages in the flavor
copy.

## Inputs

- A/S/D/F strike lanes (keydown, ignore auto-repeat; keyup releases).
- Escape or P toggles pause during play.
- Enter or Space starts a round from the menu play panel.
- Trivia is mouse-only by design: answer buttons are numbered 1-4 and
  never respond to lane keys.

## Attract mode

On menu screens the 3D highway runs an idle loop: ghost notes cycling down
the lanes (3.6 s cycle, 14 meshes), grid bars scrolling at ~2350 ms travel.
