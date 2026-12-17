export function normalizeRecommendationExclusions(values: string[], limit = 10): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort().slice(0, limit)
}

export function mapRecommendationPresentation(input: {
  dailyCaseId: string
  displayLabel: string
  difficulty: string | null
  status: 'unplayed' | 'in_progress'
}) {
  return {
    dailyCaseId: input.dailyCaseId,
    displayLabel: input.displayLabel,
    difficulty: input.difficulty,
    status: input.status,
  }
}
