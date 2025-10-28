# Project Status & Next Steps

_Last updated: 2025-10-28_

## TL;DR
- **Personal AI Image Studio** pairs a FastAPI backend (SQLite + Google Gemini 2.5 Flash) with a Vite/React frontend styled using Tailwind and shadcn-inspired primitives.
- Core user journey: manage projects → hold chat-driven prompt conversations → generate/store AI images with attachments → browse assets in gallery views.
- Local-first orientation keeps generated assets under `backend/data/`, exposed via FastAPI static mount.

## Delivered Features
### Backend
- FastAPI service with modular routers for projects, conversations, chat, tags, and image assets.
- Gemini 2.5 Flash image generation via `app.services.gemini.GeminiClient`, including prompt + attachment handling, safety metadata capture, and thumbnail fallbacks.
- Image storage pipeline (`app.services.image_store`) persisting original files and thumbnails under configurable `DATA_DIR`.
- SQLite migrations managed through Alembic; health-check endpoint at `/healthz`.

### Frontend
- Vite + React SPA with sidebar navigation across Projects, Chat, Gallery, and Settings views.
- Project Chat interface featuring attachment previews, conversation reuse, and Gemini-backed generation requests.
- Global Gallery with Apple Photos–style cards, hover overlays, metadata pane, and download/open-in-preview actions.
- Local persistence of user preferences (format, aspect ratio, etc.) via zustand store.

### Tooling & Quality Gates
- `Makefile` orchestrates dev servers, linting, formatting, testing, and builds across stacks.
- Ruff + Prettier lint/format steps; pytest & Vitest test harnesses.
- Release notes (2025-10-27) document recent Gemini fixes, gallery redesign, attachment handling improvements, and storage hardening.

## Current State Snapshot
| Area        | Status |
|-------------|--------|
| Backend API | Stable development build; require valid `GOOGLE_API_KEY`.
| Frontend    | Development-ready; expects backend on `localhost:8000`.
| Data        | Stored under `backend/data/`; served at `/data` static route.
| Tests       | Smoke coverage in place; broader regression tests pending.
| Documentation | README + this status file; roadmap ideas tracked below.

## Known Gaps / Next Work
### High Priority
1. Add automated regression tests (API + component integration) to raise coverage.
2. Capture demo media (GIFs/screenshots) and commit under `assets/` for onboarding.
3. Implement toast notifications for gallery bulk actions and settings updates.

### Medium Priority
1. Expand gallery filtering/sorting options (e.g., by project, tag, favorites).
2. Surface safety ratings within the UI when Gemini returns moderation flags.
3. Provide UI for managing stored attachments (rename, delete, reuse).

### Future Considerations
- Optional user authentication & per-user data segregation.
- Cloud backup/sync strategy for generated assets.
- Batch prompt execution with queue monitoring and resource controls.

## Operational Notes
- Ensure `.env` contains `GOOGLE_API_KEY`, optional `DATA_DIR`, and `DATABASE_URL` overrides before running the backend.
- Use `make dev` for simultaneous backend/frontend development servers; alternatively run `make backend` and `make frontend` in separate terminals.
- Run `make lint`, `make format`, and `make test` before merges to keep both stacks green.

## Change Log Reference
See `README.md` → **Release notes (2025-10-27)** for the latest shipped fixes and UI updates.
