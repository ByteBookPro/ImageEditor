from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db
from app.models import ImageAsset

router = APIRouter()


@router.get("/", response_model=list[schemas.ProjectSummary])
def list_projects(db: Session = Depends(get_db)) -> list[schemas.ProjectSummary]:
    rows = crud.project.list_with_stats(db)
    summaries: list[schemas.ProjectSummary] = []
    for project, image_count, last_image_at in rows:
        project_data = schemas.ProjectRead.model_validate(project).model_dump()
        summaries.append(
            schemas.ProjectSummary(
                **project_data,
                image_count=image_count or 0,
                last_image_at=last_image_at,
            )
        )
    return summaries


@router.get("/{project_id}", response_model=schemas.ProjectDetail)
def get_project_detail(project_id: int, db: Session = Depends(get_db)) -> schemas.ProjectDetail:
    project = crud.project.get(db, project_id)
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")

    conversations = crud.conversation.list_for_project(db, project_id)
    convo_summaries: list[schemas.ConversationSummary] = []
    for convo in conversations:
        convo_messages = crud.message.list_for_conversation(db, convo.id)
        message_count = len(convo_messages)
        last_activity = (
            convo_messages[-1].created_at if convo_messages else convo.updated_at
        )
        convo_summaries.append(
            schemas.ConversationSummary(
                **schemas.ConversationRead.model_validate(convo).model_dump(),
                message_count=message_count,
                last_activity_at=last_activity,
            )
        )

    _, image_total = crud.image_asset.list_filtered(db, project_id=project_id, limit=1, offset=0)
    last_image = (
        db.query(ImageAsset)
        .filter(ImageAsset.project_id == project_id)
        .order_by(ImageAsset.created_at.desc())
        .first()
    )

    return schemas.ProjectDetail(
        project=schemas.ProjectRead.model_validate(project),
        conversations=convo_summaries,
        image_count=image_total,
        last_image_at=last_image.created_at if last_image else None,
    )


@router.get("/{project_id}/conversations", response_model=list[schemas.ConversationSummary])
def list_project_conversations(
    project_id: int, db: Session = Depends(get_db)
) -> list[schemas.ConversationSummary]:
    project = crud.project.get(db, project_id)
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")

    conversations = crud.conversation.list_for_project(db, project_id)
    summaries: list[schemas.ConversationSummary] = []
    for convo in conversations:
        convo_messages = crud.message.list_for_conversation(db, convo.id)
        summaries.append(
            schemas.ConversationSummary(
                **schemas.ConversationRead.model_validate(convo).model_dump(),
                message_count=len(convo_messages),
                last_activity_at=convo_messages[-1].created_at
                if convo_messages
                else convo.updated_at,
            )
        )
    return summaries


@router.post("/", response_model=schemas.ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: schemas.ProjectCreate, db: Session = Depends(get_db)
) -> schemas.ProjectRead:
    try:
        project = crud.project.create(
            db,
            name=payload.name,
            description=payload.description,
            category_id=payload.category_id,
            archived=payload.archived,
        )
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail="A project with this name already exists",
        ) from exc
    return schemas.ProjectRead.model_validate(project)


@router.patch("/{project_id}", response_model=schemas.ProjectRead)
def update_project(
    project_id: int,
    payload: schemas.ProjectUpdate,
    db: Session = Depends(get_db),
) -> schemas.ProjectRead:
    project = crud.project.get(db, project_id)
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")

    try:
        updated = crud.project.update(
            db,
            project=project,
            name=payload.name,
            description=payload.description,
            category_id=payload.category_id,
            archived=payload.archived,
        )
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="A project with this name already exists"
        ) from exc

    return schemas.ProjectRead.model_validate(updated)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, db: Session = Depends(get_db)) -> None:
    project = crud.project.get(db, project_id)
    if not project:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Project not found")
    crud.project.remove(db, project_id)
