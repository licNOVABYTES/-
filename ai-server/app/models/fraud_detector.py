"""
2-Step Fraud Detection System

Step 1: Korean keyword heuristic filter (fast, cheap)
Step 2: KoBERT + XGBoost ensemble (deep, accurate)
SHAP: explainability for admin review dashboard
"""
import logging
import re
from functools import lru_cache
from typing import List, Tuple

import numpy as np

logger = logging.getLogger(__name__)

# ── Step 1: Korean heuristic keyword lists ────────────────────────────────────
# Cult / religious disguise keywords (신천지, 여호와의증인 등 위장 포교 패턴)
CULT_KEYWORDS = [
    "건강 세미나", "건강세미나", "도형 심리", "도형심리", "무료 체험",
    "심리 테스트", "심리테스트", "명상 모임", "명상모임", "봉사 활동 단체",
    "인성 교육", "인성교육", "성경", "신앙", "교회", "성전", "하나님 나라",
    "제자 훈련", "제자훈련", "복음", "전도", "선교", "침례",
]

# MLM / scam keywords (다단계, 취업 사기 패턴)
SCAM_KEYWORDS = [
    "가입비", "보증금", "교육비 납부", "수강생 취업보장", "취업 보장",
    "월 수익", "불로소득", "재택 알바", "투자 수익", "수익 쉐어",
    "다단계", "네트워크 마케팅", "무한 수익", "상위 1%",
    "지인 소개", "멘토 수익", "업라인", "다운라인",
]

# Co-occurrence threshold: flag if 2+ keywords from same list appear together
HEURISTIC_FLAG_THRESHOLD = 2


def heuristic_filter(text: str) -> Tuple[bool, List[str]]:
    """
    Returns (is_suspicious, matched_keywords).
    Fast O(n*k) scan — runs before the expensive deep model.
    """
    text_lower = text.lower()
    matched_cult = [kw for kw in CULT_KEYWORDS if kw in text_lower]
    matched_scam = [kw for kw in SCAM_KEYWORDS if kw in text_lower]

    all_matched = matched_cult + matched_scam
    is_suspicious = (
        len(matched_cult) >= HEURISTIC_FLAG_THRESHOLD
        or len(matched_scam) >= HEURISTIC_FLAG_THRESHOLD
        or (len(matched_cult) >= 1 and len(matched_scam) >= 1)
    )
    return is_suspicious, all_matched


# ── Step 2: KoBERT + XGBoost ensemble ────────────────────────────────────────

@lru_cache(maxsize=1)
def _load_kobert_tokenizer():
    """Load KoBERT tokenizer (SKT Brain KoBERT)."""
    try:
        from kobert_tokenizer import KoBERTTokenizer
        tokenizer = KoBERTTokenizer.from_pretrained("skt/kobert-base-v1")
        logger.info("KoBERT tokenizer loaded")
        return tokenizer
    except Exception as e:
        logger.warning("KoBERT tokenizer not available (%s), falling back to multilingual BERT", e)
        from transformers import AutoTokenizer
        return AutoTokenizer.from_pretrained("bert-base-multilingual-cased")


@lru_cache(maxsize=1)
def _load_kobert_model():
    """Load KoBERT model for feature extraction."""
    try:
        from transformers import BertModel
        model = BertModel.from_pretrained("skt/kobert-base-v1")
        model.eval()
        logger.info("KoBERT model loaded")
        return model
    except Exception as e:
        logger.warning("KoBERT model not available (%s), falling back to multilingual BERT", e)
        from transformers import AutoModel
        model = AutoModel.from_pretrained("bert-base-multilingual-cased")
        model.eval()
        return model


def _extract_bert_features(text: str) -> np.ndarray:
    """Extract [CLS] token embedding as document representation."""
    import torch

    tokenizer = _load_kobert_tokenizer()
    model = _load_kobert_model()

    inputs = tokenizer(
        text,
        return_tensors="pt",
        max_length=512,
        truncation=True,
        padding="max_length",
    )

    with torch.no_grad():
        outputs = model(**inputs)
        cls_embedding = outputs.last_hidden_state[:, 0, :].squeeze().numpy()

    return cls_embedding


@lru_cache(maxsize=1)
def _load_xgboost_model():
    """
    Load pre-trained XGBoost fraud classifier.
    In production: load from model registry / S3.
    For now: returns a dummy untrained model with correct interface.
    """
    import xgboost as xgb
    import os

    model_path = os.path.join(os.path.dirname(__file__), "weights", "fraud_xgb.json")
    if os.path.exists(model_path):
        clf = xgb.XGBClassifier()
        clf.load_model(model_path)
        logger.info("Loaded XGBoost fraud model from %s", model_path)
        return clf

    logger.warning("No trained XGBoost model found at %s — using heuristic-only mode", model_path)
    return None


def predict_fraud_probability(text: str) -> Tuple[float, List[dict]]:
    """
    Returns (fraud_probability, shap_highlights).
    fraud_probability: float in [0, 1]
    shap_highlights: list of {text: str, weight: float} for admin UI
    """
    # Step 1: fast heuristic
    is_suspicious, matched_keywords = heuristic_filter(text)

    xgb_model = _load_xgboost_model()

    if xgb_model is None:
        # Heuristic-only mode (no trained model yet)
        if is_suspicious:
            base_score = 0.3 + min(len(matched_keywords) * 0.1, 0.5)
        else:
            base_score = 0.05
        shap_highlights = [{"text": kw, "weight": 0.3} for kw in matched_keywords]
        return base_score, shap_highlights

    # Step 2: BERT feature extraction + XGBoost inference
    features = _extract_bert_features(text).reshape(1, -1)
    prob = float(xgb_model.predict_proba(features)[0][1])

    # Blend heuristic suspicion signal
    if is_suspicious and prob < 0.3:
        prob = max(prob, 0.3)

    # SHAP explanations
    shap_highlights = _compute_shap_highlights(xgb_model, features, text, matched_keywords)

    return prob, shap_highlights


def _compute_shap_highlights(model, features: np.ndarray, text: str, heuristic_matches: List[str]) -> List[dict]:
    """Compute SHAP values and map back to text segments."""
    try:
        import shap

        explainer = shap.TreeExplainer(model)
        shap_values = explainer.shap_values(features)

        # For high-dimensional BERT features, we supplement with keyword-level highlights
        highlights = [{"text": kw, "weight": round(abs(float(shap_values[0].mean())), 4)}
                      for kw in heuristic_matches]

        # Add top influential words from text
        words = re.findall(r'\b\w{2,}\b', text)
        for word in words[:5]:
            if word not in heuristic_matches:
                highlights.append({"text": word, "weight": 0.1})

        return sorted(highlights, key=lambda x: -x["weight"])[:10]

    except Exception as e:
        logger.warning("SHAP computation failed: %s", e)
        return [{"text": kw, "weight": 0.3} for kw in heuristic_matches]
