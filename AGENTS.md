# AGENTS.md

Guidance for AI coding agents working on **YvyGrounds**, the personal game portal of Yvy (username **ybresciani**): a static,
no-build website that links to Yvy's browser games.

## Must follow

**Publishing**
- **Pushing to `main` publishes the site.** Only push, or deploy the API, when Yvy asks.
- **If a change touches `society-api/`, deploy the API before pushing the site** (see [Deploying](#deploying)).
- **The repo is public.** No secrets or private notes in it. "Kept off the site" (excluded in `_config.yml`) isn't private: anyone can still see those files on GitHub.
- Secrets (`SOCIETY_PASSCODE`, `ADMIN_PASSWORD`) live only in Cloudflare (`wrangler secret put`). Lock codes never go on the site, in words or in photos.

**Kids' privacy**
- Photos of garden students may show minors. Don't add or caption them without Yvy confirming permission. Ask the same about art or characters based on real students.
- **Hall of Fame**: first name + last initial only. Photos go up only with a parent's OK. Yvy adds both on the admin page.
- **Garden Society submissions**: first name/initials only, no emails. Keep everything pending until Yvy approves, and keep the in-browser photo shrink (it strips EXIF/GPS).
- **Guestbook**: first name/initials only, no links, emails or phone numbers (the API rejects them), pending until Yvy approves.
- **Arcade scores**: 3-letter initials only.

**Public pages**
- **Résumé**: no phone number and no names of private families (nanny jobs are one "Private Families" entry). The PDF in Yvy's Downloads has both, so don't publish it as-is.
- **Plant pages** (`plants/`): no Pokémon names or art.

## The look

Retro but cute: 2000s-maximalist, not modern-minimal. It deliberately mixes:
- **Amanda Please** (lavender wall of oval photos, white card, sticker buttons, "This Day in History" box, scrapbook with arrows)
- **iCarly** (bright yellow/orange "Game of the Week" TV, LED countdown)
- **Newgrounds** (dark portal panel, orange tabs, "Latest 5" list, game rows with icon + "TITLE - blurb")
- **Kawaii** and **NES Hello Kitty** pixel art (sparkle cursor, pixel sprites)
- **Animal Crossing** (speech box with nameplate, grass texture, rainbow train tracks, letter-style About)

## Where things are

Read the notes for a part before changing it.

| Path | What it holds | Notes |
|---|---|---|
| `js/data.js` | **All content**: games, photos, critters, garden map, résumé, about text... | comments in the file |
| `index.html`, `js/main.js`, `css/style.css` | The main page (one page, anchor nav). Colors and fonts are variables in `:root` | [js/README.md](js/README.md) |
| `js/pixels.js`, `js/veg-icons.js`, `js/pixel-emoji.js`, `js/emoji-sprites.js` | Pixel sprites, vegetable icons, pixel emoji | [js/README.md](js/README.md#pixel-art-and-emoji) |
| `js/extras.js`, `css/extras.css` | Away message, petting, Konami code, seasons, visitor count, high scores, music | [js/README.md](js/README.md#little-extras-extrasjs) |
| `js/portfolio.js`, `css/portfolio.css` | Résumé sheet, Hire Me shop, guestbook, "Behind the Game" plaques | [js/README.md](js/README.md#portfolio-portfoliojs) |
| `resume.html`, `js/resume-page.js`, `css/resume-page.css` | Plain printable résumé | [js/README.md](js/README.md#portfolio-portfoliojs) |
| `js/society.js`, `js/garden-map.js`, `js/howto.js`, `css/society.css` | Garden Society: journal, compost, forms, garden maps, Volunteer Days, how-to guides | [js/README.md](js/README.md#garden-society-societyjs) |
| `society-admin.html`, `js/society-admin.js` | Yvy's private admin page | [js/README.md](js/README.md#admin-page-society-adminjs) |
| `society-api/` | The backend: Cloudflare Worker, D1 database, KV photos. Kept off the site | [society-api/README.md](society-api/README.md) |
| `arcade/` | Mini games that run on the site, plus their shared score box and full-screen button | [arcade/README.md](arcade/README.md) |
| `images/` | Photos, thumbnails, the link preview picture | [images/README.md](images/README.md) |
| `plants/` | Public plant pages for kids, opened by poster QR codes | [plants/README.md](plants/README.md) |
| `posters/` | Printable garden posters. Kept off the site | [posters/README.md](posters/README.md) |
| `proxies/` | Print-shop images of the garden cards. Kept off the site | [proxies/README.md](proxies/README.md) |
| `cards/` | Gardenbound trading card binder. Kept off the site | [cards/README.md](cards/README.md) |
| `fonts/`, `css/fonts.css` | The site's own copies of its Google Fonts, preloaded in each page's `<head>` | [fonts/README.md](fonts/README.md) |
| `tools/` | Helpers for photos, plant art, card art and the link preview picture. Kept off the site | |
| `OPEN_ITEMS.md` | Running to-do list, arcade release calendar, DNS records | |

## Conventions

**Code**
- Plain HTML/CSS/vanilla JS. No build step, no npm dependencies, no frameworks (only `society-api/` uses npm, for Wrangler).
- No external assets on the site's own pages. Arcade games still load Google Fonts.
- Content goes in `js/data.js`, not hard-coded into HTML/JS. Escape user-facing strings with `esc()`.
- Asset paths are **relative** (`images/...`, not `/images/...`). Only the `og:` share tags use full addresses (they have to).
- **Bump `?v=` when you change CSS or JS**, on every page that loads the changed file, so visitors don't mix new pages with old cached files (GitHub Pages caches for 10 minutes). In `index.html` and `society-admin.html`, bump them all together. `resume.html`, `plants/`, `posters/`, `cards/` and arcade pages have their own dates; `git grep -l "<file>?v="` finds the pages.

**Pages**
- Keep it working at phone width (~375px) with no horizontal scrolling. Breakpoints live at the bottom of `style.css`.
- Respect `prefers-reduced-motion`, keep buttons as real `<button>`s, and give images alt text.
- Pop-ups are `.lightbox` boxes with the `hidden` attribute, so `keepFocusInPopups()` in `main.js` covers them.
- Looping animations move with `transform`/`opacity` only (`left` and `background-position` made laptops choppy), and sit inside a box listed in `pauseOffscreen()` in `main.js`.
- Keep images small: photos ≤1200px, game thumbnails ~400–640px wide. After adding photos, run the two commands in [images/README.md](images/README.md#adding-photos). Off-center subject? Set `focus` in `data.js` instead of cropping.

## Games

Yvy's bigger games are deployed on **Vercel**, mostly from GitHub repos under `ybresciani1`. To find new ones:
```bash
gh repo list ybresciani1 --json name,homepageUrl,description
```
Add one to `games` in `js/data.js` with its `url`, `type` (`garden`, `silly`, `story`, `mystery`, or a list), `date`, `blurb` and a `thumb` from its logo or title screen.

Small games live on the site in `arcade/<game>/`, and a new one comes out on the 18th of each month. **Follow the checklist in [arcade/README.md](arcade/README.md#add-a-game).**

## Preview locally

```bash
python -m http.server 8080
```
Then open http://localhost:8080 (`yvygrounds` in `.claude/launch.json`).

On localhost, the Garden Society, guestbook, scores and counters use a **local API** on port 8787, never the real one. Without it they just show as unavailable. To run it, first follow "Local testing" in [society-api/README.md](society-api/README.md#local-testing). Then either:
- `npm run dev` in `society-api/`, with the site on port **8080**, or
- `society-api-local` in `.claude/launch.json`, with `yvygrounds-3` (port **8093**, the only one it accepts).

## Deploying

Only when Yvy asks, in this order:

1. **API**, if `society-api/` changed: in `society-api/`, run `npm run migrate:remote` if there's a new migration, then `npm run deploy`.
2. **Site**: push `main` of `ybresciani1/yvygrounds`. GitHub Pages publishes it. Check what else is waiting first (`git log origin/main..main`), because every unpushed commit goes live too.

- `_config.yml` lists what stays off the live site. Notes named `README.md` are excluded in every folder.
- `yvygrounds.com` is the main address. `ybresciani.com` **isn't connected yet**; once it is, it will redirect there through a separate one-page Pages site that's already set up, `ybresciani1/ybresciani-redirect`. DNS records and connection status are in `OPEN_ITEMS.md`.
