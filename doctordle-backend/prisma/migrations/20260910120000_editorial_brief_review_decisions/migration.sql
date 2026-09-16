-- Add exact-material Editorial Brief review decisions.
-- Additive only: creates a new enum, table, indexes, and foreign keys.

CREATE TYPE "DiagnosisEditorialBriefReviewDecisionType" AS ENUM ('APPROVE', 'REJECT', 'REQUEST_CHANGES');

CREATE TABLE "DiagnosisEditorialBriefReviewDecision" (
    "id" TEXT NOT NULL,
    "editorialBriefId" TEXT NOT NULL,
    "diagnosisRegistryId" TEXT NOT NULL,
    "briefVersion" INTEGER NOT NULL,
    "materialHashAtDecision" TEXT NOT NULL,
    "decision" "DiagnosisEditorialBriefReviewDecisionType" NOT NULL,
    "actorUserId" TEXT,
    "rationale" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiagnosisEditorialBriefReviewDecision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiagnosisEditorialBriefReviewDecision_idempotencyKey_key" ON "DiagnosisEditorialBriefReviewDecision"("idempotencyKey");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_editorialBriefId_idx" ON "DiagnosisEditorialBriefReviewDecision"("editorialBriefId");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_diagnosisRegistryId_idx" ON "DiagnosisEditorialBriefReviewDecision"("diagnosisRegistryId");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_actorUserId_idx" ON "DiagnosisEditorialBriefReviewDecision"("actorUserId");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_decision_idx" ON "DiagnosisEditorialBriefReviewDecision"("decision");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_briefVersion_idx" ON "DiagnosisEditorialBriefReviewDecision"("briefVersion");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_materialHashAtDecision_idx" ON "DiagnosisEditorialBriefReviewDecision"("materialHashAtDecision");
CREATE INDEX "DiagnosisEditorialBriefReviewDecision_occurredAt_idx" ON "DiagnosisEditorialBriefReviewDecision"("occurredAt");

ALTER TABLE "DiagnosisEditorialBriefReviewDecision"
    ADD CONSTRAINT "DiagnosisEditorialBriefReviewDecision_editorialBriefId_fkey"
    FOREIGN KEY ("editorialBriefId") REFERENCES "DiagnosisEditorialBrief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiagnosisEditorialBriefReviewDecision"
    ADD CONSTRAINT "DiagnosisEditorialBriefReviewDecision_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
