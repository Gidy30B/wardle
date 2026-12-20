import { useUser } from '@clerk/clerk-react'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useApi } from '../../lib/api'
import { getArchiveRecommendationApi } from './game.api'
import { normalizeRecommendationExclusions } from './archiveRecommendationDomain'

export function useArchiveRecommendation(exclusions: string[] = [], intent?: 'fresh-challenge') {
  const { request } = useApi()
  const { user, isLoaded } = useUser()
  const normalized = useMemo(
    () => normalizeRecommendationExclusions(exclusions),
    [exclusions.join('|')],
  )
  const query = useQuery({
    queryKey: ['game', 'archive', 'recommendation', user?.id ?? 'anonymous', 'archive-v1', intent ?? 'default', normalized],
    queryFn: () => getArchiveRecommendationApi(request, normalized, intent),
    enabled: isLoaded && Boolean(user) && import.meta.env.VITE_GLOBAL_ARCHIVE_RECOMMENDATION !== 'false',
    staleTime: 30_000,
  })
  return {
    ...query,
    recommendation: query.data?.state === 'available' ? query.data.recommendation : null,
    practiceAvailability: query.data?.practiceAvailability,
    exhausted: query.data?.state === 'exhausted',
    temporarilyUnavailable: query.data?.state === 'temporarily_unavailable',
    enabled: import.meta.env.VITE_GLOBAL_ARCHIVE_RECOMMENDATION !== 'false',
  }
}
