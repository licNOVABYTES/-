# 스펙업 — Competition Curation & Acceptance Prediction Platform

AI 기반 공모전·대외활동 큐레이션 및 합격 예측 플랫폼

## Architecture

```
Client (Next.js 14)
    ↓
Nginx (API Gateway, rate limiting)
    ↓
┌─────────────────────────────────────────────────┐
│  User Service (Spring Boot :8081)               │
│  Contest Service (Spring Boot :8082)            │
│  Reward Service (Spring Boot :8083)             │
│  AI Server (FastAPI :8000)                      │
└─────────────────────────────────────────────────┘
    ↓
PostgreSQL + Redis + Milvus
    ↓ (CDC)
Kafka + Debezium → AI embedding pipeline
```

## Quick Start

### Prerequisites
- Docker & Docker Compose
- Copy `.env.example` to `.env` and set required values

### Run

```bash
cp .env.example .env
# Edit .env with your Naver Clova OCR keys (optional for basic testing)

cd infra
docker-compose up -d

# Wait for all services to be healthy, then register Debezium connector:
./setup-debezium.sh

# Initialize Milvus collections:
python db/milvus_init.py
```

### Access

| Service | URL |
|---------|-----|
| Frontend | http://localhost |
| User Service API | http://localhost/api/users |
| Contest Service API | http://localhost/api/contests |
| Reward Service API | http://localhost/api/rewards |
| AI Server | http://localhost/ai |
| AI Server Docs | http://localhost:8000/docs |
| Debezium Connect | http://localhost:8083 |

## API Overview

### Auth
```
POST /api/users/register  { email, password, nickname }
POST /api/users/login     { email, password }
```

### Contests
```
GET  /api/contests?category=it&page=0
GET  /api/contests/:id
POST /api/contests         (authenticated)
```

### AI
```
POST /ai/ocr/extract               multipart image
POST /ai/fraud/analyze             { contest_id, title, description }
POST /ai/predict/acceptance        { user_id, contest_id, user_specs }
POST /ai/recommend/contests        { user_id, user_interests }
```

## Key Features

### 2-Step Fraud Detection
1. Korean heuristic keyword filter (cult/scam patterns)
2. KoBERT + XGBoost ensemble → fraud probability `p`
3. `p ≥ 0.8`: auto-reject; `0.1 ≤ p < 0.8`: admin review with SHAP highlights; `p < 0.1`: auto-approve

### Acceptance Prediction (LightGBM)
- Spec vectorization: Min-Max (GPA), Target Encoding (major), TF-IDF+SVD (awards)
- Cold start: cosine similarity-based capability fit score
- Probability calibration via Platt scaling

### Hybrid Recommendation
- CBF: KeyBERT (MMR) → Milvus ANN search (cosine, dim=768)
- CF: Matrix Factorization on interaction matrix
- Dynamic weight: new user CBF=1.0 → active user CBF=0.4

### Gamification
- 'Proof of Spec' badge: upload certificate → OCR → animated badge reveal
- Revenue share: contest creator earns points on views/applications
- Real-time coin animation on point events

### Freemium
- Free: acceptance probability %
- Premium: radar chart (5-dimension analysis), weakness breakdown

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React 18, Tailwind CSS 3, Redux Toolkit, Recharts |
| Backend | Java 21, Spring Boot 3.2, Spring Security (JWT), JPA |
| AI Server | Python 3.11, FastAPI, PyTorch, KoBERT, LightGBM, XGBoost, SHAP, KeyBERT |
| Vector DB | Milvus 2.4 (768-dim COSINE IVF_FLAT) |
| Pipeline | Kafka 3.7 + Debezium 2.6 CDC |
| Cache | Redis 7.2 |
| DB | PostgreSQL 16 |
| Gateway | Nginx 1.25 |

## Model Training

Pre-trained models go in `ai-server/app/models/weights/`:
- `fraud_xgb.json` — XGBoost fraud classifier (train on labeled contest dataset)
- `acceptance_lgbm.txt` — LightGBM acceptance predictor (train on Applications ground truth)

Without trained models, the system falls back to:
- Heuristic keyword-only fraud scoring
- Cosine similarity-based cold start capability fit score
