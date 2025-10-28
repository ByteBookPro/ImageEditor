from sqlalchemy.orm import declarative_base

Base = declarative_base()

# Import models for Alembic's autogenerate feature.
from app import models  # noqa: F401

