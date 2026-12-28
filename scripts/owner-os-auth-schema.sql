-- Run ONLY against the isolated Owner OS database, after explicit approval.
BEGIN;
CREATE TABLE IF NOT EXISTS owner_os_magic_links (
  token_hash text PRIMARY KEY CHECK (length(token_hash) = 64),
  owner_id text NOT NULL CHECK (owner_id IN ('cesar', 'alexis')),
  email_hash text NOT NULL CHECK (length(email_hash) = 64),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX IF NOT EXISTS owner_os_magic_expiry ON owner_os_magic_links(expires_at);
CREATE TABLE IF NOT EXISTS owner_os_sessions (
  token_hash text PRIMARY KEY CHECK (length(token_hash) = 64),
  owner_id text NOT NULL CHECK (owner_id IN ('cesar', 'alexis')),
  email_hash text NOT NULL CHECK (length(email_hash) = 64),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS owner_os_session_expiry ON owner_os_sessions(expires_at);
CREATE TABLE IF NOT EXISTS owner_os_auth_limits (
  bucket text PRIMARY KEY,
  window_start bigint NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);
CREATE TABLE IF NOT EXISTS owner_os_workspace (
  id integer PRIMARY KEY CHECK (id = 1),
  revision integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND payload->>'isDemo' = 'false')
);
COMMIT;
