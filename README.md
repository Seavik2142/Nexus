<div align="center">

# Nexus

**A modern, decoupled full-stack monorepo pairing Next.js + React + TypeScript with PHP + Laravel.**

[![CI](https://github.com/Seavik2142/Nexus/actions/workflows/ci.yml/badge.svg)](https://github.com/Seavik2142/Nexus/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PHP](https://img.shields.io/badge/PHP-8.3%2B-777BB4?style=for-the-badge&logo=php&logoColor=white)](https://www.php.net/)
[![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?style=for-the-badge&logo=laravel&logoColor=white)](https://laravel.com/)

[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-6366F1?style=flat-square)](CONTRIBUTING.md)
[![Discussions](https://img.shields.io/badge/GitHub-Discussions-8B5CF6?style=flat-square&logo=github)](https://github.com/Seavik2142/Nexus/discussions)

[Architecture](#architecture) &bull;
[Frontend](#frontend-nextjs--react--typescript) &bull;
[Backend](#backend-php--laravel) &bull;
[Quick Start](#quick-start) &bull;
[Commands](#development-commands) &bull;
[Documentation](#documentation) &bull;
[Roadmap](#roadmap) &bull;
[Contributing](#contributing)

</div>

---

## Overview

**Nexus** is a clean, production-minded full-stack foundation built to separate UI engineering from backend domain logic without sacrificing developer speed.

| Capability | Details |
| :--- | :--- |
| **Decoupled Full-Stack Structure** | Isolated `frontend/` and `backend/` applications inside one repository — independent dependencies, tests, linters, and deployment targets. |
| **Next-Generation React Frontend** | Next.js `16.5` App Router with Turbopack, React `19.3`, strict TypeScript (`@/*` alias), Cache Components, Partial Prefetching, and Tailwind CSS v4. |
| **API-Ready Laravel Backend** | Laravel `13` on PHP `8.3+` with built-in `/up` health check, automatic JSON exception responses for `api/*`, migrations, queues, caching, PHPUnit `12.5`, and Pint. |
| **Fast Local Onboarding** | One-command `make setup`, zero-config SQLite out of the box, plus optional `docker-compose.yml` for PostgreSQL 16, Redis 7, and Mailpit. |
| **Automated Quality Gates** | GitHub Actions CI verifies TypeScript, ESLint, Next.js build, Laravel Pint formatting, and PHPUnit tests on every Pull Request. |

---

## Architecture

```mermaid
flowchart LR
    User["Browser / Client"] -->|"SSR & RSC (:3000)"| Frontend["frontend/ (Next.js 16 + React 19 + TS)"]
    Frontend -->|"REST / JSON (:8000)"| Backend["backend/ (PHP 8.3+ / Laravel 13)"]
    Backend --> DB["Database (SQLite dev / PostgreSQL or MySQL prod)"]
    Backend --> Infra["Cache, Sessions, Queues & Mail"]
```

For request lifecycles, layer boundaries, and deployment options, see [docs/architecture.md](docs/architecture.md).

---

## Frontend (`Next.js + React + TypeScript`)

Located in [`frontend/`](frontend/README.md) — handles routing, Server/Client rendering, design tokens, and user experience.

- **Runtime & Bundler:** Next.js `16.5.0` (App Router + Turbopack) with `cacheComponents: true` and `partialPrefetching: true` configured in `frontend/next.config.ts`.
- **UI & Typography:** React `19.3.1`, Tailwind CSS `4.3.3` (`@tailwindcss/turbopack` + CSS-first `@theme inline` tokens in `src/app/globals.css`), and `Geist` / `Geist_Mono` fonts loaded in `src/app/layout.tsx`.
- **Type Safety & Linting:** TypeScript `5` (`strict: true`, path alias `@/*` -> `./src/*`) and ESLint `10` with `eslint-config-next`.
- **Key Entry Points:**
  - `frontend/src/app/layout.tsx` — root HTML shell, metadata, and font variables
  - `frontend/src/app/page.tsx` — home route (`/`)
  - `frontend/src/app/globals.css` — Tailwind v4 imports and light/dark CSS variables
  - `frontend/next.config.ts` — Turbopack & Next.js feature flags

Read the full frontend engineering guide: [docs/frontend.md](docs/frontend.md) &bull; [frontend/README.md](frontend/README.md)

---

## Backend (`PHP + Laravel`)

Located in [`backend/`](backend/README.md) — handles domain logic, database schema, authentication, queues, and JSON APIs.

- **Runtime & Framework:** PHP `^8.3` with Laravel `13.x`, Composer `2.x`, Eloquent ORM, and Artisan CLI.
- **API & Production Readiness (`bootstrap/app.php`):**
  - Built-in health endpoint at `GET /up` for uptime checks and container probes.
  - Automatic JSON exception rendering whenever a request targets `api/*` or sends `Accept: application/json`.
- **Persistence & Migrations:** Ships with SQLite configured by default (`database/database.sqlite`) and starter migrations for `users`, `password_reset_tokens`, `sessions`, `cache`, and `jobs`. Switch to PostgreSQL or MySQL via `backend/.env`.
- **Testing & Tooling:**
  - **PHPUnit `12.5`** runs in-memory SQLite (`:memory:`), array cache/mail/sessions, and sync queues (`backend/phpunit.xml`) so tests are fast and isolated.
  - **Laravel Pint** enforces consistent PHP formatting (`./vendor/bin/pint`).
  - **Laravel Pail & Tinker** provide real-time log streaming and an interactive REPL.

Read the full backend engineering guide: [docs/backend.md](docs/backend.md) &bull; [backend/README.md](backend/README.md)

---

## Repository Structure

```text
Nexus/
├── .github/
│   ├── ISSUE_TEMPLATE/         # Structured bug report & feature request forms
│   ├── workflows/ci.yml        # GitHub Actions CI (frontend + backend checks)
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml          # Automated npm, Composer & Actions updates
│
├── docs/
│   ├── architecture.md         # System design, boundaries & request flows
│   ├── frontend.md             # Next.js, TypeScript & Tailwind guide
│   ├── backend.md              # Laravel, database, testing & API guide
│   └── setup.md                # Full onboarding, Docker & troubleshooting
│
├── frontend/                   # Next.js 16 + React 19 + TypeScript app
│   ├── public/                 # Static assets
│   ├── src/app/                # App Router pages, layout & global styles
│   ├── next.config.ts          # Next.js + Turbopack configuration
│   ├── tsconfig.json           # Strict TypeScript config (@/* -> ./src/*)
│   └── README.md               # Frontend-specific quick reference
│
├── backend/                    # PHP 8.3+ & Laravel 13 application
│   ├── app/                    # Controllers, Eloquent models & providers
│   ├── bootstrap/app.php       # Routing, middleware, /up health & JSON errors
│   ├── config/                 # Framework & service configs
│   ├── database/               # Migrations, factories & seeders
│   ├── routes/                 # HTTP & console routes
│   ├── tests/                  # PHPUnit Unit & Feature suites
│   └── README.md               # Backend-specific quick reference
│
├── docker-compose.yml          # Optional local PostgreSQL 16, Redis 7 & Mailpit
├── Makefile                    # Single-command DX targets (setup, dev, lint, test)
├── CHANGELOG.md                # Version history
├── CODE_OF_CONDUCT.md          # Community code of conduct
├── CONTRIBUTING.md             # Contribution & PR workflow
├── LICENSE                     # MIT License
├── SECURITY.md                 # Vulnerability disclosure policy
└── README.md                   # You are here
```

---

## Quick Start

### Prerequisites

- **Node.js** `>= 20.9.0` (`22` LTS recommended) & **npm**
- **PHP** `>= 8.3` & **Composer** `>= 2.x`
- **Docker** *(optional — only if using PostgreSQL/Redis/Mailpit via `docker-compose.yml`)*

### Fast Path (`Makefile`)

```bash
git clone https://github.com/Seavik2142/Nexus.git
cd Nexus
make setup
```

Start both applications:

```bash
# Run both servers concurrently (Ctrl+C stops both)
make dev

# Or run in separate terminals:
make backend-dev   # http://localhost:8000 (health check: /up)
make frontend-dev  # http://localhost:3000
```

### Manual Path

<details>
<summary>Expand manual setup commands for Backend & Frontend</summary>

#### 1. Backend (`backend/`)
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan serve
```

#### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

</details>

### Optional Infrastructure (`PostgreSQL + Redis + Mailpit`)

```bash
make docker-up   # Starts PostgreSQL (:5432), Redis (:6379), Mailpit UI (:8025)
```

See [docs/setup.md](docs/setup.md) for `.env` configuration and troubleshooting.

---

## Development Commands

| Scope | Command | Description |
| :--- | :--- | :--- |
| **Root** | `make help` | List all available root `Makefile` commands |
| **Root** | `make setup` | Install all dependencies, initialize `.env`, generate key, migrate DB |
| **Root** | `make dev` | Run backend (`:8000`) and frontend (`:3000`) together |
| **Root** | `make lint` | Run frontend `tsc` + `eslint` and backend Pint style check |
| **Root** | `make test` | Run backend PHPUnit test suite |
| **Frontend** | `cd frontend && npm run dev` | Start Next.js Turbopack dev server |
| **Frontend** | `cd frontend && npm run build` | Build production Next.js bundle |
| **Frontend** | `cd frontend && npm run typecheck` | Generate Next.js route types & run strict TypeScript checks |
| **Backend** | `cd backend && php artisan test` | Run PHPUnit Unit & Feature tests (`:memory:` SQLite) |
| **Backend** | `cd backend && ./vendor/bin/pint` | Auto-format PHP code to Laravel conventions |
| **Backend** | `cd backend && php artisan route:list` | List all registered Laravel routes |

---

## Documentation

| Document | Description |
| :--- | :--- |
| [docs/architecture.md](docs/architecture.md) | System topology, tier boundaries, request lifecycle & deployment targets |
| [docs/frontend.md](docs/frontend.md) | Next.js 16, React 19, TypeScript, Tailwind CSS v4 & scaling conventions |
| [docs/backend.md](docs/backend.md) | Laravel 13 internals, migrations, PHPUnit testing, Pint & API/Sanctum guide |
| [docs/setup.md](docs/setup.md) | Prerequisites, `Makefile`, Docker PostgreSQL/Redis setup & troubleshooting |
| [frontend/README.md](frontend/README.md) | Quick reference inside the `frontend/` workspace |
| [backend/README.md](backend/README.md) | Quick reference inside the `backend/` workspace |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Fork/branch workflow, commit conventions & PR verification checklist |
| [SECURITY.md](SECURITY.md) | Private vulnerability reporting process |

---

## Roadmap

- [x] Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 frontend foundation
- [x] PHP 8.3+ & Laravel 13 backend foundation with migrations & PHPUnit suite
- [x] GitHub Actions CI, Dependabot, issue/PR templates, `Makefile` & `docs/`
- [ ] REST API routes (`routes/api.php`), CORS config & Laravel Sanctum authentication
- [ ] Typed frontend API client (`frontend/src/lib/api.ts`) & shared UI component library
- [ ] End-to-end integration tests & production deployment guides

Interested in building one of these? Open a thread in [GitHub Discussions](https://github.com/Seavik2142/Nexus/discussions) or claim an [Issue](https://github.com/Seavik2142/Nexus/issues).

---

## Contributing

Contributions of all sizes — features, bug fixes, tests, and documentation — are welcome!

1. Read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md).
2. Fork the repo and create a branch (`feat/...`, `fix/...`, `docs/...`).
3. Verify your changes locally with `make lint` and `make test`.
4. Open a Pull Request describing the change and how you tested it.

---

## License

Released under the [MIT License](LICENSE).
