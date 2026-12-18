import { Module } from '@nestjs/common';
import { RedisCacheModule } from '../../core/cache/redis-cache.module';
import { EventsModule } from '../../core/events/events.module';
import { PrismaService } from '../../core/db/prisma.service';
import { AppLoggerService } from '../../core/logger/app-logger.service';
import { MetricsService } from '../../core/logger/metrics.service';
import { AiModule } from '../ai/ai.module';
import { CasesModule } from '../cases/cases.module';
import { DiagnosisAutocompleteService } from '../diagnosis-registry/diagnosis-autocomplete.service';
import { DiagnosisRegistryController } from '../diagnosis-registry/diagnosis-registry.controller';
import { DiagnosisRegistryDictionaryService } from '../diagnosis-registry/diagnosis-registry-dictionary.service';
import { DiagnosisRegistryImportService } from '../diagnosis-registry/diagnosis-registry-import.service';
import { DiagnosisRegistryMatcherService } from '../diagnosis-registry/diagnosis-registry-matcher.service';
import { DiagnosisRegistrySnapshotService } from '../diagnosis-registry/diagnosis-registry-snapshot.service';
import { DiagnosticsModule } from '../diagnostics/diagnostics.module';
import { QueueModule } from '../queue/queue.module';
import { AttemptService } from './attempt.service';
import { DailyCasesModule } from './daily-cases.module';
import { EvaluationService } from './evaluation.service';
import { GameController } from './game.controller';
import { GameplayEventLogger } from './gameplay-event-logger.service';
import { GameSessionService } from './game-session.service';
import { RateLimitGuard } from './guards/rate-limit.guard';
import { LeaderboardService } from './leaderboard.service';
import { ParticipationPolicyService } from './participation-policy.service';
import { RankService } from './rank.service';
import { RewardOrchestrator } from './reward-orchestrator.service';
import { SessionCompletedHandler } from './reward-requested.handler';
import { ScoringService } from './scoring.service';
import { SessionService } from './session.service';
import { StreakService } from './streak.service';
import { UserProgressService } from './user-progress.service';
import { UserProgressController } from './user-progress.controller';
import { XpService } from './xp.service';
import { ArchiveRecommendationService } from './archive-recommendation.service';
import { AdaptiveDifficultyService } from './adaptive-difficulty.service';
import { SpecialtyPerformanceProfileService } from './specialty-performance-profile.service';
import { SpecialtyCandidateRankingService } from './specialty-candidate-ranking.service';

@Module({
  imports: [
    AiModule,
    CasesModule,
    DailyCasesModule,
    DiagnosticsModule,
    QueueModule,
    EventsModule,
    RedisCacheModule,
  ],
  controllers: [GameController, UserProgressController, DiagnosisRegistryController],
  providers: [
    GameSessionService,
    SessionService,
    DiagnosisRegistryMatcherService,
    DiagnosisAutocompleteService,
    DiagnosisRegistryImportService,
    DiagnosisRegistryDictionaryService,
    DiagnosisRegistrySnapshotService,
    AttemptService,
    ScoringService,
    EvaluationService,
    RewardOrchestrator,
    SessionCompletedHandler,
    GameplayEventLogger,
    StreakService,
    LeaderboardService,
    ParticipationPolicyService,
    XpService,
    RankService,
    UserProgressService,
    RateLimitGuard,
    PrismaService,
    AppLoggerService,
    MetricsService,
    ArchiveRecommendationService,
    AdaptiveDifficultyService,
    SpecialtyPerformanceProfileService,
    SpecialtyCandidateRankingService,
  ],
  exports: [
    DailyCasesModule,
    UserProgressService,
    StreakService,
    LeaderboardService,
    ParticipationPolicyService,
    XpService,
    RankService,
  ],
})
export class GameplayModule {}
