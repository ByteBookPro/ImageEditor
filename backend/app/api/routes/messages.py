from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db

router = APIRouter()


@router.get("/{message_id}", response_model=schemas.MessageRead)
def get_message(message_id: int, db: Session = Depends(get_db)) -> schemas.MessageRead:
    message = crud.message.get(db, message_id)
    if message is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Message not found")
    return schemas.MessageRead.model_validate(message)
