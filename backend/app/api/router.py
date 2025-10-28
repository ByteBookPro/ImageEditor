from fastapi import APIRouter

from app.api.routes import categories, chat, conversations, images, messages, projects, tags

api_router = APIRouter()
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(categories.router, prefix="/categories", tags=["categories"])
api_router.include_router(conversations.router, prefix="/conversations", tags=["conversations"])
api_router.include_router(messages.router, prefix="/messages", tags=["messages"])
api_router.include_router(tags.router, prefix="/tags", tags=["tags"])
api_router.include_router(chat.router, prefix="/chat", tags=["chat"])
api_router.include_router(images.router, prefix="/images", tags=["images"])
