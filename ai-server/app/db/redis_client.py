"""Redis client for caching AI inference results."""
import json
import os
import logging
from typing import Any, Optional

import redis.asyncio as aioredis

logger = logging.getLogger(__name__)

REDIS_HOST = os.getenv("REDIS_HOST", "localhost")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))

_pool: Optional[aioredis.Redis] = None


async def get_redis() -> aioredis.Redis:
    global _pool
    if _pool is None:
        _pool = aioredis.Redis(host=REDIS_HOST, port=REDIS_PORT, decode_responses=True)
    return _pool


async def get_cached(key: str) -> Optional[Any]:
    r = await get_redis()
    value = await r.get(key)
    if value:
        return json.loads(value)
    return None


async def set_cached(key: str, value: Any, ttl_seconds: int = 300) -> None:
    r = await get_redis()
    await r.setex(key, ttl_seconds, json.dumps(value))


async def invalidate(key: str) -> None:
    r = await get_redis()
    await r.delete(key)
