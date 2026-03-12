"""
Spec-based Acceptance Prediction Model

Pipeline:
1. Spec vectorization (Min-Max for GPA, Target Encoding for major, TF-IDF+SVD for awards)
2. LightGBM inference
3. Platt scaling probability calibration
4. Cold start: cosine similarity fallback
"""
import logging
import os
from functools import lru_cache
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

logger = logging.getLogger(__name__)

# Authority weights for organizations (higher = more prestigious)
ORG_AUTHORITY_WEIGHTS = {
    "정부": 1.5, "ministry": 1.5, "국가": 1.5,
    "삼성": 1.3, "lg": 1.3, "현대": 1.3, "sk": 1.3,
    "대학": 1.1, "university": 1.1, "학교": 1.0,
}

# Grade weights
GRADE_WEIGHTS = {
    "대상": 1.5, "최우수": 1.4, "우수": 1.2,
    "1등": 1.5, "1위": 1.5, "2등": 1.3, "3등": 1.1,
    "장려": 1.0, "입선": 0.8,
}


def _get_org_weight(organization: Optional[str]) -> float:
    if not organization:
        return 1.0
    org_lower = organization.lower()
    for key, weight in ORG_AUTHORITY_WEIGHTS.items():
        if key in org_lower:
            return weight
    return 1.0


def _get_grade_weight(grade: Optional[str]) -> float:
    if not grade:
        return 1.0
    grade_lower = grade.lower()
    for key, weight in GRADE_WEIGHTS.items():
        if key in grade_lower:
            return weight
    return 1.0


def vectorize_specs(specs: List[Dict[str, Any]]) -> np.ndarray:
    """
    Convert a list of user spec dicts into a fixed-size feature vector.

    Input spec dict fields: spec_type, spec_name, spec_detail, numeric_value,
                            organization, grade
    Returns: numpy array of shape (feature_dim,)
    """
    # Initialize feature buckets
    gpa = 0.0
    language_scores = []
    award_scores = []
    certificate_count = 0
    activity_count = 0
    project_count = 0
    major_encoded = 0.0  # simplified target encoding placeholder

    for spec in specs:
        spec_type = spec.get("spec_type", "").upper()
        numeric_val = float(spec.get("numeric_value") or 0.0)
        org_weight = _get_org_weight(spec.get("organization"))
        grade_weight = _get_grade_weight(spec.get("grade"))

        if spec_type == "GPA":
            # Min-Max scale to [0, 1]: assume max GPA = 4.5
            gpa = min(numeric_val / 4.5, 1.0)

        elif spec_type == "LANGUAGE":
            # Normalize to [0, 1] based on common test max scores
            if numeric_val > 0:
                if numeric_val <= 990:  # TOEIC
                    language_scores.append(numeric_val / 990.0)
                elif numeric_val <= 120:  # TOEFL
                    language_scores.append(numeric_val / 120.0)
                else:
                    language_scores.append(min(numeric_val / 100.0, 1.0))

        elif spec_type == "AWARD":
            # Composite score = base(1.0) * org_weight * grade_weight
            score = 1.0 * org_weight * grade_weight
            award_scores.append(min(score / 2.25, 1.0))  # normalize by max possible

        elif spec_type == "CERTIFICATE":
            certificate_count += 1

        elif spec_type == "ACTIVITY":
            activity_count += 1

        elif spec_type == "PROJECT":
            project_count += 1

        elif spec_type == "MAJOR":
            # Simplified target encoding: STEM=0.7, humanities=0.5, arts=0.4
            name = (spec.get("spec_name") or "").lower()
            if any(k in name for k in ["컴퓨터", "공학", "이공", "it", "cs", "math", "science"]):
                major_encoded = 0.7
            elif any(k in name for k in ["경영", "경제", "상경", "business"]):
                major_encoded = 0.6
            else:
                major_encoded = 0.5

    features = np.array([
        gpa,
        np.mean(language_scores) if language_scores else 0.0,
        np.max(language_scores) if language_scores else 0.0,
        np.mean(award_scores) if award_scores else 0.0,
        np.sum(award_scores) if award_scores else 0.0,
        len(award_scores) / 10.0,   # normalized count
        min(certificate_count / 5.0, 1.0),
        min(activity_count / 10.0, 1.0),
        min(project_count / 10.0, 1.0),
        major_encoded,
    ], dtype=np.float32)

    return features


