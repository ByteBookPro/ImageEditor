from __future__ import annotations

from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import MessageAttachment


class CRUDMessageAttachment(CRUDBase[MessageAttachment]):
    def create(
        self,
        db: Session,
        *,
        message_id: int,
        path: str,
        mime: str,
        width: int | None,
        height: int | None,
        sha256: str,
    ) -> MessageAttachment:
        attachment = MessageAttachment(
            message_id=message_id,
            path=path,
            mime=mime,
            width=width,
            height=height,
            sha256=sha256,
        )
        db.add(attachment)
        db.commit()
        db.refresh(attachment)
        return attachment


message_attachment = CRUDMessageAttachment(MessageAttachment)
