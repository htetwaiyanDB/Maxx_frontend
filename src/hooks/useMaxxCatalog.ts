import { useEffect, useState } from 'react'
import { getMaxxCatalog, getMaxxCatalogOptions, type MaxxCatalogOptions, type MaxxCatalogQuery, type MaxxCatalogProduct } from '../lib/maxx-api'

let optionsCache: MaxxCatalogOptions | null = null
let optionsRequest: Promise<MaxxCatalogOptions> | null = null
const CATALOG_CACHE_MS = 5 * 60_000
const CATALOG_CACHE_LIMIT = 30
type CatalogResult = Awaited<ReturnType<typeof getMaxxCatalog>>
type CatalogState = { key: string; products: MaxxCatalogProduct[]; count: number; loading: boolean; error: unknown }
const catalogCache = new Map<string, { at: number; result: CatalogResult }>()
const catalogRequests = new Map<string, Promise<CatalogResult>>()

function cachedCatalog(key: string): CatalogResult | null {
  const hit = catalogCache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CATALOG_CACHE_MS) {
    catalogCache.delete(key)
    return null
  }
  return hit.result
}

function catalogState(key: string, result: CatalogResult): CatalogState {
  return { key, products: result.products, count: result.count, loading: false, error: null }
}

export function useMaxxCatalogOptions() {
  const [data, setData] = useState<MaxxCatalogOptions | null>(optionsCache)
  const [loading, setLoading] = useState(!optionsCache)
  const [error, setError] = useState<unknown>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true)
    if (!optionsRequest) optionsRequest = getMaxxCatalogOptions().catch((reason: unknown) => { optionsRequest = null; throw reason })
    optionsRequest.then((result) => {
      optionsCache = result
      if (active) { setData(result); setError(null); setLoading(false) }
    }).catch((reason: unknown) => { if (active) { setError(reason); setLoading(false) } })
    return () => { active = false }
  }, [attempt])
  return { data, loading, error, retry: () => { optionsRequest = null; setAttempt((value) => value + 1) } }
}

export function useMaxxCatalog(query: MaxxCatalogQuery) {
  const key = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString()
  const [state, setState] = useState<CatalogState>(() => {
    const hit = cachedCatalog(key)
    return hit ? catalogState(key, hit) : { key, products: [], count: 0, loading: true, error: null }
  })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    const hit = cachedCatalog(key)
    if (hit) {
      setState(catalogState(key, hit))
      return () => { active = false }
    }
    setState({ key, products: [], count: 0, loading: true, error: null })
    let request = catalogRequests.get(key)
    if (!request) {
      request = getMaxxCatalog(query).then((result) => {
        catalogCache.set(key, { at: Date.now(), result })
        if (catalogCache.size > CATALOG_CACHE_LIMIT) catalogCache.delete(catalogCache.keys().next().value!)
        return result
      }).finally(() => { catalogRequests.delete(key) })
      catalogRequests.set(key, request)
    }
    request.then((result) => {
      if (active) setState(catalogState(key, result))
    }).catch((error: unknown) => {
      if (active) setState({ key, products: [], count: 0, loading: false, error })
    })
    return () => { active = false }
    // The query is completely represented by the URLSearchParams key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])
  const hit = state.key === key ? null : cachedCatalog(key)
  const visible = state.key === key ? state : hit ? catalogState(key, hit) : { key, products: [], count: 0, loading: true, error: null }
  return { ...visible, retry: () => { catalogCache.delete(key); setAttempt((value) => value + 1) } }
}
