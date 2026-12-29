from fastapi import APIRouter, HTTPException, status

from app.database import check_db_ready

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health():
    return {"status": "ok", "service": "clearline-api"}


@router.get("/ready")
async def ready():
    try:
        ok = await check_db_ready()
        if not ok:
            raise RuntimeError("SELECT 1 did not return 1")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"status": "unavailable", "database": "disconnected"},
        ) from exc
    return {"status": "ready", "database": "connected", "service": "clearline-api"}
