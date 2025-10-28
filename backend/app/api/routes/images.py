from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import Optional
import zipfile
from io import BytesIO

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db
from app.core.config import settings
from app.services.image_store import image_store

router = APIRouter()


@router.get("/", response_model=schemas.ImageListResponse)
def list_images(
    db: Session = Depends(get_db),
    project_id: Optional[int] = Query(None),
    category: Optional[str] = Query(None),
    tags: Optional[list[str]] = Query(None),
    q: Optional[str] = Query(None),
    favorite: Optional[bool] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    model: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
) -> schemas.ImageListResponse:
    date_from_dt = _parse_iso_datetime(date_from) if date_from else None
    date_to_dt = _parse_iso_datetime(date_to) if date_to else None

    offset = (page - 1) * limit
    items, total = crud.image_asset.list_filtered(
        db,
        project_id=project_id,
        category_name=category,
        tag_names=tags,
        q=q,
        favorite=favorite,
        date_from=date_from_dt,
        date_to=date_to_dt,
        model_name=model,
        limit=limit,
        offset=offset,
    )
    return schemas.ImageListResponse(
        items=[schemas.ImageAssetRead.model_validate(item) for item in items],
        total=total,
    )


@router.patch("/{image_id}", response_model=schemas.ImageAssetRead)
def update_image(
    image_id: int,
    payload: schemas.ImageUpdateRequest,
    db: Session = Depends(get_db),
) -> schemas.ImageAssetRead:
    image = crud.image_asset.get(db, image_id)
    if not image:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Image not found")

    if payload.category_id is not None:
        category = crud.category.get(db, payload.category_id)
        if not category:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Category not found")
        image.category_id = payload.category_id

    if payload.favorited is not None:
        image.favorited = payload.favorited

    current_tag_ids = {tag.id for tag in image.tags}
    target_tag_ids = set(current_tag_ids)

    if payload.tag_ids is not None:
        target_tag_ids = set(payload.tag_ids)

    if payload.add_tags:
        new_tag_ids = [crud.tag.create(db, name=name).id for name in payload.add_tags]
        target_tag_ids.update(new_tag_ids)

    if payload.remove_tags:
        for name in payload.remove_tags:
            tag = crud.tag.get_by_name(db, name)
            if tag:
                target_tag_ids.discard(tag.id)

    if target_tag_ids != current_tag_ids or payload.tag_ids is not None:
        crud.image_asset.set_tags(db, image, target_tag_ids)

    db.add(image)
    db.commit()
    db.refresh(image)
    return schemas.ImageAssetRead.model_validate(image)


@router.post("/bulk/update", response_model=list[schemas.ImageAssetRead])
def bulk_update_images(
    payload: schemas.ImageBulkUpdateRequest,
    db: Session = Depends(get_db),
) -> list[schemas.ImageAssetRead]:
    images = crud.image_asset.get_multi_by_ids(db, payload.image_ids)
    if len(images) != len(payload.image_ids):
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="One or more images not found")

    updated_images: list[schemas.ImageAssetRead] = []
    for image in images:
        single_payload = schemas.ImageUpdateRequest.model_validate(payload.model_dump())
        updated = update_image(image.id, single_payload, db)
        updated_images.append(updated)
    return updated_images


@router.delete("/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_image(image_id: int, db: Session = Depends(get_db)) -> None:
    image = crud.image_asset.get(db, image_id)
    if not image:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Image not found")
    crud.image_asset.remove(db, image_id)


@router.post("/bulk/delete", status_code=status.HTTP_204_NO_CONTENT)
def bulk_delete_images(
    payload: schemas.ImageBulkDeleteRequest,
    db: Session = Depends(get_db),
) -> None:
    deleted = crud.image_asset.delete_by_ids(db, payload.image_ids)
    if deleted == 0:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Images not found")


@router.get("/{image_id}/download")
def download_image(image_id: int, db: Session = Depends(get_db)) -> Response:
    image = crud.image_asset.get(db, image_id)
    if not image:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Image not found")
    path = settings.data_dir / image.path_full
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="File not found")
    return FileResponse(path, media_type=image.mime, filename=Path(image.path_full).name)


@router.post("/bulk/download")
def bulk_download_images(
    payload: schemas.ImageBulkDownloadRequest,
    db: Session = Depends(get_db),
) -> StreamingResponse:
    images = crud.image_asset.get_multi_by_ids(db, payload.image_ids)
    if not images:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Images not found")

    buffer = BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        for img in images:
            file_path = settings.data_dir / img.path_full
            if file_path.exists():
                zip_file.write(file_path, arcname=Path(img.path_full).name)
    buffer.seek(0)

    archive_name = payload.archive_name or "images.zip"
    headers = {
        "Content-Disposition": f"attachment; filename={archive_name}",
    }
    return StreamingResponse(buffer, media_type="application/zip", headers=headers)


@router.post("/upload", response_model=schemas.UploadImageResponse)
async def upload_image(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    project_id: int = Query(...),
    db: Session = Depends(get_db),
) -> schemas.UploadImageResponse:
    project = crud.project.get(db, project_id)
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")

    data = await file.read()
    stored = image_store.store_bytes(
        data,
        mime=file.content_type or "application/octet-stream",
        subdir="uploads",
        background_tasks=background_tasks,
    )

    conversation = crud.project.get_or_create_default_conversation(db, project)
    message = crud.message.create(
        db,
        conversation_id=conversation.id,
        role="user",
        text=f"Uploaded {file.filename}",
    )

    image_model = crud.image_asset.create(
        db,
        project_id=project.id,
        conversation_id=conversation.id,
        message_id=message.id,
        category_id=project.category_id,
        path_full=str(stored.path_full.relative_to(settings.data_dir)),
        path_thumb=str(stored.path_thumb.relative_to(settings.data_dir)),
        mime=stored.mime,
        width=stored.width,
        height=stored.height,
        size_bytes=stored.size_bytes,
        format=stored.format,
        seed=None,
        model=None,
        safety_flags_json=None,
        meta_json={"source": "upload", "filename": file.filename},
        favorited=False,
    )

    return schemas.UploadImageResponse(image=schemas.ImageAssetRead.model_validate(image_model))


def _parse_iso_datetime(value: str) -> datetime:
    try:
        return datetime.fromisoformat(value)
    except ValueError as exc:  # pragma: no cover - validation path
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Invalid datetime format") from exc
