# Nexus Backend

The server, persistence, and API layer of **Nexus**, built with **PHP 8.3+** and **Laravel 13**.

> Looking for the full-stack overview? See the [root README](../README.md) and [Backend Engineering Guide](../docs/backend.md).

---

## Stack Highlights

| Package / Tool | Version | Role |
| :--- | :--- | :--- |
| `php` | `^8.3` | Server runtime |
| `laravel/framework` | `^13.17` | HTTP routing, Eloquent ORM, migrations, queues, cache & mail |
| `phpunit/phpunit` | `^12.5` | Unit & Feature testing (`:memory:` SQLite in `phpunit.xml`) |
| `laravel/pint` | `^1.27` | Automated PHP code style formatting |
| `laravel/pail` & `laravel/tinker` | `^1.2` / `^3.0` | Real-time log viewer & interactive REPL |

---

## Quick Start

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan serve
```

- Application URL: [http://localhost:8000](http://localhost:8000)
- Built-in health check: [http://localhost:8000/up](http://localhost:8000/up)

---

## Directory Overview

```text
backend/
├── app/                    # Controllers, Eloquent models & service providers
├── bootstrap/
│   ├── app.php             # Routing, middleware, /up health & JSON error handling
│   └── providers.php       # Service provider registration
├── config/                 # App, database, cache, queue, mail & session configs
├── database/
│   ├── factories/          # Model factories
│   ├── migrations/         # Starter schema (users, cache, jobs)
│   └── seeders/            # Database seeders
├── routes/                 # HTTP (web.php) & Artisan (console.php) routes
├── tests/                  # Unit & Feature test suites
├── .env.example            # Environment variable template
├── composer.json           # Dependencies & Composer scripts
└── phpunit.xml             # Isolated test suite configuration
```

---

## Common Commands

| Command | Description |
| :--- | :--- |
| `php artisan serve` | Start local development server (`:8000`) |
| `php artisan migrate` | Apply pending database migrations |
| `php artisan test` | Run PHPUnit Unit & Feature tests |
| `./vendor/bin/pint` | Format PHP files |
| `./vendor/bin/pint --test` | Verify PHP formatting without edits |
| `php artisan route:list` | Inspect registered routes |
| `php artisan pail` | Tail live application logs |
| `php artisan tinker` | Open interactive PHP/Laravel REPL |

---

## Enabling JSON API & Sanctum

`bootstrap/app.php` already renders JSON exceptions for `api/*` routes. To scaffold `routes/api.php` and Laravel Sanctum authentication for the Next.js frontend:

```bash
php artisan install:api
php artisan config:publish cors
```

See [docs/backend.md](../docs/backend.md) and [docs/setup.md](../docs/setup.md) for PostgreSQL/Redis Docker setup and architecture details.
