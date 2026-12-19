export type PlayPresentationState =
  | 'daily-completed' | 'no-daily' | 'archive-resume' | 'archive-completed'
  | 'temporary-unavailability' | 'network-failure' | 'exhausted' | 'daily-available'

export type PlayPresentationInput = {
  isFinalFeedback: boolean
  archiveActive: boolean
  hasContinuation: boolean
  recommendationError?: boolean
  temporarilyUnavailable?: boolean
  exhausted?: boolean
  noDailyScheduled?: boolean
}

export function resolvePlayPresentation(input: PlayPresentationInput): PlayPresentationState {
  if (input.isFinalFeedback) return input.archiveActive ? 'archive-completed' : 'daily-completed'
  if (input.recommendationError) return 'network-failure'
  if (input.temporarilyUnavailable) return 'temporary-unavailability'
  if (input.exhausted) return 'exhausted'
  if (input.noDailyScheduled) return 'no-daily'
  if (input.archiveActive && input.hasContinuation) return 'archive-resume'
  return 'daily-available'
}
