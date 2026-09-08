-- Add immutable revision identity for Diagnosis Teaching Rules.
-- This migration is intentionally additive: it does not backfill historical rules,
-- approve rules, or remove existing compatibility projection columns.

ALTER TABLE "DiagnosisTeachingRule"
    ADD COLUMN "currentRevisionId" TEXT,
    ADD COLUMN "sourceConcepts" JSONB;

CREATE TABLE "DiagnosisTeachingRuleRevision" (
    "id" TEXT NOT NULL,
    "teachingRuleId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "baseRevisionId" TEXT,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "importance" TEXT NOT NULL,
    "rationale" TEXT,
    "acceptableManifestations" JSONB,
    "requiredDifferentials" JSONB,
    "expectedEvidence" JSONB,
    "difficultyHints" JSONB,
    "sourceConcepts" JSONB,
    "avoidTooEarly" BOOLEAN NOT NULL DEFAULT false,
    "appliesToEducation" BOOLEAN NOT NULL DEFAULT true,
    "appliesToCaseGeneration" BOOLEAN NOT NULL DEFAULT true,
    "appliesToGraph" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,
    "materialHash" TEXT NOT NULL,
    "provenance" JSONB,
    "captureReason" TEXT NOT NULL DEFAULT 'MATERIAL_CHANGE',
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiagnosisTeachingRuleRevision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiagnosisTeachingRule_currentRevisionId_key"
    ON "DiagnosisTeachingRule"("currentRevisionId");

CREATE UNIQUE INDEX "DiagnosisTeachingRuleRevision_teachingRule_revisionNumber_key"
    ON "DiagnosisTeachingRuleRevision"("teachingRuleId", "revisionNumber");

CREATE INDEX "DiagnosisTeachingRuleRevision_teachingRuleId_idx"
    ON "DiagnosisTeachingRuleRevision"("teachingRuleId");

CREATE INDEX "DiagnosisTeachingRuleRevision_baseRevisionId_idx"
    ON "DiagnosisTeachingRuleRevision"("baseRevisionId");

CREATE INDEX "DiagnosisTeachingRuleRevision_materialHash_idx"
    ON "DiagnosisTeachingRuleRevision"("materialHash");

CREATE INDEX "DiagnosisTeachingRuleRevision_createdByUserId_idx"
    ON "DiagnosisTeachingRuleRevision"("createdByUserId");

CREATE INDEX "DiagnosisTeachingRuleRevision_createdAt_idx"
    ON "DiagnosisTeachingRuleRevision"("createdAt");

ALTER TABLE "DiagnosisTeachingRuleRevision"
    ADD CONSTRAINT "DiagnosisTeachingRuleRevision_teachingRuleId_fkey"
    FOREIGN KEY ("teachingRuleId") REFERENCES "DiagnosisTeachingRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiagnosisTeachingRuleRevision"
    ADD CONSTRAINT "DiagnosisTeachingRuleRevision_baseRevisionId_fkey"
    FOREIGN KEY ("baseRevisionId") REFERENCES "DiagnosisTeachingRuleRevision"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DiagnosisTeachingRuleRevision"
    ADD CONSTRAINT "DiagnosisTeachingRuleRevision_createdByUserId_fkey"
    FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DiagnosisTeachingRule"
    ADD CONSTRAINT "DiagnosisTeachingRule_currentRevisionId_fkey"
    FOREIGN KEY ("currentRevisionId") REFERENCES "DiagnosisTeachingRuleRevision"("id") ON DELETE SET NULL ON UPDATE CASCADE;
