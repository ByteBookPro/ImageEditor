from __future__ import annotations

import logging
from typing import Iterable, Optional

from google import genai
from google.genai import types

from app.core.config import settings

logger = logging.getLogger(__name__)


class GeminiClient:
    def __init__(self, api_key: str | None = None) -> None:
        self.api_key = api_key or settings.gemini_api_key
        if not self.api_key:
            raise RuntimeError("Gemini API key is not configured")
        self.client = genai.Client(api_key=self.api_key)

    def generate_content(
        self,
        prompt: str,
        *,
        model: str = "gemini-2.5-flash-image",
        blobs: Iterable[tuple[bytes, str]] | None = None,
        safety: str | None = None,
        guidance: float | None = None,
        seed: int | None = None,
        negative_prompt: str | None = None,
        aspect_ratio: tuple[int, int] | None = None,
        output_format: str = "PNG",
    ) -> tuple[Optional[str], list[bytes], list[dict]]:
        parts: list[types.Part] = [types.Part(text=prompt)]
        for blob_data, mime in blobs or []:
            parts.append(
                types.Part(
                    inline_data=types.Blob(data=blob_data, mime_type=mime)
                )
            )

        config_kwargs: dict[str, object] = {}
        # The public generate_content API currently supports only a subset of
        # configuration fields for image models. Seed is accepted, but guidance,
        # aspect ratio, and negative prompts are not.
        if seed is not None:
            config_kwargs["seed"] = seed
        if safety:
            config_kwargs["safety_settings"] = safety

        request_kwargs = {
            "model": model,
            "contents": parts,
        }
        if config_kwargs:
            request_kwargs["config"] = types.GenerateContentConfig(**config_kwargs)

        resp = self.client.models.generate_content(**request_kwargs)

        out_text: Optional[str] = None
        out_images: list[bytes] = []
        safety_blocks: list[dict] = []

        for candidate in resp.candidates:
            for part in candidate.content.parts:
                inline = getattr(part, "inline_data", None)
                if inline and getattr(inline, "data", None):
                    out_images.append(inline.data)
                elif getattr(part, "text", None):
                    out_text = part.text
            if candidate.finish_reason:
                logger.debug("Gemini candidate finished: %s", candidate.finish_reason)
            if candidate.safety_ratings:
                safety_blocks.extend(r.to_dict() for r in candidate.safety_ratings)

        if not out_images:
            logger.warning("Gemini response contained no images for prompt: %s", prompt)
        if safety_blocks:
            logger.info("Safety ratings: %s", safety_blocks)

        return out_text, out_images, safety_blocks


def get_gemini_client() -> GeminiClient:
    return GeminiClient()
