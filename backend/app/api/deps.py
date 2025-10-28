from collections.abc import Generator

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_session


def get_db() -> Generator[Session, None, None]:
    yield from get_session()


def get_settings():  # noqa: ANN201
    return settings
