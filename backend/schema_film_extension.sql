-- ============================================================
-- OMNISTUDIO AI — Film OS extension
-- Apply on top of existing core schema in Cloudflare D1
-- Version: 1.0.0-film
-- ============================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS film_projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  logline TEXT,
  style_bible TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'outlining', 'producing', 'completed', 'archived')),
  founder_session TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(metadata_json)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS film_characters (
  id TEXT PRIMARY KEY,
  film_project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  visual_notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (film_project_id) REFERENCES film_projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS film_scenes (
  id TEXT PRIMARY KEY,
  film_project_id TEXT NOT NULL,
  scene_number INTEGER NOT NULL,
  title TEXT,
  description TEXT NOT NULL,
  location TEXT,
  target_duration_sec INTEGER DEFAULT 10,
  status TEXT NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'generating', 'ready', 'failed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (film_project_id) REFERENCES film_projects(id) ON DELETE CASCADE,
  UNIQUE (film_project_id, scene_number)
);

CREATE TABLE IF NOT EXISTS film_shots (
  id TEXT PRIMARY KEY,
  scene_id TEXT NOT NULL,
  film_project_id TEXT NOT NULL,
  shot_number INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  camera_notes TEXT,
  resolution TEXT NOT NULL DEFAULT '480P',
  ratio TEXT NOT NULL DEFAULT '16:9',
  duration INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'queued', 'processing', 'completed', 'failed')),
  video_url TEXT,
  error_message TEXT,
  provider TEXT DEFAULT 'Cloudflare Workers AI',
  model TEXT DEFAULT 'alibaba/wan-3.0',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (scene_id) REFERENCES film_scenes(id) ON DELETE CASCADE,
  FOREIGN KEY (film_project_id) REFERENCES film_projects(id) ON DELETE CASCADE,
  UNIQUE (scene_id, shot_number)
);

CREATE INDEX IF NOT EXISTS idx_film_scenes_project
  ON film_scenes(film_project_id, scene_number);

CREATE INDEX IF NOT EXISTS idx_film_shots_project
  ON film_shots(film_project_id, status);

CREATE INDEX IF NOT EXISTS idx_film_shots_scene
  ON film_shots(scene_id, shot_number);

CREATE INDEX IF NOT EXISTS idx_film_characters_project
  ON film_characters(film_project_id, sort_order);
