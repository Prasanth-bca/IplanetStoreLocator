-- Service Centre logins and lead sharing. Adds two NEW tables only: no existing table or data is changed.
-- Safe to run more than once. Run prisma/manual/store_leads.sql first (already done on the live database).
--
--   npx prisma db execute --file prisma/manual/care_accounts.sql --schema prisma/schema.prisma

CREATE TABLE IF NOT EXISTS "care_accounts" (
  "id"          TEXT NOT NULL,
  "user_id"     TEXT NOT NULL,
  "pos_code"    TEXT NOT NULL,
  "centre_name" TEXT NOT NULL,
  "is_manager"  BOOLEAN NOT NULL DEFAULT false,
  "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "care_accounts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "care_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "care_accounts_user_id_key" ON "care_accounts"("user_id");
CREATE INDEX IF NOT EXISTS "care_accounts_pos_code_idx" ON "care_accounts"("pos_code");

CREATE TABLE IF NOT EXISTS "care_lead_sources" (
  "store_lead_id" TEXT NOT NULL,
  "from_pos_code" TEXT NOT NULL,
  "from_name"     TEXT NOT NULL,
  CONSTRAINT "care_lead_sources_pkey" PRIMARY KEY ("store_lead_id"),
  CONSTRAINT "care_lead_sources_store_lead_id_fkey" FOREIGN KEY ("store_lead_id") REFERENCES "store_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "care_lead_sources_from_pos_code_idx" ON "care_lead_sources"("from_pos_code");
