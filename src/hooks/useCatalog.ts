import { useCallback, useEffect, useState } from 'react'
import {
  fetchCatalog,
  fetchCategories,
  invalidateCatalog,
  type CatalogParams,
  type CatalogResult,
} from '../lib/catalog'
import type { CategoryView } from '../types/maxx'

type CatalogState = {
  data: CatalogResult | null
  loading: boolean
  error: unknown
}

/**
 * Reads the catalog through the shared cache. The params are flattened into a
 * string key so an inline object literal from a page does not refetch on every
 * render.
 */
export function useCatalog(params: CatalogParams = {}): CatalogState & { reload: () => void } {
  const key = `${params.q?.trim() ?? ''}|${params.categoryId ?? ''}|${params.order ?? ''}`
  const [state, setState] = useState<CatalogState>({ data: null, loading: true, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState((current) => ({ data: current.data, loading: true, error: null }))
    fetchCatalog(params)
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState((current) => ({ data: current.data, loading: false, error }))
      })
    return () => {
      cancelled = true
    }
    // `key` captures every filter the request depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const reload = useCallback(() => {
    invalidateCatalog()
    setAttempt((value) => value + 1)
  }, [])

  return { ...state, reload }
}

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** Category list for the header and homepage panel. */
export function useCategories(): { categories: CategoryView[]; error: unknown; reload: () => void } {
  const [categories, setCategories] = useState<CategoryView[]>([])
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchCategories()
      .then((value) => {
        if (!cancelled) {
          setCategories(value)
          setError(null)
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    invalidateCatalog()
    setAttempt((value) => value + 1)
  }, [])

  // `reload` is returned so the caller can retry after a failed category load.
  return { categories, error, reload }
}
