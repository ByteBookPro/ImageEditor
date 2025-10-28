from __future__ import annotations

from typing import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import ImageTag


class CRUDTag(CRUDBase[ImageTag]):
    def create(self, db: Session, *, name: str) -> ImageTag:
        existing = self.get_by_name(db, name)
        if existing:
            return existing
        tag = ImageTag(name=name)
        db.add(tag)
        db.commit()
        db.refresh(tag)
        return tag

    def get_by_name(self, db: Session, name: str) -> ImageTag | None:
        stmt = select(ImageTag).where(ImageTag.name.ilike(name))
        return db.execute(stmt).scalar_one_or_none()

    def list_all(self, db: Session) -> Sequence[ImageTag]:
        stmt = select(ImageTag).order_by(ImageTag.name.asc())
        return db.execute(stmt).scalars().all()


tag = CRUDTag(ImageTag)
