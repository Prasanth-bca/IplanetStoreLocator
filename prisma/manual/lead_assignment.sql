-- Optional "Assign To" on received leads. Adds two NEW tables only: no existing table or data is changed.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS "store_executives" (
  "id"         TEXT NOT NULL,
  "pos_code"   TEXT NOT NULL,
  "name"       TEXT NOT NULL,
  "name_key"   TEXT NOT NULL,
  "active"     BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "store_executives_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "store_executives_pos_code_name_key_key" ON "store_executives"("pos_code", "name_key");

CREATE TABLE IF NOT EXISTS "lead_assignments" (
  "id"             TEXT NOT NULL,
  "store_lead_id"  TEXT NOT NULL,
  "seq"            INTEGER NOT NULL,
  "executive_name" TEXT,
  "type"           TEXT NOT NULL,
  "executive_id"   TEXT,
  "by_user_id"     TEXT,
  "by_name"        TEXT NOT NULL,
  "at"             TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_assignments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lead_assignments_store_lead_id_fkey" FOREIGN KEY ("store_lead_id") REFERENCES "store_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "lead_assignments_store_lead_id_seq_key" ON "lead_assignments"("store_lead_id", "seq");
