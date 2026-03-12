"""FastAPI AI Server — Entry Point"""
import asyncio
import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import ocr, fraud, predict, recommend
from app.db import milvus_client

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Competition Platform AI Server",
    description="OCR, Fraud Detection, Acceptance Prediction, Recommendation",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Nginx handles origin restriction
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(ocr.router)
app.include_router(fraud.router)
app.include_router(predict.router)
app.include_router(recommend.router)


@app.on_event("startup")
async def startup_event():
    # Connect to Milvus
    try:
        milvus_client.connect()
        logger.info("Milvus connected")
    except Exception as e:
        logger.warning("Milvus connection failed (non-fatal for dev): %s", e)

    # Start Kafka consumer in background
    from app.kafka.consumer import start_consumer
    asyncio.create_task(start_consumer())
    logger.info("Kafka consumer task started")


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ai-server"}


@app.get("/")
async def root():
    return {
        "service": "Competition Platform AI Server",
        "endpoints": [
            "POST /ai/ocr/extract",
            "POST /ai/fraud/analyze",
            "POST /ai/predict/acceptance",
            "POST /ai/recommend/contests",
        ],
    }
