"""Fraud detection endpoint for contest submissions."""
from typing import List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.models.fraud_detector import predict_fraud_probability
from app.db.redis_client import get_cached, set_cached

router = APIRouter(prefix="/ai/fraud", tags=["Fraud Detection"])

# Thresholds (must match ContestService.java constants)
AUTO_APPROVE_THRESHOLD = 0.1
AUTO_REJECT_THRESHOLD = 0.8


class FraudAnalysisRequest(BaseModel):
    contest_id: str
    title: str
    description: str
    ocr_text: Optional[str] = None  # additional text from poster OCR


class ShapHighlight(BaseModel):
    text: str
    weight: float


class FraudAnalysisResponse(BaseModel):
    contest_id: str
    fraud_score: float
    requires_review: bool
    auto_decision: str  # APPROVE | REJECT | HUMAN_REVIEW
    shap_highlights: List[ShapHighlight]


@router.post("/analyze", response_model=FraudAnalysisResponse)
async def analyze_fraud(request: FraudAnalysisRequest):
    """
    Run 2-step fraud analysis on a contest submission.

    Step 1: Korean keyword heuristic filter
    Step 2: KoBERT + XGBoost ensemble with SHAP explainability
    """
    cache_key = f"fraud:{request.contest_id}"
    cached = await get_cached(cache_key)
    if cached:
        return FraudAnalysisResponse(**cached)

    # Combine title + description + OCR text for analysis
    full_text = f"{request.title}\n{request.description}"
    if request.ocr_text:
        full_text += f"\n{request.ocr_text}"

    try:
        fraud_score, shap_highlights = predict_fraud_probability(full_text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Fraud analysis failed: {str(e)}")

    # Determine auto decision
    if fraud_score >= AUTO_REJECT_THRESHOLD:
        auto_decision = "REJECT"
        requires_review = False
    elif fraud_score <= AUTO_APPROVE_THRESHOLD:
        auto_decision = "APPROVE"
        requires_review = False
    else:
        auto_decision = "HUMAN_REVIEW"
        requires_review = True

    response_data = {
        "contest_id": request.contest_id,
        "fraud_score": round(fraud_score, 4),
        "requires_review": requires_review,
        "auto_decision": auto_decision,
        "shap_highlights": shap_highlights,
    }

    # Cache for 1 hour (contest fraud scores don't change often)
    await set_cached(cache_key, response_data, ttl_seconds=3600)

    return FraudAnalysisResponse(**response_data)
