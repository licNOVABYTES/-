"""Naver Clova OCR service for Korean poster/certificate image text extraction."""
import base64
import os
import uuid
import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

CLOVA_OCR_URL = os.getenv("NAVER_CLOVA_OCR_URL", "")
CLOVA_OCR_SECRET = os.getenv("NAVER_CLOVA_OCR_SECRET", "")


async def extract_text_from_image(image_bytes: bytes, mime_type: str = "image/jpeg") -> dict:
    """
    Call Naver Clova OCR API and return extracted text with bounding boxes.

    Returns:
        {
            "full_text": str,  # concatenated text from all fields
            "fields": [{"text": str, "bounding_poly": {...}}],
            "raw_response": dict
        }
    """
    if not CLOVA_OCR_URL or not CLOVA_OCR_SECRET:
        logger.warning("Clova OCR not configured, using mock response")
        return _mock_ocr_response()

    image_b64 = base64.b64encode(image_bytes).decode("utf-8")

    payload = {
        "version": "V2",
        "requestId": str(uuid.uuid4()),
        "timestamp": 0,
        "images": [
            {
                "format": mime_type.split("/")[-1].upper(),
                "name": "contest_poster",
                "data": image_b64,
            }
        ],
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            CLOVA_OCR_URL,
            json=payload,
            headers={
                "X-OCR-SECRET": CLOVA_OCR_SECRET,
                "Content-Type": "application/json",
            },
        )
        response.raise_for_status()
        data = response.json()

    fields = []
    full_text_parts = []

    for image_result in data.get("images", []):
        for field in image_result.get("fields", []):
            text = field.get("inferText", "")
            fields.append({
                "text": text,
                "bounding_poly": field.get("boundingPoly"),
                "confidence": field.get("inferConfidence", 1.0),
            })
            full_text_parts.append(text)

    return {
        "full_text": " ".join(full_text_parts),
        "fields": fields,
        "raw_response": data,
    }


def _mock_ocr_response() -> dict:
    return {
        "full_text": "[OCR 비활성화 - Naver Clova OCR 환경변수를 설정하세요]",
        "fields": [],
        "raw_response": {},
    }
