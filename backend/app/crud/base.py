from __future__ import annotations

from typing import Generic, Iterable, TypeVar

from sqlalchemy.orm import Session

ModelType = TypeVar("ModelType")


class CRUDBase(Generic[ModelType]):
    def __init__(self, model: type[ModelType]) -> None:
        self.model = model

    def get(self, db: Session, id_: int) -> ModelType | None:
        return db.get(self.model, id_)

    def get_multi(self, db: Session, *, skip: int = 0, limit: int = 100) -> Iterable[ModelType]:
        return db.query(self.model).offset(skip).limit(limit).all()

    def remove(self, db: Session, id_: int) -> None:
        instance = db.get(self.model, id_)
        if instance is None:
            return
        db.delete(instance)
        db.commit()
