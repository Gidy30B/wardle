-- Add reviewer identity-resolution decisions for Editorial Brief candidate mimic proposals.
-- This is intentionally additive: it does not alter or backfill existing candidate material.

CREATE TYPE "DiagnosisEditorialBriefCandidateMimicResolutionDecision" AS ENUM ('MANUALLY_RESOLVED');

CREATE TABLE "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "proposedMimicIndex" INTEGER NOT NULL,
    "originalProposedDiagnosis" TEXT NOT NULL,
    "selectedDiagnosisRegistryId" TEXT NOT NULL,
    "decision" "DiagnosisEditorialBriefCandidateMimicResolutionDecision" NOT NULL DEFAULT 'MANUALLY_RESOLVED',
    "reviewerUserId" TEXT,
    "rationale" TEXT,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EBMimicResolution_candidate_proposal_key"
    ON "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"("candidateId", "proposedMimicIndex");

CREATE INDEX "EBMimicResolution_candidate_idx"
    ON "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"("candidateId");

CREATE INDEX "EBMimicResolution_selected_registry_idx"
    ON "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"("selectedDiagnosisRegistryId");

CREATE INDEX "EBMimicResolution_reviewer_idx"
    ON "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"("reviewerUserId");

CREATE INDEX "EBMimicResolution_decision_idx"
    ON "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"("decision");

ALTER TABLE "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"
    ADD CONSTRAINT "EBMimicResolution_candidate_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "DiagnosisEditorialBriefCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"
    ADD CONSTRAINT "EBMimicResolution_selected_registry_fkey"
    FOREIGN KEY ("selectedDiagnosisRegistryId") REFERENCES "DiagnosisRegistry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DiagnosisEditorialBriefCandidateMimicResolutionDecisionRecord"
    ADD CONSTRAINT "EBMimicResolution_reviewer_fkey"
    FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
