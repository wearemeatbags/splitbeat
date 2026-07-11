# SplitBeat

SplitBeat is a browser rhythm game about divided attention: your left hand
plays a four-lane note highway on the keyboard while your right hand answers
timed trivia with the mouse, and one shared Focus meter punishes you for
dropping either job. The game presents itself as the Meatbag Multiband, a
salvaged receiver that only picks up three channels, and every channel is the
same duel wearing a different world: CH 01 Hot Press (a daylight letterpress
newsroom), CH 02 Night Signal (a cold-war listening post), and CH 03
Primetime (a 90s Saturday-night game show). Switch channels any time in
Settings; mechanics, timing, and scoring never change.

A We Are Meatbags game.

## Controls

- A S D F: strike the four lanes when a note crosses the line
- Mouse: click a numbered answer before the trivia clock runs out
- Enter or Space: start a round from the menu play panel
- Escape or P: pause and resume

SplitBeat needs a keyboard, a mouse, and a screen at least 900 pixels wide.

## Development

```sh
npm install
npm run dev      # local dev server
npm run build    # type check (strict) + production build to dist/
npm run preview  # serve the production build locally
```

Built with Vite, TypeScript, and three.js. The question bank lives in
`src/data/questions.json`; frozen gameplay values are documented in
`docs/technical/mechanics-contract.md` and the visual spec in
`docs/features/visual-redesign.md`.

## Versioned deploys

Every push to main is deployed to GitHub Pages and snapshotted forever:

- The site root always serves the newest build.
- Each build is also copied to `versions/<short-sha>/`, where it stays
  playable permanently.
- `versions/index.json` is the manifest: an array of `{ id, date, message }`
  entries, newest first.

The in-game Archive screen reads that manifest and lists every deployed
build, newest first, with a human version number counted from the oldest
deploy as v1. The row matching the running build is marked PLAYING NOW, and
every row opens that exact build in a new tab. The current build id is shown
in the menu footer.

## Legacy

`legacy/splitbeat_prototype.html` is the original single-file prototype
(deployed as v1). Its gameplay logic is the reference implementation for the
mechanics contract; the current app reskins it without changing any rule.
