"""OCR endpoint: extract text from contest poster images."""
from fastapi import APIRouter, File, UploadFile, HTTPException
from pydantic import BaseModel

from app.services.ocr_service import extract_text_from_image

router = APIRouter(prefix="/ai/ocr", tags=["OCR"])


class OcrTextRequest(BaseModel):
    image_url: str  # URL-based extraction (alternative to file upload)


@router.post("/extract")
async def extract_from_upload(file: UploadFile = File(...)):
    """Extract text from uploaded poster/certificate image using Naver Clova OCR."""
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:  # 10MB limit
        raise HTTPException(status_code=413, detail="Image too large (max 10MB)")

    result = await extract_text_from_image(contents, file.content_type)
    return {
        "full_text": result["full_text"],
        "fields": result["fields"],
        "field_count": len(result["fields"]),
    }
