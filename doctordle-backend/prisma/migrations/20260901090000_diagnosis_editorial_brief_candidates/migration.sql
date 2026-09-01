-- Add first-class AI Editorial Brief candidate lifecycle.
-- Additive only: existing DiagnosisEditorialBrief rows remain unchanged.

CREATE TYPE "DiagnosisEditorialBriefCandidateStatus" AS ENUM (
  'PENDING_REVIEW',
  'ACCEPTED',
  'REJECTED',
  'NEEDS_CHANGES',
  'SUPERSEDED',
  'APPLIED'
);

CREATE TYPE "DiagnosisEditorialBriefCandidateReviewDecision" AS ENUM (
  'ACCEPT',
  'REJECT',
  'REQUEST_CHANGES'
);

CREATE TYPE "DiagnosisEditorialBriefCandidateApplicationStatus" AS ENUM (
  'NOT_REQUESTED',
  'PENDING',
  'SUCCESS',
  'CONFLICT'
);

CREATE TABLE "DiagnosisEditorialBriefCandidate" (
  "id" TEXT NOT NULL,
  "diagnosisRegistryId" TEXT NOT NULL,
  "baseBriefId" TEXT,
  "baseBriefVersion" INTEGER,
  "baseBriefMaterialHash" TEXT,
  "generationPurpose" TEXT NOT NULL,
  "generationProvider" TEXT NOT NULL,
  "generationModel" TEXT NOT NULL,
  "generatorVersion" TEXT,
  "promptVersion" TEXT,
  "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "inputContext" JSONB NOT NULL,
  "contextHash" TEXT NOT NULL,
  "sourceArtifactIds" JSONB,
  "proposedBrief" JSONB NOT NULL,
  "resolvedMimics" JSONB,
  "unresolvedMimics" JSONB,
  "validationStatus" "ValidationOutcome" NOT NULL,
  "validationSummary" JSONB NOT NULL,
  "validationBlockers" JSONB,
  "validationWarnings" JSONB,
  "validationMetadata" JSONB,
  "reviewStatus" "DiagnosisEditorialBriefCandidateStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "latestReviewDecisionId" TEXT,
  "acceptedAt" TIMESTAMP(3),
  "acceptedByUserId" TEXT,
  "supersededByCandidateId" TEXT,
  "applicationStatus" "DiagnosisEditorialBriefCandidateApplicationStatus" NOT NULL DEFAULT 'NOT_REQUESTED',
  "appliedAt" TIMESTAMP(3),
  "appliedByUserId" TEXT,
  "resultingBriefId" TEXT,
  "resultingBriefVersion" INTEGER,
  "applicationFailureReason" TEXT,
  "createdByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "DiagnosisEditorialBriefCandidate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DiagnosisEditorialBriefCandidateReviewDecisionRecord" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "decision" "DiagnosisEditorialBriefCandidateReviewDecision" NOT NULL,
  "reviewerUserId" TEXT,
  "rationale" TEXT NOT NULL,
  "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "DiagnosisEditorialBriefCandidateReviewDecisionRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DiagnosisEditorialBriefCandidateApplicationCommand" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "commandAction" TEXT NOT NULL,
  "commandIdempotencyKey" TEXT NOT NULL,
  "commandFingerprint" TEXT NOT NULL,
  "actorUserId" TEXT,
  "expectedBaseBriefId" TEXT,
  "expectedBaseBriefVersion" INTEGER,
  "expectedBaseBriefMaterialHash" TEXT,
  "status" "DiagnosisEditorialBriefCandidateApplicationStatus" NOT NULL,
  "resultBriefId" TEXT,
  "resultBriefVersion" INTEGER,
  "conflictReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),

  CONSTRAINT "DiagnosisEditorialBriefCandidateApplicationCommand_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiagnosisEditorialBriefCandidate_latestReviewDecisionId_key"
  ON "DiagnosisEditorialBriefCandidate"("latestReviewDecisionId");
CREATE UNIQUE INDEX "DiagnosisEditorialBriefCandidateApplicationCommand_commandIdempotencyKey_key"
  ON "DiagnosisEditorialBriefCandidateApplicationCommand"("commandIdempotencyKey");

CREATE INDEX "DiagnosisEditorialBriefCandidate_diagnosisRegistryId_createdAt_idx"
  ON "DiagnosisEditorialBriefCandidate"("diagnosisRegistryId", "createdAt");
CREATE INDEX "DiagnosisEditorialBriefCandidate_baseBriefId_idx"
  ON "DiagnosisEditorialBriefCandidate"("baseBriefId");
CREATE INDEX "DiagnosisEditorialBriefCandidate_reviewStatus_idx"
  ON "DiagnosisEditorialBriefCandidate"("reviewStatus");
CREATE INDEX "DiagnosisEditorialBriefCandidate_applicationStatus_idx"
  ON "DiagnosisEditorialBriefCandidate"("applicationStatus");
CREATE INDEX "DiagnosisEditorialBriefCandidate_validationStatus_idx"
  ON "DiagnosisEditorialBriefCandidate"("validationStatus");
CREATE INDEX "DiagnosisEditorialBriefCandidate_generationPurpose_idx"
  ON "DiagnosisEditorialBriefCandidate"("generationPurpose");
CREATE INDEX "DiagnosisEditorialBriefCandidate_contextHash_idx"
  ON "DiagnosisEditorialBriefCandidate"("contextHash");
CREATE INDEX "DiagnosisEditorialBriefCandidate_resultingBriefId_idx"
  ON "DiagnosisEditorialBriefCandidate"("resultingBriefId");
CREATE INDEX "DiagnosisEditorialBriefCandidate_createdByUserId_idx"
  ON "DiagnosisEditorialBriefCandidate"("createdByUserId");
CREATE INDEX "DiagnosisEditorialBriefCandidate_acceptedByUserId_idx"
  ON "DiagnosisEditorialBriefCandidate"("acceptedByUserId");
CREATE INDEX "DiagnosisEditorialBriefCandidate_appliedByUserId_idx"
  ON "DiagnosisEditorialBriefCandidate"("appliedByUserId");

CREATE INDEX "DiagnosisEditorialBriefCandidateReviewDecisionRecord_candidateId_decidedAt_idx"
  ON "DiagnosisEditorialBriefCandidateReviewDecisionRecord"("candidateId", "decidedAt");
CREATE INDEX "DiagnosisEditorialBriefCandidateReviewDecisionRecord_reviewerUserId_idx"
  ON "DiagnosisEditorialBriefCandidateReviewDecisionRecord"("reviewerUserId");
CREATE INDEX "DiagnosisEditorialBriefCandidateReviewDecisionRecord_decision_idx"
  ON "DiagnosisEditorialBriefCandidateReviewDecisionRecord"("decision");

CREATE INDEX "DiagnosisEditorialBriefCandidateApplicationCommand_candidateId_idx"
  ON "DiagnosisEditorialBriefCandidateApplicationCommand"("candidateId");
CREATE INDEX "DiagnosisEditorialBriefCandidateApplicationCommand_resultBriefId_idx"
  ON "DiagnosisEditorialBriefCandidateApplicationCommand"("resultBriefId");
CREATE INDEX "DiagnosisEditorialBriefCandidateApplicationCommand_actorUserId_idx"
  ON "DiagnosisEditorialBriefCandidateApplicationCommand"("actorUserId");
CREATE INDEX "DiagnosisEditorialBriefCandidateApplicationCommand_status_idx"
  ON "DiagnosisEditorialBriefCandidateApplicationCommand"("status");

ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_diagnosisRegistryId_fkey"
  FOREIGN KEY ("diagnosisRegistryId") REFERENCES "DiagnosisRegistry"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_baseBriefId_fkey"
  FOREIGN KEY ("baseBriefId") REFERENCES "DiagnosisEditorialBrief"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_resultingBriefId_fkey"
  FOREIGN KEY ("resultingBriefId") REFERENCES "DiagnosisEditorialBrief"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_latestReviewDecisionId_fkey"
  FOREIGN KEY ("latestReviewDecisionId") REFERENCES "DiagnosisEditorialBriefCandidateReviewDecisionRecord"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_acceptedByUserId_fkey"
  FOREIGN KEY ("acceptedByUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_appliedByUserId_fkey"
  FOREIGN KEY ("appliedByUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidate"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidate_supersededByCandidateId_fkey"
  FOREIGN KEY ("supersededByCandidateId") REFERENCES "DiagnosisEditorialBriefCandidate"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DiagnosisEditorialBriefCandidateReviewDecisionRecord"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidateReviewDecisionRecord_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "DiagnosisEditorialBriefCandidate"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidateReviewDecisionRecord"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidateReviewDecisionRecord_reviewerUserId_fkey"
  FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DiagnosisEditorialBriefCandidateApplicationCommand"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidateApplicationCommand_candidateId_fkey"
  FOREIGN KEY ("candidateId") REFERENCES "DiagnosisEditorialBriefCandidate"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiagnosisEditorialBriefCandidateApplicationCommand"
  ADD CONSTRAINT "DiagnosisEditorialBriefCandidateApplicationCommand_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
