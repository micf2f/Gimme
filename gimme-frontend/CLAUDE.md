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

- `src/api/` — `client.ts`: fetch wrapper (always `credentials: 'include'`; on 401 for `auth: true` requests it refreshes the session once and retries; refreshes are deduped inside a tab and across tabs via Web Locks, because the backend rotates refresh tokens). `auth.ts`, `wishlist.ts`: endpoint functions.
- `src/auth/` — `AuthProvider` / `useAuth` (status `loading | authenticated | guest`), `guards.tsx` (`GuestOnly`, `RequireAuth`), `schemas.ts` (Zod form schemas mirroring backend rules).
- `src/forms/formHelpers.ts` — every form uses React Hook Form + Zod with `formOptions` (`criteriaMode: 'all'`: show ALL errors at once), `errorMessages()`, `applyServerError()`.
- `src/routes/` — pages. `App.tsx` wires them: guest-only (`/`, `/login`, `/register`, `/forgot`), logged-in (`/wishlist`), `/reset-password` (both), `*` → `ErrorPage` 404. `Layout` wraps pages in `ErrorBoundary` (500 page, reset per route).
- `src/components/` — header pieces (ThemeSwitcher, ViewSwitcher, LoginButton, `account/AccountMenu` + dialogs), `WishItem`, `ReservedMark`, `ShareButton`, `ui/` (Button, TextField, AuthCard, Modal, FormAlert, TextLink).
- `src/utils/` — `useDismiss` (close dropdowns on outside click / Escape), `useCopyToClipboard`.
- `src/data/mockWishes.ts` — the wishlist is still MOCK data (some items `reserved: true`); real items come in backend step 2.

## Themes (`src/theme/themes.ts`, `src/index.css`)

8 themes: mono (Minimalistic), pink (Rose), funny (Confetti), strict (Midnight), neon, forest (Matcha), sky (Cloudy), burgundy. `data-theme` on `<html>`; tokens (`--color-*`, `--radius-card`, `--radius-control`, fonts) per theme; Tailwind variants `pink:`, `neon:` etc. Components never hardcode colors.

Rules:
- Each theme uses ONE corner style everywhere (square / slightly rounded / rounded / very rounded): use `rounded-card` / `rounded-control`, not `rounded-full` on UI shapes (spinners and color dots excepted).
- Theme tweaks the user asks for apply only to the elements named (usually wish cards), not global tokens.
- Wish-card signature styles live in `index.css` ("Theme signature details") on the hooks `.wish-card[data-view]`, `.wish-photo`, `.wish-body`; reserved state in "Reserved wishes" (`[data-reserved]`, `.reserved-badge`, `.reserved-note`, rendered by `ReservedMark.tsx`).
- The wishlist is a CSS multi-column layout: decorations must stay INSIDE `.wish-card` (anything sticking out jumps to another column). Use padding, inside positioning or masks.
- Every screen must work on phone (<640), tablet (640–1023) and desktop (≥1024).
