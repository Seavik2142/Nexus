# Frontend Guide (`frontend/`)

The Nexus frontend is a **Next.js 16 + React 19 + TypeScript** web application styled with **Tailwind CSS v4** and bundled with **Turbopack**.

---

## Stack & Configuration

| Concern | Implementation | Config File |
| :--- | :--- | :--- |
| **Framework** | Next.js `16.5.0` (App Router, Turbopack) | `frontend/next.config.ts` |
| **Rendering Features** | `cacheComponents: true`, `partialPrefetching: true` | `frontend/next.config.ts` |
| **UI Library** | React `19.3.1` & React DOM `19.3.1` | `frontend/package.json` |
| **Language** | TypeScript `5` (`strict: true`, `moduleResolution: "bundler"`) | `frontend/tsconfig.json` |
| **Styling** | Tailwind CSS `4.3.3` via `@tailwindcss/turbopack` | `frontend/src/app/globals.css` |
| **Fonts** | `Geist` & `Geist_Mono` via `next/font/google` | `frontend/src/app/layout.tsx` |
| **Linting** | ESLint `10` with `eslint-config-next` (Flat Config) | `frontend/eslint.config.mjs` |
| **Path Alias** | `@/*` maps to `./src/*` | `frontend/tsconfig.json` |

---

## Directory Structure

### Current Layout

```text
frontend/
├── public/                 # Static files served at "/" (SVGs, images, icons)
├── src/
│   └── app/
│       ├── favicon.ico     # Site favicon
│       ├── globals.css     # Tailwind v4 entrypoint & CSS theme tokens
│       ├── layout.tsx      # Root layout (fonts, metadata, HTML shell)
│       └── page.tsx        # Landing route ("/")
├── eslint.config.mjs       # ESLint flat config
├── next.config.ts          # Next.js + Turbopack configuration
├── package.json            # Dependencies & npm scripts
└── tsconfig.json           # TypeScript compiler options
```

### Recommended Growth Structure

As features are added, organize `frontend/src/` by clear layers:

```text
frontend/src/
├── app/                    # Routes, layouts, loading & error boundaries
│   ├── (marketing)/        # Public pages
│   └── (dashboard)/        # Authenticated app views
├── components/
│   ├── ui/                 # Reusable primitives (Button, Card, Input, Modal)
│   └── layout/             # Header, Sidebar, Footer
├── hooks/                  # Custom React hooks
├── lib/                    # API client, formatters, utilities
└── types/                  # Shared TypeScript interfaces & DTOs
```

---

## Styling & Design Tokens

Tailwind CSS v4 is configured directly in `frontend/src/app/globals.css` using CSS-first configuration (`@import "tailwindcss";` and `@theme inline`):

- `--background` / `--foreground` adapt automatically via `prefers-color-scheme: dark`.
- `--font-sans` and `--font-mono` bind to the CSS variables injected by `Geist` and `Geist_Mono` in `src/app/layout.tsx`.

---

## Connecting to the Laravel Backend

1. Create `frontend/.env.local` (git-ignored):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
2. Read `process.env.NEXT_PUBLIC_API_URL` inside a shared API helper (e.g., `src/lib/api.ts`) for client requests, or use server-only env vars (`API_INTERNAL_URL`) inside Server Components and Route Handlers.
3. Prefer **Server Components** by default; add `"use client"` only when a component needs React state, effects, event listeners, or browser APIs.

---

## Scripts & Quality Checks

Run from `frontend/`:

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start development server at `http://localhost:3000` |
| `npm run build` | Build production bundle with Turbopack |
| `npm run start` | Start production server from `.next/` output |
| `npm run lint` | Run ESLint across TypeScript/TSX files |
| `npm run typecheck` | Generate Next.js route types (`next typegen`) and verify TypeScript types |
