"""Personalized contest recommendation endpoint."""
from typing import List, Optional

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.models.recommender import get_recommendations, update_user_preference_vector
from app.db.redis_client import get_cached, set_cached

router = APIRouter(prefix="/ai/recommend", tags=["Recommendations"])


class InteractionItem(BaseModel):
    contest_id: str
    interaction_type: str  # VIEW | BOOKMARK | APPLY | SHARE
    contest_text: Optional[str] = None


class RecommendRequest(BaseModel):
    user_id: str
    interaction_history: Optional[List[InteractionItem]] = None
    user_interests: Optional[List[str]] = None
    top_k: int = 20


class RecommendedContest(BaseModel):
    contest_id: str
    score: float
    reason: str


class RecommendResponse(BaseModel):
    user_id: str
    contests: List[RecommendedContest]
    cbf_weight: float
    cf_weight: float
    is_cold_start: bool


@router.post("/contests", response_model=RecommendResponse)
async def recommend_contests(request: RecommendRequest):
    """
    Return personalized contest recommendations.

    Hybrid CBF+CF with dynamic weight switching based on user interaction count.
    """
    interaction_count = len(request.interaction_history) if request.interaction_history else 0

    # Dynamic weight calculation (mirrors recommender.py logic)
    if interaction_count < 10:
        cbf_weight = 1.0 - (interaction_count * 0.04)
    elif interaction_count < 50:
        cbf_weight = 0.6 - ((interaction_count - 10) * 0.005)
    else:
        cbf_weight = 0.4
    cf_weight = round(1.0 - cbf_weight, 4)
    cbf_weight = round(cbf_weight, 4)

    cache_key = f"recommend:{request.user_id}:{interaction_count}"
    cached = await get_cached(cache_key)
    if cached:
        return RecommendResponse(**cached)

    history_dicts = [item.model_dump() for item in (request.interaction_history or [])]
    contests = get_recommendations(
        user_id=request.user_id,
        user_interaction_history=history_dicts,
        user_interests=request.user_interests,
        top_k=request.top_k,
    )

    response_data = {
        "user_id": request.user_id,
        "contests": contests,
        "cbf_weight": cbf_weight,
        "cf_weight": cf_weight,
        "is_cold_start": interaction_count == 0,
    }

    await set_cached(cache_key, response_data, ttl_seconds=600)  # 10 min TTL

    return RecommendResponse(**response_data)


@router.post("/update-preference")
async def update_preference(
    user_id: str,
    interaction: InteractionItem,
    interaction_count: int = Query(default=0),
):
    """Update user preference vector after a new interaction (fire-and-forget)."""
    update_user_preference_vector(
        user_id=user_id,
        new_interaction=interaction.model_dump(),
        interaction_count=interaction_count,
    )
    return {"status": "ok"}
