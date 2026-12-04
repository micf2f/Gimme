# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working rules

- When unsure about requirements, intended behavior, or design choices, ask the user instead of guessing.
- Preview visual changes (options page) before building them when the user asks for options.

## Commands

- `npm run dev` — Vite dev server (http://localhost:5173)
- `npm run build` — type-check (`tsc -b`) + production build
- `npm run lint` / `npm run lint:fix` — ESLint with the style in `CODE_STYLE.md` (single quotes, no semicolons, 2-space indent, trailing commas). Run `lint:fix` after editing.

Backend lives in `../gimme-backend` (see its README for the API). `VITE_API_URL` (default `http://localhost:3000`, see `.env.example`).

## Architecture

React 19 + TypeScript + Vite + Tailwind CSS 4 + React Router 8.

- `src/api/` — `client.ts`: fetch wrapper (always `credentials: 'include'`; on 401 for `auth: true` requests it refreshes the session once and retries; refreshes are deduped inside a tab and across tabs via Web Locks, because the backend rotates refresh tokens). Plain bodies go as JSON, `FormData` as multipart. `auth.ts`, `wishlist.ts`, `items.ts`, `share.ts` (public `GET /share/:slug`), `reservations.ts` (guest request / confirm / cancel): endpoint functions. `items.ts` also has the money helpers (price = `{ amount in minor units, currency }`; `formatPrice` → "~1,800 UAH" / "~48.99 USD" (number + code, no currency signs), always `en-US` numbers, cents only when non-zero; `toMinorUnits` / `fromMinorUnits` use string math) and `itemImageSrc` / `displayAspect` (photo/card views keep each photo's proportions, clamped 0.5–1.8; list view is square).
- `src/auth/` — `AuthProvider` / `useAuth` (status `loading | authenticated | guest`), `guards.tsx` (`GuestOnly`, `RequireAuth`), `schemas.ts` (Zod form schemas mirroring backend rules).
- `src/forms/formHelpers.ts` — every form uses React Hook Form + Zod with `formOptions` (`criteriaMode: 'all'`: show ALL errors at once), `errorMessages()`, `applyServerError()`.
- `src/routes/` — pages. `App.tsx` wires them: guest-only (`/`, `/login`, `/register`, `/forgot`), logged-in (`/wishlist`), `/reset-password`, `/share/:slug`, `/reservations/confirm` and `/reservations/cancel` (both), `*` → `ErrorPage` 404. `Layout` wraps pages in `ErrorBoundary` (500 page, reset per route).
- `src/components/items/` — `ItemDialog` (one modal: details with the photo in the theme's card look → edit form → remove confirmation; without `item` it's the add form), `ItemForm` (RHF + Zod `src/forms/itemSchema.ts`; price amount input turns `,` into `.` while typing; currency remembered in localStorage), `PhotoPicker` (choose/drop file, paste screenshot anywhere while open, or image link which the backend downloads; one photo per wish).
- Details dialog layout (owner): photo left (theme card look, `data-view='photo'`), info column right (stacked on phones): big name → status label (`src/theme/statusLabels.ts`, wording per theme; reserved = filled accent, free = neutral grey) → price (big) → "Show in shop ↗ · host" / "No link" → "Added <date>" → note box ("No note" when empty) right under the info → Edit / Remove pinned to the bottom, always stacked full width in every theme (user's choice). Missing values are always shown ("No price", "No link", "No note"). Info lines share one small style and 18px icons.
- Reserved items (`isReserved`) can't be edited or removed: the details show a plain-text notice instead of the buttons; the backend answers 409 and the dialog then reloads the list (`onStale`).
- `ItemDialog guest` (+ `shareSlug`): details (`ItemDetails` takes its bottom `actions`): free → "Reserve this gift" → `ReserveForm` step (a small card of the wish with its photo, three short points: reserved only after confirming from the email / cancel any time from the email / anonymous; email remembered on the device in `gimme:guestEmail`) → "We sent a link to …" with the same card (nothing is held until the guest confirms from the email); reserved → "Someone has already reserved this wish. Maybe another one from the list would make a lovely gift?" notice. 409/404 from the request reloads the list (`onStale`).
- Email link pages (`routes/ReservationLink.tsx`, AuthCard look): `/reservations/confirm?token=` confirms ON LOAD (one shared request per token, because StrictMode runs effects twice and tokens work once) → "It's reserved for you!" + "Open <owner>'s wishlist"; `/reservations/cancel?token=` first asks the read-only `cancelInfo` (shows the wish's name; an already-cancelled link shows "Nothing to cancel" at once), then needs a click (mail scanners must never cancel) → "Reservation cancelled". Errors show the backend message. Both pages are shown in the WISHLIST's theme (`theme` in the result, `useListTheme` → `setThemeOverride`, never stored), like the email the guest came from; the device theme shows until it's known. `ownList` (the owner opened their own share link, detected by comparing `wishlistApi.getMine().shareSlug`): no Reserve, a "your own wish" notice on free wishes (taken ones show nothing at the bottom), plus a banner "This is your wishlist, shown the way your friends see it." with "↖ Back to my wishlist". The backend must refuse owners too (step 4).
- Toolbar on the GUEST page only (owner's `/wishlist` has none; the owner's preview of their own link has it, it's the guest view): `WishToolbar.tsx`, logic in `wishFilters.ts`. Separate **Date** and **Price** buttons, one active at a time, each cycling through its two directions then off (Date: newest → oldest → off; Price: low→high → high→low → off); off = default order, newest first. Plus a "Hide reserved" toggle. State is in memory and the page remounts per slug, so every wishlist opens with the defaults. Price sorts never convert currencies: grouped by currency (most used first), by amount inside, no price last. The grid is CSS columns, so order runs top-to-bottom per column.
- Guest page `routes/SharedWishList.tsx` (`/share/:slug`, logged in or not): "<owner>'s wishlist", "x of n wishes still free", read-only grid, guest dialog, "Wishlist not found" (ErrorPage with custom texts) on 404. Shares `WishlistHeading` / `WishGrid` / `ListSkeleton` / `EmptyState` (`components/wishlist/WishlistParts.tsx`) with `/wishlist`, so both always look the same.
- Theme: saved on the account. `AuthProvider` syncs once per login (account theme wins; an account with `theme: null` gets this device's theme), `ThemeSwitcher` saves each change when logged in (`saveTheme`: one request at a time, newest wins). The view (photo/card/list) is per device (localStorage only). A shared wishlist shows the OWNER's theme through `setThemeOverride` (never stored, cleared on leaving); while it's set (`themeLocked`) the header hides the theme switcher and shows the view switcher to everyone. `theme` in the settings context = what's on screen, `ownTheme` = the visitor's own.
- `src/components/` — header pieces (ThemeSwitcher, ViewSwitcher, LoginButton, `account/AccountMenu` + dialogs), `WishItem` (whole card opens the details via an invisible full-size button; no photo → theme icon placeholder; card view always shows a price line, list view a price + shop line, with "No price" / "No link" when missing), `ReservedMark`, `ShareButton`, `ui/` (Button, TextField + TextArea (`labelNote` → muted "(optional)" after the label; use it for every optional field), AuthCard, Modal (`size`, `hideTitle`), FormAlert, TextLink).
- `src/utils/` — `useDismiss` (close dropdowns on outside click / Escape), `useCopyToClipboard`.
- `src/data/mockWishes.ts` — demo data for the landing page collage (`Preview`) only. `/wishlist` uses the real API (newest first, 25 max, empty state, "x / 25 wishes", small "+" icon button next to Share, owner only).

## Themes (`src/theme/themes.ts`, `src/index.css`)

All fonts must support Cyrillic (Ukrainian/Russian) as well as Latin: check a new font's subsets on Google Fonts before using it (basic `cyrillic`, not just `cyrillic-ext`). Body: Onest. Titles: Pacifico (Rose), Yeseva One (Minimalistic), IBM Plex Sans (Midnight), Tektur (Neon), Nunito (Confetti), Forum (Matcha), Shantell Sans (Cloudy), Great Vibes + Cormorant Garamond (Burgundy).

8 themes: mono (Minimalistic), pink (Rose), funny (Confetti), strict (Midnight), neon, forest (Matcha), sky (Cloudy), burgundy. `data-theme` on `<html>`; tokens (`--color-*`, `--radius-card`, `--radius-control`, fonts) per theme; Tailwind variants `pink:`, `neon:` etc. Components never hardcode colors (one deliberate exception, the user's choice: the "free" status label in the details is neutral grey in every theme).

Rules:
- Each theme uses ONE corner style everywhere (square / slightly rounded / rounded / very rounded): use `rounded-card` / `rounded-control`, not `rounded-full` on UI shapes (spinners and color dots excepted).
- Theme tweaks the user asks for apply only to the elements named (usually wish cards), not global tokens.
- Wish-card signature styles live in `index.css` ("Theme signature details") on the hooks `.wish-card[data-view]`, `.wish-photo`, `.wish-body`; reserved state in "Reserved wishes" (`[data-reserved]`, `.reserved-badge`, `.reserved-note`, rendered by `ReservedMark.tsx`).
- Wish names use ONE style everywhere (`wishTitleClass` in `components/items/titleStyles.ts`: card, list, photo-less placeholder); the details dialog shows the name much bigger at the top of its info column (`wishTitleLargeClass`, Modal `hideTitle` keeps a screen-reader-only dialog title and floats the ×). Change sizes there only.
- Wish names cut off with "…" (line-clamp) get `.title-fit` (index.css): Pacifico (Rose) draws outside its line box, so it needs a taller line or j/g/y tails get clipped; all other title fonts fit (measured incl. Cyrillic). Add it to any new clamped/truncated display-font text.
- The wishlist is a CSS multi-column layout: decorations must stay INSIDE `.wish-card` (anything sticking out jumps to another column). Use padding, inside positioning or masks.
- Every screen must work on phone (<640), tablet (640–1023) and desktop (≥1024).
