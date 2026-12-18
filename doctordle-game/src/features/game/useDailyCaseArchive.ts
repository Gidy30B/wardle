import { useUser } from '@clerk/clerk-react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useApi } from '../../lib/api'
import {
  getDailyCaseArchiveApi,
  getDailyCaseArchiveMonthsApi,
} from './game.api'
import { getArchiveNavigationMonthKeys } from './archiveDomain'

const ARCHIVE_STATUS = 'all' as const
const MONTH_PAGE_SIZE = 100

export function useDailyCaseArchive() {
  const { request } = useApi()
  const { user } = useUser()
  const userScope = user?.id ?? 'anonymous'
  const metadataQuery = useQuery({
    queryKey: ['game', 'archive', 'months', ARCHIVE_STATUS, userScope],
    queryFn: () => getDailyCaseArchiveMonthsApi(request, { status: ARCHIVE_STATUS }),
  })
  const availableMonths = useMemo(
    () =>
      getArchiveNavigationMonthKeys(
        metadataQuery.data?.oldestDate ?? null,
        metadataQuery.data?.newestDate ?? null,
        metadataQuery.data?.availableMonths ?? [],
      ),
    [metadataQuery.data],
  )
  const latestMonthKey = availableMonths.at(-1) ?? null
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null)

  useEffect(() => {
    if (!latestMonthKey) {
      setSelectedMonthKey(null)
      return
    }

    if (!selectedMonthKey || !availableMonths.includes(selectedMonthKey)) {
      setSelectedMonthKey(latestMonthKey)
    }
  }, [availableMonths, latestMonthKey, selectedMonthKey])

  const [year, month] = selectedMonthKey
    ? selectedMonthKey.split('-').map(Number)
    : [null, null]
  const entitlement = metadataQuery.data?.entitlement ?? 'unknown'
  const monthQuery = useInfiniteQuery({
    queryKey: [
      'game',
      'archive',
      year,
      month,
      ARCHIVE_STATUS,
      entitlement,
      userScope,
    ],
    queryFn: ({ pageParam }) =>
      getDailyCaseArchiveApi(request, {
        status: ARCHIVE_STATUS,
        limit: MONTH_PAGE_SIZE,
        cursor: pageParam,
        year: year as number,
        month: month as number,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(year && month && metadataQuery.data),
  })

  useEffect(() => {
    if (monthQuery.hasNextPage && !monthQuery.isFetchingNextPage) {
      void monthQuery.fetchNextPage()
    }
  }, [monthQuery.fetchNextPage, monthQuery.hasNextPage, monthQuery.isFetchingNextPage])

  const items = useMemo(() => {
    const byId = new Map(
      (monthQuery.data?.pages ?? [])
        .flatMap((page) => page.items)
        .map((item) => [item.dailyCaseId, item]),
    )
    return Array.from(byId.values())
  }, [monthQuery.data])

  const refetch = async () => {
    const metadataResult = await metadataQuery.refetch()
    const monthResult = await monthQuery.refetch()
    return {
      data: {
        metadata: metadataResult.data ?? null,
        items: monthResult.data?.pages.flatMap((page) => page.items) ?? items,
      },
    }
  }

  return {
    archive: monthQuery.data?.pages.at(-1) ?? null,
    metadata: metadataQuery.data ?? null,
    availableMonths,
    selectedMonthKey,
    selectMonth: setSelectedMonthKey,
    items,
    loading:
      metadataQuery.isPending ||
      (Boolean(selectedMonthKey) &&
        (monthQuery.isPending || monthQuery.isFetchingNextPage)),
    metadataLoading: metadataQuery.isPending,
    monthLoading: monthQuery.isPending || monthQuery.isFetchingNextPage,
    error:
      metadataQuery.error instanceof Error
        ? metadataQuery.error.message
        : monthQuery.error instanceof Error
          ? monthQuery.error.message
          : null,
    refetch,
  }
}
