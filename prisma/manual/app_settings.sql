-- Site-wide application settings (such as the global colour palette chosen by an Admin).
-- Safe to run more than once. Does NOT touch any existing table.
--
-- Apply with:
--   npx prisma db execute --file prisma/manual/app_settings.sql --schema prisma/schema.prisma

CREATE TABLE IF NOT EXISTS "app_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "palette" TEXT NOT NULL DEFAULT 'purple',
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by_name" TEXT,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);
