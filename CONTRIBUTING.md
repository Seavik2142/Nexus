# Contributing to Nexus

Thank you for your interest in contributing to **Nexus**! Whether you are fixing a typo, improving documentation, adding API endpoints, or building new UI features, your help is appreciated.

## Ways to Contribute

- **Report bugs** by opening an [Issue](https://github.com/Seavik2142/Nexus/issues) with clear reproduction steps.
- **Propose features or ask questions** in [GitHub Discussions](https://github.com/Seavik2142/Nexus/discussions).
- **Submit Pull Requests** for bug fixes, roadmap items, tests, or documentation improvements.

## Local Setup

Follow the [Quick Start](README.md#quick-start) in `README.md` to set up both `frontend/` and `backend/` locally.

## Development Workflow

1. **Fork** the repository and clone your fork.
2. **Create a branch** from `main` using a concise prefix:
   - `feat/<short-description>` for new features
   - `fix/<short-description>` for bug fixes
   - `docs/<short-description>` for documentation updates
   - `chore/<short-description>` for maintenance or tooling
3. **Keep changes focused** — smaller, well-scoped pull requests are faster to review and merge.
4. **Verify before opening a PR:**

   **Frontend (`cd frontend`):**
   ```bash
   npm run typecheck
   npm run lint
   npm run build
   ```

   **Backend (`cd backend`):**
   ```bash
   ./vendor/bin/pint --test
   php artisan test
   ```

5. **Open a Pull Request** against `main` with:
   - A clear summary of what changed and why.
   - Screenshots or recordings for UI changes.
   - Confirmation of the checks/tests you ran.

## Guidelines

- Never commit secrets, `.env` files, or local database files (`database.sqlite`).
- Follow existing TypeScript/React conventions in `frontend/` and Laravel conventions in `backend/`.
- Be respectful and constructive in reviews, issues, and discussions.
