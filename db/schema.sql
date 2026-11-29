-- Credora schema. Idempotent: safe to run repeatedly (pnpm db:migrate).

CREATE TABLE IF NOT EXISTS claims (
  claim_hash       text        PRIMARY KEY CHECK (claim_hash ~ '^[0-9a-f]{64}$'),
  holder           text        NOT NULL,
  issuer           text        NOT NULL,
  category         text        NOT NULL CHECK (category IN ('work', 'education', 'event', 'contribution', 'skill')),
  title            text        NOT NULL,
  start_date       date        NOT NULL,
  end_date         date        NULL,
  description      text        NOT NULL,
  description_hash text        NOT NULL CHECK (description_hash ~ '^[0-9a-f]{64}$'),
  status           text        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
  submit_tx        text        NOT NULL UNIQUE,
  decision_tx      text        NULL UNIQUE,
  created_at       timestamptz NOT NULL DEFAULT now(),
  decided_at       timestamptz NULL,
  CONSTRAINT claims_holder_not_issuer CHECK (holder <> issuer),
  CONSTRAINT claims_dates_ordered CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS claims_holder_idx ON claims (holder, created_at DESC);
CREATE INDEX IF NOT EXISTS claims_issuer_idx ON claims (issuer, created_at DESC);

CREATE TABLE IF NOT EXISTS certificates (
  cert_hash                text        PRIMARY KEY CHECK (cert_hash ~ '^[0-9a-f]{64}$'),
  claim_hash               text        NOT NULL UNIQUE REFERENCES claims (claim_hash),
  holder                   text        NOT NULL,
  issuer                   text        NOT NULL,
  payload                  text        NOT NULL,
  issued_at                timestamptz NOT NULL,
  issue_tx                 text        NOT NULL UNIQUE,
  issue_height             bigint      NULL,
  issue_block_time         timestamptz NULL,
  issuer_pqc_pubkey_sha256 text        NULL,
  revoked                  boolean     NOT NULL DEFAULT false,
  revoke_tx                text        NULL UNIQUE,
  revoked_at               timestamptz NULL,
  created_at               timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS certificates_holder_idx ON certificates (holder, created_at DESC);
CREATE INDEX IF NOT EXISTS certificates_issuer_idx ON certificates (issuer, created_at DESC);
