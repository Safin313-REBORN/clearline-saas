# Clearline SaaS

Institutional-grade B2C SaaS for protecting personal & household subscriptions, free-trial deadlines, product warranties/receipts, and critical document renewals.

## Monorepo Layout
- `/frontend` — Next.js 15 (App Router, TypeScript, Tailwind CSS v3.4, Zod, TanStack Query, Recharts, Lucide)
- `/backend` — FastAPI (Python 3.12, async SQLAlchemy 2.0, `asyncpg`, Alembic, Pydantic v2, Argon2id, JWT + rotating HttpOnly refresh cookies, ReportLab PDF, Stripe SDK)
- `/e2e` — Playwright full-stack SQAT verification suite
- `/render.yaml` — Render Blueprint IaC (Web Service + Managed PostgreSQL)
- `/.github/workflows/ci.yml` — Automated CI pipeline (Postgres 16, Alembic, Ruff, Pytest, Next.js lint/typecheck/build)

## Local Development
### Backend
```bash
cd backend
uv venv .venv --python 3.12
uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt
cp .env.example .env
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

### Tests
```bash
cd backend && .venv/bin/pytest -v
cd frontend && npm run lint && npm run typecheck && npm run build
```
