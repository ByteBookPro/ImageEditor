from __future__ import annotations

from typing import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import Conversation, Message


class CRUDConversation(CRUDBase[Conversation]):
    def create(self, db: Session, *, project_id: int, title: str | None = None) -> Conversation:
        conversation = Conversation(project_id=project_id, title=title)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation

    def list_for_project(self, db: Session, project_id: int) -> Sequence[Conversation]:
        stmt = (
            select(Conversation)
            .where(Conversation.project_id == project_id)
            .order_by(Conversation.updated_at.desc())
        )
        return db.execute(stmt).scalars().all()

    def touch(self, db: Session, conversation: Conversation) -> Conversation:
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation


conversation = CRUDConversation(Conversation)
