import { useEffect, useState } from 'react'
import { getMaxxCatalog, getMaxxCatalogOptions, type MaxxCatalogOptions, type MaxxCatalogQuery, type MaxxCatalogProduct } from '../lib/maxx-api'

let optionsCache: MaxxCatalogOptions | null = null
let optionsRequest: Promise<MaxxCatalogOptions> | null = null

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
  const [state, setState] = useState<{ products: MaxxCatalogProduct[]; count: number; loading: boolean; error: unknown }>({ products: [], count: 0, loading: true, error: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setState({ products: [], count: 0, loading: true, error: null })
    getMaxxCatalog(query).then((result) => {
      if (active) setState({ products: result.products, count: result.count, loading: false, error: null })
    }).catch((error: unknown) => {
      if (active) setState({ products: [], count: 0, loading: false, error })
    })
    return () => { active = false }
    // The query is completely represented by the URLSearchParams key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])
  return { ...state, retry: () => setAttempt((value) => value + 1) }
}
