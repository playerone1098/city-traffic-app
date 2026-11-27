-- PostgreSQL Schema for MetroPulse (Fake/Mock City Traffic Management App)
-- All data is fictional and intended for local offline development.

CREATE TABLE IF NOT EXISTS city_zones (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    center_x INTEGER NOT NULL,
    center_y INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS road_segments (
    id SERIAL PRIMARY KEY,
    code VARCHAR(32) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    zone_id INTEGER REFERENCES city_zones(id) ON DELETE CASCADE,
    x1 INTEGER NOT NULL,
    y1 INTEGER NOT NULL,
    x2 INTEGER NOT NULL,
    y2 INTEGER NOT NULL,
    speed_limit_kmh INTEGER NOT NULL DEFAULT 50,
    lanes INTEGER NOT NULL DEFAULT 2,
    current_avg_speed_kmh NUMERIC(5, 1) NOT NULL DEFAULT 45.0,
    traffic_status VARCHAR(16) NOT NULL DEFAULT 'green'
        CHECK (traffic_status IN ('red', 'yellow', 'green')),
    report_count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS anonymous_traffic_reports (
    id BIGSERIAL PRIMARY KEY,
    segment_id INTEGER NOT NULL REFERENCES road_segments(id) ON DELETE CASCADE,
    anonymous_token_hash VARCHAR(64) NOT NULL,
    reported_speed_kmh INTEGER NOT NULL CHECK (reported_speed_kmh >= 0 AND reported_speed_kmh <= 140),
    reported_status VARCHAR(16) NOT NULL CHECK (reported_status IN ('red', 'yellow', 'green')),
    note VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_segment_created
    ON anonymous_traffic_reports (segment_id, created_at DESC);
