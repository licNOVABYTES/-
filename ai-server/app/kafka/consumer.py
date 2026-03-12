"""
Kafka consumer for CDC events from PostgreSQL via Debezium.

Listens to:
- platform.public.contests (Debezium CDC)
- contest.events (Spring Boot contest service)

On new/updated contest: generates KoBERT embedding → upserts to Milvus.
"""
import asyncio
import json
import logging
import os

from aiokafka import AIOKafkaConsumer

from app.db import milvus_client
from app.services.embedding_service import embed_text

logger = logging.getLogger(__name__)

KAFKA_BOOTSTRAP_SERVERS = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")
KAFKA_GROUP_ID = "ai-server-embedding-group"

TOPICS = [
    "platform.public.contests",  # Debezium CDC topic
    "contest.events",            # Application-level events
]


async def process_debezium_event(payload: dict) -> None:
    """Handle Debezium CDC event (INSERT or UPDATE on contests table)."""
    op = payload.get("op")  # 'c' = create, 'u' = update, 'd' = delete
    if op not in ("c", "u"):
        return

    after = payload.get("after") or {}
    contest_id = after.get("contest_id")
    status = after.get("status")
    title = after.get("title", "")
    description = after.get("description", "")
    category = after.get("category", "")

    if not contest_id or status != "APPROVED":
        return

    await _generate_and_store_embedding(contest_id, title, description, category)


async def process_application_event(event: dict) -> None:
    """Handle application-level contest events."""
    event_type = event.get("eventType")
    if event_type not in ("CONTEST_APPROVED", "CONTEST_CREATED"):
        return

    contest_id = event.get("contestId")
    title = event.get("title", "")
    description = event.get("description", "")
    category = event.get("category", "")

    if contest_id:
        await _generate_and_store_embedding(contest_id, title, description, category)


async def _generate_and_store_embedding(
    contest_id: str,
    title: str,
    description: str,
    category: str,
) -> None:
    """Generate text embeddings and upsert to Milvus."""
    try:
        # Category vector: embed category + title for CBF matching
        category_text = f"{category} {title}"
        category_vector = embed_text(category_text)

        # Title vector: embed full title + description excerpt
        description_excerpt = description[:500] if description else ""
        title_vector = embed_text(f"{title} {description_excerpt}")

        milvus_client.upsert_contest_embedding(
            contest_uuid=contest_id,
            category_vector=category_vector,
            title_vector=title_vector,
        )
        logger.info("Embedding upserted for contest %s", contest_id)
    except Exception as e:
        logger.error("Failed to generate/store embedding for contest %s: %s", contest_id, e)


async def start_consumer() -> None:
    """Start the Kafka consumer loop."""
    consumer = AIOKafkaConsumer(
        *TOPICS,
        bootstrap_servers=KAFKA_BOOTSTRAP_SERVERS,
        group_id=KAFKA_GROUP_ID,
        value_deserializer=lambda v: json.loads(v.decode("utf-8")),
        auto_offset_reset="earliest",
    )

    await consumer.start()
    logger.info("Kafka consumer started, topics: %s", TOPICS)

    try:
        async for msg in consumer:
            try:
                if msg.topic == "platform.public.contests":
                    # Debezium envelope format
                    value = msg.value
                    if isinstance(value, dict) and "payload" in value:
                        await process_debezium_event(value["payload"])
                    else:
                        await process_debezium_event(value)
                elif msg.topic == "contest.events":
                    await process_application_event(msg.value)
            except Exception as e:
                logger.error("Error processing Kafka message: %s", e)
    finally:
        await consumer.stop()
        logger.info("Kafka consumer stopped")
