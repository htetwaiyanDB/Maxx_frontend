import { useEffect, useRef, useState } from 'react'
import { Bike, TriangleAlert } from 'lucide-react'
import { fillTemplate } from '../i18n'
import { getRegion, mapStoreProduct } from '../lib/catalog'
import { getMotorcycleBrands, getMotorcycleModels, getProductCompatibility, getProductsByMotorcycle, getStoreProductsByIds, type MaxxBrand, type StoreProduct } from '../lib/maxx-api'
import { describeError } from '../lib/errors'
import { STORAGE_KEYS, readJson, writeJson, removeKey } from '../lib/storage'
import { navigate } from '../lib/router'
import type { MaxxMotorcycleModel, ProductView } from '../types/maxx'
import { useLanguage } from '../contexts/LanguageContext'
import { ProductGrid } from '../components/product/ProductCard'
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/common/States'

type SavedMotorcycle = { id: string; name: string; brandId?: string; modelId?: string }
const selectionMatches = (value: string, ...candidates: Array<string | null | undefined>) =>
  candidates.some((candidate) => candidate?.trim().toLocaleLowerCase() === value.trim().toLocaleLowerCase())

const hasStoreDetails = (product: StoreProduct) => Boolean(product.variants?.length) &&
  product.variants!.every((variant) =>
    (variant.calculated_price?.calculated_amount != null || variant.prices?.[0]?.amount != null) &&
    (variant.manage_inventory === false || variant.inventory_quantity != null),
  )

