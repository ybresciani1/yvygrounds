# Images

| Folder | What it holds |
|---|---|
| `me`, `club`, `students`, `pets`, `chickens` | The photo albums (`data.js` → `photos`) |
| `games` | Game thumbnails |
| `compost` | Compost tab photos (`data.js` → `society.compost.photos`) |
| `howto` | Volunteer guide photos (`data.js` → `howTo`). Pixelate lock dials |
| `hall` | The Gardenbound certificate. Student photos come from the admin page, not here |
| `devlogs` | Sketches for the "Behind the Game" plaques |
| `plants` | Photos of plants shown on the garden map |
| `yvy-feelings` | Yvy's sticker-sheet poses, saved for later. **Not shown** on the site; `stickerSet()` in `data.js` can bring a sheet back |
| `share.jpg` | The picture shown when someone shares a link to the site |

**Photos of garden students may show minors. Don't add or caption them without Yvy confirming permission.**

## Adding photos

1. Keep files small: photos ≤1200 px, game thumbnails about 400–640 px wide.
2. List the photo in `js/data.js`.
3. Run `python tools/photos.py thumbs`, then `python tools/photos.py shrink` (recompresses photos over 250 KB). Both need Pillow.

## Thumbnails

`<album>/thumbs/<name>.webp` are small copies loaded instead of the full photos. The background wall's are cut to the oval
(232×296) around each photo's `focus`; the game list icons' are about 140 px (`games/thumbs/`). Run `thumbs` again after
changing a wall photo's `focus`. A photo with no thumbnail yet falls back to the full one.

## Cropping (`focus`)

Frames crop with `object-fit: cover`, at `object-position: 50% 30%` unless told otherwise. When a subject is off-center, set
`focus` on the photo, card or game in `data.js` (`"top"`, `"left"`, `"30% 20%"`...) instead of making a cropped file.
`imgTag()` applies it.

- The scrapbook polaroid is a fixed square, so it crops too. Only the lightbox shows whole photos.
- `wall: false` keeps a photo off the background wall.
- A missing image shows an emoji placeholder (`data-fallback`), so a typo in a path won't break the layout.

## Link preview picture

`share.jpg` is used by the `og:image` tags in `index.html` and `resume.html`; the plant pages use their creature's art. It has
no photos of people on purpose. Make it again with `python tools/share-card/render.py` (from `tools/share-card/index.html`).
