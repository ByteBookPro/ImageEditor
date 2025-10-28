from __future__ import annotations

from datetime import datetime
from typing import Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.crud.base import CRUDBase
from app.models import Conversation, ImageAsset, Project


class CRUDProject(CRUDBase[Project]):
    def create(
        self,
        db: Session,
        *,
        name: str,
        description: str | None = None,
        category_id: int | None = None,
        archived: bool = False,
    ) -> Project:
        project = Project(
            name=name,
            description=description,
            category_id=category_id,
            archived=archived,
        )
        db.add(project)
        db.commit()
        db.refresh(project)
        return project

    def update(
        self,
        db: Session,
        *,
        project: Project,
        name: str | None = None,
        description: str | None = None,
        category_id: int | None = None,
        archived: bool | None = None,
    ) -> Project:
        if name is not None:
            project.name = name
        if description is not None:
            project.description = description
        if category_id is not None:
            project.category_id = category_id
        if archived is not None:
            project.archived = archived
        db.add(project)
        db.commit()
        db.refresh(project)
        return project

    def list_projects(self, db: Session) -> Sequence[Project]:
        stmt = select(Project).order_by(Project.updated_at.desc())
        return db.execute(stmt).scalars().all()

    def list_with_stats(self, db: Session) -> Sequence[tuple[Project, int, datetime | None]]:
        stmt = (
            select(
                Project,
                func.count(ImageAsset.id).label("image_count"),
                func.max(ImageAsset.created_at).label("last_image_at"),
            )
            .join(ImageAsset, ImageAsset.project_id == Project.id, isouter=True)
            .group_by(Project.id)
            .order_by(Project.updated_at.desc())
        )
        return db.execute(stmt).all()

    def get_or_create_default_conversation(self, db: Session, project: Project) -> Conversation:
        if project.conversations:
            return project.conversations[0]
        conversation = Conversation(project=project, title=f"Session {project.id}")
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation


project = CRUDProject(Project)
