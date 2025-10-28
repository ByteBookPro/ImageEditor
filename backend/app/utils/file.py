from __future__ import annotations

import hashlib
from pathlib import Path
from typing import BinaryIO


def ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def sha256_file(file_obj: BinaryIO) -> str:
    hasher = hashlib.sha256()
    for chunk in iter(lambda: file_obj.read(8192), b""):
        hasher.update(chunk)
    file_obj.seek(0)
    return hasher.hexdigest()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def hashed_path(base_dir: Path, sha256: str, extension: str) -> Path:
    parts = [sha256[:2], sha256[2:4], sha256]
    target_dir = base_dir.joinpath(*parts[:-1])
    ensure_dir(target_dir)
    return target_dir / f"{sha256}.{extension}"
