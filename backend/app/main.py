from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import dispose_engine
from app.middleware import SecurityHeadersMiddleware
from app.routers import (
    alerts,
    auth,
    billing,
    dashboard,
    documents,
    export,
    health,
    household,
    subscriptions,
    warranties,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await dispose_engine()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Clearline API",
        version="1.0.0",
        docs_url="/docs" if not settings.is_production else None,
        redoc_url=None,
        lifespan=lifespan,
    )

    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Cron-Secret", "Stripe-Signature"],
    )

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(dashboard.router)
    app.include_router(subscriptions.router)
    app.include_router(warranties.router)
    app.include_router(documents.router)
    app.include_router(household.router)
    app.include_router(export.router)
    app.include_router(billing.router)
    app.include_router(alerts.router)

    return app


app = create_app()
