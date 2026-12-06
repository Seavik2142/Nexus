.PHONY: help setup dev frontend-dev backend-dev lint format test test-integration build docker-up docker-down

.DEFAULT_GOAL := help

help: ## Show available commands
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n\nTargets:\n"} /^[a-zA-Z_-]+:.*?##/ { printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

setup: ## Install dependencies and initialize both frontend and backend
	@echo "==> Setting up backend (PHP + Laravel)..."
	cd backend && composer install --no-interaction
	cd backend && test -f .env || cp .env.example .env
	cd backend && php artisan key:generate --ansi
	cd backend && touch database/database.sqlite
	cd backend && php artisan migrate --graceful --ansi
	cd backend && php artisan db:seed --force --ansi
	@echo "==> Setting up frontend (Next.js + TypeScript)..."
	cd frontend && npm install
	@echo "==> Setup complete! Run 'make backend-dev' and 'make frontend-dev' to start."

dev: ## Start both backend (:8000) and frontend (:3000) concurrently
	@trap 'kill 0' INT TERM; \
	(cd backend && php artisan serve) & \
	(cd frontend && npm run dev) & \
	wait

frontend-dev: ## Start Next.js development server (http://localhost:3000)
	cd frontend && npm run dev

backend-dev: ## Start Laravel development server (http://localhost:8000)
	cd backend && php artisan serve

lint: ## Run TypeScript, ESLint, and Laravel Pint checks
	cd frontend && npm run typecheck && npm run lint
	cd backend && ./vendor/bin/pint --test

format: ## Auto-format PHP code using Laravel Pint
	cd backend && ./vendor/bin/pint

test: ## Run all backend and frontend test suites
	cd backend && php artisan test
	cd frontend && npm test

test-integration: ## Run authentication and workspace integration test suites
	cd backend && php artisan test --testsuite=Integration
	cd frontend && npm test

build: ## Build the Next.js frontend for production
	cd frontend && npm run build

docker-up: ## Start optional local PostgreSQL, Redis, and Mailpit services
	docker compose up -d

docker-down: ## Stop optional local Docker services
	docker compose down
