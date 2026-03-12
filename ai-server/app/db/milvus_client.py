"""Milvus vector DB client for contest embeddings and user preferences."""
import os
import logging
from typing import List, Optional, Tuple
from pymilvus import connections, Collection, utility

logger = logging.getLogger(__name__)

MILVUS_HOST = os.getenv("MILVUS_HOST", "localhost")
MILVUS_PORT = int(os.getenv("MILVUS_PORT", "19530"))

CONTEST_COLLECTION = "contest_embeddings"
USER_PREF_COLLECTION = "user_preferences"
EMBEDDING_DIM = 768


def connect() -> None:
    connections.connect(host=MILVUS_HOST, port=MILVUS_PORT)
    logger.info("Connected to Milvus at %s:%s", MILVUS_HOST, MILVUS_PORT)


def upsert_contest_embedding(
    contest_uuid: str,
    category_vector: List[float],
    title_vector: List[float],
    extra_fields: Optional[dict] = None,
) -> None:
    collection = Collection(CONTEST_COLLECTION)
    collection.load()

    # Delete existing entry for this contest if any
    expr = f'contest_uuid == "{contest_uuid}"'
    collection.delete(expr)

    data = [
        [contest_uuid],
        [category_vector],
        [title_vector],
    ]
    collection.insert(data)
    collection.flush()
    logger.debug("Upserted embedding for contest %s", contest_uuid)


def search_similar_contests(
    query_vector: List[float],
    top_k: int = 20,
    field: str = "category_vector",
    exclude_ids: Optional[List[str]] = None,
) -> List[Tuple[str, float]]:
    """Return list of (contest_uuid, similarity_score) sorted by score desc."""
    collection = Collection(CONTEST_COLLECTION)
    collection.load()

    search_params = {"metric_type": "COSINE", "params": {"nprobe": 16}}
    results = collection.search(
        data=[query_vector],
        anns_field=field,
        param=search_params,
        limit=top_k + (len(exclude_ids) if exclude_ids else 0),
        output_fields=["contest_uuid"],
    )

    hits = []
    for hit in results[0]:
        uuid = hit.entity.get("contest_uuid")
        if exclude_ids and uuid in exclude_ids:
            continue
        hits.append((uuid, hit.score))
        if len(hits) >= top_k:
            break

    return hits


def upsert_user_preference(
    user_uuid: str,
    preference_vector: List[float],
    interaction_count: int,
) -> None:
    collection = Collection(USER_PREF_COLLECTION)
    collection.load()
    expr = f'user_uuid == "{user_uuid}"'
    collection.delete(expr)
    data = [[user_uuid], [preference_vector], [interaction_count]]
    collection.insert(data)
    collection.flush()


def get_user_preference_vector(user_uuid: str) -> Optional[List[float]]:
    collection = Collection(USER_PREF_COLLECTION)
    collection.load()
    results = collection.query(
        expr=f'user_uuid == "{user_uuid}"',
        output_fields=["preference_vector", "interaction_count"],
        limit=1,
    )
    if results:
        return results[0]["preference_vector"], results[0]["interaction_count"]
    return None, 0
