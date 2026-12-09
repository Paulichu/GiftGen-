CREATE TABLE IF NOT EXISTS studio_workspace (
  id integer PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
