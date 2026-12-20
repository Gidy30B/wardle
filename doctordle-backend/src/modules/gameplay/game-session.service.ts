import { Injectable } from '@nestjs/common';
import { PublishTrack } from '@prisma/client';
import {
  DiagnosisAutocompleteService,
  type DiagnosisAutocompleteSuggestion,
} from '../diagnosis-registry/diagnosis-autocomplete.service';
import { DailyCasesService } from './daily-cases.service';
import { SessionService } from './session.service';
import { ArchiveRecommendationService } from './archive-recommendation.service';

@Injectable()
export class GameSessionService {
  constructor(
    private readonly sessionService: SessionService,
    private readonly dailyCasesService: DailyCasesService,
    private readonly diagnosisAutocompleteService: DiagnosisAutocompleteService,
    private readonly archiveRecommendationService: ArchiveRecommendationService,
  ) {}

  async startGame(input: {
    userId: string;
    dailyCaseId?: string;
    devReplay?: boolean;
    track?: PublishTrack;
    sequenceIndex?: number;
  }) {
    return this.sessionService.startGame(input);
  }

  async getTodayCasesForUser(input: { userId: string; date?: string }) {
    return this.dailyCasesService.getTodayCasesForUser(
      input.userId,
      input.date,
    );
  }

  async getArchiveForUser(input: {
    userId: string;
    limit?: number;
    cursor?: string;
    status?: 'all' | 'unplayed' | 'in_progress' | 'completed';
    year?: number;
    month?: number;
  }) {
    return this.dailyCasesService.listArchiveForUser(input);
  }

  async getArchiveMonthsForUser(input: {
    userId: string;
    status?: 'all' | 'unplayed' | 'in_progress' | 'completed';
  }) {
    return this.dailyCasesService.listArchiveMonthsForUser(input);
  }

  getArchiveRecommendation(input: { userId: string; exclusions?: string[]; intent?: 'fresh-challenge' }) {
    return this.archiveRecommendationService.recommend(input);
  }

  async getCompletedLearningLibrary(input: { userId: string; limit?: number }) {
    return this.sessionService.getCompletedLearningLibrary(input);
  }

  async submitGuess(input: {
    sessionId: string;
    userId: string;
    diagnosisRegistryId: string;
    guess?: string;
  }) {
    return this.sessionService.submitGuess(input);
  }

  async autocompleteDiagnoses(input: {
    query: string;
    limit?: number;
  }): Promise<DiagnosisAutocompleteSuggestion[]> {
    return this.diagnosisAutocompleteService.search(input);
  }

  async requestHint(input: { userId: string; sessionId: string }) {
    return this.sessionService.requestHint(input);
  }

  async getSessionState(sessionId: string) {
    return this.sessionService.getSessionState(sessionId);
  }

  async getCaseBySession(sessionId: string) {
    return this.sessionService.getCaseBySession(sessionId);
  }
}
