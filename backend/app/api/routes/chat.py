from __future__ import annotations

import asyncio
from typing import Iterable

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app import schemas
from app.api.deps import get_db
from app.core.config import settings
from app.services.chat import chat_service

router = APIRouter()

_generation_semaphore = asyncio.Semaphore(settings.max_concurrent_jobs)


def _validate_mode(mode: str) -> str:
    if mode not in {"create", "edit"}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Invalid generation mode")
    return mode


async def _collect_attachments(files: Iterable[UploadFile]) -> list[tuple[bytes, str]]:
    blobs: list[tuple[bytes, str]] = []
    for upload in files or []:
        data = await upload.read()
        if not data:
            continue
        mime = upload.content_type or "application/octet-stream"
        blobs.append((data, mime))
    return blobs


@router.post("/generate", response_model=schemas.GenerateResponse)
async def chat_generate(
    background_tasks: BackgroundTasks,
    prompt: str = Form(..., min_length=1),
    mode: str = Form("create"),
    project_id: int = Form(...),
    conversation_id: int | None = Form(None),
    images: list[UploadFile] | None = File(default=None),
    aspect_w: int | None = Form(None),
    aspect_h: int | None = Form(None),
    output_format: str = Form("PNG"),
    guidance: float | None = Form(None),
    safety: str | None = Form(None),
    seed: int | None = Form(None),
    negative_prompt: str | None = Form(None),
    db: Session = Depends(get_db),
) -> schemas.GenerateResponse:
    mode = _validate_mode(mode)

    if aspect_w is not None and aspect_w <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="aspect_w must be positive")
    if aspect_h is not None and aspect_h <= 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="aspect_h must be positive")

    if mode == "edit" and (not images or len(images) == 0):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            detail="Edit mode requires at least one reference image",
        )

    attachment_blobs = await _collect_attachments(images or [])

    options = schemas.GenerateOptions(
        aspect_w=aspect_w,
        aspect_h=aspect_h,
        format=output_format.upper(),
        guidance=guidance,
        safety=safety,
        seed=seed,
        negative_prompt=negative_prompt,
    )

    async with _generation_semaphore:
        response = await run_in_threadpool(
            chat_service.generate,
            db,
            project_id=project_id,
            conversation_id=conversation_id,
            prompt=prompt.strip(),
            mode=mode,
            attachment_blobs=attachment_blobs,
            options=options,
            background_tasks=background_tasks,
        )

    return response
