-- The API also creates these tables automatically on first use.
CREATE TABLE IF NOT EXISTS cf_users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(20) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  cf_handle VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cf_progress (
  user_id BIGINT NOT NULL REFERENCES cf_users(id) ON DELETE CASCADE,
  problem_n INTEGER NOT NULL CHECK (problem_n BETWEEN 1 AND 150),
  is_completed BOOLEAN NOT NULL DEFAULT TRUE,
  source VARCHAR(20) NOT NULL DEFAULT 'manual',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, problem_n)
);
