# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working rules

- When unsure about requirements, intended behavior, or design choices, ask the user instead of guessing.

## Commands

- `npm run dev` — run `src/server.ts` with `tsx watch` (auto-reload; `.env` changes need a manual restart)
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` / `npm run lint:fix` — ESLint, same rules as the frontend (see `CODE_STYLE.md`: single quotes, no semicolons, 2-space indent, trailing commas, no spaces inside `${}`). Run `lint:fix` after editing.
- `npm run build` — compile to `dist/`
- `npm start` — run the compiled `dist/server.js`
- `npm run migrate` / `migrate:status` / `migrate:create <name>` — database migrations (see Migrations); compiled: `node dist/scripts/migrate.js up|status`
- `npm run og:sync` — copy theme colours, patterns, photo-less pictures and the logo from `../gimme-frontend` into `src/og/themeArt.generated.ts` (share-link preview picture)
- `npm run db:backup` / `db:restore <folder> [--to <db>] [--force]` / `db:copy <from> <to>` — `src/scripts/db.ts`: EJSON files per collection in git-ignored `backups/`; restore and copy refuse a database that has data (restore `--force` replaces). Databases: `gimme` = production, `gimme-dev` = local development (the user's `.env`). Never point test runs at `gimme`.

There is no test runner configured yet. TypeScript is pinned to `~6.0.3` because `typescript-eslint` doesn't support TS 7 yet; keep it in sync with the frontend.

## Environment

Validated with zod in `src/config/env.ts` (server exits on missing/invalid values). Import `env` from there instead of reading `process.env`.
- `PORT` — defaults to 5080
- `PUBLIC_URL` — the site's public address (trailing slash stripped in `env.ts`): email photo links, share-link previews
- `MONGODB_URI` — MongoDB connection string
- `CLIENT_URL` — the app's address: email links, and the only other origin CORS allows (frontend lives in `../gimme-frontend`). In production `CLIENT_URL` and `PUBLIC_URL` must be `https://` addresses or the server won't start.
- `FRONTEND_DIST` — one service: serve the built frontend (relative to gimme-backend, `../gimme-frontend/dist`); unset = API only
- `JWT_ACCESS_SECRET` — at least 32 chars (refresh tokens are random strings, not JWTs)
- `NODE_ENV` — `production` makes cookies `secure`
- `TRUST_PROXY` — number of reverse proxies (default 0); passed to `app.set('trust proxy')` so rate limiting sees real IPs
- Mail (optional): `MAIL_FROM` (address only), `MAIL_FROM_NAME` (default "Gimme": every email is sent under this name, never the mailbox owner's), `SMTP_HOST`, `SMTP_PORT` (default 587; 465 = TLS), `SMTP_USER`, `SMTP_PASS`, `BREVO_API_KEY`, `PUBLIC_URL`. `src/mail/mailer.ts` picks: `BREVO_API_KEY` → Brevo's HTTPS API (Render's free plan blocks SMTP ports); else `SMTP_HOST` → nodemailer; else emails (including reset links) are printed to the server console. Brevo can't send `cid:` images (`mailer.inlineImages` = false), so wish emails link to `${PUBLIC_URL}/api/images/:id/email.jpg` (`emailPhotoUrl`; not set → theme symbol), and the "wish removed" email shows the theme symbol (the photo is deleted with the wish).
  Email HTML lives in `src/mail/templates/`, two looks:
  - `layout.ts` (`renderEmail` + `plainText`) = the dark Gimme look (gift icon, one gold button). Account emails use it: password reset and "confirm your email" (`accountEmails.ts`, one `linkEmail` factory), "this wishlist was deleted". Don't restyle it.
  - `themedLayout.ts` (`themedEmail(wish, texts, parts)` = layout + wish card + plain text; `wishText` = the wish in plain text) = the OWNER's wishlist theme (9 palettes copied from the frontend's `index.css`, keep in sync). Guest reservation emails use it ("confirm", "reserved for you"), and so do the owner's notifications (`ownerNotifications.ts`: "your wish was reserved" / "a reservation was cancelled", card says "from your wishlist" via `fromLabel`), each with a card of the wish (photo attached inline as `cid:` JPEG via `imageService.getEmailPhoto`, so it shows without a public image URL; through Brevo it's a link instead, see above; name, "from X's wishlist", price, shop link, note cut at 220 chars). Dark mode: themed emails are `color-scheme: light only` and paint every background with `bg()` (colour + same-colour gradient image), because mail apps re-colour light emails in dark mode and Gmail's apps leave background-image alone. Gmail ignores web fonts, so each display font has close fallbacks; no background patterns; a photo-less wish shows a text symbol (no SVG in email).
  Sending: `mailer.send` (awaited) or `sendInBackground(build, what)` (never awaited, logs failures). Always send a plain-text version too. Every font must support Cyrillic (Ukrainian/Russian nicknames and wish names).

