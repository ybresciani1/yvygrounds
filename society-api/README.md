# Garden Society API

Cloudflare Worker behind the **Garden Society** section of yvygrounds.com: members send journal
entries, project updates and compost photos (with a passcode); Yvy approves them on
`society-admin.html` and logs compost temperatures there.

It also runs the **guestbook**: anyone can sign (no passcode, first name only), and entries stay
pending until Yvy approves them on `society-admin.html` → Guestbook. Spam guards: a hidden trap field,
a minimum time on the form, no links/emails/phone numbers, 3 signings per visitor per hour (tracked by a
hash of the address, not the address), and a cap of 200 waiting entries.

Also: the "You are visitor #…" counter (`/api/visit`, total visits; the same address within 30 minutes is one visit), arcade high
scores (`/api/scores`, 3-letter initials, rude ones blocked, impossible scores refused per game in
`GAMES`), the Critter Corner pet counter (`/api/pets`, batched, 600 pets per visitor an hour; critters listed in
`CRITTERS`), and the Rabbit & Frog hall of fame (`/api/hall`; Yvy adds students and photos on the admin
page, photos stored in KV under `hall/`).

- **Worker**: `src/index.js` (routes listed at the top of the file)
- **Database**: Cloudflare D1 `yvygrounds-society` (tables in `migrations/`)
- **Photos**: Workers KV namespace `yvygrounds-society-photos` (free tier, no card needed; only approved photos are public)
- **Address**: `https://api.yvygrounds.com` (set in `wrangler.jsonc` and in `js/data.js` → `society.api`)

## Secrets (never committed)

| Name | What it's for |
|---|---|
| `SOCIETY_PASSCODE` | What members type on the submit form. Share it in person; change it any time. |
| `ADMIN_PASSWORD` | What Yvy types on `society-admin.html`. Use a long one. 8 wrong tries locks it for 15 minutes. |

20 wrong Society passcodes from one address in 15 minutes also means a 15 minute break (higher, because a
whole school can share one address). Dates sent to the API have to be real days that have already happened.

## First deploy

```bash
cd society-api
npm install
npx wrangler login                                  # opens a browser to sign in to Cloudflare
npx wrangler d1 create yvygrounds-society           # copy the database_id into wrangler.jsonc
npx wrangler kv namespace create yvygrounds-society-photos   # copy the id into wrangler.jsonc
npm run migrate:remote                              # creates the tables
npx wrangler secret put SOCIETY_PASSCODE            # type it when asked
npx wrangler secret put ADMIN_PASSWORD              # type it when asked
npm run deploy                                      # also sets up api.yvygrounds.com
```

To change the passcode later, run `npx wrangler secret put SOCIETY_PASSCODE` again (takes effect right away).

## Updating (after a new migration, e.g. `0002_guestbook.sql`)

```bash
cd society-api
npm run migrate:remote   # adds the new tables; already-applied migrations are skipped
npm run deploy
```

## Local testing

```bash
cd society-api
npm run migrate:local
npm run dev            # API on http://localhost:8787
```

Put throwaway test values in `society-api/.dev.vars` (git-ignored):

```
SOCIETY_PASSCODE=some-test-passcode
ADMIN_PASSWORD=some-test-admin-password
```

On localhost the site uses this local API automatically. `npm run dev` accepts the site on `http://localhost:8080`.
The `society-api-local` setup in `.claude/launch.json` only accepts port 8093 (`yvygrounds-3`) and keeps its data in
`.wrangler/state`, the same place `npm run migrate:local` sets up.
