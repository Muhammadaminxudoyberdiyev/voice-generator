.PHONY: up down logs migrate revision admin cleanup test lint build

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

migrate:
	docker compose exec -T backend alembic upgrade head

revision:
	docker compose exec -T backend alembic revision --autogenerate -m "$(m)"

admin:
	docker compose exec backend python -m app.cli create-admin --email "$(email)"

cleanup:
	docker compose exec -T backend python -m app.cli cleanup-usage

test:
	docker compose --profile test run --rm --build test

lint:
	docker compose --profile test run --rm --build test sh -c "ruff check app tests && ruff format --check app tests"

build:
	docker compose build
