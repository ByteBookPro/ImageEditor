from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db

router = APIRouter()


@router.post("/", response_model=schemas.ConversationRead, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: schemas.ConversationCreate,
    db: Session = Depends(get_db),
) -> schemas.ConversationRead:
    project = crud.project.get(db, payload.project_id)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")
    conversation = crud.conversation.create(
        db,
        project_id=payload.project_id,
        title=payload.title,
    )
    return schemas.ConversationRead.model_validate(conversation)


@router.get("/{conversation_id}", response_model=schemas.ConversationDetail)
def get_conversation_detail(
    conversation_id: int,
    db: Session = Depends(get_db),
) -> schemas.ConversationDetail:
    conversation = crud.conversation.get(db, conversation_id)
    if conversation is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    messages = crud.message.list_for_conversation(db, conversation_id)
    message_payloads: list[schemas.MessageRead] = []
    for message in messages:
        attachments = [
            schemas.MessageAttachmentRead.model_validate(att) for att in message.attachments
        ]
        images = [schemas.ImageAssetRead.model_validate(img) for img in message.image_assets]
        payload = schemas.MessageRead.model_validate(message).model_dump()
        payload.update({
            "attachments": attachments,
            "images": images,
        })
        message_payloads.append(schemas.MessageRead(**payload))

    return schemas.ConversationDetail(
        conversation=schemas.ConversationRead.model_validate(conversation),
        messages=message_payloads,
    )
