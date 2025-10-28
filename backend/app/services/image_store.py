from __future__ import annotations

import mimetypes
from pathlib import Path
from typing import NamedTuple, Optional

from fastapi import BackgroundTasks, UploadFile
from PIL import Image as PILImage

from app.core.config import settings
from app.utils.file import ensure_dir, hashed_path, sha256_bytes, sha256_file


class StoredImage(NamedTuple):
    sha256: str
    path_full: Path
    path_thumb: Path
    width: Optional[int]
    height: Optional[int]
    size_bytes: int
    mime: str
    format: Optional[str]


class ImageStore:
    def __init__(self, base_dir: Path | None = None) -> None:
        self.base_dir = base_dir or settings.data_dir
        ensure_dir(self.base_dir)
        self.attachments_dir = self.base_dir / "attachments"
        self.generated_dir = self.base_dir / "generated"
        ensure_dir(self.attachments_dir)
        ensure_dir(self.generated_dir)

    @staticmethod
    def _extension_from_mime(mime: str) -> str:
        mime = mime.lower()
        if mime == "image/jpeg":
            return "jpg"
        if mime == "image/png":
            return "png"
        if mime == "image/webp":
            return "webp"
        if mime == "image/gif":
            return "gif"
        if mime == "image/bmp":
            return "bmp"
        ext = mimetypes.guess_extension(mime)
        if ext:
            return ext.lstrip(".")
        return "bin"

    def _thumbnail_path(self, full_path: Path) -> Path:
        return full_path.with_suffix(".thumb.jpg")

    @staticmethod
    def _make_thumbnail(src: Path, dst: Path, max_size: tuple[int, int] = (512, 512)) -> None:
        ensure_dir(dst.parent)
        with PILImage.open(src) as img:
            img.thumbnail(max_size)
            img.convert("RGB").save(dst, "JPEG", quality=85)

    def store_upload(
        self,
        upload: UploadFile,
        *,
        subdir: str = "attachments",
        background_tasks: BackgroundTasks | None = None,
    ) -> StoredImage:
        target_dir = self.base_dir / subdir
        ensure_dir(target_dir)
        sha = sha256_file(upload.file)
        mime = upload.content_type or "application/octet-stream"
        extension = self._extension_from_mime(mime)
        full_path = hashed_path(target_dir, sha, extension)
        if not full_path.exists():
            ensure_dir(full_path.parent)
            upload.file.seek(0)
            with full_path.open("wb") as f:
                f.write(upload.file.read())
        thumb_path = self._thumbnail_path(full_path)
        if background_tasks and not thumb_path.exists():
            background_tasks.add_task(self._make_thumbnail, full_path, thumb_path)
        elif not thumb_path.exists():
            self._make_thumbnail(full_path, thumb_path)
        return self._build_meta(full_path, thumb_path, sha, mime)

    def store_bytes(
        self,
        data: bytes,
        *,
        mime: str,
        subdir: str = "generated",
        background_tasks: BackgroundTasks | None = None,
    ) -> StoredImage:
        target_dir = (self.base_dir / subdir).resolve()
        ensure_dir(target_dir)
        sha = sha256_bytes(data)
        extension = self._extension_from_mime(mime)
        full_path = hashed_path(target_dir, sha, extension)
        if not full_path.exists():
            ensure_dir(full_path.parent)
            with full_path.open("wb") as f:
                f.write(data)
        thumb_path = self._thumbnail_path(full_path)
        if background_tasks and not thumb_path.exists():
            background_tasks.add_task(self._make_thumbnail, full_path, thumb_path)
        elif not thumb_path.exists():
            self._make_thumbnail(full_path, thumb_path)
        return self._build_meta(full_path, thumb_path, sha, mime)

    def _build_meta(
        self, full_path: Path, thumb_path: Path, sha: str, mime: str
    ) -> StoredImage:
        with PILImage.open(full_path) as img:
            width, height = img.size
            fmt = img.format
        size_bytes = full_path.stat().st_size
        return StoredImage(
            sha256=sha,
            path_full=full_path,
            path_thumb=thumb_path,
            width=width,
            height=height,
            size_bytes=size_bytes,
            mime=mime,
            format=fmt,
        )


image_store = ImageStore()
