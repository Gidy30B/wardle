import { Module } from '@nestjs/common';
import {
  EditorialGuard,
  SeniorEditorialGuard,
} from '../../auth/editorial.guard';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { CaseGeneratorModule } from '../case-generator/case-generator.module';
import { CasesModule } from '../cases/cases.module';
import { DatabaseModule } from '../../core/db/database.module';
import { CaseValidationModule } from '../case-validation/case-validation.module';
import { DiagnosisRegistryEditorialService } from '../diagnosis-registry/diagnosis-registry-editorial.service.js';
import { DiagnosisRegistryLinkService } from '../diagnosis-registry/diagnosis-registry-link.service.js';
import { EditorialObservabilityModule } from '../editorial/editorial-observability.module.js';
import { DiagnosisGraphModule } from '../diagnosis-graph/diagnosis-graph.module.js';
import { CaseReviewService } from './case-review.service';
import { EditorialAuthorityAssignmentRepository } from './editorial-authority-assignment.repository';
import { app006AuthorityTypeRegistryProvider } from './app006-authority-registry';
import { app008aAuthorityTypeRegistryProvider } from './app008a-authority-registry';
import { CasePublicationGovernanceService } from './case-publication-governance.service';
import { CaseInventoryHealthService } from './case-inventory-health.service';
import { CaseQualityProjectionService } from './case-quality-projection.service';
import { ClueProgressionAnalysisService } from './clue-progression-analysis.service';
import { DiagnosisWorkspaceQualityService } from './diagnosis-workspace-quality.service';
import { DiagnosisEditorialWorkspaceService } from './diagnosis-editorial-workspace.service';
import { DiagnosisEditorialOnboardingService } from './diagnosis-editorial-onboarding.service';
import { TeachingUnitCoverageService } from './teaching-unit-coverage.service';
import { TeachingRulesAdminService } from './teaching-rules-admin.service';
import { DiagnosisTeachingRuleGenerationService } from './diagnosis-teaching-rule-generation.service';
import { TeachingRuleDraftQualityValidator } from './teaching-rule-draft-quality-validator.service';
import { TargetedCaseGenerationService } from './targeted-case-generation.service';
import { EditorialReviewInboxService } from './editorial-review-inbox.service';
import { EditorialCoverageDashboardService } from './editorial-coverage-dashboard.service';
import { CurriculumPlanningService } from './curriculum-planning.service';
import { DiagnosisTeachingRelationshipService } from './diagnosis-teaching-relationship.service';
import { EvidenceGraphService } from './evidence-graph.service';
import { EvidenceCoverageService } from './evidence-coverage.service';
import { EditorialTriageProjectionService } from './editorial-triage-projection.service';
import { ReasoningDraftValidationService } from './reasoning-draft-validation.service';
import { ReasoningPathService } from './reasoning-path.service';
import { EducationRevisionQualityAnalyzer } from '../education/education-revision-quality-analyzer.service';
import { EducationDraftQualityValidator } from '../education/education-draft-quality-validator.service';
import { EducationKnowledgeRulesService } from '../education/education-knowledge-rules.service';
import { EducationTeachingRulesService } from '../education/education-teaching-rules.service';
import { DiagnosisCurriculumProviderService } from '../education/diagnosis-curriculum-provider.service';
import { EducationSectionQualityClassifier } from '../education/education-section-quality-classifier.service';
import { EducationEditorialPatternsService } from '../education/education-editorial-patterns.service';
import { EducationSchemaContractService } from '../education/education-schema-contract.service';
import { DiagnosisTeachingRuleSeedService } from '../education/diagnosis-teaching-rule-seed.service';
import { DiagnosisEditorialBriefService } from '../education/diagnosis-editorial-brief.service';
import { DiagnosisEditorialBriefCandidateService } from '../education/diagnosis-editorial-brief-candidate.service';
import { DiagnosisEditorialBriefGenerationService } from '../education/diagnosis-editorial-brief-generation.service';
import { EditorialBriefDraftQualityValidator } from '../education/editorial-brief-draft-quality-validator.service';
import { AliasValidationService } from '../diagnosis-registry/alias-validation.service';
import { DiagnosisRegistryCandidateService } from '../diagnosis-registry/diagnosis-registry-candidate.service';
import { DiagnosisRegistryLifecyclePolicyService } from '../diagnosis-registry/diagnosis-registry-lifecycle-policy.service';
import { DiagnosisRegistryLifecycleTelemetryService } from '../diagnosis-registry/diagnosis-registry-lifecycle-telemetry.service';
import { DiagnosisRegistryAiMetadataSuggestionService } from '../diagnosis-registry/diagnosis-registry-ai-metadata-suggestion.service';
import { DiagnosisRegistryMetadataSuggestionService } from '../diagnosis-registry/diagnosis-registry-metadata-suggestion.service';
import { DiagnosisRegistryMergeAnalysisService } from '../diagnosis-registry/diagnosis-registry-merge-analysis.service';
import { DiagnosisRegistryMergeExecutionService } from '../diagnosis-registry/diagnosis-registry-merge-execution.service';

@Module({
  imports: [
    CaseGeneratorModule,
    CasesModule,
    DatabaseModule,
    CaseValidationModule,
    EditorialObservabilityModule,
    DiagnosisGraphModule,
  ],
  controllers: [AdminController],
  providers: [
    AdminGuard,
    EditorialGuard,
    SeniorEditorialGuard,
    app006AuthorityTypeRegistryProvider,
    app008aAuthorityTypeRegistryProvider,
    CaseReviewService,
    CasePublicationGovernanceService,
    EditorialAuthorityAssignmentRepository,
    CaseInventoryHealthService,
    CaseQualityProjectionService,
    ClueProgressionAnalysisService,
    DiagnosisWorkspaceQualityService,
    DiagnosisEditorialWorkspaceService,
    DiagnosisEditorialOnboardingService,
    TeachingUnitCoverageService,
    TeachingRulesAdminService,
    DiagnosisTeachingRuleGenerationService,
    TeachingRuleDraftQualityValidator,
    EditorialReviewInboxService,
    EditorialCoverageDashboardService,
    EditorialTriageProjectionService,
    CurriculumPlanningService,
    DiagnosisTeachingRelationshipService,
    EvidenceGraphService,
    EvidenceCoverageService,
    ReasoningDraftValidationService,
    ReasoningPathService,
    TargetedCaseGenerationService,
    EducationRevisionQualityAnalyzer,
    EducationDraftQualityValidator,
    EducationKnowledgeRulesService,
    EducationTeachingRulesService,
    DiagnosisCurriculumProviderService,
    DiagnosisTeachingRuleSeedService,
    DiagnosisEditorialBriefService,
    DiagnosisEditorialBriefCandidateService,
    DiagnosisEditorialBriefGenerationService,
    EditorialBriefDraftQualityValidator,
    EducationSectionQualityClassifier,
    EducationEditorialPatternsService,
    EducationSchemaContractService,
    DiagnosisRegistryLinkService,
    DiagnosisRegistryEditorialService,
    DiagnosisRegistryCandidateService,
    DiagnosisRegistryLifecyclePolicyService,
    DiagnosisRegistryLifecycleTelemetryService,
    DiagnosisRegistryAiMetadataSuggestionService,
    DiagnosisRegistryMetadataSuggestionService,
    DiagnosisRegistryMergeAnalysisService,
    DiagnosisRegistryMergeExecutionService,
    AliasValidationService,
  ],
})
export class AdminModule {}
