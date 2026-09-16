CREATE TYPE "DiagnosisTeachingRuleRevisionReviewDecisionType" AS ENUM (
    'APPROVE',
    'REJECT',
    'REQUEST_CHANGES'
);

CREATE TABLE "DiagnosisTeachingRuleRevisionReviewDecision" (
    "id" TEXT NOT NULL,
    "teachingRuleId" TEXT NOT NULL,
    "teachingRuleRevisionId" TEXT NOT NULL,
    "revisionNumber" INTEGER NOT NULL,
    "materialHashAtDecision" TEXT NOT NULL,
    "decision" "DiagnosisTeachingRuleRevisionReviewDecisionType" NOT NULL,
    "actorUserId" TEXT,
    "rationale" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiagnosisTeachingRuleRevisionReviewDecision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiagnosisTeachingRuleRevisionReviewDecision_idempotencyKey_key"
    ON "DiagnosisTeachingRuleRevisionReviewDecision"("idempotencyKey");

CREATE INDEX "DiagnosisTeachingRuleRevisionReviewDecision_teachingRuleId_idx"
    ON "DiagnosisTeachingRuleRevisionReviewDecision"("teachingRuleId");

CREATE INDEX "DiagnosisTeachingRuleRevisionReviewDecision_revisionId_idx"
    ON "DiagnosisTeachingRuleRevisionReviewDecision"("teachingRuleRevisionId");

CREATE INDEX "DiagnosisTeachingRuleRevisionReviewDecision_actorUserId_idx"
    ON "DiagnosisTeachingRuleRevisionReviewDecision"("actorUserId");

CREATE INDEX "DiagnosisTeachingRuleRevisionReviewDecision_decision_idx"
    ON "DiagnosisTeachingRuleRevisionReviewDecision"("decision");

CREATE INDEX "DiagnosisTeachingRuleRevisionReviewDecision_occurredAt_idx"
    ON "DiagnosisTeachingRuleRevisionReviewDecision"("occurredAt");

ALTER TABLE "DiagnosisTeachingRuleRevisionReviewDecision"
    ADD CONSTRAINT "DiagnosisTeachingRuleRevisionReviewDecision_rule_fkey"
    FOREIGN KEY ("teachingRuleId") REFERENCES "DiagnosisTeachingRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiagnosisTeachingRuleRevisionReviewDecision"
    ADD CONSTRAINT "DiagnosisTeachingRuleRevisionReviewDecision_revision_fkey"
    FOREIGN KEY ("teachingRuleRevisionId") REFERENCES "DiagnosisTeachingRuleRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DiagnosisTeachingRuleRevisionReviewDecision"
    ADD CONSTRAINT "DiagnosisTeachingRuleRevisionReviewDecision_actor_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
