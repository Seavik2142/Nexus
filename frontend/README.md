# Nexus Frontend

The web presentation layer of **Nexus**, built with **Next.js 16 (App Router + Turbopack)**, **React 19**, **TypeScript 5**, and **Tailwind CSS v4**.

> Looking for the full-stack overview? See the [root README](../README.md) and [Frontend Engineering Guide](../docs/frontend.md).

---

## Stack Highlights

| Package / Tool | Version | Role |
| :--- | :--- | :--- |
| `next` | `16.5.0` | App Router, SSR/RSC, Turbopack, Cache Components & Partial Prefetching |
| `react` / `react-dom` | `19.3.1` | Component runtime |
| `typescript` | `^5` | Strict static typing (`@/*` -> `./src/*`) |
| `tailwindcss` + `@tailwindcss/turbopack` | `4.3.3` | Utility-first styling with CSS-first `@theme` tokens |
| `eslint` + `eslint-config-next` | `^10` / `16.5.0` | Code quality & Next.js lint rules |

---

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Directory Overview

```text
frontend/
├── public/                 # Static assets served at "/"
├── src/
│   └── app/
│       ├── favicon.ico     # Site icon
│       ├── globals.css     # Tailwind v4 entrypoint & theme tokens
│       ├── layout.tsx      # Root layout, metadata & Geist fonts
│       └── page.tsx        # Landing page ("/")
├── eslint.config.mjs       # ESLint flat configuration
├── next.config.ts          # Next.js & Turbopack configuration
├── package.json            # Dependencies & scripts
└── tsconfig.json           # Strict TypeScript settings
```

---

## Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Start development server at `http://localhost:3000` |
| `npm run build` | Build production output with Turbopack |
| `npm run start` | Serve the built production app |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Generate Next.js route types (`next typegen`) and run strict TypeScript checks |

---

## Environment Variables

Create `frontend/.env.local` (git-ignored) when connecting to the Laravel backend:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

See [docs/frontend.md](../docs/frontend.md) for component conventions, styling tokens, and backend integration patterns.
