# Commercial Licence Note — Clearline

This software package is transferred under a **single-product commercial buyer licence** upon completion of purchase through Vibe96 or an authorized direct agreement with the author.

## What You Receive (Ownership & Rights)
- Full, perpetual right to operate, host, customize, and monetize **Clearline** (or your rebranded derivative) as your own B2C/B2B SaaS product, including accepting paid customer subscriptions under your own Stripe account and domain.
- Unrestricted permission to modify the frontend (`Next.js Web/` / `frontend/`), backend (`FastAPI API/` / `backend/`), database schema (`database/`), documentation, and branding assets.
- Full right to deploy privately or publicly on your own cloud infrastructure (VPS, Docker, Render, Vercel, AWS, GCP, or equivalent).

## Prohibited Uses
- You may **not** repackage, redistribute, sublicense, or resell this source code as a standalone boilerplate, starter kit, SaaS template, UI kit, or competing marketplace listing.
- You may **not** remove this notice or misrepresent third-party open-source dependencies as proprietary work.

## Third-Party Open-Source Dependencies
Clearline builds on open-source packages (including Next.js, React, Tailwind CSS, TanStack Query, Recharts, Lucide, Zod, FastAPI, SQLAlchemy, Alembic, Pydantic, `argon2-cffi`, PyJWT, ReportLab, Pillow, `boto3`, `redis`, and Stripe SDK). Each dependency remains governed by its respective upstream open-source licence (MIT, BSD, Apache-2.0, etc.) as recorded in `package-lock.json` and Python package metadata.

## Warranty Disclaimer
This software is provided "as is", without warranty of any kind, express or implied. Before opening live commercial traffic, configure your own production secrets (`JWT_SECRET`, `CRON_SECRET`, `DATABASE_URL`), live Stripe API/webhook keys, transactional email credentials (`RESEND_API_KEY`), custom domain TLS, and legal review for your jurisdiction.
