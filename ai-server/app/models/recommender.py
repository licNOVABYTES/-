"""
Hybrid Recommendation Engine: Content-Based Filtering (CBF) + Collaborative Filtering (CF)

CBF: KeyBERT keyword extraction → Milvus ANN search
CF:  Matrix Factorization (implicit ALS or SVD) on user-contest interaction matrix
Dynamic switching: alpha = f(interaction_count) → CBF weight decreases as CF data accumulates
"""
import logging
from typing import List, Optional, Tuple

import numpy as np

from app.db import milvus_client
from app.services.embedding_service import embed_text, average_pool_embeddings

logger = logging.getLogger(__name__)


def _compute_cbf_weight(interaction_count: int) -> float:
    """
    Dynamic CBF/CF switching based on user activity level.
    New user: CBF=1.0, active user: CBF=0.4
    """
    if interaction_count < 10:
        return 1.0 - (interaction_count * 0.04)   # 1.0 → 0.6
    elif interaction_count < 50:
        return 0.6 - ((interaction_count - 10) * 0.005)  # 0.6 → 0.4
    else:
        return 0.4


def extract_keywords_with_keybert(text: str, top_n: int = 10) -> List[str]:
    """
    Extract top keywords using KeyBERT with MMR for diversity.
    Falls back to simple tokenization if KeyBERT unavailable.
    """
    try:
        from keybert import KeyBERT
        from sentence_transformers import SentenceTransformer

        kw_model = KeyBERT(model=SentenceTransformer("paraphrase-multilingual-mpnet-base-v2"))
        keywords = kw_model.extract_keywords(
            text,
            keyphrase_ngram_range=(1, 2),
            stop_words=None,
            use_mmr=True,
            diversity=0.5,
            top_n=top_n,
        )
        return [kw for kw, _ in keywords]
    except Exception as e:
        logger.warning("KeyBERT extraction failed: %s, using simple tokenization", e)
        import re
        words = re.findall(r'\b\w{2,}\b', text)
        return list(set(words))[:top_n]


def get_recommendations(
    user_id: str,
    user_interaction_history: Optional[List[dict]] = None,
    user_interests: Optional[List[str]] = None,
    top_k: int = 20,
) -> List[dict]:
    """
    Main recommendation entry point.

    Returns list of {contest_id, score, reason} sorted by score desc.
    """
    interaction_count = len(user_interaction_history) if user_interaction_history else 0
    cbf_weight = _compute_cbf_weight(interaction_count)
    cf_weight = 1.0 - cbf_weight

    logger.debug(
        "User %s: interactions=%d, CBF=%.2f, CF=%.2f",
        user_id, interaction_count, cbf_weight, cf_weight
    )

    cbf_results = []
    cf_results = []

    # ── CBF: vector similarity search ────────────────────────────────────────
    if cbf_weight > 0:
        cbf_results = _cbf_recommend(
            user_id=user_id,
            user_interests=user_interests,
            interaction_history=user_interaction_history,
            top_k=int(top_k * 1.5),
        )

    # ── CF: matrix factorization ──────────────────────────────────────────────
    if cf_weight > 0 and interaction_count >= 5:
        cf_results = _cf_recommend(
            user_id=user_id,
            interaction_history=user_interaction_history,
            top_k=int(top_k * 1.5),
        )

    # ── Blend CBF + CF scores ─────────────────────────────────────────────────
    combined = _blend_scores(cbf_results, cf_results, cbf_weight, cf_weight)

    # Exclude already-interacted contests
    interacted_ids = {
        item["contest_id"]
        for item in (user_interaction_history or [])
        if item.get("interaction_type") == "APPLY"
    }
    filtered = [r for r in combined if r["contest_id"] not in interacted_ids]

    return filtered[:top_k]


def _cbf_recommend(
    user_id: str,
    user_interests: Optional[List[str]],
    interaction_history: Optional[List[dict]],
    top_k: int,
) -> List[Tuple[str, float]]:
    """Content-based filtering via Milvus ANN search."""
    # Build user preference vector from interests + past interactions
    pref_vector, _ = milvus_client.get_user_preference_vector(user_id)

    if pref_vector is None:
        if user_interests:
            interest_text = " ".join(user_interests)
            pref_vector = embed_text(interest_text)
        else:
            logger.warning("No preference vector or interests for user %s", user_id)
            return []

    results = milvus_client.search_similar_contests(
        query_vector=pref_vector,
        top_k=top_k,
        field="category_vector",
    )
    return results  # List of (contest_uuid, score)


def _cf_recommend(
    user_id: str,
    interaction_history: Optional[List[dict]],
    top_k: int,
) -> List[Tuple[str, float]]:
    """
    Collaborative filtering placeholder.
    In production: use implicit ALS model trained on interaction matrix.
    Currently returns empty (model training happens offline).
    """
    # TODO: Load trained ALS model and return recommendations
    # from implicit import als
    # model = als.AlternatingLeastSquares.load("model/cf_als.npz")
    # ...
    return []


def _blend_scores(
    cbf: List[Tuple[str, float]],
    cf: List[Tuple[str, float]],
    cbf_w: float,
    cf_w: float,
) -> List[dict]:
    """Weighted blend of CBF and CF scores."""
    score_map: dict = {}

    for contest_id, score in cbf:
        score_map[contest_id] = score_map.get(contest_id, 0.0) + cbf_w * score

    for contest_id, score in cf:
        score_map[contest_id] = score_map.get(contest_id, 0.0) + cf_w * score

    results = [
        {"contest_id": cid, "score": round(s, 4), "reason": "personalized"}
        for cid, s in score_map.items()
    ]
    results.sort(key=lambda x: -x["score"])
    return results


def update_user_preference_vector(
    user_id: str,
    new_interaction: dict,
    interaction_count: int,
) -> None:
    """
    Update stored user preference vector after a new interaction.
    Uses exponential moving average to blend new signal with existing vector.
    """
    contest_embedding = embed_text(new_interaction.get("contest_text", ""))
    existing_vector, count = milvus_client.get_user_preference_vector(user_id)

    if existing_vector is None:
        new_vector = contest_embedding
    else:
        # EMA: blend ratio based on interaction history size
        alpha = 0.3 if count < 10 else 0.1
        new_vector = [
            alpha * n + (1 - alpha) * e
            for n, e in zip(contest_embedding, existing_vector)
        ]
        norm = np.linalg.norm(new_vector)
        if norm > 0:
            new_vector = [v / norm for v in new_vector]

    milvus_client.upsert_user_preference(user_id, new_vector, interaction_count + 1)
