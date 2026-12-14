# Gimme — frontend

A wishlist app: collect things you'd love to get, share one link, and friends reserve gifts without you seeing who.

React 19 + TypeScript + Vite + Tailwind CSS 4 + React Router 8, React Hook Form + Zod. The API is `../gimme-backend` (its README has the full API reference).

## Getting started

```bash
npm install
npm run dev             # http://localhost:5173
```

The backend must be running too (`npm run dev` in `../gimme-backend`, its `CLIENT_URL` = `http://localhost:5173`). The app calls its API at `/api` on its own address, and the dev server forwards `/api` to the backend (`vite.config.ts`; `API_PROXY_TARGET` if it isn't on `http://localhost:3000`). In production the backend serves the built app itself, so it's one address there too (see the backend README).

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build locally (forwards `/api` like the dev server) |
| `npm run lint` / `npm run lint:fix` | ESLint (style rules in `CODE_STYLE.md`) |

## What's built

- **Accounts:** sign up (email + nickname + password), log in by email, forgot / reset password, edit nickname, delete account. The session refreshes silently, and tabs coordinate so they never refresh at the same time.
- **Your wishlist (`/wishlist`):** up to 25 wishes, newest first. Add / edit / remove through one dialog:
  - name, shop link, approximate price (amount + currency; shown as "~1,800 UAH"), note;
  - one optional photo: choose or drop a file, paste a screenshot, or paste an image link (the server downloads and stores its own copy);
  - details view with the photo in the theme's style, status label, price, shop link, date and note.
- **Reserved wishes:** shown as reserved (never by whom) and can't be edited or removed.
- **8 themes** (Minimalistic, Cloudy, Rose, Confetti, Matcha, Burgundy, Midnight, Neon), each with its own fonts, corner style, card look and "reserved" mark; **3 views** (photos only, photos with titles, list). Both are remembered in the browser.
- Works on phones, tablets and desktops. All fonts support Latin and Cyrillic.

Coming next: the public share page `/share/:slug` for guests, email-confirmed reservations, tests.

## Project structure

```
src/
  api/          fetch client (cookies, silent refresh) + endpoint functions; items.ts also has price helpers
  auth/         AuthProvider / useAuth, route guards, auth form schemas
  forms/        shared React Hook Form options + item form schema
  routes/       pages (Preview, Login, Register, ForgotPassword, ResetPassword, WishList, ErrorPage)
  components/   header pieces, WishItem, ReservedMark, items/ (ItemDialog, ItemForm, PhotoPicker), ui/ (Button, TextField, Modal…)
  theme/        theme definitions, settings context, per-theme status wording
  index.css     theme tokens, per-theme wish-card styles, reserved marks
```

More detail for contributors (and Claude Code) is in `CLAUDE.md`; code style in `CODE_STYLE.md`.
