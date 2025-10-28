from __future__ import annotations

import logging
from typing import Iterable, Optional

from fastapi import BackgroundTasks, HTTPException, status
from sqlalchemy.orm import Session

from app import crud, models, schemas
from app.core.config import settings
from app.models import Conversation, Project
from app.services.gemini import GeminiClient, get_gemini_client
from app.services.image_store import ImageStore, StoredImage, image_store

logger = logging.getLogger(__name__)


class ChatService:
    def __init__(
        self,
        *,
        gemini: GeminiClient | None = None,
        store: ImageStore | None = None,
    ) -> None:
        self._gemini = gemini
        self._store = store or image_store

    def generate(
        self,
        db: Session,
        *,
        project_id: int,
        conversation_id: int | None,
        prompt: str,
        mode: str,
        attachment_blobs: Iterable[tuple[bytes, str]],
        options: schemas.GenerateOptions,
        background_tasks: BackgroundTasks,
    ) -> schemas.GenerateResponse:
        project = self._get_project(db, project_id)
        conversation = self._get_or_create_conversation(
            db, project=project, conversation_id=conversation_id
        )

        user_message = crud.message.create(
            db,
            conversation_id=conversation.id,
            role="user",
            text=prompt,
        )

        attachments: list[models.MessageAttachment] = []
        for data, mime in attachment_blobs:
            stored = self._store.store_bytes(
                data,
                mime=mime,
                subdir=f"attachments/{user_message.id}",
                background_tasks=background_tasks,
            )
            attachment = crud.message_attachment.create(
                db,
                message_id=user_message.id,
                path=self._relative_path(stored.path_full),
                mime=stored.mime,
                width=stored.width,
                height=stored.height,
                sha256=stored.sha256,
            )
            attachments.append(attachment)

        blobs_for_gemini = list(attachment_blobs)
        gemini_client = self._gemini or get_gemini_client()

        try:
            assistant_text, generated_images, safety = gemini_client.generate_content(
                prompt,
                model="gemini-2.5-flash-image",
                blobs=blobs_for_gemini,
                safety=options.safety,
                guidance=options.guidance,
                seed=options.seed,
                negative_prompt=options.negative_prompt,
                aspect_ratio=(options.aspect_w, options.aspect_h)
                if options.aspect_w and options.aspect_h
                else None,
                output_format=options.format,
            )
        except Exception as exc:  # pragma: no cover - SDK errors surfaced as HTTP
            logger.exception("Gemini generation failed")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Image generation failed",
            ) from exc

        assistant_message = crud.message.create(
            db,
            conversation_id=conversation.id,
            role="assistant",
            text=assistant_text,
        )

        image_models = []
        meta_payload = {
            "prompt": prompt,
            "mode": mode,
            "options": options.model_dump(),
        }
        safety_payload = safety or []
        for image_bytes in generated_images:
            stored = self._store.store_bytes(
                image_bytes,
                mime=f"image/{options.format.lower()}",
                subdir="generated",
                background_tasks=background_tasks,
            )
            image_model = crud.image_asset.create(
                db,
                project_id=project.id,
                conversation_id=conversation.id,
                message_id=assistant_message.id,
                category_id=project.category_id,
                path_full=self._relative_path(stored.path_full),
                path_thumb=self._relative_path(stored.path_thumb),
                mime=stored.mime,
                width=stored.width,
                height=stored.height,
                size_bytes=stored.size_bytes,
                format=stored.format,
                seed=options.seed,
                model="gemini-2.5-flash-image",
                safety_flags_json={"ratings": safety_payload} if safety_payload else None,
                meta_json=meta_payload,
                favorited=False,
            )
            image_models.append(image_model)

        crud.conversation.touch(db, conversation)

        db.refresh(assistant_message)

        response = schemas.GenerateResponse(
            message=schemas.MessageRead(
                id=assistant_message.id,
                conversation_id=assistant_message.conversation_id,
                role=assistant_message.role,
                text=assistant_message.text,
                created_at=assistant_message.created_at,
                updated_at=assistant_message.updated_at,
                attachments=[
                    schemas.MessageAttachmentRead(
                        id=att.id,
                        path=att.path,
                        mime=att.mime,
                        width=att.width,
                        height=att.height,
                        sha256=att.sha256,
                        created_at=att.created_at,
                        updated_at=att.updated_at,
                    )
                    for att in assistant_message.attachments
                ],
                images=[schemas.ImageAssetRead.model_validate(img) for img in image_models],
            ),
            images=[schemas.ImageAssetRead.model_validate(img) for img in image_models],
            safety=safety_payload,
        )
        return response

    def _relative_path(self, path: StoredImage | str) -> str:
        if isinstance(path, StoredImage):
            target_path = path.path_full
        else:
            target_path = path
        try:
            return str(target_path.relative_to(settings.data_dir))
        except Exception:  # pragma: no cover - fallback for unexpected paths
            return str(target_path)

    def _get_project(self, db: Session, project_id: int) -> Project:
        project = crud.project.get(db, project_id)
        if project is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")
        if project.archived:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Project is archived")
        return project

    def _get_or_create_conversation(
        self, db: Session, *, project: Project, conversation_id: int | None
    ) -> Conversation:
        if conversation_id is not None:
            conversation = crud.conversation.get(db, conversation_id)
            if conversation is None or conversation.project_id != project.id:
                raise HTTPException(
                    status.HTTP_404_NOT_FOUND, detail="Conversation not found for project"
                )
            return conversation
        return crud.conversation.create(db, project_id=project.id)


chat_service = ChatService()
