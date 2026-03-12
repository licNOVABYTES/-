"""Acceptance prediction endpoint."""
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from app.models.spec_predictor import predict_acceptance
from app.db.redis_client import get_cached, set_cached

router = APIRouter(prefix="/ai/predict", tags=["Prediction"])


class SpecItem(BaseModel):
    spec_type: str
    spec_name: str
    spec_detail: Optional[str] = None
    numeric_value: Optional[float] = None
    organization: Optional[str] = None
    grade: Optional[str] = None


class AcceptancePredictRequest(BaseModel):
    user_id: str
    contest_id: str
    user_specs: List[SpecItem]
    contest_required_specs: Optional[Dict[str, Any]] = None


class DimensionScores(BaseModel):
    gpa: float
    language: float
    awards: float
    activities: float
    certificates: float


class AcceptancePredictResponse(BaseModel):
    user_id: str
    contest_id: str
    probability: float           # 0 ~ 100 (%)
    percentile: Optional[float]  # user's percentile among all predictors (if available)
    is_cold_start: bool
    dimension_scores: DimensionScores
    message: Optional[str] = None


@router.post("/acceptance", response_model=AcceptancePredictResponse)
async def predict_acceptance_rate(request: AcceptancePredictRequest):
    """
    Predict acceptance probability for a user applying to a contest.

    - Free tier: returns probability %
    - Premium tier: also returns dimension_scores for radar chart
      (enforcement done at API gateway / frontend level)
    """
    cache_key = f"predict:{request.user_id}:{request.contest_id}"
    cached = await get_cached(cache_key)
    if cached:
        return AcceptancePredictResponse(**cached)

    specs_dicts = [s.model_dump() for s in request.user_specs]
    result = predict_acceptance(
        user_specs=specs_dicts,
        contest_required_specs=request.contest_required_specs,
    )

    response_data = {
        "user_id": request.user_id,
        "contest_id": request.contest_id,
        "probability": result["probability"],
        "percentile": None,  # populated by batch job when data is available
        "is_cold_start": result["is_cold_start"],
        "dimension_scores": result["dimension_scores"],
        "message": result.get("message"),
    }

    # Cache for 10 minutes
    await set_cached(cache_key, response_data, ttl_seconds=600)

    return AcceptancePredictResponse(**response_data)
