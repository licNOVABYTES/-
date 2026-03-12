"""Text embedding service using multilingual sentence-transformers.

Uses paraphrase-multilingual-mpnet-base-v2 (dim=768) which handles Korean well
and is compatible with the Milvus index configuration (COSINE, dim=768).
"""
import logging
from functools import lru_cache
from typing import List

import numpy as np
from sentence_transformers import SentenceTransformer

logger = logging.getLogger(__name__)

MODEL_NAME = "paraphrase-multilingual-mpnet-base-v2"


@lru_cache(maxsize=1)
def _load_model() -> SentenceTransformer:
    logger.info("Loading sentence transformer model: %s", MODEL_NAME)
    return SentenceTransformer(MODEL_NAME)


def embed_text(text: str) -> List[float]:
    """Embed a single text string into a 768-dim vector."""
    model = _load_model()
    vector = model.encode(text, normalize_embeddings=True)
    return vector.tolist()


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Batch embed multiple texts."""
    model = _load_model()
    vectors = model.encode(texts, normalize_embeddings=True, batch_size=32)
    return vectors.tolist()


def average_pool_embeddings(vectors: List[List[float]]) -> List[float]:
    """Average multiple embedding vectors into one (for user preference aggregation)."""
    arr = np.array(vectors)
    avg = arr.mean(axis=0)
    norm = np.linalg.norm(avg)
    if norm > 0:
        avg = avg / norm
    return avg.tolist()
