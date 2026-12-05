# System Architecture

Nexus uses a **decoupled full-stack monorepo** architecture: a TypeScript/React presentation tier (`frontend/`) paired with a PHP/Laravel domain and API tier (`backend/`).

---

## High-Level Topology

```mermaid
flowchart TB
    subgraph Client["Client Tier"]
        Browser["Web Browser"]
    end

    subgraph FrontendTier["Frontend — frontend/ (Port 3000)"]
        NextApp["Next.js 16 App Router (Turbopack)"]
        RSC["React 19 Server & Client Components"]
        Tailwind["Tailwind CSS v4 Design System"]
        NextApp --> RSC
        RSC --> Tailwind
    end

    subgraph BackendTier["Backend — backend/ (Port 8000)"]
        Router["Laravel 13 HTTP Kernel & Router"]
        Controllers["Controllers & Form Requests"]
        Domain["Services, Eloquent Models & Jobs"]
        Router --> Controllers --> Domain
    end

    subgraph DataTier["Persistence & Infrastructure"]
        DB["Database (SQLite dev / PostgreSQL or MySQL prod)"]
        Cache["Cache & Session Store"]
        Queue["Background Job Queue"]
    end

    Browser <-->|"SSR HTML / RSC / Assets"| NextApp
    NextApp <-->|"REST / JSON over HTTP(S)"| Router
    Domain <--> DB
    Domain <--> Cache
    Domain <--> Queue
```

---

## Responsibility Boundaries

Keeping `frontend/` and `backend/` strictly separated allows each stack to use idiomatic tooling while scaling and deploying independently.

| Layer | Directory | Owns | Does Not Own |
| :--- | :--- | :--- | :--- |
| **Frontend** | `frontend/` | Routing, SSR/RSC rendering, UI state, styling, client validation, accessibility, asset optimization | Direct database access, domain secrets, privileged business rules |
| **Backend** | `backend/` | Domain logic, database schema & migrations, authentication/authorization, input validation, background jobs, mail/notifications | React component rendering, client-side routing |

---

## Request Lifecycle (API Integration Pattern)

When connecting Next.js pages or Server Actions to Laravel endpoints, follow this standard flow:

```mermaid
sequenceDiagram
    participant U as Browser
    participant N as Next.js (frontend)
    participant L as Laravel (backend)
    participant D as Database

    U->>N: Navigate / Interact
    N->>L: HTTP Request (JSON + Auth Header / Cookie)
    L->>L: Middleware (CORS, Auth, Rate Limit)
    L->>L: FormRequest Validation
    L->>D: Eloquent Query / Transaction
    D-->>L: Result Set
    L-->>N: JSON API Resource + HTTP Status
    N-->>U: Rendered UI / State Update
```

---

## Key Architectural Decisions

1. **App Router + Turbopack on Frontend**
   - `frontend/next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true` along with `@tailwindcss/turbopack` for fast builds and incremental rendering.
2. **Strict TypeScript Across the UI**
   - `strict: true` and `@/*` -> `./src/*` path aliases enforce type safety and clean module imports as the component library grows.
3. **Zero-Config Local Database with Production Parity**
   - Laravel defaults to SQLite (`backend/database/database.sqlite`) so contributors can boot and run `php artisan test` in seconds, while `docker-compose.yml` provides optional PostgreSQL, Redis, and Mailpit containers for production-like development.
4. **Independent Deployability**
   - `frontend/` deploys cleanly to Vercel, Cloudflare Workers, or any Node.js container host.
   - `backend/` deploys cleanly to Laravel Cloud, Forge, Railway, Fly.io, or standard PHP-FPM + Nginx containers.

---

## Recommended Next Milestones

- **API Layer & Auth:** Run `php artisan install:api` in `backend/` to enable `routes/api.php` and Laravel Sanctum token/cookie authentication, then configure `config/cors.php` to allow `http://localhost:3000`.
- **Typed API Contract:** Introduce a centralized fetch wrapper in `frontend/src/lib/api.ts` and shared response schemas in `frontend/src/types/` so backend payloads are strongly typed across components.
