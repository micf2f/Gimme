# Gimme — frontend

A wishlist app: collect things you'd love to get, share one link, and friends reserve gifts without you seeing who.

React 19 + TypeScript + Vite + Tailwind CSS 4 + React Router, React Hook Form + Zod, i18next. The API is [`../gimme-backend`](../gimme-backend) (its README has the full API reference). Deploying: see the [main README](../README.md#deploying-to-render).

## Getting started

```bash
npm install
npm run dev             # http://localhost:5173
```

The backend must be running too (`npm run dev` in `../gimme-backend`, with `CLIENT_URL=http://localhost:5173`). The app calls its API at `/api` on its own address: the dev server forwards `/api` to the backend (`vite.config.ts`; set `API_PROXY_TARGET` if it isn't on `http://localhost:3000`). In production the backend serves the built app, so it's one address there too.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build locally (forwards `/api` like the dev server) |
| `npm run lint` / `npm run lint:fix` | ESLint (style rules in `CODE_STYLE.md`) |

## Features

- **Accounts:** sign up (email, nickname, password, theme, language), log in, forgot / reset password, edit nickname, delete account. The session refreshes silently, and tabs never refresh at the same time.
- **Your wishlist (`/wishlist`):** up to 30 wishes in your own order (drag-and-drop). One dialog to add, view, edit and remove a wish: name, shop link, approximate price ("~1,800 UAH"), note and one photo (file, pasted screenshot or image link). A pasted shop link fills in the photo, name and price.
- **Sharing (`/share/:slug`):** guests see the list in the owner's theme and language, sort by date or price, filter by currency, hide reserved wishes, and reserve a gift by email (confirm and cancel links in the emails).
- **Reserved wishes:** shown as reserved, never by whom. Their name and link are locked (an alternative link can be added); removing one asks whether it was gifted or you changed your mind.
- **Email notifications** (optional) when a wish is reserved or a reservation is cancelled.
- **9 themes** (Minimalistic, Rose, Confetti, Midnight, Neon, Matcha, Cloudy, Burgundy, Kitty), each with its own fonts, corners, card look and "reserved" mark; **3 views** (photos only, photos with titles, list); **English, Russian, Ukrainian**.
- Works on phones, tablets and desktops. All fonts support Latin and Cyrillic.

## Project structure

```
src/
  api/          fetch client (cookies, silent refresh) + endpoint functions; items.ts also has price helpers
  auth/         AuthProvider / useAuth, route guards, form schemas
  forms/        shared React Hook Form options + item form schema
  i18n/, lang/  i18next setup; texts in en.json / ru.json / uk.json
  routes/       pages (start page, login, sign-up, passwords, wishlist, shared wishlist, email-link pages, errors)
  components/   header pieces, WishItem, items/ (wish dialog and forms), wishlist/ (grid, toolbar), ui/ (Button, fields, Modal, Dropdown…)
  theme/        theme definitions, theme and language settings
  utils/        small shared helpers (storage, links, clipboard)
  index.css     theme tokens, per-theme wish-card styles, reserved marks
```

Code style: `CODE_STYLE.md`.
