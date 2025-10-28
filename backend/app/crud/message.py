from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import Message


class CRUDMessage(CRUDBase[Message]):
    def create(
        self,
        db: Session,
        *,
        conversation_id: int,
        role: str,
        text: str | None = None,
    ) -> Message:
        message = Message(conversation_id=conversation_id, role=role, text=text)
        db.add(message)
        db.commit()
        db.refresh(message)
        return message

    def list_for_conversation(self, db: Session, conversation_id: int) -> list[Message]:
        stmt = (
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.asc())
        )
        return list(db.execute(stmt).scalars().all())


message = CRUDMessage(Message)
