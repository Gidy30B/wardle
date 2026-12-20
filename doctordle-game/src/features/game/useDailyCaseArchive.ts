import { useUser } from '@clerk/clerk-react'
import { infiniteQueryOptions, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useApi } from '../../lib/api'
import {
  getDailyCaseArchiveApi,
  getDailyCaseArchiveMonthsApi,
} from './game.api'
import { collectArchiveItems, getArchiveNavigationMonthKeys } from './archiveDomain'

const ARCHIVE_STATUS = 'all' as const
const MONTH_PAGE_SIZE = 100

export function useDailyCaseArchive(archiveVisible = false) {
  const client = useQueryClient()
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

  const entitlement = metadataQuery.data?.entitlement ?? 'unknown'
  // The calendar retains its fast, month-keyed cache. Discovery has a separate
  // account-scoped snapshot whose key never depends on the selected month.
  const globalKey = ['game', 'archive', 'all-months', ARCHIVE_STATUS, entitlement, userScope] as const
  const needsGlobal = archiveVisible || import.meta.env.VITE_GLOBAL_ARCHIVE_RECOMMENDATION === 'false'
  const globalQuery = useQuery({
    queryKey: globalKey,
    enabled: needsGlobal && Boolean(user && metadataQuery.data),
    queryFn: ({ signal }) => collectArchiveItems(async cursor => {
      signal.throwIfAborted()
      return getDailyCaseArchiveApi(request, { status: ARCHIVE_STATUS, limit: MONTH_PAGE_SIZE, cursor })
    }),
    staleTime: 60_000,
    retry: 1,
  })
  const monthOptions = useMemo(() => (key: string | null) => {
    const [year, month] = key ? key.split('-').map(Number) : [0, 0]
    return infiniteQueryOptions({
      queryKey: ['game', 'archive', year, month, ARCHIVE_STATUS, entitlement, userScope],
      queryFn: ({ pageParam }) => getDailyCaseArchiveApi(request, {
        status: ARCHIVE_STATUS,
        limit: MONTH_PAGE_SIZE,
        cursor: pageParam,
        year,
        month,
      }),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    })
  }, [entitlement, request, userScope])
  const monthQuery = useInfiniteQuery({
    ...monthOptions(selectedMonthKey),
    enabled: Boolean(selectedMonthKey && metadataQuery.data),
  })

  // Warm only adjacent months while browsing. Keep the normal refetch policy
  // on selection so newly played cases are revalidated in the background.
  useEffect(() => {
    if (!archiveVisible || !selectedMonthKey || !monthQuery.isSuccess) return
    const index = availableMonths.indexOf(selectedMonthKey)
    if (index < 0) return
    for (const key of [availableMonths[index - 1], availableMonths[index + 1]]) {
      if (!key) continue
      const options = monthOptions(key)
      if (!client.getQueryState(options.queryKey)) {
        void client.prefetchInfiniteQuery({ ...options, retry: false })
      }
    }
  }, [archiveVisible, availableMonths, client, monthOptions, monthQuery.isSuccess, selectedMonthKey])

  useEffect(() => {
    if (monthQuery.hasNextPage && !monthQuery.isFetching && !monthQuery.isError) {
      void monthQuery.fetchNextPage()
    }
  }, [monthQuery.fetchNextPage, monthQuery.hasNextPage, monthQuery.isFetching, monthQuery.isError])

  const items = useMemo(() => {
    const byId = new Map(
      (monthQuery.data?.pages ?? [])
        .flatMap((page) => page.items)
        .map((item) => [item.dailyCaseId, item]),
    )
    return Array.from(byId.values())
  }, [monthQuery.data])

  const refetch = async () => {
    void client.invalidateQueries({ queryKey: globalKey, exact: true })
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
    globalItems: globalQuery.data ?? [],
    globalPending: globalQuery.isPending && !metadataQuery.isError,
    globalError: globalQuery.isError || (metadataQuery.isError && !globalQuery.data),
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
