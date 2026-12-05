# Backend Guide (`backend/`)

The Nexus backend is a **PHP 8.3+ / Laravel 13** application designed to serve domain logic, persistence, background jobs, and JSON APIs for the Next.js frontend.

---

## Stack & Configuration

| Concern | Implementation | Location |
| :--- | :--- | :--- |
| **Runtime** | PHP `^8.3` (Composer `2.x`) | `backend/composer.json` |
| **Framework** | Laravel `13.x` | `backend/bootstrap/app.php` |
| **Health Endpoint** | `GET /up` built-in health check | `backend/bootstrap/app.php` |
| **JSON Exception Rendering** | Automatic JSON responses for `api/*` and `Accept: application/json` | `backend/bootstrap/app.php` |
| **Default Database** | SQLite (`database/database.sqlite`), configurable to PostgreSQL / MySQL | `backend/config/database.php` |
| **Testing** | PHPUnit `12.5` using in-memory SQLite (`:memory:`) | `backend/phpunit.xml` |
| **Code Formatting** | Laravel Pint (`./vendor/bin/pint`) | `backend/composer.json` |
| **Debugging & Logs** | Laravel Pail (log tailing) & Tinker (REPL) | `backend/composer.json` |

---

## Directory Structure

```text
backend/
├── app/
│   ├── Http/Controllers/       # Request handlers (keep thin; delegate to services/actions)
│   ├── Models/                 # Eloquent models (e.g., User.php)
│   └── Providers/              # Service container bindings & bootstrapping
├── bootstrap/
│   ├── app.php                 # Routing, middleware, health check & JSON exception rules
│   └── providers.php           # Registered service providers
├── config/                     # App, auth, cache, database, mail, queue & session configs
├── database/
│   ├── factories/              # Model factories for testing & seeding
│   ├── migrations/             # Schema migrations (users, cache, jobs)
│   └── seeders/                # Database seeders
├── public/                     # Web server entry point (index.php)
├── routes/
│   ├── console.php             # Artisan console commands & scheduled tasks
│   └── web.php                 # Web routes
├── storage/                    # Logs, compiled views & local file storage
└── tests/
    ├── Feature/                # End-to-end HTTP & database tests
    └── Unit/                   # Isolated unit tests
```

---

## Database & Migrations

Default migrations included out of the box:

| Migration | Tables Created |
| :--- | :--- |
| `0001_01_01_000000_create_users_table` | `users`, `password_reset_tokens`, `sessions` |
| `0001_01_01_000001_create_cache_table` | `cache`, `cache_locks` |
| `0001_01_01_000002_create_jobs_table` | `jobs`, `job_batches`, `failed_jobs` |

Common database commands (from `backend/`):

```bash
php artisan migrate                  # Run pending migrations
php artisan migrate:fresh --seed     # Reset database and run seeders
php artisan make:model Item -mfs     # Generate Model + Migration + Factory + Seeder
```

---

## Enabling REST API & Auth for Next.js

`backend/bootstrap/app.php` already renders JSON exceptions automatically for `api/*` routes. To enable dedicated API routing and token/SPA authentication with **Laravel Sanctum**:

```bash
cd backend
php artisan install:api
```

Then publish and configure CORS so `http://localhost:3000` can communicate with `http://localhost:8000`:

```bash
php artisan config:publish cors
```

---

## Testing & Code Style

PHPUnit (`backend/phpunit.xml`) runs isolated against an in-memory SQLite database (`:memory:`), array cache/sessions/mail, and synchronous queues — leaving your local dev database untouched.

| Command | Purpose |
| :--- | :--- |
| `php artisan test` | Run all Unit and Feature tests |
| `php artisan test --filter=ExampleTest` | Run a single test class or method |
| `./vendor/bin/pint` | Auto-format PHP files to Laravel style |
| `./vendor/bin/pint --test` | Verify formatting in CI without modifying files |
| `php artisan pail` | Stream real-time application logs in the terminal |
| `php artisan route:list` | Inspect all registered HTTP routes and middleware |
| `php artisan tinker` | Launch an interactive PHP/Laravel shell |