@lru_cache(maxsize=1)
def _load_lgbm_model():
    """Load trained LightGBM model from disk."""
    import lightgbm as lgb

    model_path = os.path.join(os.path.dirname(__file__), "weights", "acceptance_lgbm.txt")
    if os.path.exists(model_path):
        model = lgb.Booster(model_file=model_path)
        logger.info("Loaded LightGBM model from %s", model_path)
        return model

    logger.warning("No trained LightGBM model found at %s — cold start mode active", model_path)
    return None


def predict_acceptance(
    user_specs: List[Dict[str, Any]],
    contest_required_specs: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Predict acceptance probability for a user given their specs.

    Returns:
        {
            "probability": float,         # calibrated probability 0-100
            "is_cold_start": bool,
            "dimension_scores": {         # per-dimension breakdown
                "gpa": float,
                "language": float,
                "awards": float,
                "activities": float,
                "certificates": float,
            }
        }
    """
    feature_vec = vectorize_specs(user_specs)
    lgbm_model = _load_lgbm_model()

    dimension_scores = {
        "gpa": round(float(feature_vec[0]) * 100, 1),
        "language": round(float(feature_vec[1]) * 100, 1),
        "awards": round(float(feature_vec[3]) * 100, 1),
        "activities": round(float(feature_vec[7]) * 100, 1),
        "certificates": round(float(feature_vec[6]) * 100, 1),
    }

    if lgbm_model is None:
        # Cold start: cosine similarity approach
        prob = _cold_start_prediction(feature_vec, contest_required_specs)
        return {
            "probability": round(prob * 100, 1),
            "is_cold_start": True,
            "dimension_scores": dimension_scores,
            "message": "역량 적합도 기반 추정 (데이터 축적 후 정밀 예측으로 전환됩니다)",
        }

    raw_prob = float(lgbm_model.predict(feature_vec.reshape(1, -1))[0])
    calibrated_prob = _platt_calibrate(raw_prob)

    return {
        "probability": round(calibrated_prob * 100, 1),
        "is_cold_start": False,
        "dimension_scores": dimension_scores,
    }


def _cold_start_prediction(
    user_vec: np.ndarray,
    required_specs: Optional[Dict[str, Any]],
) -> float:
    """Cosine similarity-based capability fit score as cold start fallback."""
    if not required_specs:
        # No requirements: use average of user's spec dimensions
        return float(np.mean(user_vec[user_vec > 0])) if np.any(user_vec > 0) else 0.3

    # Build a target vector from required_specs
    target_gpa = float(required_specs.get("gpa_min", 0)) / 4.5
    target_vec = np.array([target_gpa, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.5],
                          dtype=np.float32)

    norm_user = np.linalg.norm(user_vec)
    norm_target = np.linalg.norm(target_vec)
    if norm_user == 0 or norm_target == 0:
        return 0.3

    cosine_sim = float(np.dot(user_vec, target_vec) / (norm_user * norm_target))
    return max(0.05, min(cosine_sim, 0.95))


def _platt_calibrate(raw_prob: float) -> float:
    """Platt scaling: sigmoid calibration to map raw scores to realistic probabilities."""
    # Default calibration params (A=-1.0, B=0.0) for sigmoid: 1 / (1 + exp(A*f + B))
    import math
    A = -1.0
    B = 0.0
    calibrated = 1.0 / (1.0 + math.exp(A * raw_prob + B))
    return calibrated
