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

There is no test runner configured yet. TypeScript is pinned to `~6.0.3` because `typescript-eslint` doesn't support TS 7 yet; keep it in sync with the frontend.

## Environment

Validated with zod in `src/config/env.ts` (server exits on missing/invalid values). Import `env` from there instead of reading `process.env`.
- `PORT` — defaults to 5080
- `MONGODB_URI` — MongoDB connection string
- `CLIENT_URL` — the only origin allowed by CORS (frontend lives in `../gimme-frontend`)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — at least 32 chars
- `NODE_ENV` — `production` makes cookies `secure`
- `TRUST_PROXY` — number of reverse proxies (default 0); passed to `app.set('trust proxy')` so rate limiting sees real IPs
- Mail (optional): `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT` (default 587; 465 = TLS), `SMTP_USER`, `SMTP_PASS`. Without `SMTP_HOST`, `src/mail/mailer.ts` prints emails (including reset links) to the server console.

## Architecture

TypeScript, Express 5 + Mongoose, ES modules (`module: NodeNext` — relative imports must use the `.js` extension even in `.ts` files).

- `src/server.ts` — entry point: connects to MongoDB, then listens.
- `src/app.ts` — builds the app (CORS with credentials, JSON, cookie-parser, routers, 404, `errorHandler` last). Kept separate so it can be imported without listening.

Requests go `routes/` → `controllers/` → `services/` → `models/`. Request bodies are validated in routes with `validateBody(schema)` (`src/middleware/validate.ts`, schemas in `src/validation/`).

### Errors
- Services throw `new AppError(status, message)` (`src/errors/AppError.ts`). Controllers don't catch — Express 5 forwards async errors to `src/middleware/errorHandler.ts`.
- `errorHandler` maps: `AppError` → its status; `ZodError` → 400 with `errors` (field → messages); Mongo duplicate key → 409; `CastError` → 404; else 500.
- Responses: `{ data: ... }` on success, `{ message: ... }` on error.

### Auth
- Access JWT (15 min, cookie `gimme_access`) + random refresh token (30 days, cookie `gimme_refresh`, path `/user`). Both httpOnly, sameSite lax.
- Refresh and password-reset tokens are random strings stored only as sha256 hashes in `authtokens` (`type: 'refresh' | 'password_reset'`, TTL index on `expiresAt`). Always filter by `type`. `POST /user/refresh` deletes the used token and issues a new pair (one-time use).
- Password reset: `forgot` always answers the same (no email enumeration), keeps only the newest link (1 h), sends without awaiting, and is rate-limited (5 / 15 min / IP). `reset` consumes the token, sets the new hash and deletes **all** the user's tokens (logs out every device).
- Input rules: email ≤ 254 chars, lowercased; password 8 chars to **72 bytes** (bcrypt ignores bytes past 72, so the limit is in bytes, not characters).
- `requireUser` middleware verifies the access cookie and sets `req.user.id` (typed in `src/types/express.d.ts`).
- Passwords hashed with bcrypt (`User.passwordHash`, `select: false` — use `.select('+passwordHash')`).

### Routes (`/user`)
- `POST /user` register `{ email, nickname, password }` → creates user + default wishlist, sets cookies
- `POST /user/login` `{ email, password }` — login is by email only
- `POST /user/refresh`, `POST /user/logout`
- `POST /user/password/forgot` `{ email }` → emails `${CLIENT_URL}/reset-password?token=...`
- `POST /user/password/reset` `{ token, password }`
- `GET /user/me`, `PATCH /user/me` `{ nickname }`, `DELETE /user/me` `{ password }` (requireUser; wrong password → 403)

### Routes (`/wishlist`)
- `GET /wishlist/me` (requireUser) → `{ id, title, shareSlug }` of the user's wishlist (created on the fly if missing). Future owner routes follow this naming: `/wishlist/me/items...`.

### Data
- `users` — email (unique, lowercase; the only login identifier), nickname, passwordHash
  - `nickname` is a display name only ("Anna Meow's wishlist"): free format (spaces, any case, emoji), **not unique**, 2–30 chars after trimming and collapsing whitespace. Never look users up by nickname — guests reach a wishlist only through its share link.
- `wishlists` — ownerId (indexed, not unique: multiple lists planned), title, shareSlug (unique nanoid). One is created on register via `wishlistService.createDefaultWishlist`.
- Account deletion is a hard delete: wishlists → tokens → user (user last so a retry can finish). When items are added, delete them in `wishlistService.deleteWishlistsByOwner`.
