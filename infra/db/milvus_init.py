"""
Initialize Milvus collections for the platform.
Run once after Milvus is healthy: python milvus_init.py
"""
import time
from pymilvus import connections, utility, FieldSchema, CollectionSchema, DataType, Collection


MILVUS_HOST = "localhost"
MILVUS_PORT = 19530
EMBEDDING_DIM = 768


def wait_for_milvus(max_retries: int = 10) -> None:
    for attempt in range(max_retries):
        try:
            connections.connect(host=MILVUS_HOST, port=MILVUS_PORT)
            print("Connected to Milvus")
            return
        except Exception as e:
            print(f"Attempt {attempt + 1}/{max_retries} failed: {e}")
            time.sleep(5)
    raise RuntimeError("Could not connect to Milvus after retries")


def create_contest_embeddings_collection() -> Collection:
    collection_name = "contest_embeddings"

    if utility.has_collection(collection_name):
        print(f"Collection '{collection_name}' already exists, dropping and recreating...")
        utility.drop_collection(collection_name)

    fields = [
        FieldSchema(name="id", dtype=DataType.INT64, is_primary=True, auto_id=True),
        FieldSchema(name="contest_uuid", dtype=DataType.VARCHAR, max_length=36),
        FieldSchema(name="category_vector", dtype=DataType.FLOAT_VECTOR, dim=EMBEDDING_DIM),
        FieldSchema(name="title_vector", dtype=DataType.FLOAT_VECTOR, dim=EMBEDDING_DIM),
    ]

    schema = CollectionSchema(
        fields=fields,
        description="Contest text embeddings for hybrid recommendation (CBF)",
        enable_dynamic_field=True,
    )

    collection = Collection(name=collection_name, schema=schema)
    print(f"Created collection '{collection_name}'")

    # IVF_FLAT index for ANN search (good balance of speed and recall)
    index_params = {
        "metric_type": "COSINE",
        "index_type": "IVF_FLAT",
        "params": {"nlist": 128},
    }
    collection.create_index(field_name="category_vector", index_params=index_params)
    collection.create_index(field_name="title_vector", index_params=index_params)
    print("Created IVF_FLAT indexes on category_vector and title_vector")

    return collection


def create_user_preference_collection() -> Collection:
    """Stores aggregated user preference vectors for CF/CBF blending."""
    collection_name = "user_preferences"

    if utility.has_collection(collection_name):
        utility.drop_collection(collection_name)

    fields = [
        FieldSchema(name="id", dtype=DataType.INT64, is_primary=True, auto_id=True),
        FieldSchema(name="user_uuid", dtype=DataType.VARCHAR, max_length=36),
        FieldSchema(name="preference_vector", dtype=DataType.FLOAT_VECTOR, dim=EMBEDDING_DIM),
        FieldSchema(name="interaction_count", dtype=DataType.INT32),
    ]

    schema = CollectionSchema(
        fields=fields,
        description="User preference vectors for personalized recommendation",
    )
    collection = Collection(name=collection_name, schema=schema)

    index_params = {
        "metric_type": "COSINE",
        "index_type": "IVF_FLAT",
        "params": {"nlist": 64},
    }
    collection.create_index(field_name="preference_vector", index_params=index_params)
    print(f"Created collection '{collection_name}' with index")

    return collection


def main() -> None:
    wait_for_milvus()
    create_contest_embeddings_collection()
    create_user_preference_collection()
    print("Milvus initialization complete.")


if __name__ == "__main__":
    main()
