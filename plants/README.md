# Plant pages

Public pages for kids, opened by the QR codes on Yvy's garden posters. Not linked from the main page yet.
**No Pokémon names or art here.**

Each plant or critter has a folder, `plants/<id>/`:

| Page | What it is |
|---|---|
| `index.html` | Parts of the plant, pollination, how to grow it in San Diego, fun facts, activities |
| `coloring.html` | Coloring page |
| `card.html` | Fold-over trading card starring an original creature: Pumpkling, Argie the garden spider, Pollie the honeybee, Bunchling the root veggies (art made with AI, in `art/`) |

The coloring page and card each have a ready-made PDF, made with headless Chrome's print-to-PDF. Make it again after changing them.

- **Content** is in `plants-data.js` (not `data.js`, so the main page stays light). `plants.js` builds the pages.
- **The diagram** is one SVG, drawn by `tools/plant-art/<id>.py`: `art/<id>-plant.svg` for the pumpkin, `art/<id>.svg` for the rest. Colored on the page, outlines on the coloring page.
- **Garden critters** work too (`garden-spider/`, `honeybee/`): the entry's `labels` renames the plant sections (pollination → how it builds a web, grow → garden helper).
- **One page can cover a few plants** (`root-veggies/`: carrot, radish and beet). `card.sci` and `poster.sci` give a shorter scientific name.
- **Emoji** are pixel sprites like the main page's: `js/emoji-sprites.js` plus `plants/emoji-sprites.js` for the ones only used here. Give a new emoji in `plants-data.js` a sprite there.

Related: [`posters/`](../posters/README.md) and [`proxies/`](../proxies/README.md) are built from the same data.
