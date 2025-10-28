from __future__ import annotations

from datetime import datetime
from typing import Iterable, Sequence

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import Category, ImageAsset, ImageTag, Message


class CRUDImageAsset(CRUDBase[ImageAsset]):
    def create(
        self,
        db: Session,
        *,
        project_id: int,
        conversation_id: int | None,
        message_id: int | None,
        category_id: int | None,
        path_full: str,
        path_thumb: str,
        mime: str,
        width: int | None,
        height: int | None,
        size_bytes: int | None,
        format: str | None,
        seed: int | None,
        model: str | None,
        safety_flags_json: dict | None,
        meta_json: dict | None,
        favorited: bool = False,
    ) -> ImageAsset:
        image = ImageAsset(
            project_id=project_id,
            conversation_id=conversation_id,
            message_id=message_id,
            category_id=category_id,
            path_full=path_full,
            path_thumb=path_thumb,
            mime=mime,
            width=width,
            height=height,
            size_bytes=size_bytes,
            format=format,
            seed=seed,
            model=model,
            safety_flags_json=safety_flags_json,
            meta_json=meta_json,
            favorited=favorited,
        )
        db.add(image)
        db.commit()
        db.refresh(image)
        return image

    def set_tags(self, db: Session, image: ImageAsset, tag_ids: Iterable[int]) -> ImageAsset:
        tag_id_list = list(tag_ids)
        if not tag_id_list:
            image.tags = []
            db.add(image)
            return image
        tags = db.execute(select(ImageTag).where(ImageTag.id.in_(tag_id_list))).scalars().all()
        image.tags = list(tags)
        db.add(image)
        return image

    def list_filtered(
        self,
        db: Session,
        *,
        project_id: int | None = None,
        category_id: int | None = None,
        category_name: str | None = None,
        tag_names: Iterable[str] | None = None,
        q: str | None = None,
        favorite: bool | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        model_name: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[Sequence[ImageAsset], int]:
        stmt = select(ImageAsset).order_by(ImageAsset.created_at.desc())
        if project_id is not None:
            stmt = stmt.where(ImageAsset.project_id == project_id)
        if category_id is not None:
            stmt = stmt.where(ImageAsset.category_id == category_id)
        if category_name:
            stmt = stmt.join(ImageAsset.category).where(Category.name == category_name)
        if favorite is not None:
            stmt = stmt.where(ImageAsset.favorited.is_(favorite))
        if model_name:
            stmt = stmt.where(ImageAsset.model == model_name)
        if q:
            q_like = f"%{q.lower()}%"
            stmt = stmt.join(ImageAsset.message, isouter=True)
            stmt = stmt.where(
                or_(
                    func.lower(Message.text).like(q_like),
                    func.lower(cast(ImageAsset.meta_json, String)).like(q_like),
                )
            )
        if tag_names:
            tag_list = list(tag_names)
            if tag_list:
                stmt = stmt.join(ImageAsset.tags)
                stmt = stmt.where(ImageTag.name.in_(tag_list))
        if date_from is not None:
            stmt = stmt.where(ImageAsset.created_at >= date_from)
        if date_to is not None:
            stmt = stmt.where(ImageAsset.created_at <= date_to)

        total_stmt = stmt.with_only_columns(func.count(func.distinct(ImageAsset.id))).order_by(None)
        total = db.execute(total_stmt).scalar_one()

        items_stmt = stmt.distinct().offset(offset).limit(limit)
        items = db.execute(items_stmt).scalars().all()

        return items, total

    def get_multi_by_ids(
        self, db: Session, image_ids: Iterable[int]
    ) -> Sequence[ImageAsset]:
        ids = list(image_ids)
        if not ids:
            return []
        stmt = select(ImageAsset).where(ImageAsset.id.in_(ids))
        return db.execute(stmt).scalars().all()

    def delete_by_ids(self, db: Session, image_ids: Iterable[int]) -> int:
        ids = list(image_ids)
        if not ids:
            return 0
        deleted = db.query(ImageAsset).filter(ImageAsset.id.in_(ids)).delete(
            synchronize_session=False
        )
        db.commit()
        return deleted


image_asset = CRUDImageAsset(ImageAsset)
