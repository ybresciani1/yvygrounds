# Main page scripts

What each script on `index.html` (and the admin and résumé pages) does. Content for all of them is in `data.js`.
Rules for the whole project are in [`AGENTS.md`](../AGENTS.md).

- [Main page](#main-page-mainjs) · [Pixel art and emoji](#pixel-art-and-emoji) · [Little extras](#little-extras-extrasjs) · [Portfolio](#portfolio-portfoliojs)
- [Garden Society](#garden-society-societyjs) · [Garden map](#garden-map-garden-mapjs) · [How-to guides](#how-to-guides-howtojs) · [Admin page](#admin-page-society-adminjs)

## Main page (`main.js`)

Renders everything from `data.js`.

- **Links to a section** (`#resume`, `#map`...) use `window.YvyScrollTo`, which keeps that section at the top while the page is still building.
- **Pop-ups** are `.lightbox` boxes with the `hidden` attribute. `keepFocusInPopups()` keeps Tab inside whichever is open.
- **Looping animations** sit inside a box listed in `pauseOffscreen()`, so they stop when scrolled away.
- **Game types** (`TYPES`): `garden`, `silly`, `story` and `mystery` (unannounced games). `type` can be a list like `["silly", "story"]`; the first one picks the icon. Games with `play:` also get `arcade` by themselves, so don't write it in `data.js`. Filter buttons only show types that have games.
- **Lesson Board** (`#lessons`, under the Hall of Fame): what garden class is learning and where it is in Rabbit & Frog: Gardenbound (`lessons`).

### Critter of the Month

Settings in `critterOfTheMonth`; each critter's card is `flock[].card` or `pets[].card`.

- That month's critter swaps its Critter Corner card for a trading card that opens big. Its pixel sprite (`pixels.js`, named after it) acts out each move.
- Each turn a critter gets uses the next photo in its `card.photos`, so every turn's card is new.
- Only the real critter of the month gets the "Save this card (PDF)" button.
- Preview with `?cotm=Lychee` (add `&turn=2` for a later turn).

## Pixel art and emoji

- **`pixels.js`**: sprites drawn as letter grids, turned into inline SVG with `Pixel.svg(name, scale, colorOverrides)`.
- **`veg-icons.js`**: hand-drawn 32×32 SVG vegetables for crops with no accurate emoji (cauliflower, beets, kale...). Use `icon: "name"` in `data.js`; shown at emoji size.
- **`pixel-emoji.js`** swaps every emoji on the page, including content added later, for a hand-drawn 12×12 sprite from **`emoji-sprites.js`** (one per emoji, each drawn for how it's used on the site).
  - An emoji with no sprite (a new caption, or 🏃, which Yvy wanted left alone) gets a 16×16 pixelated copy of the device's own emoji, drawn once the page is idle (~6 ms each, so they don't hold up loading).
  - It skips the Garden Almanac (`#growing`), form fields, SVG and `.no-pixel`.
  - Turn it off with `data.js` → `pixelEmoji`.
  - New sprites: 12 rows × 12 characters, `K` = `#2b1a52` outline, site palette.

## Little extras (`extras.js`)

Each has an on/off switch in `ON` at the bottom of the file.

| Extra | Notes |
|---|---|
| "Currently…" AIM away message | `currently` |
| Pet-able critters, "Most Petted" board | Counts are in the API. A new critter must also go in `CRITTERS` in `society-api/src/index.js` |
| Konami code | ↑↑↓↓←→←→BA, or tap the logo chicken 7 times |
| Seasonal decorations | `seasons`; preview with `?season=winter` |
| "You are visitor #…" | Total visits to the site |
| High Scores box | `arcadeScores` |
| Rabbit & Frog Hall of Fame | `hallOfFame`; students come from the admin page |
| Music player | `music`; tracks stream from each game's own site, nothing loads until play |

## Portfolio (`portfolio.js`)

Résumé as an RPG character sheet (`#resume`), the "Hire me" shop counter with Venmo and Zelle (`#shop`), the guestbook
(`#guestbook`), and the "Behind the Game" plaques (📜 button on each game). Content: `resume`, `shop`, `guestbook`, `devlogs`.

`resume.html` + `resume-page.js` is the plain printable résumé ("📄 boring printable version"), built from the same `resume`.

## Garden Society (`society.js`)

Journal, projects, compost chart and the "Submit an entry" form. Talks to [`society-api/`](../society-api/README.md).
The Almanac, 🗺️ Map and 📖 How-to tabs are already on the page; the others load from the API.

- "Submit an entry" also takes compost temps, bed feedings and done to-dos. They stay pending until Yvy approves them. Pending to-dos show a yellow "?" on the map.
- The map's "I did one!" button opens the form at that spot.
- `window.YvyGardenLog` is the one shared request for the garden log (form and map). A failed one isn't kept, and the page tries again by itself.

## Garden map (`garden-map.js`)

The gardens as pixel maps (`#map` opens the tab). Content: `gardenMap`.

- **Loading**: the map is built the first time its tab shows, to keep the first load fast. The `window.YvyGarden` helpers (to-do ids, next-feeding dates) are ready right away; the form and the admin page use them too.
- **Maps**: the Central Garden is traced on a 40×53 grid. The Middle School and Kinder Gardens are in `gardenMap.otherMaps`, each with its own `cols` and `rows`; buttons above the map switch between them. Textures are 4×4 SVG tiles in `css/society.css` (`--t-*`).
- **Beds** show their to-dos (crossed off from the admin page), feeding calendar and feeding log. Feedings and crossed-off to-dos come from `/api/garden`, keyed by the spot's `id`. A to-do's id is a hash of its text, so a reworded one starts unchecked.
- **Each season**, update `season`, `todoTitle` and each bed's `planted` / `todo` / `feed`.

### Volunteer Days

`gardenMap.volunteerDays`: Mon & Fri water, Wed checks, Everyone. Buttons above the map pick 🗺️ General (the plain map, what it opens on) or a day, which outlines its spots in pink and lists its jobs under the speech box.

- **`#volunteer`** (the "Volunteers Click Here!" sticker and the top bar link) opens the map at today's day with the step-by-step guide (`volunteerDays.guide`; the ❓ button opens it any time). Today's day is the first whose `resets` include today, else the last one, Everyone.
- **"I did some!"** opens Submit an entry → 📋 Volunteer Days.
- **A day's own jobs** belong to a pretend spot (`vd-mf`, `vd-w`, `vd-all`; `window.YvyGarden.volunteer`). Weekly jobs come back on the weekdays in the day's `resets`.
- **A job with `share`** checks off its spots' matching chores instead, so nothing is counted twice.
- The admin page shows each day as a card too.

## How-to guides (`howto.js`)

The 📖 How-to tab (`#howto`): photo guides for watering the Central Garden, Kinder and Middle School beds, and chicken care,
from Yvy's volunteer directions doc. Content: `howTo`; photos in `images/howto/`.

- `shed` and `faucet` in a guide's steps are shared steps (`howTo.shared`).
- `{code}` in a step shows "🔒 Ask Yvy for the code". **The lock code never goes on the site, and photos must not show it**: pixelate the dials, like `shed-lock.jpg` and `run-lock.jpg`.
- Map spots and Volunteer Days jobs with `howto: "<guide key>"` get a button that opens that guide.
- Photos open in the main lightbox (`window.YvyLightbox`).

## Admin page (`society-admin.js`)

`society-admin.html` is Yvy's private page (password checked by the API; `noindex`). It can:

- approve or reject Society submissions and guestbook signatures, and manage projects
- log compost temps
- 🌱 Garden tab: cross off to-dos, log feedings, and approve members' temps, feedings and to-dos
- add Hall of Fame students and photos, and delete arcade scores
