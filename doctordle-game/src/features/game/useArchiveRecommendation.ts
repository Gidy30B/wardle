import { useUser } from '@clerk/clerk-react'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useApi } from '../../lib/api'
import { getArchiveRecommendationApi } from './game.api'

export function useArchiveRecommendation(exclusions: string[] = []) {
  const { request } = useApi()
  const { user, isLoaded } = useUser()
  const normalized = useMemo(
    () => [...new Set(exclusions.filter(Boolean))].sort().slice(0, 10),
    [exclusions.join('|')],
  )
  const query = useQuery({
    queryKey: ['game', 'archive', 'recommendation', user?.id ?? 'anonymous', 'archive-v1', normalized],
    queryFn: () => getArchiveRecommendationApi(request, normalized),
    enabled: isLoaded && Boolean(user) && import.meta.env.VITE_GLOBAL_ARCHIVE_RECOMMENDATION !== 'false',
    staleTime: 30_000,
  })
  return {
    ...query,
    recommendation: query.data?.state === 'available' ? query.data.recommendation : null,
    exhausted: query.data?.state === 'exhausted',
    temporarilyUnavailable: query.data?.state === 'temporarily_unavailable',
    enabled: import.meta.env.VITE_GLOBAL_ARCHIVE_RECOMMENDATION !== 'false',
  }
}
