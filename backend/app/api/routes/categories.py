from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import crud, schemas
from app.api.deps import get_db

router = APIRouter()


@router.get("/", response_model=list[schemas.CategoryRead])
def list_categories(db: Session = Depends(get_db)) -> list[schemas.CategoryRead]:
    categories = crud.category.list_all(db)
    return [schemas.CategoryRead.model_validate(cat) for cat in categories]


@router.post("/", response_model=schemas.CategoryRead, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: schemas.CategoryCreate, db: Session = Depends(get_db)
) -> schemas.CategoryRead:
    try:
        category = crud.category.create(db, name=payload.name)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Category already exists") from exc
    return schemas.CategoryRead.model_validate(category)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int, db: Session = Depends(get_db)) -> None:
    category = crud.category.get(db, category_id)
    if not category:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Category not found")
    crud.category.remove(db, category_id)
