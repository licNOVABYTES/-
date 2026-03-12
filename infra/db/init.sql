-- ============================================================
-- Platform Database Schema
-- PostgreSQL 16
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Users ────────────────────────────────────────────────────────────────
CREATE TABLE users (
    user_id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email          VARCHAR(255) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    nickname       VARCHAR(100),
    role           VARCHAR(20) NOT NULL DEFAULT 'USER',  -- USER | ADMIN
    total_points   INT NOT NULL DEFAULT 0,
    plan_type      VARCHAR(20) NOT NULL DEFAULT 'FREE',  -- FREE | PREMIUM
    onboarding_done BOOLEAN NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

-- ─── User Specs ────────────────────────────────────────────────────────────
CREATE TYPE spec_type_enum AS ENUM (
    'GPA',          -- 학점
    'LANGUAGE',     -- 어학
    'AWARD',        -- 수상 이력
    'CERTIFICATE',  -- 자격증
    'ACTIVITY',     -- 대외활동
    'PROJECT',      -- 프로젝트
    'MAJOR'         -- 전공
);

CREATE TYPE verification_status_enum AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

CREATE TABLE user_specs (
    spec_id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id             UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    spec_type           spec_type_enum NOT NULL,
    spec_name           VARCHAR(500) NOT NULL,
    spec_detail         TEXT,
    numeric_value       DECIMAL(5,2),   -- GPA, score etc
    organization        VARCHAR(255),   -- issuing organization (for authority weighting)
    grade               VARCHAR(50),    -- award grade (1st, 2nd, excellence etc)
    image_url           VARCHAR(1024),  -- uploaded certificate image
    verification_status verification_status_enum NOT NULL DEFAULT 'PENDING',
    ocr_extracted_text  TEXT,           -- raw OCR output for audit
    verified_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_specs_user_id ON user_specs(user_id);
CREATE INDEX idx_user_specs_type ON user_specs(spec_type);

-- ─── User Interests (for CBF onboarding) ─────────────────────────────────
CREATE TABLE user_interests (
    interest_id   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    category      VARCHAR(100) NOT NULL,   -- design, IT, marketing etc
    keyword       VARCHAR(200),
    weight        DECIMAL(4,3) DEFAULT 1.0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_interests_user_id ON user_interests(user_id);

-- ─── Contests ──────────────────────────────────────────────────────────────
CREATE TYPE contest_status_enum AS ENUM (
    'PENDING_AI_REVIEW',
    'PENDING_HUMAN_REVIEW',
    'APPROVED',
    'REJECTED',
    'CLOSED'
);

CREATE TABLE contests (
    contest_id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title           VARCHAR(500) NOT NULL,
    description     TEXT NOT NULL,
    category        VARCHAR(100) NOT NULL,
    organizer       VARCHAR(255) NOT NULL,
    organizer_type  VARCHAR(100),          -- government, corporate, ngo etc
    prize           VARCHAR(500),
    deadline        DATE,
    target_audience TEXT,
    required_specs  JSONB,                 -- {gpa_min, majors, etc}
    poster_url      VARCHAR(1024),
    external_url    VARCHAR(1024),
    ai_fraud_score  DECIMAL(5,4),          -- 0.0 ~ 1.0
    shap_highlights JSONB,                 -- [{text, weight}]
    status          contest_status_enum NOT NULL DEFAULT 'PENDING_AI_REVIEW',
    created_by      UUID REFERENCES users(user_id),
    reviewed_by     UUID REFERENCES users(user_id),
    reviewed_at     TIMESTAMPTZ,
    view_count      INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_contests_status ON contests(status);
CREATE INDEX idx_contests_category ON contests(category);
CREATE INDEX idx_contests_deadline ON contests(deadline);
CREATE INDEX idx_contests_created_by ON contests(created_by);

-- ─── Applications ──────────────────────────────────────────────────────────
CREATE TYPE result_status_enum AS ENUM ('APPLIED', 'PASSED', 'FAILED', 'WITHDRAWN');

CREATE TABLE applications (
    application_id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id           UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    contest_id        UUID NOT NULL REFERENCES contests(contest_id) ON DELETE CASCADE,
    result_status     result_status_enum NOT NULL DEFAULT 'APPLIED',
    predicted_score   DECIMAL(5,4),  -- LightGBM predicted probability at time of apply
    applied_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, contest_id)
);

CREATE INDEX idx_applications_user_id ON applications(user_id);
CREATE INDEX idx_applications_contest_id ON applications(contest_id);
CREATE INDEX idx_applications_result ON applications(result_status);

-- ─── Rewards & Points ─────────────────────────────────────────────────────
CREATE TYPE reward_reason_enum AS ENUM (
    'CONTEST_REGISTRATION',   -- contest creator earns points on traffic
    'SPEC_VERIFICATION',      -- badge earned
    'APPLICATION_PASS',       -- bonus on passing
    'REFERRAL',
    'ADMIN_GRANT'
);

CREATE TABLE rewards (
    reward_id   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    points      INT NOT NULL,
    reason      reward_reason_enum NOT NULL,
    reference_id UUID,        -- contest_id or application_id
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rewards_user_id ON rewards(user_id);

-- ─── Badges ────────────────────────────────────────────────────────────────
CREATE TABLE badges (
    badge_id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id       UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    badge_type    VARCHAR(100) NOT NULL,   -- GOLD_SPEC, SILVER_SPEC, FIRST_CONTEST etc
    badge_level   VARCHAR(50),            -- BRONZE | SILVER | GOLD | PLATINUM
    spec_ref      UUID REFERENCES user_specs(spec_id),
    granted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_badges_user_id ON badges(user_id);

-- ─── User Behavior Log (for CF training) ─────────────────────────────────
CREATE TABLE user_contest_interactions (
    interaction_id  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    contest_id      UUID NOT NULL REFERENCES contests(contest_id) ON DELETE CASCADE,
    interaction_type VARCHAR(50) NOT NULL,  -- VIEW | BOOKMARK | APPLY | SHARE
    duration_seconds INT,                   -- time spent on detail page
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_interactions_user_id ON user_contest_interactions(user_id);
CREATE INDEX idx_interactions_contest_id ON user_contest_interactions(contest_id);
CREATE INDEX idx_interactions_type ON user_contest_interactions(interaction_type);

-- ─── Revenue Share Tracking ────────────────────────────────────────────────
CREATE TABLE revenue_share_events (
    event_id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contest_id      UUID NOT NULL REFERENCES contests(contest_id),
    creator_user_id UUID NOT NULL REFERENCES users(user_id),
    event_type      VARCHAR(50) NOT NULL,  -- VIEW | APPLICATION
    points_granted  INT NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Triggers: auto-update updated_at ──────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_contests_updated_at
    BEFORE UPDATE ON contests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_applications_updated_at
    BEFORE UPDATE ON applications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Seed Data ─────────────────────────────────────────────────────────────
-- Admin user (password: admin123 → bcrypt)
INSERT INTO users (email, password_hash, nickname, role, total_points, plan_type, onboarding_done)
VALUES (
    'admin@platform.com',
    '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    'Admin',
    'ADMIN',
    0,
    'PREMIUM',
    TRUE
);

-- Sample approved contest
INSERT INTO contests (title, description, category, organizer, organizer_type, prize, deadline, status, ai_fraud_score)
VALUES (
    '2025 대학생 창업 아이디어 경진대회',
    '청년 창업가를 위한 비즈니스 아이디어 공모전입니다. 혁신적인 아이디어를 통해 사회문제를 해결하는 스타트업 비즈니스 모델을 제안해주세요.',
    'entrepreneurship',
    '중소벤처기업부',
    'government',
    '최우수상 500만원, 우수상 300만원',
    '2025-06-30',
    'APPROVED',
    0.02
);