## Architecture

TypeScript, Express 5 + Mongoose, ES modules (`module: NodeNext` — relative imports must use the `.js` extension even in `.ts` files).

- `src/server.ts` — entry point: connects to MongoDB, runs migrations, then listens. On SIGTERM / SIGINT (Render, Docker, `tsx watch` restarts, Ctrl+C) it stops taking connections, lets running requests finish, closes the DB and exits; forced exit after 10 s.
- `src/app.ts` — builds the app (helmet with `crossOriginResourcePolicy: cross-origin` so `/images` load on the frontend's origin; CORS with credentials; `express.json` limited to 100 KB; cookie-parser; routers; 404; `errorHandler` last). Kept separate so it can be imported without listening.
- **Everything of the API is under `/api`** (an `api` router in `app.ts`; route files and the docs below use paths WITHOUT the prefix). Page addresses (`/share/abc`, `/wishlist`, `/reservations/confirm`) belong to the frontend. `config/frontend.ts`: with `FRONTEND_DIST`, `/assets` is served immutable (a missing chunk is a real 404 so old tabs reload), other public files 1 h, every other GET gets `index.html` (`no-cache`). Helmet's CSP allows the inline theme script in `index.html` by its sha256 (computed on start), Google Fonts, `https:` / `data:` / `blob:` images; `upgrade-insecure-requests` only in production. Refresh cookie path `/api/user`. Repo root `package.json`: `npm run build` (both apps, `npm ci --include=dev`) / `npm start`.
- Dependencies: `overrides.mongodb` in package.json keeps ONE driver copy (Mongoose allows only `~7.9`, migrate-mongo's types would pull a newer one and the `MongoClient` types then clash). Move it together with Mongoose.

Requests go `routes/` → `controllers/` → `services/` → `models/`. Request bodies are validated in routes with `validateBody(schema)` (`src/middleware/validate.ts`, schemas in `src/validation/`).

### Errors
- Services throw `new AppError(status, code, message, params?)` (`src/errors/AppError.ts`): `code` is a stable id the frontend translates (`errors.<code>` in `gimme-frontend/src/lang/*.json`, add it to all three), `message` is English for logs/fallback, `params` fill numbers into the text. Zod messages are codes too (field → codes). Controllers don't catch — Express 5 forwards async errors to `src/middleware/errorHandler.ts`.
- `errorHandler` maps: `AppError` → its status; `express.json` errors (`entity.too.large` → 413, `entity.parse.failed` → 400) → `validationFailed`; `ZodError` → 400 with `errors` (field → messages); Mongo duplicate key → 409; `CastError` → 404; else 500.
- Responses: `{ data: ... }` on success, `{ code, message, params?, errors? }` on error. Unknown routes → `notFound` (404 JSON).
- Rate limits: `limiter(minutes, limit, options?)` (`middleware/rateLimit.ts`) → 429 `tooManyRequests` unless the route gives its own message.
- Shared helpers: `escapeHtml` (`utils/html.ts`), `currentUserId(req)` (after `requireUser`), `tokenSchema` for every `{ token }` body, `linkExpiredError` for used / expired email links.

### Auth
- Access JWT (15 min, cookie `gimme_access`) + random refresh token (30 days, cookie `gimme_refresh`, path `/api/user`). Both httpOnly, sameSite lax.
- Refresh, password-reset and email-confirm tokens are random strings stored only as sha256 hashes in `authtokens` (`type: 'refresh' | 'password_reset' | 'email_verify'`, TTL index on `expiresAt`). Always filter by `type`. `POST /user/refresh` deletes the used token and issues a new pair (one-time use).
- Password reset: `forgot` always answers the same (no email enumeration), keeps only the newest link (1 h), sends without awaiting, and is rate-limited (5 / 15 min / IP) plus per account: first email + 2 resends per 24 h (`user.passwordResetSends`), over the limit it silently sends nothing. `reset` consumes the token, sets the new hash and deletes **all** the user's tokens (logs out every device).
- Login / sign-up limits (`userRoutes.ts`, express-rate-limit, in memory): login counts only FAILED attempts, 5 / 15 min per email (key = normalised email, any email, so no enumeration) + 20 / 15 min per IP → 429 `tooManyLogins` (`params.minutes`); sign-up 3 / hour per IP, only created accounts count → 429 `tooManySignups`. Testing: restart the test server to clear the counters.
- Input rules: email ≤ 254 chars, lowercased; password 8 chars to **72 bytes** (bcrypt ignores bytes past 72, so the limit is in bytes, not characters).
- `requireUser` middleware verifies the access cookie and sets `req.user.id` (typed in `src/types/express.d.ts`).
- Passwords hashed with bcrypt (`User.passwordHash`, `select: false` — use `.select('+passwordHash')`).

### Routes (`/user`)
- `POST /user` register `{ email, nickname, password }` → creates user + default wishlist, sets cookies
- `POST /user/login` `{ email, password }` — login is by email only
- `POST /user/refresh`, `POST /user/logout`
- `POST /user/password/forgot` `{ email }` → emails `${CLIENT_URL}/reset-password?token=...`
- `POST /user/password/reset` `{ token, password }`
- `GET /user/me`, `PATCH /user/me` `{ nickname?, theme?, language? }` (at least one), `DELETE /user/me` `{ password }` (requireUser; wrong password → 403)
- `PUT /user/me/notifications` `{ enabled }` (requireUser). Sign-up never needs a confirmed email; notifications do. Unconfirmed + on → saves `notifyReservations: true` and emails `${CLIENT_URL}/verify-email?token=...` (24 h, newest only; first email + 2 resends per 24 h per account via `takeLinkEmailSlot` on `user.emailVerifySends` → 429, DTO `newLinkAvailableAt`). `POST /user/email/verify` `{ token }` (public, 30/15 min/IP) sets `emailVerifiedAt`. Owner emails go out only when `notifyReservations && emailVerifiedAt` (`reservationService.notifyOwner`, after confirm and cancel; never says who).

### Routes (`/wishlist`)
- `GET /wishlist/me` (requireUser) → `{ id, title, shareSlug }` of the user's wishlist (created on the fly if missing, `wishlistService.getMyWishlistDoc`).
- `GET/POST /wishlist/me/items`, `PATCH/DELETE /wishlist/me/items/:itemId` (requireUser; DELETE takes optional `{ reason }`). Lists (owner + guest) sort by `LIST_ORDER` = `position` asc (models/item.ts): a new wish gets `-Date.now()` → always first; `PUT /wishlist/me/items/order` `{ ids }` (must be exactly the active list, else 409) sets 0..n-1 via bulkWrite. Old items got a position in migration `20261211000001-item-positions`. Create/edit bodies go through `itemBody(schema)` (`src/middleware/itemBody.ts`), not `validateBody`: JSON, or multipart with a `data` JSON string part + optional `image` file part (multer, memory, 5 MB). Only one of file / `imageUrl` / `removeImage` per request.
- `POST /wishlist/me/items/link-preview` `{ url, timeZone? }` (requireUser, 30/15 min per account) → `{ imageUrl, title, price }` read from a shop page (`linkPreviewService` → `pageMeta.readPageMeta`); never fails because of the page (all null instead). Shopify prices by the request's country (= the server's): when the page's `Shopify.country` differs from the person's (`utils/country.ts` `personsCountry`: `CF-IPCountry` from Cloudflare in front of Render, else the `timeZone` the form sends, mapped with Node's Intl data), the page is read again with `?country=XX`, so the wish gets the currency the person sees on the page.
- `GET /images/:id` (public) — serves the stored WebP with `Cache-Control: immutable`. `GET /images/:id/email.jpg` — the email-sized JPEG (for Brevo emails).

### Routes (`/share`)
- `GET /share/:slug` (public, 60/min/IP, `Cache-Control: no-store`) → `{ title, ownerNickname, theme, items }` (`shareService`). Items use the same `toItemDto` as the owner's list, so guests also get `isReserved` only. Never add the owner's email or id here. Unknown slug or deleted owner → 404.
- `POST /share/:slug/items/:itemId/reservation` `{ email }` (public, 10/hour/IP, `optionalUser` from `middleware/requireUser.ts`) → 202 + "confirm" email.
- `GET /share/:slug/preview.jpg` (public, 60/min/IP, cached a day) → the link-preview picture (user's pick: owner's theme, logo, "<nickname>’s wishlist", "Open the list →" in the owner's language, NO description line). `og/shareCard.ts`: satori lays it out (fonts = `@fontsource` woff files, one satori name per subset file, listed as a stack, because satori keeps one font per name + weight), the page background (colour, tiled pattern, Midnight / Burgundy gradients hand-copied from `.app-bg`) is plain SVG, resvg draws it, sharp makes the JPEG; in-memory cache of 60. Speed matters (messengers give up after a few seconds, Render's free CPU is slow): fonts load on start, the share page starts drawing its picture, and the picture box's shadow is a pre-blurred quarter-size PNG per corner radius (a full-size blur took ~90% of the time). Title: one line down to 60px, else two lines; one-weight fonts asked for bold (Pacifico) get a fake-bold outline like the browser; emoji are dropped from the picture. `CARD_VERSION`: raise it when the design changes. `config/frontend.ts` puts the og/twitter tags into `index.html` for `/share/:slug` (`PUBLIC_URL` or the request's address; unknown link → plain page). Theme tokens, patterns, pictures and the logo come from the frontend via `npm run og:sync` (`scripts/syncThemeArt.ts` → `og/themeArt.generated.ts`, don't edit): rerun it after changing them in `index.css`.

### Reservations (`reservationService`, routes `/reservations`)
- Flow: request → "confirm" email (24 h link, `reservationrequests`, newest per item+email only) → `POST /reservations/confirm { token }` → item.reservation set atomically (`reservation: null` filter: first confirm wins) → "reserved for you" email with a never-expiring cancel link → `POST /reservations/cancel { token }` (finds the item by `reservation.cancelTokenHash`, sparse unique index). Confirm/cancel are POSTs from frontend pages because mail scanners open GET links. Read-only `POST /reservations/cancel/info { token }` describes a cancel link before the click. Results include the owner's `theme` (pages show it). All 30/15 min/IP.
- 3 per email per wishlist: `reservationquotas` counter taken by a conditional upsert (`count < 3`; at the limit the upsert hits the unique index → E11000 = limit). Released on cancel and when the item update loses a race. Emails are normalized (trim + lowercase) in the zod schema.
- Owner can't reserve: logged-in owner or the owner's email → 403 at request (user's choice: no confirm email to the owner; it does tell someone who types the owner's exact email that it's theirs), checked again at confirm.
- An item leaving the list (archived or deleted) goes through `endReservations`: drops its pending requests and gives the guest's slot back. Account deletion: `clearReservationsForOwner` (before items are deleted) collects reserved items per guest email, deletes requests + quotas, and returns a sender that emails each guest once ("this wishlist was deleted") after the user is gone.
- Testing tip: run a second server with `SMTP_HOST= PORT=3100 TRUST_PROXY=1` so emails (with tokens) print to its console instead of going out, and send a different `X-Forwarded-For` per request to stay under the rate limits (API paths start with `/api`). For a browser test of the whole app on one port: `npm run build` in a copy of the repo (not in place: `npm ci` would replace node_modules under the running dev servers), then start it with `FRONTEND_DIST=../gimme-frontend/dist CLIENT_URL=http://127.0.0.1:3100 PORT=3100 SMTP_HOST= BREVO_API_KEY=`. On Windows stop it by PID: stopping the shell leaves the node child running.

### Items & images
- Limits live in `src/config/limits.ts` (30 items per wishlist, lengths, image sizes). Item DTO never exposes `reservation`, only `isReserved`.
- **30-item limit is race-safe:** `itemService.createItem` first does a conditional `$inc` on `wishlist.itemCount` (filter `itemCount < 30`; every wishlist has the field since migration `20261211000002`), and gives the slot back if anything later fails. `deleteItem` decrements (`freeSlot`). Keep `itemCount` in sync whenever items are created/deleted.
- Reserved wishes (product rule): name locked; `url` locked once set (an empty one can be filled once); `altUrl` ("Alternative link") is free and stays after the reservation ends. `updateItem` checks this up front and again in the write filter (`reservation: null` when a free wish's name/link changes, `url: null` when a reserved wish gets its first link → 409 "just reserved"). After a change the guest gets `wishUpdatedEmail` (`notifyGuestWishUpdated`, parts marked "Updated" via the card's `changed`).
- Delete: free wish → plain delete (`reservation: null` filter; reserved without a reason → 409). `{ reason: 'gifted' }` → archived (`archivedAt`, `archivedReason`; hidden from every list, decrements `itemCount`, keeps photo + reservation so the cancel link says gifted). `{ reason: 'changed_mind' }` → deleted, guest gets `wishRemovedEmail` (`prepareGuestWishRemoved` reads the photo BEFORE it's deleted). Both release the guest's quota. Every item query for lists / reservations filters `archivedAt: null`.
- Price is `{ amount (integer minor units), currency (ISO 4217, from `Intl.supportedValuesOf`) }` or null.
- Fetching user links: `services/webFetch.ts` `fetchUrl` (SSRF guard, redirects, timeout, size cap: `overLimit: 'error'` for images, `'truncate'` + gzip/br for pages) is shared by photos and link previews. `services/pageMeta.ts` reads a page with regexes (no HTML parser): meta tags, `image_src`, `<title>`, JSON-LD Product; when the link names a product version (Shopify `?variant=…`) and a JSON-LD product's own link has the same parameters, that version's price, photo and name win over `og:*` (which describe the default version); cleans the shop name out of titles, skips logo pictures, and returns nothing for a page with no product name, price or Product (home / bot-check pages). A photo link that opens a page downloads that page's photo instead.
- Photos: `imageService.saveImage(ownerId, source)` takes a file buffer or a URL. URLs are **downloaded by the server** (shops that block hotlinking) through an SSRF guard: http(s) only, every resolved IP (and literal IPs, and each of ≤3 redirects) checked against private/loopback/link-local ranges, 10 s timeout, 5 MB cap. Everything goes through sharp: EXIF rotate, fit 1200×1200 (proportions kept), WebP; `saveImage` returns `{ id, aspect }` and the item stores `imageAspect` (height/width) so the frontend can reserve space. Images are immutable (a new photo = new document; the old one is deleted after the item is saved), one per item at most. `images` is a separate collection so listing items never loads bytes.

### Migrations (migrate-mongo)
- One file per data change in `src/migrations/`, named `YYYYMMDDHHmmss-name.ts` (UTC; file-name order = run order). Make one with `npm run migrate:create <name>`. Each exports `up(db)` (`MigrationDb` = the native driver's Db) and `down = forwardOnly`: **forward-only**, a fix is a new migration (take a backup with `npm run db:backup` before a release: M0 has no automatic backups).
- **They run automatically on server start**, before `listen` (`server.ts` → `config/migrations.ts` `runMigrations`, on the app's own Mongoose connection); a failing migration stops the start. The `changelog` collection records what ran; `changelog_lock` (TTL 120 s) keeps two servers from running them at once: a second one waits and retries (~3 min) instead of failing.
- Migration files import ONLY `config/migrationKit.ts` (type + `forwardOnly`), never the runner: migrate-mongo loads each file on its own and would load the runner twice (`config.set is not a function`).
- Dev runs the `.ts` files (tsx), production the compiled `dist/migrations/*.js`; migrate-mongo stores the full file name, so `alignChangelog` renames `.ts` ↔ `.js` entries before every run (otherwise everything would run again after a build).
- Write migrations with the driver (`db.collection(...)`), not Mongoose models: models change later, a migration must keep doing what it did. Make them safe to re-run when possible (`$exists: false` filters, `indexExists` checks).
- Mongoose still creates the indexes declared in models on start; dropping an index = remove it from the model AND drop it in a migration.

### Data
- `users` — email (unique, lowercase; the only login identifier), nickname, passwordHash, theme, emailVerifiedAt, notifyReservations
  - `language` — `'en' | 'ru' | 'uk'` (`src/config/languages.ts`), default 'en', picked at sign-up. ALL emails about a wishlist (owner's and guests') use the OWNER's language: `languageOf(user.language)` (lean queries skip defaults). Email wording lives in `src/mail/texts/{en,ru,uk}.ts` (`EmailTexts = typeof en`; "\n" = line break, `**x**` = bold via `toHtml`); prices use `formatPrice(price, language)`. RU/UK texts: polite «вы/ви», gender-neutral (no past-tense verbs with a nickname as subject).
  - `theme` — one of `THEMES` (`src/config/themes.ts`, keep in sync with the frontend's `src/theme/themes.ts`) or null = never picked. Guests see `theme ?? DEFAULT_THEME`. The view (photo/card/list) is deliberately not stored: it's per device.
  - `nickname` is a display name only ("Anna Meow's wishlist"): free format (spaces, any case, emoji), **not unique**, 2–30 chars after trimming and collapsing whitespace. Never look users up by nickname — guests reach a wishlist only through its share link.
- `wishlists` — ownerId (indexed, not unique: multiple lists planned), title, shareSlug (unique nanoid), itemCount. One is created on register via `wishlistService.createDefaultWishlist`.
- `items` — wishlistId, ownerId, title, url, altUrl, archivedAt, archivedReason, imageId, imageAspect, price, note, reservation (`{ email, reservedAt, cancelTokenHash }` or null). Indexes `{ wishlistId, createdAt: -1 }`, `reservation.cancelTokenHash` (unique, sparse).
- `reservationrequests` — tokenHash, itemId, wishlistId, email, expiresAt (TTL). `reservationquotas` — wishlistId + email (unique), count.
- `images` — ownerId, contentType, data (Buffer), size, width, height.
- Account deletion is a hard delete (`userService.deleteAccount`): items → images → wishlists → tokens → user (user last so a retry can finish).
