import { Module } from '@nestjs/common';
import {
  EditorialGuard,
  SeniorEditorialGuard,
} from '../../auth/editorial.guard';
import { DatabaseModule } from '../../core/db/database.module';
import { AdminGuard } from '../admin/admin.guard';
import { ReasoningDraftValidationService } from '../admin/reasoning-draft-validation.service';
import { DiagnosisGraphModule } from '../diagnosis-graph/diagnosis-graph.module';
import { EditorialIntentProjectionService } from '../editorial/editorial-intent-projection.service';
import { GenerationContextBuilder } from '../editorial/generation-context-builder.service';
import { WorkspaceProjectionService } from '../editorial/workspace-projection.service';
import { AdminEducationController } from './admin-education.controller';
import { ReasoningPathService } from '../admin/reasoning-path.service';
import { DiagnosisEducationService } from './diagnosis-education.service';
import { EducationArtifactValidationService } from './education-artifact-validation.service';
import { EducationCoverageValidationService } from './education-coverage-validation.service';
import { EducationDraftQualityValidator } from './education-draft-quality-validator.service';
import { EducationEditorialPatternsService } from './education-editorial-patterns.service';
import { EducationController } from './education.controller';
import { EducationKnowledgeRulesService } from './education-knowledge-rules.service';
import { EducationRevisionQualityAnalyzer } from './education-revision-quality-analyzer.service';
import { EditorialLearningEngineService } from './editorial-learning-engine.service';
import { EducationSchemaContractService } from './education-schema-contract.service';
import { EducationSectionCoverageService } from './education-section-coverage.service';
import { EducationSectionGenerationService } from './education-section-generation.service';
import { EducationSectionQualityClassifier } from './education-section-quality-classifier.service';
import { EducationSectionRegenerationService } from './education-section-regeneration.service';
import { EducationTeachingRulesService } from './education-teaching-rules.service';
import { DiagnosisCurriculumProviderService } from './diagnosis-curriculum-provider.service';
import { DiagnosisTeachingRuleSeedService } from './diagnosis-teaching-rule-seed.service';
import { DiagnosisEditorialBriefService } from './diagnosis-editorial-brief.service';
import { DiagnosisEditorialBriefCandidateService } from './diagnosis-editorial-brief-candidate.service';
import { DiagnosisEditorialBriefGenerationService } from './diagnosis-editorial-brief-generation.service';
import { EditorialBriefDraftQualityValidator } from './editorial-brief-draft-quality-validator.service';
import { DiagnosisEducationCandidateService } from './diagnosis-education-candidate.service';
import { DiagnosisEducationGovernanceService } from './diagnosis-education-governance.service';
import { EducationBlueprintService } from './education-blueprint.service';
import { EducationGenerationContractService } from './education-generation-contract.service';
import { DiagnosisRegistryLifecyclePolicyService } from '../diagnosis-registry/diagnosis-registry-lifecycle-policy.service';

@Module({
  imports: [DatabaseModule, DiagnosisGraphModule],
  controllers: [EducationController, AdminEducationController],
  providers: [
    DiagnosisEducationService,
    DiagnosisEducationCandidateService,
    DiagnosisEducationGovernanceService,
    EducationBlueprintService,
    EducationGenerationContractService,
    EditorialIntentProjectionService,
    GenerationContextBuilder,
    WorkspaceProjectionService,
    EducationKnowledgeRulesService,
    EducationTeachingRulesService,
    DiagnosisCurriculumProviderService,
    DiagnosisTeachingRuleSeedService,
    DiagnosisEditorialBriefService,
    DiagnosisEditorialBriefCandidateService,
    DiagnosisEditorialBriefGenerationService,
    EditorialBriefDraftQualityValidator,
    DiagnosisRegistryLifecyclePolicyService,
    EducationArtifactValidationService,
    EducationCoverageValidationService,
    EducationDraftQualityValidator,
    EducationSchemaContractService,
    EducationSectionCoverageService,
    EducationSectionGenerationService,
    EducationEditorialPatternsService,
    EducationRevisionQualityAnalyzer,
    EditorialLearningEngineService,
    EducationSectionQualityClassifier,
    EducationSectionRegenerationService,
    ReasoningDraftValidationService,
    ReasoningPathService,
    AdminGuard,
    EditorialGuard,
    SeniorEditorialGuard,
  ],
  exports: [
    DiagnosisEducationService,
    DiagnosisEducationCandidateService,
    DiagnosisEducationGovernanceService,
    EducationBlueprintService,
    EducationGenerationContractService,
    EducationKnowledgeRulesService,
    EducationTeachingRulesService,
    DiagnosisCurriculumProviderService,
    DiagnosisEditorialBriefService,
    DiagnosisEditorialBriefCandidateService,
    DiagnosisEditorialBriefGenerationService,
    EditorialBriefDraftQualityValidator,
  ],
})
export class EducationModule {}
