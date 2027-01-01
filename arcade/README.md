# Arcade games

Mini games that run right on the site: plain canvas and vanilla JS, no libraries. Each is `arcade/<game>/index.html` + `game.js`.
`tomato-tussle/` is a good one to copy from.

## Add a game

1. **Game**: make `arcade/<game>/index.html` and `game.js`. Load `../arcade.css`, `../scores.js` and `../fullscreen.js` (before `game.js`), all with a `?v=` date.
2. **Portal**: add it to `games` in `js/data.js` with `play: "arcade/<game>/"` instead of `url`, plus its release `date`, `icon` and `blurb`.
3. **Icon**: draw the pixel `icon` in `js/pixels.js`, or give the entry a `thumb` (the game's logo or a screenshot of its title screen; headless Chrome works, with its own `--user-data-dir`).
4. **High scores**: add it to `GAMES` in `society-api/src/index.js` (with the lowest and highest possible score) and to `arcadeScores` in `js/data.js`, and call `YvyScores.show(...)` after a round.
5. **Cache**: bump `?v=` in `index.html` and `society-admin.html` (both load `data.js`).
6. **Calendar**: update the release calendar in `OPEN_ITEMS.md`.
7. Optional: a "Behind the Game" plaque in `devlogs`, keyed by the game's title.
8. **Going live**: deploy the API before pushing the site (see [`AGENTS.md`](../AGENTS.md)).

## Release dates

New games come out **one a month, on the 18th**. A game with a future `date` is hidden from the portal, high scores
and ticker, and shows up by itself that day, so it can be built and pushed early. Keep upcoming games a surprise: only the
"??? Mystery Game ???" entry hints at them. Anyone with the direct link can still open it before then.

## How games fit in

- **Pop-up player**: the portal opens a game in an iframe. The game page adds `body.embedded` and fills the frame. Opened directly, the same page is a standalone game page.
- **Taps around the pop-up** do nothing, so a stray thumb can't close or pause a game. Only ✕, Esc and "Full page" leave it.
- **Esc** pauses, then posts `{ yvyArcade: "close" }` to the parent to close the pop-up.
- **Menus** over the canvas are real `<button>`s in an `.arcade-menu` (see `bowl-brawl/`).
- **`fullscreen.js`** adds a full-screen button next to the game's `#mute` button: real full screen where allowed. On iPhones it fills the window, and inside the pop-up it asks `main.js` to fill the window too.
- **`scores.js`** is the shared high-score box (3-letter initials, top 10): `YvyScores.show({ game, score, better, format, onPlayAgain, onClose })`. While `YvyScores.isOpen()`, the game ignores its own keys.
- **No highlighting**: `arcade.css` turns off text selection on the whole game page, and `style.css` does the same around the pop-up, so a stray press can't select the instructions and cancel the player's move. Only `.scores-input` can be selected.
- Game pages still load their fonts from Google.

## Suny's Garden Swap (`garden-swap/`)

A longer pixel adventure with its own look, so it doesn't use `arcade.css`, `scores.js` or `fullscreen.js`, and has no high
scores. Its words, swaps, facts and maps are in `js/story.js`, `js/story2.js` (chapter 2) and `js/story3.js` (chapter 3). The pictures in `art/` and
`js/atlas.js` are generated in the game's own project (`Garden-Swap`, not in this repo), so make changes there and copy
`index.html`, `style.css`, `js/` and `art/` over. It keeps its own `?v=` number in its `index.html`.

## Garden Society Dash (`garden-dash/`)

Works by direct link but isn't in the portal yet, and has no high scores. Check with Yvy before listing
or linking it.