export function FinderPage() {
  const { t, language } = useLanguage()
  const urlSelection = useRef(new URLSearchParams(window.location.search))
  const [brands, setBrands] = useState<MaxxBrand[]>([])
  const [brandId, setBrandId] = useState(() => {
    const saved = readJson<SavedMotorcycle | null>(STORAGE_KEYS.motorcycle, null)
    return saved?.brandId ?? saved?.id ?? ''
  })
  const [models, setModels] = useState<MaxxMotorcycleModel[]>([])
  const [modelId, setModelId] = useState(
    () => readJson<SavedMotorcycle | null>(STORAGE_KEYS.motorcycle, null)?.modelId ?? '',
  )
  const [products, setProducts] = useState<ProductView[]>([])
  const [relatedProducts, setRelatedProducts] = useState<ProductView[]>([])
  const [resultCount, setResultCount] = useState<number | null>(null)
  const [loadingBrands, setLoadingBrands] = useState(true)
  const [loadingModels, setLoadingModels] = useState(false)
  const [loadingMatches, setLoadingMatches] = useState(false)
  const [brandError, setBrandError] = useState('')
  const [modelError, setModelError] = useState('')
  const [matchError, setMatchError] = useState('')
  const [brandRetry, setBrandRetry] = useState(0)
  const [modelRetry, setModelRetry] = useState(0)
  const searchId = useRef(0)
  const appliedUrlBrand = useRef(false)
  const appliedUrlModel = useRef(false)

  useEffect(() => {
    let cancelled = false
    setLoadingBrands(true)
    getMotorcycleBrands()
      .then(({ brands: list }) => {
        if (!cancelled) {
          setBrands(list ?? [])
          setBrandError('')
          const brandQuery = urlSelection.current.get('brand')
          if (brandQuery && !appliedUrlBrand.current) {
            appliedUrlBrand.current = true
            const match = list.find((brand) => selectionMatches(
              brandQuery, brand.id, brand.slug, brand.name, brand.name_my, brand.name_en,
            ))
            setBrandId(match?.id ?? '')
            setModelId('')
          }
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setBrandError(describeError(error, language, t.genericError))
      })
      .finally(() => { if (!cancelled) setLoadingBrands(false) })
    return () => { cancelled = true }
  }, [brandRetry, language, t.genericError])

  useEffect(() => {
    if (urlSelection.current.get('brand') && !appliedUrlBrand.current) return
    if (!brandId) { setModels([]); setLoadingModels(false); return }
    let cancelled = false
    setLoadingModels(true)
    setModelError('')
    getMotorcycleModels({ brand_id: brandId })
      .then(({ models: list }) => {
        if (cancelled) return
        setModels(list ?? [])
        const modelQuery = urlSelection.current.get('model')
        if (modelQuery && !appliedUrlModel.current) {
          appliedUrlModel.current = true
          const chosenBrand = brands.find((brand) => brand.id === brandId)
          const match = list.find((model) => selectionMatches(
            modelQuery, model.id, model.slug, model.name, model.name_my, model.name_en,
            chosenBrand?.name && (model.year_from || model.model_year)
              ? `${chosenBrand.name} ${model.name} - ${model.year_from ?? model.model_year}` : null,
            [chosenBrand?.name, model.name].filter(Boolean).join(' '),
          ))
          setModelId(match?.id ?? '')
        } else {
          setModelId((current) => current && list.some((model) => model.id === current) ? current : '')
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) { setModels([]); setModelError(describeError(error, language, t.genericError)) }
      })
      .finally(() => { if (!cancelled) setLoadingModels(false) })
    return () => { cancelled = true }
  }, [brandId, modelRetry, language, t.genericError, loadingBrands])

  const clearResults = () => {
    searchId.current += 1
    setProducts([])
    setRelatedProducts([])
    setResultCount(null)
    setMatchError('')
    setLoadingMatches(false)
  }

  const brandName = (brand: MaxxBrand) =>
    language === 'my' ? brand.name_my || brand.name : brand.name_en || brand.name
  const modelName = (model: MaxxMotorcycleModel) =>
    language === 'my' ? model.name_my || model.name : model.name_en || model.name

  const search = async () => {
    if (!brandId || loadingModels) return
    const requestId = ++searchId.current
    setProducts([])
    setRelatedProducts([])
    setResultCount(null)
    setMatchError('')
    setLoadingMatches(true)
    try {
      const chosenBrand = brands.find((brand) => brand.id === brandId)
      const chosenModel = models.find((model) => model.id === modelId)
      const { products: matches, count } = await getProductsByMotorcycle(
        brandId, modelId || undefined, chosenBrand?.name, chosenModel?.name,
      )
      if (requestId !== searchId.current) return
      const uniqueMatches = [...new Map(matches.map((match) => [match.id, match])).values()]
      const exactIds = new Set(uniqueMatches.map((match) => match.id))
      const region = await getRegion()
      let cards: ProductView[] = []
      if (uniqueMatches.length) {
        const storeProducts = await getStoreProductsByIds(uniqueMatches.map((match) => match.id), region.id)
        if (requestId !== searchId.current) return
        const byId = new Map(storeProducts.map((product) => [product.id, product]))
        cards = uniqueMatches.map((match) => {
          const storeProduct = byId.get(match.id)
          if (!storeProduct || !hasStoreDetails(storeProduct)) throw new Error(t.finderDetailsUnavailable)
          return mapStoreProduct({
            ...storeProduct,
            title: match.title,
            handle: match.handle,
            thumbnail: match.thumbnail,
            description: match.description,
          })
        })
      }
      let related: ProductView[] = []
      if (count < 4) {
        const { compatibilities } = await getProductCompatibility({ brand_id: brandId })
        if (requestId !== searchId.current) return
        const relatedIds = [...new Set(compatibilities.map((row) => row.product_id))]
          .filter((id) => id && !exactIds.has(id))
        if (relatedIds.length) {
          const storeProducts = await getStoreProductsByIds(relatedIds, region.id)
          if (requestId !== searchId.current) return
          const byId = new Map(storeProducts.map((product) => [product.id, product]))
          related = relatedIds.flatMap((id) => {
            const product = byId.get(id)
            return product && hasStoreDetails(product) ? [mapStoreProduct(product)] : []
          }).slice(0, 8)
        }
      }
      if (requestId !== searchId.current) return
      setProducts(cards)
      setRelatedProducts(related)
      setResultCount(count)
    } catch (error) {
      if (requestId === searchId.current) setMatchError(describeError(error, language, t.genericError))
    } finally {
      if (requestId === searchId.current) setLoadingMatches(false)
    }
  }

  const selectedBrand = brands.find((brand) => brand.id === brandId)
  const selectedModel = models.find((model) => model.id === modelId)

  useEffect(() => {
    if (!selectedBrand) return
    writeJson(STORAGE_KEYS.motorcycle, {
      id: selectedModel?.id ?? selectedBrand.id,
      name: selectedModel ? modelName(selectedModel) : brandName(selectedBrand),
      brandId: selectedBrand.id,
      ...(selectedModel ? { modelId: selectedModel.id } : {}),
    } satisfies SavedMotorcycle)
  }, [selectedBrand, selectedModel, language])

  return (
    <>
      <div className="catalog-heading">
        <a href="/" onClick={(event) => { event.preventDefault(); navigate('/') }}>← {t.home}</a>
        <span className="eyebrow">{t.finder}</span>
        <h1>{t.finderPageTitle}</h1>
        <p className="catalog-intro">{t.finderPageIntro}</p>
      </div>

      <section className="finder-panel" aria-label={t.finderPageTitle}>
        <div className="finder-field">
          <label htmlFor="finder-brand">{t.finderBrandLabel}</label>
          <select id="finder-brand" value={brandId} disabled={loadingBrands}
            onChange={(event) => {
              clearResults()
              setBrandId(event.target.value)
              setModelId('')
              setModels([])
              setModelError('')
              removeKey(STORAGE_KEYS.motorcycle)
            }}>
            <option value="">{t.finderBrandPlaceholder}</option>
            {brands.map((brand) => <option key={brand.id} value={brand.id}>{brandName(brand)}</option>)}
          </select>
        </div>

        <div className="finder-field">
          <label htmlFor="finder-model">{t.finderModelLabel}</label>
          <select id="finder-model" value={modelId} disabled={!brandId || loadingModels || Boolean(modelError)}
            onChange={(event) => { clearResults(); setModelId(event.target.value) }}>
            <option value="">{t.finderModelPlaceholder}</option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {modelName(model)}
                {model.year_from ? ` · ${model.year_from}${model.year_to && model.year_to !== model.year_from ? `–${model.year_to}` : ''}` : ''}
              </option>
            ))}
          </select>
        </div>

        {loadingBrands && <p className="filter-note" role="status">{t.finderBrandsLoading}</p>}
        {!loadingBrands && !brandError && !brands.length && <p className="filter-note">{t.finderBrandsNone}</p>}
        {loadingModels && <p className="filter-note" role="status">{t.finderModelsLoading}</p>}
        {!loadingModels && brandId && !modelError && !models.length && <p className="filter-note">{t.finderModelNone}</p>}
        {modelError && <ErrorState message={modelError} retryLabel={t.retry} onRetry={() => setModelRetry((value) => value + 1)} />}
        <div className="finder-actions">
          <button type="button" className="finder-search" disabled={!brandId || loadingModels || loadingMatches}
            onClick={() => void search()}>{loadingMatches ? t.finderSearching : t.finderSearch}</button>
          {brandId && <button type="button" className="filter-reset" onClick={() => {
            clearResults()
            setBrandId('')
            setModelId('')
            setModels([])
            removeKey(STORAGE_KEYS.motorcycle)
            navigate('/finder', { replace: true, keepScroll: true })
          }}>{t.finderClear}</button>}
        </div>
        <p className="finder-note"><TriangleAlert size={15} aria-hidden="true" /> {t.finderModelNote}</p>
        {selectedBrand && <p className="finder-saved">{t.finderSaved}: {selectedModel ? modelName(selectedModel) : brandName(selectedBrand)}</p>}
      </section>

      <section className="products-section finder-results" aria-live="polite">
        {brandError ? <ErrorState message={brandError} retryLabel={t.retry} onRetry={() => setBrandRetry((value) => value + 1)} />
          : loadingMatches ? <ProductGridSkeleton count={8} /> : matchError ? (
            <ErrorState message={matchError} retryLabel={t.retry} onRetry={() => void search()} />
          ) : resultCount === null ? (
            <EmptyState icon={<Bike size={25} aria-hidden="true" />} title={t.finderPageTitle} text={t.finderSelectPrompt} />
          ) : !products.length && !relatedProducts.length ? (
            <EmptyState icon={<Bike size={25} aria-hidden="true" />} title={t.finderNone} text={t.finderModelNote}
              actionLabel={t.catalog} onAction={() => navigate('/products')} />
          ) : (
            <>
              <div className="section-title-row">
                <p className="catalog-count" role="status">{fillTemplate(t.finderResults, { count: resultCount })}</p>
              </div>
              {products.length > 0 && <ProductGrid products={products} />}
              {relatedProducts.length > 0 && <section className="finder-related" aria-labelledby="finder-related-title">
                <h2 id="finder-related-title">{t.finderRelated}</h2>
                <p>{t.finderRelatedNote}</p>
                <ProductGrid products={relatedProducts} />
              </section>}
            </>
          )}
      </section>
    </>
  )
}
