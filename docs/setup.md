# Local Setup & Environment Guide

This guide covers everything needed to install, configure, and run **Nexus** locally on macOS, Linux, or Windows (WSL2).

---

## Prerequisites

| Requirement | Minimum Version | Verify Command |
| :--- | :--- | :--- |
| **Node.js** | `>= 20.9.0` (LTS `22` recommended) | `node -v` |
| **npm** | `>= 10` | `npm -v` |
| **PHP** | `>= 8.3` | `php -v` |
| **Composer** | `>= 2.x` | `composer --version` |
| **Docker** *(optional)* | Docker Desktop / Engine | `docker compose version` |

Required PHP extensions (normally included in Homebrew / standard PHP installs): `mbstring`, `pdo`, `pdo_sqlite` (or `pdo_pgsql` / `pdo_mysql`), `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`.

---

## Fast Setup with `Makefile`

From the repository root:

```bash
git clone https://github.com/Seavik2142/Nexus.git
cd Nexus
make setup
```

Then start each service in its own terminal (or run `make dev` to launch both concurrently):

```bash
# Terminal 1 — Laravel backend (http://localhost:8000)
make backend-dev

# Terminal 2 — Next.js frontend (http://localhost:3000)
make frontend-dev
```

---

## Manual Setup

### Backend (`backend/`)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan serve
```

### Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

---

## Optional: PostgreSQL, Redis & Mailpit via Docker

By default, Laravel runs on **SQLite** with zero external dependencies. If you want a production-like local stack with **PostgreSQL 16**, **Redis 7**, and **Mailpit** (local email catcher):

1. Start the companion services from the repository root:
   ```bash
   docker compose up -d
   ```
2. Update `backend/.env` to connect to PostgreSQL, Redis, and Mailpit:
   ```env
   DB_CONNECTION=pgsql
   DB_HOST=127.0.0.1
   DB_PORT=5432
   DB_DATABASE=nexus
   DB_USERNAME=nexus
   DB_PASSWORD=nexus

   CACHE_STORE=redis
   QUEUE_CONNECTION=redis
   REDIS_HOST=127.0.0.1
   REDIS_PORT=6379

   MAIL_MAILER=smtp
   MAIL_HOST=127.0.0.1
   MAIL_PORT=1025
   ```
3. Run migrations against PostgreSQL:
   ```bash
   cd backend && php artisan migrate
   ```
4. View captured local emails at `http://localhost:8025` (Mailpit UI).

---

## Verification Commands

From the repository root:

```bash
make lint    # Runs frontend TypeScript + ESLint and backend Pint check
make test    # Runs backend PHPUnit suite
```

---

## Troubleshooting

### Port `3000` or `8000` is already in use
- Frontend on another port: `cd frontend && npx next dev -p 3001`
- Backend on another port: `cd backend && php artisan serve --port=8001`

### SQLite driver missing (`could not find driver`)
Ensure PHP's SQLite PDO extension is installed and enabled (`php -m | grep pdo_sqlite`). On Ubuntu/Debian:
```bash
sudo apt-get install php-sqlite3
```

### Next.js build fails fetching Google Fonts offline or behind a corporate proxy
`frontend/src/app/layout.tsx` uses `next/font/google` (`Geist` and `Geist_Mono`), which fetches font assets at build time. Ensure outbound access to `fonts.googleapis.com` (or configure `HTTP_PROXY`/`HTTPS_PROXY`), or switch to self-hosted fonts via `next/font/local`.
