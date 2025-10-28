from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class CategoryBase(ORMBase):
    name: str = Field(..., max_length=120)


class CategoryCreate(CategoryBase):
    pass


class CategoryRead(CategoryBase):
    id: int
    created_at: datetime
    updated_at: datetime


class ProjectBase(ORMBase):
    name: str = Field(..., max_length=200)
    description: Optional[str] = None
    category_id: Optional[int] = None


class ProjectCreate(ProjectBase):
    archived: bool = False


class ProjectUpdate(ORMBase):
    name: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = None
    category_id: Optional[int] = None
    archived: Optional[bool] = None


class ProjectRead(ProjectBase):
    id: int
    archived: bool
    created_at: datetime
    updated_at: datetime


class ProjectSummary(ProjectRead):
    image_count: int = 0
    last_image_at: Optional[datetime] = None


class ProjectDetail(ORMBase):
    project: ProjectRead
    conversations: list[ConversationSummary] = Field(default_factory=list)
    image_count: int = 0
    last_image_at: Optional[datetime] = None


class ConversationBase(ORMBase):
    project_id: int
    title: Optional[str] = Field(default=None, max_length=255)


class ConversationCreate(ConversationBase):
    pass


class ConversationRead(ConversationBase):
    id: int
    created_at: datetime
    updated_at: datetime


class ConversationSummary(ConversationRead):
    message_count: int = 0
    last_activity_at: Optional[datetime] = None


class MessageAttachmentRead(ORMBase):
    id: int
    path: str
    mime: str
    width: Optional[int]
    height: Optional[int]
    sha256: str
    created_at: datetime
    updated_at: datetime


class ImageTagBase(ORMBase):
    name: str = Field(..., max_length=120)


class ImageTagCreate(ImageTagBase):
    pass


class ImageTagRead(ImageTagBase):
    id: int
    created_at: datetime
    updated_at: datetime


class ImageAssetBase(ORMBase):
    project_id: int
    conversation_id: Optional[int] = None
    message_id: Optional[int] = None
    category_id: Optional[int] = None
    favorited: bool = False


class ImageAssetRead(ImageAssetBase):
    id: int
    path_full: str
    path_thumb: str
    mime: str
    width: Optional[int]
    height: Optional[int]
    size_bytes: Optional[int]
    format: Optional[str]
    seed: Optional[int]
    model: Optional[str]
    safety_flags_json: Optional[Any]
    meta_json: Optional[dict[str, Any]]
    tags: list[ImageTagRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class MessageBase(ORMBase):
    conversation_id: int
    role: str
    text: Optional[str] = None


class MessageCreate(MessageBase):
    pass


class MessageRead(MessageBase):
    id: int
    created_at: datetime
    updated_at: datetime
    attachments: list[MessageAttachmentRead] = Field(default_factory=list)
    images: list[ImageAssetRead] = Field(default_factory=list)


class ConversationDetail(ORMBase):
    conversation: ConversationRead
    messages: list[MessageRead]


class ImageUpdateRequest(ORMBase):
    favorited: Optional[bool] = None
    category_id: Optional[int] = None
    tag_ids: Optional[list[int]] = None
    add_tags: Optional[list[str]] = None
    remove_tags: Optional[list[str]] = None


class ImageBulkUpdateRequest(ORMBase):
    image_ids: list[int]
    favorited: Optional[bool] = None
    category_id: Optional[int] = None
    add_tags: Optional[list[str]] = None
    remove_tags: Optional[list[str]] = None


class ImageBulkDeleteRequest(ORMBase):
    image_ids: list[int]


class ImageBulkDownloadRequest(ORMBase):
    image_ids: list[int]
    archive_name: str | None = None


class ImageQueryParams(ORMBase):
    project_id: Optional[int] = None
    category: Optional[str] = None
    tags: Optional[list[str]] = None
    q: Optional[str] = None
    favorite: Optional[bool] = None
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    model: Optional[str] = None
    page: int = 1
    limit: int = 50


class ImageListResponse(ORMBase):
    items: list[ImageAssetRead]
    total: int


class GenerateOptions(ORMBase):
    aspect_w: Optional[int] = None
    aspect_h: Optional[int] = None
    format: str = "PNG"
    guidance: Optional[float] = None
    safety: Optional[str] = None
    seed: Optional[int] = None
    negative_prompt: Optional[str] = None


class GenerateRequest(ORMBase):
    prompt: str
    mode: str = Field(default="create", pattern="^(create|edit)$")
    project_id: int
    conversation_id: Optional[int] = None
    options: GenerateOptions = Field(default_factory=GenerateOptions)


class GenerateResponse(ORMBase):
    message: MessageRead
    images: list[ImageAssetRead]
    safety: list[dict] = Field(default_factory=list)


class UploadImageResponse(ORMBase):
    image: ImageAssetRead
