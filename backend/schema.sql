-- ============================================================
-- OMNISTUDIO AI
-- Core Database Schema
-- Database: Cloudflare D1 (SQLite)
-- Version: 1.0.0
-- ============================================================

PRAGMA foreign_keys = ON;

-- ============================================================
-- 1. USER PROFILES
-- Authentication credentials will be managed by an
-- authentication provider, never stored as passwords here.
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
id TEXT PRIMARY KEY,
auth_provider TEXT,
auth_subject TEXT UNIQUE,
email TEXT UNIQUE,
display_name TEXT,
avatar_url TEXT,
account_status TEXT NOT NULL DEFAULT 'active'
CHECK (account_status IN ('active', 'suspended', 'deleted')),
created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- ============================================================
-- 2. CREATIVE PROJECTS
-- Every creative workflow belongs to a project.
-- ============================================================

CREATE TABLE IF NOT EXISTS projects (
id TEXT PRIMARY KEY,
user_id TEXT NOT NULL,
title TEXT NOT NULL,
description TEXT,
project_type TEXT NOT NULL DEFAULT 'general'
CHECK (project_type IN (
'general', 'image', 'video', '3d',
'film', 'character', 'voice', 'music'
)),
status TEXT NOT NULL DEFAULT 'active'
CHECK (status IN ('active', 'archived', 'deleted')),
thumbnail_url TEXT,
metadata_json TEXT NOT NULL DEFAULT '{}'
CHECK (json_valid(metadata_json)),
created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
FOREIGN KEY (user_id) REFERENCES users(id)
);

-- ============================================================
-- 3. GENERATION HISTORY
-- Records requests and results across all creative studios.
-- ============================================================

CREATE TABLE IF NOT EXISTS generations (
id TEXT PRIMARY KEY,
user_id TEXT NOT NULL,
project_id TEXT,
generation_type TEXT NOT NULL
CHECK (generation_type IN (
'image', 'video', '3d', 'film',
'character', 'voice', 'music'
)),
provider TEXT,
model TEXT,
prompt TEXT NOT NULL,
negative_prompt TEXT,
parameters_json TEXT NOT NULL DEFAULT '{}'
CHECK (json_valid(parameters_json)),
status TEXT NOT NULL DEFAULT 'queued'
CHECK (status IN (
'queued', 'processing', 'completed',
'failed', 'cancelled'
)),
error_message TEXT,
provider_job_id TEXT,
credits_used INTEGER NOT NULL DEFAULT 0
CHECK (credits_used >= 0),
started_at TEXT,
completed_at TEXT,
created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
FOREIGN KEY (user_id) REFERENCES users(id),
FOREIGN KEY (project_id) REFERENCES projects(id)
);

-- ============================================================
-- 4. ASSETS
-- Stores metadata and storage references.
-- Actual media files will be stored in Cloudflare R2.
-- ============================================================

CREATE TABLE IF NOT EXISTS assets (
id TEXT PRIMARY KEY,
user_id TEXT NOT NULL,
project_id TEXT,
generation_id TEXT,
asset_type TEXT NOT NULL
CHECK (asset_type IN (
'image', 'video', 'audio', '3d_model',
'document', 'thumbnail', 'other'
)),
file_name TEXT NOT NULL,
mime_type TEXT,
file_size INTEGER CHECK (file_size IS NULL OR file_size >= 0),
storage_provider TEXT NOT NULL DEFAULT 'r2',
storage_key TEXT NOT NULL,
public_url TEXT,
metadata_json TEXT NOT NULL DEFAULT '{}'
CHECK (json_valid(metadata_json)),
created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
FOREIGN KEY (user_id) REFERENCES users(id),
FOREIGN KEY (project_id) REFERENCES projects(id),
FOREIGN KEY (generation_id) REFERENCES generations(id)
);

-- ============================================================
-- 5. CREDIT ACCOUNTS
-- Tracks each user's available platform credits.
-- ============================================================

CREATE TABLE IF NOT EXISTS credit_accounts (
id TEXT PRIMARY KEY,
user_id TEXT NOT NULL UNIQUE,
balance INTEGER NOT NULL DEFAULT 0
CHECK (balance >= 0),
lifetime_earned INTEGER NOT NULL DEFAULT 0
CHECK (lifetime_earned >= 0),
lifetime_spent INTEGER NOT NULL DEFAULT 0
CHECK (lifetime_spent >= 0),
updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
FOREIGN KEY (user_id) REFERENCES users(id)
);

-- ============================================================
-- 6. CREDIT TRANSACTIONS
-- Maintains an auditable history of credit movements.
-- ============================================================

CREATE TABLE IF NOT EXISTS credit_transactions (
id TEXT PRIMARY KEY,
user_id TEXT NOT NULL,
transaction_type TEXT NOT NULL
CHECK (transaction_type IN (
'purchase', 'subscription', 'bonus',
'usage', 'refund', 'adjustment'
)),
amount INTEGER NOT NULL CHECK (amount <> 0),
balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
reference_id TEXT,
idempotency_key TEXT UNIQUE,
description TEXT,
created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
FOREIGN KEY (user_id) REFERENCES users(id)
);

-- ============================================================
-- 7. INDEXES
-- Improves common account, project and generation lookups.
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_projects_user
ON projects(user_id, updated_at);

CREATE INDEX IF NOT EXISTS idx_generations_user
ON generations(user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_generations_project
ON generations(project_id, created_at);

CREATE INDEX IF NOT EXISTS idx_generations_status
ON generations(status, created_at);

CREATE INDEX IF NOT EXISTS idx_assets_user
ON assets(user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_assets_project
ON assets(project_id);

CREATE INDEX IF NOT EXISTS idx_assets_generation
ON assets(generation_id);

CREATE INDEX IF NOT EXISTS idx_credit_transactions_user
ON credit_transactions(user_id, created_at);

-- ============================================================
-- END OF CORE SCHEMA
-- ============================================================
