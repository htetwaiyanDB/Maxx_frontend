# Maxx_frontend

MAXX Moto storefront frontend — a Burmese/English single-page shop UI built with
**Vite + React 18 + TypeScript + Tailwind CSS**, talking to a **Medusa** backend.

## Requirements

- Node.js 18+ (20+ recommended)
- A running Medusa backend exposing a publishable API key

## Getting started

```bash
npm install
cp .env.example .env      # PowerShell: Copy-Item .env.example .env
npm run dev
```

Vite serves the dev build (default: http://localhost:5173).

## Environment variables

Create a `.env` file in the project root (it is git-ignored):

| Variable | Description |
| --- | --- |
| `VITE_MEDUSA_BACKEND_URL` | Base URL of the Medusa backend, no trailing slash (e.g. `http://localhost:9000`) |
| `VITE_MEDUSA_PUBLISHABLE_KEY` | Publishable API key from Medusa Admin → Settings → Publishable API keys |

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Preview the production build locally |

## Project structure

```
src/
  App.tsx              # storefront UI: home, categories, product grid, cart drawer, checkout & sign-in
  main.tsx             # React entry point
  i18n.ts              # Burmese/English UI strings (my / en)
  data/products.ts     # static product catalogue and price formatting
  lib/maxx-api.ts      # Medusa store API client (regions, carts, shipping, payments, auth, OTP)
  styles.css           # Tailwind layers + global styles
  locale.css           # typography for Burmese text (Noto Sans Myanmar)
  checkout.css         # checkout-specific styles
index.html             # HTML shell, fonts, meta tags
```

## Notes

- `node_modules/`, `dist/`, build caches and `.env` are git-ignored; `.env.example` is the committed template.
- `src.zip` is a local archive of `src/` and is not tracked.
