import { useCallback, useEffect, useRef } from 'react'

const DEFAULT_GUARD_WINDOW_MS = 500

type ArchiveLaunchGuard = {
  tryAcquire: (dailyCaseId: string) => boolean
  release: (dailyCaseId: string) => void
}

export function useArchiveLaunchGuard(
  windowMs = DEFAULT_GUARD_WINDOW_MS,
): ArchiveLaunchGuard {
  const timersRef = useRef(new Map<string, number>())

  const release = useCallback((dailyCaseId: string) => {
    const timer = timersRef.current.get(dailyCaseId)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(dailyCaseId)
    }
  }, [])

  const tryAcquire = useCallback((dailyCaseId: string) => {
    if (timersRef.current.has(dailyCaseId)) {
      return false
    }

    const timer = window.setTimeout(() => {
      timersRef.current.delete(dailyCaseId)
    }, windowMs)
    timersRef.current.set(dailyCaseId, timer)
    return true
  }, [windowMs])

  useEffect(() => () => {
    for (const timer of timersRef.current.values()) {
      window.clearTimeout(timer)
    }
    timersRef.current.clear()
  }, [])

  return { tryAcquire, release }
}
