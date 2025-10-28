from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db

router = APIRouter()


@router.get("/", response_model=schemas.ImageListResponse)
def gallery_overview(db: Session = Depends(get_db)) -> schemas.ImageListResponse:
    items, total = crud.image_asset.list_filtered(db, limit=30)
    return schemas.ImageListResponse(
        items=[schemas.ImageAssetRead.model_validate(item) for item in items],
        total=total,
    )
