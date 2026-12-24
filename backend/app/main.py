from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.database import SessionLocal
from app.services.seed_service import seed_initial_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    db = SessionLocal()
    try:
        # Tables are managed by Alembic migrations; seed bootstrap admin/demo data idempotently.
        from app.core.database import Base, engine
        import app.models  # noqa: F401

        Base.metadata.create_all(bind=engine)
        seed_initial_data(db, settings)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Backend API for Bazaar Geek — Computer Retail Shop Management System",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router, prefix="/api/v1")
    return app


app = create_app()
