# Gimme — backend

REST API for **Gimme**, a wishlist app.

- A **user** signs up and automatically gets an empty wishlist.
- They add the gifts they want and share the list by a private link.
- **Guests** don't need an account: they open the link, see the list, and reserve a gift so two people don't buy the same thing.
- The owner sees *that* an item is reserved, but never *who* reserved it.

> **Status:** roadmap steps 1–7 are done: accounts, items with photos, sharing, guest reservations with emails, owner notifications, drag-and-drop ordering, English / Russian / Ukrainian, filling a wish from its shop link, and database migrations. Release preparation is next (see [Roadmap](#roadmap)).

The frontend lives in [`../gimme-frontend`](../gimme-frontend).

## Stack

- Node.js + **TypeScript** (ES modules, `strict`)
- **Express 5**
- **MongoDB** + **Mongoose**
- **zod** for request validation
- **JWT** in httpOnly cookies, **bcrypt** for passwords
- **nodemailer** (SMTP) or the **Brevo** API for email (falls back to printing emails to the console in development)

## Getting started

Requires Node.js 20+ and a MongoDB instance (local or Atlas).

```bash
npm install
cp .env.example .env     # then fill in the values
npm run dev              # API at http://localhost:3000/api (or your PORT)
```

**One service:** the API lives under `/api`. With `FRONTEND_DIST` set, the same server also serves the built frontend (every other address gets the app's page), so app and API share one address and its cookies. That's how it runs in production; from the repo root:

```bash
npm run build            # installs and builds gimme-frontend, then gimme-backend
npm start                # gimme-backend/dist/server.js (set FRONTEND_DIST=../gimme-frontend/dist)
```

Locally you usually run the two dev servers instead (`npm run dev` here and in `gimme-frontend`): Vite forwards `/api` to this server, so the browser sees one address there too.

| Script | What it does |
|---|---|
| `npm run dev` | Run `src/server.ts` with auto-reload (`tsx watch`). Restart manually after editing `.env`. |
| `npm run typecheck` | Type-check without emitting |
| `npm run lint` / `npm run lint:fix` | Check / auto-fix code style (same rules as the frontend, see [CODE_STYLE.md](CODE_STYLE.md)) |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled build |
| `npm run db:backup` / `db:restore` / `db:copy` | Database backups and copies, see [Databases and backups](#databases-and-backups) |

### Environment variables

Validated on startup. The server exits with a list of problems if any are missing or invalid.

| Variable | Required | Description |
|---|---|---|
| `PORT` | no (5080) | HTTP port |
| `TRUST_PROXY` | no (0) | Number of reverse proxies in front of the app: `0` locally, usually `1` on Render / Railway / behind Nginx. Needed so rate limiting sees real client IPs. Don't set it higher than the real number of proxies, or clients can fake their IP. |
| `MONGODB_URI` | yes | MongoDB connection string |
| `CLIENT_URL` | yes | The app's address, used to build links in emails (`http://localhost:5173` locally, the site's address in production). Also the only other origin CORS allows. |
| `FRONTEND_DIST` | no | Built frontend to serve from this server (one service), relative to `gimme-backend`: `../gimme-frontend/dist`. Not set → API only. The server won't start if the folder has no `index.html`. |
| `JWT_ACCESS_SECRET` | yes | ≥ 32 chars |
| `JWT_REFRESH_SECRET` | yes | ≥ 32 chars |
| `NODE_ENV` | no (`development`) | `production` makes cookies `Secure` (HTTPS only) |
| `MAIL_FROM` | no | Sender address, e.g. `no-reply@gimme.app` (a name in it is ignored). With Gmail use the account's own address or a verified alias; left as the placeholder, `SMTP_USER` is used |
| `MAIL_FROM_NAME` | no | Sender name shown in inboxes, default `Gimme` |
| `SMTP_HOST` | no | SMTP server (e.g. `smtp.gmail.com`). With neither `BREVO_API_KEY` nor `SMTP_HOST`, emails are **printed to the server console**. Handy in dev for copying reset links. |
| `SMTP_PORT` | no (587) | 465 = implicit TLS |
| `SMTP_USER`, `SMTP_PASS` | no | SMTP credentials |
| `BREVO_API_KEY` | no | Send through [Brevo](https://www.brevo.com)'s HTTPS API instead of SMTP (wins over `SMTP_HOST`). Use it where SMTP ports are blocked, e.g. **Render's free plan**. Restricted key with transactional email access is enough; `MAIL_FROM` must be a sender verified in Brevo. |
| `PUBLIC_URL` | no | The app's public address, e.g. `https://your-app.onrender.com`. Brevo can't put a photo inside the email, so wish emails sent through it load the photo from `${PUBLIC_URL}/api/images/:id/email.jpg`. Not set → the theme symbol is shown instead. Also the address in share-link previews (`og:image`); not set → taken from the request. |

### Sending emails

The server picks one way to send, on startup, and says which in its log:

| Settings | Sends through | Log line | Use it for |
|---|---|---|---|
| `BREVO_API_KEY` set | Brevo's HTTPS API (port 443) | `Mail: sending through the Brevo API…` | Hosting that blocks SMTP (Render's free plan) |
| else `SMTP_HOST` set | SMTP (e.g. Gmail) | `Mail: SMTP ready (…)` | Local development, paid hosting |
| neither | nothing: emails are printed to the console | `Mail: neither BREVO_API_KEY nor SMTP_HOST is set…` | Development and tests without real emails |

Emails are always sent under the name `MAIL_FROM_NAME` ("Gimme"). A failed email never breaks a request: it is logged as `Failed to send … email`.

**Gmail (SMTP)**
1. Turn on 2-step verification in the Google account, then create an **App Password** (Google Account → Security → App passwords).
2. `.env`:
   ```
   MAIL_FROM=you@gmail.com
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=you@gmail.com
   SMTP_PASS=the 16-letter app password
   ```
3. Limit: about **500 recipients a day**; over it Gmail stops sending for up to 24 h.

> **Render's free plan blocks SMTP** (ports 25, 465, 587) since September 2025, so Gmail can't be used there: use Brevo, or a paid instance (465 / 587 allowed).

**Brevo (HTTPS API)**: free plan, **300 emails a day**, no domain needed.
1. Sign up at brevo.com and pick the **Free** plan.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: name `Gimme`, your email; confirm it from that inbox. The "freemail domain is not recommended / DKIM / DMARC" warning can't be fixed without your own domain: ignore it.
3. **SMTP & API → API Keys → Generate**: choose **Restricted**, turn on **Transactional email** only. Copy the key (shown once).
4. `.env` (the `SMTP_*` lines can stay, they're ignored while the key is set):
   ```
   MAIL_FROM=you@gmail.com            # the sender verified in step 2
   BREVO_API_KEY=xkeysib-…
   PUBLIC_URL=https://your-app.onrender.com       # production only
   ```
5. What guests see: Brevo replaces a Gmail sender with its own address, e.g. `Gimme <you@12345678.brevosend.com>`. This is expected; such emails pass the inbox checks and land in the inbox.
6. Photos: Brevo can't attach a photo inside the email, so wish emails load it from `PUBLIC_URL/api/images/:id/email.jpg`. Without `PUBLIC_URL` (e.g. locally), they show the theme symbol. The "wish was removed" email always shows the symbol, because the photo is deleted with the wish.
7. To go back to SMTP, empty `BREVO_API_KEY=` and restart.

**Own domain later (Resend or Brevo)**: with a domain, add it in the provider, create the DNS records it shows (DKIM, SPF, DMARC), wait for "Verified", then send from `no-reply@yourdomain`. The sender is no longer rewritten and delivery is the most reliable. Resend works over SMTP (`SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`, `SMTP_USER=resend`, `SMTP_PASS=` API key), so on Render's free plan it would need its HTTPS API added the same way as Brevo; with Brevo only `MAIL_FROM` changes.

`.env` changes need a server restart (`tsx watch` doesn't reload them).

### Databases and backups

One Atlas cluster, two databases. The database is the last part of `MONGODB_URI` (`…mongodb.net/gimme?…`).

| Database | Used by |
|---|---|
| `gimme` | **Production**: the real data |
| `gimme-dev` | Local development and testing (a copy of `gimme`, made 2026-12-14) |

The free Atlas plan (M0) has **no automatic backups**, so take one yourself **before every release** (a release may run new migrations) and before any risky change:

```bash
npm run db:backup                              # the database in MONGODB_URI → backups/<db>_<UTC time>/
npm run db:restore gimme_2026-12-14_1512       # back into the database in MONGODB_URI; refuses if it has data
npm run db:restore <folder> --to gimme-check   # into another database, e.g. to look at an old backup
npm run db:restore <folder> --force            # REPLACES the backed-up collections in a database that has data
npm run db:copy gimme gimme-dev                # one database into another; refuses if the target has data
```

- Plain Node scripts (`src/scripts/db.ts`), no MongoDB tools to install. One EJSON file per collection (ids, dates and photo bytes keep their types) plus its indexes.
- To back up **production**, run it with production's `MONGODB_URI` (e.g. `MONGODB_URI=… npm run db:backup`, or put it in `.env` for that one command).
- `backups/` is git-ignored: backups hold real emails and password hashes. Keep a copy somewhere safe outside the project too.
- A fresh `gimme-dev`: drop it in Atlas, then `npm run db:copy gimme gimme-dev`. Restarting the app on an empty database is fine as well: migrations and indexes are created on start.

## Project structure

```
src/
  server.ts            entry: connect DB, run migrations, start listening; clean shutdown on SIGTERM / SIGINT
  app.ts               express app: helmet (+ CSP for the pages), CORS, JSON (100 KB), cookies, API under /api, frontend, 404, error handler
  config/              env.ts (validated env), db.ts, frontend.ts (serving the built frontend), limits.ts (30 items, lengths, image sizes), themes.ts (theme ids)
  routes/              URL → middleware → controller
  controllers/         HTTP in/out only (status codes, cookies)
  services/            business logic, throws AppError
  models/              Mongoose schemas
  validation/          zod schemas for request bodies
  middleware/          validateBody, itemBody (JSON or multipart + image), requireUser, errorHandler
  errors/AppError.ts   error with an HTTP status
  mail/mailer.ts       Brevo, SMTP or console mailer
  og/                  share-link preview picture (shareCard.ts) + theme art copied from the frontend (npm run og:sync)
  utils/tokens.ts      JWT, random tokens, auth cookies
```

A request goes `route → validateBody → (requireUser) → controller → service → model`. Errors thrown anywhere end up in `errorHandler`, which turns them into the response.

---

# API reference (for the frontend)

**Every path below is under `/api`**: `GET /share/:slug` means `GET /api/share/:slug` on the app's own address (`http://localhost:5173/api/…` through Vite in development, `http://localhost:3000/api/…` straight to the backend). All bodies are JSON, except item create/edit with a photo file (multipart, see items). `imagePath` values in item DTOs are under `/api` too: `/images/66f…` → `/api/images/66f…`.

## How auth works

Login state lives in **two httpOnly cookies** that the server sets and clears. JavaScript can't read them; the browser sends them automatically.

| Cookie | Lifetime | Sent to | Purpose |
|---|---|---|---|
| `gimme_access` | 15 min | every path | Proves who you are on protected endpoints |
| `gimme_refresh` | 30 days | `/api/user/*` only | Gets a new access cookie when the old one expires |

Both cookies are `HttpOnly` and `SameSite=Lax`, plus `Secure` in production.

**What the frontend must do:**

1. **Send cookies on every request.** Use `fetch(url, { credentials: 'include' })`, or `withCredentials: true` in axios. Without this, nothing auth-related works.
2. **On app start**, call `GET /user/me`. A `200` means logged in (and gives you the user). A `401` means try a refresh first (below), then treat the user as logged out.
3. **When a protected call returns `401` with `"Not authenticated"`:** call `POST /user/refresh` **once**, then retry the original request. If the refresh also fails, the user is logged out, so send them to login. Don't retry in a loop.
4. The frontend never stores tokens (no localStorage). The cookies are the session.

## Response format

```jsonc
// success
{ "data": { ... } }           // or { "message": "..." } for actions with nothing to return

// error
{ "code": "wishLimit", "message": "English text", "params": { "max": 30 } }   // params only when the text needs numbers

// validation error (400)
{
  "code": "validationFailed",
  "message": "Validation failed",
  "errors": {                   // field → list of codes
    "email": ["emailInvalid"],
    "password": ["passwordTooShort"]
  }
}
```

**Errors are codes.** `code` (and every field code in `errors`) is a stable id the frontend translates (`errors.<code>` in `gimme-frontend/src/lang/*.json`); `message` is English, for logs and as a last fallback. A new code needs a translation in every language file. The English messages quoted below are what `message` says.

The `User` object returned by the endpoints:

```ts
type User = {
  id: string        // MongoDB id
  email: string     // always lowercase
  nickname: string  // display name
  theme: ThemeId | null  // the wishlist's look, also shown to guests; null = never picked
  language: 'en' | 'ru' | 'uk'  // the app's and emails' language, also shown to guests; default 'en'
  emailVerified: boolean       // confirmed through the link sent when notifications were first turned on
  notifyReservations: boolean  // the notifications switch; true + emailVerified false = waiting for the link
  newLinkAvailableAt: string | null  // while waiting: the daily confirm-email limit is used up until then (ISO)
  newLinksLeft: number               // while waiting: confirm emails that can still be sent today (show next to "Send again")
}

type ThemeId = 'pink' | 'mono' | 'strict' | 'neon' | 'funny' | 'forest' | 'sky' | 'burgundy' | 'cat'
```

The password (or its hash) is never returned.

## Field rules

| Field | Rules |
|---|---|
| `email` | Valid email, max **254** chars. Spaces trimmed, stored **lowercase**, so login is case-insensitive. Unique: one account per email. |
| `password` | Min **8** characters, max **72 bytes**. That's 72 Latin letters, but fewer with emoji or non-Latin letters (emoji = 4 bytes, Cyrillic = 2). No complexity rules. |
| `nickname` | Display name only ("Anna Meow's wishlist"). **2–30** characters, any characters (spaces, upper/lower case, emoji). Spaces around it are trimmed and repeated spaces inside collapse to one. **Not unique**, not used for login, and users can't be searched by it. |

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/user` | — | Register |
| POST | `/user/login` | — | Log in |
| POST | `/user/refresh` | refresh cookie | Renew session |
| POST | `/user/logout` | — | Log out |
| POST | `/user/password/forgot` | — | Send password reset email |
| POST | `/user/password/reset` | — | Set new password from email link |
| POST | `/user/email/verify` | — | Confirm the email (token from the email link) |
| GET | `/user/me` | ✅ | Current user |
| PATCH | `/user/me` | ✅ | Change nickname and/or theme |
| PUT | `/user/me/notifications` | ✅ | Turn email notifications on / off |
| DELETE | `/user/me` | ✅ | Delete account |
| GET | `/wishlist/me` | ✅ | Current user's wishlist (share link slug) |
| GET | `/wishlist/me/items` | ✅ | List items (owner's order) |
| PUT | `/wishlist/me/items/order` | ✅ | Save a new order (drag-and-drop) |
| POST | `/wishlist/me/items` | ✅ | Add item (optionally with a photo) |
| PATCH | `/wishlist/me/items/:itemId` | ✅ | Edit item / change or remove photo |
| DELETE | `/wishlist/me/items/:itemId` | ✅ | Delete item (a reserved one needs a reason) |
| GET | `/share/:slug` | — | Guest view of a wishlist (by share link) |
| GET | `/share/:slug/preview.jpg` | — | The link's preview picture for messengers (JPEG 1200×630) |
| POST | `/share/:slug/items/:itemId/reservation` | — | Guest asks to reserve a wish → "confirm" email |
| POST | `/reservations/confirm` | — | Confirm a reservation (token from the email) |
| POST | `/reservations/cancel/info` | — | Read-only: which wish a cancel link is for (shown before the click) |
| POST | `/reservations/cancel` | — | Cancel a reservation (token from the email) |
| GET | `/images/:id` | — | Item photo (WebP) |
| GET | `/images/:id/email.jpg` | — | Same photo as a small JPEG, for emails sent through Brevo |
| GET | `/health` | — | Liveness check |

---

### `POST /user` — register

Creates the account and its empty wishlist, and logs the user in by setting the cookies.

```json
{ "email": "anna@mail.com", "nickname": "Anna Meow", "password": "secret123", "theme": "cat", "language": "uk" }
```

`theme` and `language` are optional (picked on the sign-up page; missing = `null` / `'en'`).

| Status | Body |
|---|---|
| **201** | `{ "data": User }`, cookies set |
| 400 | Validation failed (see field rules) |
| 409 | `"Email is already registered"` |
| 429 | `tooManySignups`: 3 new accounts per hour per IP (only accounts actually created count) |

### `POST /user/login`

Login is **by email only**.

```json
{ "email": "anna@mail.com", "password": "secret123" }
```

| Status | Body |
|---|---|
| **200** | `{ "data": User }`, cookies set |
| 400 | Validation failed |
| 401 | `"Invalid email or password"`. The message is the same whether the email doesn't exist or the password is wrong. |
| 429 | `tooManyLogins` (`params.minutes` = 15). Only FAILED logins count: 5 per 15 min per email (any typed email, account or not, so it reveals nothing) and 20 per 15 min per IP. Over the email limit even the right password is refused until the window ends. Counters are in memory: a restart clears them, and several server instances would each count separately. |

### `POST /user/refresh`

No body. Uses the `gimme_refresh` cookie. Each refresh token works **once**: a successful call sets new cookies, and the old token stops working.

| Status | Body |
|---|---|
| **200** | `{ "data": User }`, new cookies set |
| 401 | `"Not authenticated"` (no cookie) or `"Session expired"` (unknown, used or expired token). Cookies are cleared. |

### `POST /user/logout`

No body. Always succeeds, even if already logged out. Revokes the refresh token and clears the cookies.

| Status | Body |
|---|---|
| **200** | `{ "message": "Logged out" }` |

### `POST /user/password/forgot`

```json
{ "email": "anna@mail.com" }
```

If the account exists, it gets an email with a link to `${CLIENT_URL}/reset-password?token=…`.

- **Always** returns the same 200, whether the email is registered or not, so nobody can check which emails have accounts. Show a neutral message like "If this email is registered, we sent you a link".
- The link is valid for **1 hour** and works **once**. Requesting another link cancels the previous one.
- **Rate limit:** 5 requests per 15 minutes per IP. Then `429`.
- In dev (no `SMTP_HOST`), the email and link are printed in the backend console.

| Status | Body |
|---|---|
| **200** | `{ "message": "If this email is registered, a reset link has been sent" }` |
| 400 | Validation failed |
| 429 | `"Too many requests, try again later"`. The `RateLimit` response header says when to retry. |

### `POST /user/password/reset`

The frontend needs a **`/reset-password` page**. It reads `token` from the URL query and sends it with the new password.

```json
{ "token": "<token from the link>", "password": "newSecret123" }
```

On success the password changes and the user is **logged out on every device**, so send them to the login page.

| Status | Body |
|---|---|
| **200** | `{ "message": "Password updated. Please log in again" }`, cookies cleared |
| 400 | Validation failed (password rules), or `"Reset link is invalid or expired"` (wrong, used, replaced or older than 1 h) |

### `GET /user/me` 🔒

| Status | Body |
|---|---|
| **200** | `{ "data": User }` |
| 401 | `"Not authenticated"`: no access cookie, or it expired. Try refresh. |
| 404 | `"User not found"`: the account was deleted (e.g. from another device) |

### `PATCH /user/me` 🔒 — change nickname, theme and/or language

Send any of the fields; the others stay as they are.

```json
{ "nickname": "Anna 🐱", "theme": "pink", "language": "ru" }
```

`theme` is stored on the account, so it follows the user to other devices and guests see the wishlist in it. It starts as `null` (never picked): the frontend should then save the theme it already uses locally. The view (photo / card / list) is not stored on the server, it stays per device.

`language` works the same way: every email about this wishlist (to the owner and to guests) is written in it, and guests see the wishlist pages in it.

| Status | Body |
|---|---|
| **200** | `{ "data": User }` (updated) |
| 400 | Validation failed: bad nickname, unknown theme or language, or `"Nothing to update"` (empty body) |
| 401 | `"Not authenticated"` |
| 404 | `"User not found"` |

### `PUT /user/me/notifications` 🔒 — email notifications on / off

When on, the owner gets an email (in their wishlist's theme, with a card of the wish) each time a guest **reserves** one of their wishes or **cancels** a reservation. The email never says who.

```json
{ "enabled": true }
```

- Email already confirmed (`emailVerified: true`): on / off is instant.
- Email not confirmed yet and `enabled: true`: the switch is saved as on and a **"confirm your email"** email goes out (link `${CLIENT_URL}/verify-email?token=...`, valid 24 h, only the newest link works). Nothing is sent to the owner until the link is opened. Show "check your inbox" while `notifyReservations && !emailVerified`; sending `enabled: true` again resends the link. Limit: the first email + **2 resends per 24 h** per account; then `newLinkAvailableAt` (in `User`) says when the next one can go out: show it instead of a resend button.

| Status | Body |
|---|---|
| **200** | `{ "data": User }` (updated) |
| 400 | Validation failed (`enabled` must be a boolean) |
| 401 | `"Not authenticated"` |
| 404 | `"User not found"` |
| 429 | `"You’ve asked for new links too many times today. Check your Spam or Promotions folder, or try again tomorrow"` (the switch is still saved as on) |

### `POST /user/email/verify` — confirm the email

The frontend needs a **`/verify-email` page**. It reads `token` from the URL query and POSTs it (mail scanners open GET links, so the link itself changes nothing). Works without being logged in: the link may open in another browser. Rate-limited: 30 / 15 min / IP.

```json
{ "token": "<token from the link>" }
```

| Status | Body |
|---|---|
| **200** | `{ "data": { "notifyReservations": boolean } }`: the email is confirmed; notifications are on if the switch still is |
| 400 | Validation failed, or `"This link has expired or was already used"` |
| 429 | Too many requests |

### `DELETE /user/me` 🔒 — delete account

Asks for the password again as confirmation. Permanently deletes the user, their wishlist, items, photos and all sessions. The same email can register again afterwards.

```json
{ "password": "secret123" }
```

| Status | Body |
|---|---|
| **200** | `{ "message": "Account deleted" }`, cookies cleared |
| 400 | Validation failed |
| 401 | `"Not authenticated"`: no session, so try refresh |
| 403 | `"Wrong password"`: the session is fine, just show the error next to the password field |
| 404 | `"User not found"` |

### `GET /wishlist/me` 🔒

The logged-in user's wishlist. Every account has one (created on sign-up, or on the fly if it's missing). Its items come from `GET /wishlist/me/items`.

```ts
type Wishlist = {
  id: string
  title: string       // "My wishlist"
  shareSlug: string   // random 12 chars, e.g. "I68BfhgtCEKx"
}
```

The guest share link is `${app address}/share/${shareSlug}` (a page); that page loads its data from `GET /api/share/:slug`.

**Link previews** (Telegram, Viber, WhatsApp, Facebook…): when this server serves the frontend, the `/share/:slug` page comes with `og:title` "<nickname>’s wishlist" and `og:image` = `GET /api/share/:slug/preview.jpg?v=…`, a 1200×630 JPEG in the owner's theme (colours, page pattern, title font, the theme's gift picture) with the Gimme logo, the title and an "Open the list" button in the owner's language. `v` changes with the nickname, theme or language, so messengers pick up a new picture (the picture is cached for a day). Theme colours, patterns and pictures are copied from `gimme-frontend/src/index.css` into `src/og/themeArt.generated.ts`: run `npm run og:sync` after changing them there. Fonts come from `@fontsource` packages (Latin + Cyrillic); letters none of them has (emoji) are left out of the picture. In development the Vite page has no preview tags.

| Status | Body |
|---|---|
| **200** | `{ "data": Wishlist }` |
| 401 | `"Not authenticated"` |

## Items 🔒

A wishlist holds at most **30 items**. Each item has **at most one photo**, which is optional and can be added, replaced or removed at any time.

```ts
type Item = {
  id: string
  title: string
  url: string | null          // link to the shop page
  altUrl: string | null       // "Alternative link": added while the wish was reserved (show it under `url`)
  imagePath: string | null    // e.g. "/images/66f1…" → <img src={API_URL + imagePath}>; null → show the theme placeholder
  imageAspect: number | null  // photo height / width (1.25 = portrait). Reserve the space before the photo loads; null without a photo
  price: { amount: number, currency: string } | null
  note: string | null
  isReserved: boolean         // a guest reserved it; WHO is never sent
  createdAt: string           // ISO date
  updatedAt: string
}
```

### Item field rules

| Field | Rules |
|---|---|
| `title` | Required, **1–100** chars. Trimmed, repeated spaces collapse to one. |
| `url` | Optional, `http://` or `https://` only, max 2048. `""` or `null` = no link. |
| `altUrl` | Same rules as `url`. Meant for reserved wishes whose `url` is locked; stays (editable) once the reservation ends. |
| `price` | Optional `{ amount, currency }`, both required together, or `null` for no price. `amount` is a **whole number of minor units** (cents): 12.99 USD → `1299`, 500 JPY → `500` (JPY has no cents; use `Intl.NumberFormat(…, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits` to know how many digits a currency has). 0 to 100 000 000. `currency` is any ISO 4217 code (`USD`, `EUR`, `UAH`…), case-insensitive. |
| `note` | Optional, max **500** chars. `""` or `null` = no note. |
| photo | Optional. One of the three ways below. Max **5 MB** original. JPG, PNG, WebP, GIF (first frame), AVIF. Stored shrunk to fit 1200×1200 as WebP, keeping its proportions (returned as `imageAspect`). |

### Sending a photo

The frontend offers 3 ways (pick a file, paste a screenshot, paste a link), but the API only sees two:

1. **File** (picked or pasted from the clipboard, which gives a `File`/`Blob` too): send the request as **`multipart/form-data`** with two parts:
   - `data`: the item fields as a **JSON string**
   - `image`: the file

   ```js
   const form = new FormData()
   form.append('data', JSON.stringify({ title: 'Matcha set', price: { amount: 4899, currency: 'USD' } }))
   form.append('image', file)            // pasted: clipboardItem → blob, any name
   fetch(`${API_URL}/wishlist/me/items`, { method: 'POST', body: form, credentials: 'include' })
   // don't set Content-Type yourself: the browser adds the multipart boundary
   ```
2. **Link**: plain JSON with `"imageUrl": "https://…/photo.jpg"`. **The server downloads the image itself** and keeps its own copy, so it works with shops that block showing their images on other sites, and doesn't break when the shop link dies. The link can point to the image itself, or to a product page: then the server takes the photo the page shows in link previews (`og:image`, `twitter:image`, JSON-LD `Product.image`, `image_src`).

Without a photo, plain JSON is enough. Sending a file together with `imageUrl` (or `removeImage`) → 400.

Photo errors are `400` with a `message` to show near the photo picker:
- `"This file is not a supported image (use JPG, PNG, WebP, GIF or AVIF)"`
- `"This link opens a web page, not an image. Right-click the photo → "Copy image address", or paste a screenshot"`
- `"Couldn't download the image from this link"` (404, timeout after 10 s, the site refused, …)
- `"This link points to a private address"` (localhost / internal network links are refused)
- `413 "The image is too large (max 5 MB)"`

### `GET /wishlist/me/items` 🔒

In the owner's order (drag-and-drop). A new wish always comes first.

| Status | Body |
|---|---|
| **200** | `{ "data": { "items": Item[], "limit": 30 } }` |
| 401 | `"Not authenticated"` |

### `POST /wishlist/me/items/link-preview` 🔒 — read a shop page

The wish form calls it when a shop link is pasted into **Link**, to fill in what's still empty. Body: `{ "url": "https://shop.com/kettle" }`.

The server opens the page (same safety rules as photo links: http(s) only, no private addresses, ≤ 3 redirects, 10 s, reads at most 2 MB) and answers with what the page tells link previews. Each field may be `null`:

```json
{ "data": { "imageUrl": "https://shop.com/img/kettle.jpg", "title": "Electric kettle Bosch", "price": { "amount": 129900, "currency": "UAH" } } }
```

- `imageUrl`: `og:image` → `twitter:image` → JSON-LD `Product.image` → `<link rel="image_src">`. Shop logos are skipped. A direct image link answers with itself.
- `title`: JSON-LD `Product.name` → `og:title` → `twitter:title` → `<title>`, without the shop's name ("… | Rozetka"), cut to 100 characters.
- `price`: `product:price:*` / `og:price:*` → JSON-LD `offers` → `itemprop="price"`; only a known currency and an amount above 0.

When the link points to one version of a product (Shopify's `?variant=…`, a colour or size), that version's price, photo and name are used, not the page's default.

Pages that block bots, captchas, timeouts and home pages give all `null` (still 200). 30 per 15 min per account → 429.

| Status | Body |
|---|---|
| **200** | `{ imageUrl, title, price }` |
| 400 | `url` missing or not an http(s) link |
| 429 | Too many previews |

### `PUT /wishlist/me/items/order` 🔒 — reorder (drag-and-drop)

```json
{ "ids": ["<first wish id>", "<second>", "..."] }
```

`ids` = every active wish of the list, in the new order (archived ones aren't part of the list).

| Status | Body |
|---|---|
| **200** | `{ "data": { "items": Item[], "limit": 30 } }`: the list in its new order |
| 400 | `"Validation failed"`: `ids` missing, not ids, or more than 30 |
| 409 | `"Your list has changed meanwhile. Reload the page and try again"`: `ids` isn't exactly the current list (a wish was added or removed elsewhere, duplicates, someone else's id). Nothing changes. |
| 401 | `"Not authenticated"` |

### `POST /wishlist/me/items` 🔒 — add

JSON or multipart (see above).

```json
{ "title": "Matcha set", "url": "https://shop.com/matcha", "price": { "amount": 4899, "currency": "USD" }, "note": "green one", "imageUrl": "https://shop.com/matcha.jpg" }
```

| Status | Body |
|---|---|
| **201** | `{ "data": Item }` |
| 400 | Validation failed (`errors` per field: `title`, `url`, `price`, `note`, `imageUrl`), or a photo error |
| 401 | `"Not authenticated"` |
| 409 | `"A wishlist can have at most 30 items"` |
| 413 | Photo over 5 MB |

### `PATCH /wishlist/me/items/:itemId` 🔒 — edit

Send only what changes. `null` (or `""`) clears `url`, `altUrl`, `price`, `note`. `title` can't be cleared. Photo: send a new file or `imageUrl` to **replace** it, or `"removeImage": true` to remove it.

**Reserved wishes** (`isReserved`): the guest may already be buying it, so
- `title` can't change (sending the same value is fine),
- `url` can't change once it's set; an empty `url` can be filled in **once**, then it's locked too,
- everything else can change, including `altUrl` ("Alternative link") for a new shop link.

After a save that changed something on a reserved wish, the guest who reserved it gets a **"wish updated"** email: the new card with the changed parts marked "Updated" (or "… removed"). The owner never learns who that is. Once the reservation ends (cancelled), every field is editable again and `altUrl` stays.

```json
{ "price": null, "removeImage": true }
```

| Status | Body |
|---|---|
| **200** | `{ "data": Item }` (with a new `imagePath` if the photo changed) |
| 400 | Validation failed / photo error |
| 401 | `"Not authenticated"` |
| 404 | `"Item not found"` (also for someone else's item or a malformed id) |
| 409 | `"The name of a reserved wish can’t be changed"`, `"The link of a reserved wish can’t be changed. Add an alternative link instead"`, or `"A guest has just reserved this wish. Reload the page and try again"` (it got reserved while you were changing its name / link) |
| 413 | Photo over 5 MB |

### `DELETE /wishlist/me/items/:itemId` 🔒

A **reserved** wish needs a reason (JSON body). The frontend asks for one for every wish, so gifted wishes are kept for the archive; a free wish with no body is simply deleted with its photo.

```json
{ "reason": "gifted" }
```

- `"gifted"`: the wish moves to the **archive** (an archive screen comes later): it leaves the owner's and guests' lists and stops counting towards the 30. No email; the guest's cancel link then answers "already gifted". Also allowed for a free wish.
- `"changed_mind"`: the wish and its photo are deleted, and the guest gets a **"wish removed"** email with its card.

Either way the guest's reservation slot in this list (max 3) comes back.

| Status | Body |
|---|---|
| **204** | no body |
| 400 | Validation failed (unknown `reason`) |
| 401 | `"Not authenticated"` |
| 404 | `"Item not found"` (also an archived one) |
| 409 | `"This wish is reserved by a guest. Choose why you’re removing it"` (no `reason` for a reserved wish) |

### `GET /share/:slug` — guest view

Public, no login. Guests reach a wishlist **only** through this link. Read-only.

```ts
type SharedWishlist = {
  title: string          // "My wishlist"
  ownerNickname: string  // for the "Meow's wishlist" heading; the owner's email/id are never sent
  theme: ThemeId         // the owner's theme ('mono' if they never picked one); guests can't change it
  language: LanguageId   // the owner's language: guests see the page in it
  items: Item[]          // same shape as the owner's list, in the owner's order; `isReserved` only, never who
}
```

The response has `Cache-Control: no-store` (reservations change). Rate-limited: 60 requests / minute / IP.

| Status | Body |
|---|---|
| **200** | `{ "data": SharedWishlist }` |
| 404 | `"Wishlist not found"`: unknown link, or the account was deleted |
| 429 | `"Too many requests, try again later"` |

## Reservations (guests, no accounts)

1. The guest clicks Reserve and enters their email → `POST /share/:slug/items/:itemId/reservation`.
2. They get a **"Confirm your reservation"** email. The wish is **not** held yet: several guests can ask, the first one to confirm gets it. The link works once, for **24 hours**. Asking again (same wish, same email) replaces the old link.
3. The link opens the frontend page `/reservations/confirm?token=…`, which sends `POST /reservations/confirm`. (POST, not a GET link: mail scanners open links in emails.)
4. On success the guest gets a **"Reserved for you"** email with a **Cancel reservation** button → `/reservations/cancel?token=…` page → `POST /reservations/cancel`. The cancel link never expires and works once.

Rules: max **3** reservations per email per wishlist (emails are compared trimmed + lowercase). Nobody ever sees who reserved (`isReserved` only). The owner can't reserve their own wishes: refused when logged in (403 at request) and when the email is the owner's (403 at confirm, so the request never reveals whose email it is). If the owner deletes their account, every guest with a reservation gets one **"This wishlist was deleted"** email listing their wishes. A wish with pending requests that the owner removes can't be confirmed any more.

### `POST /share/:slug/items/:itemId/reservation`

Public. If the guest is logged in as the list's owner, it's refused.

```json
{ "email": "friend@mail.com" }
```

| Status | Body |
|---|---|
| **202** | `{ "message": "Check your email to confirm the reservation" }` |
| 400 | Validation failed (`email`) |
| 403 | `"You can’t reserve wishes from your own list"` (logged-in owner) |
| 404 | `"Wishlist not found"` / `"This wish is no longer on the list"` |
| 409 | `"Someone has already reserved this wish"` |
| 429 | `"Too many reservation requests, try again later"` (10 / hour / IP, each request sends an email) |

### `POST /reservations/confirm`

```json
{ "token": "from the email link" }
```

```ts
type ReservationResult = { itemTitle: string, ownerNickname: string, shareSlug: string, theme: ThemeId, language: LanguageId, gifted: boolean }
// theme, language = the wishlist owner's: the confirm / cancel pages are shown in them
// gifted = (cancel/info only) the owner already got this gift: show "already gifted" instead of the cancel button
```

| Status | Body |
|---|---|
| **200** | `{ "data": ReservationResult }`, the "Reserved for you" email is sent |
| 400 | `"This link has expired or was already used"` |
| 403 | `"You can’t reserve wishes from your own list"` (the owner's email) |
| 404 | `"This wish is no longer on the list"` |
| 409 | `"Someone has already reserved this wish"` / `"You’ve already reserved this wish"` / `"You can reserve up to 3 wishes from one list"` |
| 429 | Too many requests (30 / 15 min / IP, for both confirm and cancel) |

### `POST /reservations/cancel/info`

Same body as cancel. Changes nothing: lets the cancel page show the wish, in its list's theme, before the guest clicks.

| Status | Body |
|---|---|
| **200** | `{ "data": ReservationResult }`; `gifted: true` = the owner marked it as gifted, nothing to cancel |
| 400 | `"This reservation was already cancelled"` (or a wrong link) |

### `POST /reservations/cancel`

```json
{ "token": "from the email link" }
```

| Status | Body |
|---|---|
| **200** | `{ "data": ReservationResult }`, the wish is free again |
| 400 | `"This reservation was already cancelled"` (or a wrong link) |
| 409 | `"This wish has already been gifted, so there’s nothing to cancel"` |

### `GET /images/:id`

Public (guests will see photos too). Returns `image/webp` with `Cache-Control: immutable`, because a changed photo always gets a **new** id/path. `404` if it was deleted.

`GET /images/:id/email.jpg`: the same photo as a JPEG at most 440 px wide (white background), for emails sent through Brevo (see [Sending emails](#sending-emails)). Same caching, `404` for an unknown or deleted id.

### `GET /health`

`200 { "status": "ok" }`

### General errors

| Status | When |
|---|---|
| 400 / 413 | Broken JSON, or a JSON body over **100 KB** (photos go as multipart, see [Sending a photo](#sending-a-photo)): `validationFailed` |
| 404 | Unknown route: `{ "message": "Not found" }` |
| 409 | Duplicate value from a race (e.g. two simultaneous sign-ups with one email): `"email is already taken"` |
| 500 | `{ "message": "Internal server error" }`. Details are only in the server log. |

---

## Data model (current)

| Collection | Fields |
|---|---|
| `users` | `email` (unique), `nickname`, `passwordHash` (hidden from queries by default), `theme` (theme id or null), `language` ('en' | 'ru' | 'uk', default 'en'), `emailVerifiedAt` (date or null), `notifyReservations` (boolean), timestamps |
| `wishlists` | `ownerId` → user, `title` ("My wishlist"), `shareSlug` (random 12-char id for the share link), `itemCount` (for the 30-item limit), timestamps. One is created on sign-up. |
| `items` | `wishlistId`, `ownerId`, `title`, `url`, `altUrl`, `imageId` → images, `imageAspect`, `price` `{ amount, currency }`, `note`, `reservation` `{ email, reservedAt, cancelTokenHash }` or null (step 4), `archivedAt` + `archivedReason` (`'gifted'`, or null = active), `position` (owner's order, smallest first: a new wish gets -(creation time in ms) so it lands first, reordering sets 0, 1, 2...; older items got it from a start-up migration), timestamps |
| `images` | `ownerId`, `contentType` (`image/webp`), `data` (bytes), `size`, `width`, `height`, timestamps. Never modified: a new photo is a new document. |
| `reservationrequests` | Pending (unconfirmed) reservations: `tokenHash`, `itemId`, `wishlistId`, `email`, `expiresAt` (24 h, removed automatically) |
| `reservationquotas` | `wishlistId` + `email` (unique) → `count` of confirmed reservations (max 3), taken atomically |
| `authtokens` | `type` (`refresh` / `password_reset` / `email_verify`), `userId`, `tokenHash` (sha256, the token itself is never stored), `expiresAt` (MongoDB deletes expired rows automatically) |

## Roadmap

1. ✅ **Accounts:** register, login, sessions, password reset, nickname, delete account, auto-created wishlist
2. ✅ **Items:** owner adds, edits and deletes items, with an optional photo (file, pasted screenshot or link). **Limit: 30 items per wishlist.**
3. ✅ **Sharing:** public read-only `GET /share/:slug` (guests access a wishlist **only** by link), in the owner's theme (saved on the account).
4. ✅ **Reservations (no guest accounts):** guest enters their email → gets a "confirm reservation" email (the item stays free until then; first confirm wins) → after confirming, a second email with a cancel link. **Limit: 3 reservations per email per wishlist.** Owner sees "reserved" but not by whom. A reserved wish keeps its name and link (an "alternative link" can be added) and the guest is emailed about changes; removing it asks "gifted" (→ archive) or "changed my mind" (→ deleted, guest emailed).
5. ✅ **Drag and drop:** the owner orders wishes by hand (`PUT /wishlist/me/items/order`); guests see the same order, new wishes go first
6. ✅ **Translations:** English, Russian, Ukrainian: app, error codes (`errors.<code>` on the frontend) and every email, in the owner's language. Also done with it: a currency filter for guests, "get a new link" for guests whose confirm email got lost, per-theme pictures for wishes without a photo, and login / sign-up rate limits.
7. ✅ **Migrations:** versioned database migrations with migrate-mongo, run automatically on server start (automated tests are postponed). Also done: reading the photo, name and price from a shop link
8. **Release preparation** (planned 2026-12-11):
   1. Security and dependencies: update Mongoose (critical `mongodb` driver advisory), `npm audit` on both apps, `helmet` headers, JSON body size limit, clean shutdown on SIGTERM
   2. Frontend bundle: load RU/UK translations on demand, split pages into separate files (705 KB → smaller)
   3. One service in production: Express serves the built frontend (one address: no CORS / cross-site cookie problems), SPA fallback for `/share/…` and `/reservations/…`
   4. Production settings: full `.env.example`, step-by-step deploy guide, note on in-memory rate-limit counters
   5. Data: production database `gimme`, development gets its own `gimme-dev` copy; `mongodump` backup before each release
   6. Share-link preview: "<nickname>'s wishlist" title and picture when a share link is pasted into a messenger
   7. Big review of backend and frontend; remove unnecessary comments in code and README

   Open questions: hosting (Render free / paid / VPS), domain, email (Gmail SMTP vs Resend / Brevo), dev / prod database split

Ideas for later: an archive screen for gifted wishes, a holidays list, email verification on sign-up, changing email, several wishlists per user, item priority / quantity / categories.

## Database migrations

Data changes (new fields on old documents, renamed fields, dropped indexes) are versioned with [migrate-mongo](https://github.com/seppevs/migrate-mongo). Files live in `src/migrations/` and **run automatically when the server starts**, before it accepts requests. The `changelog` collection records which ones ran, so each runs once.

```bash
npm run migrate:create add-something   # new file src/migrations/<UTC time>-add-something.ts
npm run migrate                        # run pending migrations now (the server does this on start too)
npm run migrate:status                 # what ran when, what's pending
node dist/scripts/migrate.js status    # the same from a compiled build
```

Migrations are forward-only: there is no rollback, a mistake is fixed by a new migration. Take a database backup before deploying a release with new migrations.

## Deployment notes

- Set `NODE_ENV=production` (cookies become `Secure`, so HTTPS is required).
- The frontend and API must be on the **same site**, e.g. `gimme.app` + `api.gimme.app`, for `SameSite=Lax` cookies to be sent. Fully different domains would need `SameSite=None`.
- Behind a reverse proxy (Nginx, Render, Railway…), set `TRUST_PROXY=1` (or the real number of proxies), so the rate limiter sees real client IPs instead of the proxy's.
