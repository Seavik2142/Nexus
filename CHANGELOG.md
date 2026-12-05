# Changelog

All notable changes to **Nexus** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Root documentation suite (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE`) and deep-dive engineering guides under `docs/` (`architecture.md`, `frontend.md`, `backend.md`, `setup.md`).
- Tailored package documentation in `frontend/README.md` and `backend/README.md`.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`), issue forms, PR template, and Dependabot configuration.
- Developer tooling at the repository root: `Makefile`, optional `docker-compose.yml` (PostgreSQL 16, Redis 7, Mailpit), `.editorconfig`, and `.gitignore`.

## [0.1.0] - 2026-12-05

### Added
- Initialized `frontend/` with Next.js `16.5.0` (App Router + Turbopack), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`, and ESLint `10`.
- Initialized `backend/` with PHP `8.3+`, Laravel `13.x`, SQLite default database, initial migrations (`users`, `cache`, `jobs`), PHPUnit `12.5`, and Laravel Pint.
