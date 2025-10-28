from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db

router = APIRouter()


@router.get("/", response_model=list[schemas.ImageTagRead])
def list_tags(db: Session = Depends(get_db)) -> list[schemas.ImageTagRead]:
    tags = crud.tag.list_all(db)
    return [schemas.ImageTagRead.model_validate(tag) for tag in tags]


@router.post("/", response_model=schemas.ImageTagRead, status_code=status.HTTP_201_CREATED)
def create_tag(payload: schemas.ImageTagCreate, db: Session = Depends(get_db)) -> schemas.ImageTagRead:
    try:
        tag = crud.tag.create(db, name=payload.name)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Tag already exists") from exc
    return schemas.ImageTagRead.model_validate(tag)
