import { mapRecommendationPresentation, normalizeRecommendationExclusions } from './archiveRecommendationDomain.ts'

const result = normalizeRecommendationExclusions([' b ', 'a', 'b', ...Array.from({ length: 12 }, (_, i) => `x${i}`)])
if (result.length !== 10 || result[0] !== 'a' || result.includes(' b ')) throw new Error('exclusion normalization failed')
const presentation = mapRecommendationPresentation({ dailyCaseId: 'assignment-1', displayLabel: 'Case 1', difficulty: null, status: 'in_progress' })
if (presentation.dailyCaseId !== 'assignment-1' || presentation.difficulty !== null || 'caseId' in presentation) throw new Error('presentation contract failed')
console.log('archive recommendation domain tests passed')
