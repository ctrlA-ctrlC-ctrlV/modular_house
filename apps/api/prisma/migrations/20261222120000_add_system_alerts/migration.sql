-- AddSystemAlerts
-- Email delivery task E10: persisted system alerts shown as a banner in the admin shell.
-- A row is opened when email delivery goes down and resolved when it recovers.
-- Additive only: no existing table, column or row is touched. The table holds plain-language
-- text and timestamps only (no error text, credentials or customer data).
-- Rollback = drop the table and the enum.

-- CreateEnum
CREATE TYPE "SystemAlertState" AS ENUM ('active', 'resolved');

-- CreateTable
CREATE TABLE "system_alerts" (
    "id" UUID NOT NULL,
    "kind" VARCHAR(50) NOT NULL,
    "state" "SystemAlertState" NOT NULL DEFAULT 'active',
    "message" VARCHAR(500) NOT NULL,
    "last_success_at" TIMESTAMPTZ(6),
    "raised_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(6),

    CONSTRAINT "system_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "system_alerts_kind_state_idx" ON "system_alerts"("kind", "state");
