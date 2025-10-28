PYTHON ?= python3
FRONTEND_DIR := frontend
BACKEND_DIR := backend
BACKEND_RUN := cd $(BACKEND_DIR) &&
FRONTEND_RUN := cd $(FRONTEND_DIR) &&

.PHONY: dev backend frontend db build lint format test venv

venv:
	$(BACKEND_RUN) $(PYTHON) -m venv .venv

backend:
	$(BACKEND_RUN) . .venv/bin/activate && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

frontend:
	$(FRONTEND_RUN) npm run dev

dev:
	$(MAKE) -j2 backend frontend

db:
	$(BACKEND_RUN) . .venv/bin/activate && alembic upgrade head

build:
	$(FRONTEND_RUN) npm run build

lint:
	$(BACKEND_RUN) . .venv/bin/activate && ruff check app
	$(FRONTEND_RUN) npm run lint

format:
	$(BACKEND_RUN) . .venv/bin/activate && ruff check --fix app
	$(FRONTEND_RUN) npm run format

test:
	$(BACKEND_RUN) . .venv/bin/activate && pytest
	$(FRONTEND_RUN) npm test
