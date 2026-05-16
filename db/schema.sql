CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'editor',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE regions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  theme_type TEXT NOT NULL,
  bounds_geojson JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE place_nodes (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  altitude DOUBLE PRECISION,
  heading_hint DOUBLE PRECISION,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  representative_contribution_id TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE panorama_contributions (
  id TEXT PRIMARY KEY,
  place_node_id TEXT NOT NULL REFERENCES place_nodes(id) ON DELETE CASCADE,
  created_by UUID REFERENCES users(id),
  capture_type TEXT NOT NULL,
  image_path TEXT NOT NULL,
  thumbnail_path TEXT,
  captured_at TIMESTAMPTZ,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  heading DOUBLE PRECISION,
  pitch DOUBLE PRECISION,
  device_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  quality_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  quality_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE place_nodes
  ADD CONSTRAINT fk_place_nodes_representative
  FOREIGN KEY (representative_contribution_id)
  REFERENCES panorama_contributions(id)
  ON DELETE SET NULL;

CREATE TABLE path_edges (
  id TEXT PRIMARY KEY,
  region_id TEXT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  from_place_node_id TEXT NOT NULL REFERENCES place_nodes(id) ON DELETE CASCADE,
  to_place_node_id TEXT NOT NULL REFERENCES place_nodes(id) ON DELETE CASCADE,
  edge_type TEXT NOT NULL,
  distance_m DOUBLE PRECISION,
  slope_note TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE place_edits (
  id BIGSERIAL PRIMARY KEY,
  place_node_id TEXT NOT NULL REFERENCES place_nodes(id) ON DELETE CASCADE,
  editor_id UUID REFERENCES users(id),
  edit_type TEXT NOT NULL,
  before_json JSONB,
  after_json JSONB,
  diff_summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contribution_votes (
  id BIGSERIAL PRIMARY KEY,
  contribution_id TEXT NOT NULL REFERENCES panorama_contributions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  value SMALLINT NOT NULL CHECK (value IN (-1, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (contribution_id, user_id)
);

CREATE TABLE codex_jobs (
  id BIGSERIAL PRIMARY KEY,
  job_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  thread_id TEXT,
  status TEXT NOT NULL,
  result_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_place_nodes_region_id ON place_nodes(region_id);
CREATE INDEX idx_contributions_place_node_id ON panorama_contributions(place_node_id);
CREATE INDEX idx_path_edges_region_id ON path_edges(region_id);
CREATE INDEX idx_codex_jobs_target ON codex_jobs(target_type, target_id);
