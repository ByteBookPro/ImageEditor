from __future__ import annotations

from typing import Iterable, Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import Category


class CRUDCategory(CRUDBase[Category]):
    def get_by_name(self, db: Session, name: str) -> Category | None:
        stmt = select(Category).where(Category.name == name)
        return db.execute(stmt).scalar_one_or_none()

    def list_all(self, db: Session) -> Sequence[Category]:
        stmt = select(Category).order_by(Category.name.asc())
        return db.execute(stmt).scalars().all()

    def create(self, db: Session, *, name: str) -> Category:
        existing = self.get_by_name(db, name)
        if existing:
            return existing
        category = Category(name=name)
        db.add(category)
        db.commit()
        db.refresh(category)
        return category

    def seed_default(self, db: Session) -> None:
        if not self.get_by_name(db, "Uncategorized"):
            self.create(db, name="Uncategorized")


category = CRUDCategory(Category)
