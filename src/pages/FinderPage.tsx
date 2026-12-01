import { useEffect, useMemo, useState } from 'react'
import { Bike, ShieldQuestion, TriangleAlert } from 'lucide-react'
import { fillTemplate } from '../i18n'
import { getRegion, mapStoreProduct } from '../lib/catalog'
import {
  getMotorcycleBrands,
  getMotorcycleModels,
  getProductCompatibility,
  getStoreProductsByIds,
  type MaxxBrand,
} from '../lib/maxx-api'
import { describeError } from '../lib/errors'
import { STORAGE_KEYS, readJson, writeJson, removeKey } from '../lib/storage'
import { navigate } from '../lib/router'
import type { MaxxCompatibility, MaxxMotorcycleModel, ProductView } from '../types/maxx'
import { useLanguage } from '../contexts/LanguageContext'
import { ProductGrid } from '../components/product/ProductCard'
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/common/States'

/** The saved motorcycle keeps its brand/model ids so the picker can restore it. */
type SavedMotorcycle = {
  id: string
  name: string
  brandId?: string
  modelId?: string
}

/**
 * Motorcycle finder (F13/F14).
 *
 * Brands come from `GET /store/maxx/brands`, models from
 * `GET /store/maxx/motorcycle-models?brand_id=…`, and matches from
 * `GET /store/maxx/compatibility` (`model_id` when a model is chosen, otherwise
 * `brand_id`) joined with `/store/products`.
 */
export function FinderPage() {
  const { t, language } = useLanguage()
  const [brands, setBrands] = useState<MaxxBrand[]>([])
  const [brandId, setBrandId] = useState(() => {
    const saved = readJson<SavedMotorcycle | null>(STORAGE_KEYS.motorcycle, null)
    return saved?.brandId ?? saved?.id ?? ''
  })
  const [models, setModels] = useState<MaxxMotorcycleModel[]>([])
  const [modelId, setModelId] = useState(
    () => readJson<SavedMotorcycle | null>(STORAGE_KEYS.motorcycle, null)?.modelId ?? '',
  )
  const [rows, setRows] = useState<MaxxCompatibility[]>([])
  const [products, setProducts] = useState<ProductView[]>([])
  const [loadingBrands, setLoadingBrands] = useState(true)
  const [loadingModels, setLoadingModels] = useState(false)
  const [loadingMatches, setLoadingMatches] = useState(false)
  const [error, setError] = useState('')
  const [matchError, setMatchError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoadingBrands(true)
    getMotorcycleBrands()
      .then(({ brands: list }) => {
        if (!cancelled) {
          setBrands(list ?? [])
          setError('')
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(describeError(caught, language, t.genericError))
      })
      .finally(() => {
        if (!cancelled) setLoadingBrands(false)
      })
    return () => {
      cancelled = true
    }
  }, [language, t.genericError])

  useEffect(() => {
    if (!brandId) {
      setModels([])
      setModelId('')
      return
    }
    let cancelled = false
    setLoadingModels(true)
    getMotorcycleModels({ brand_id: brandId })
      .then(({ models: list }) => {
        if (cancelled) return
        setModels(list ?? [])
        setModelId((current) => (current && list.some((model) => model.id === current) ? current : ''))
      })
      .catch(() => {
        if (!cancelled) setModels([])
      })
      .finally(() => {
        if (!cancelled) setLoadingModels(false)
      })
    return () => {
      cancelled = true
    }
  }, [brandId])

  useEffect(() => {
    if (!brandId) {
      setRows([])
      setProducts([])
      setMatchError('')
      return
    }
    let cancelled = false
    setLoadingMatches(true)
    setMatchError('')

    const chosenBrand = brands.find((brand) => brand.id === brandId)
    const chosenModel = models.find((model) => model.id === modelId) ?? null
    if (chosenBrand) {
      writeJson(STORAGE_KEYS.motorcycle, {
        id: chosenModel?.id ?? chosenBrand.id,
        name: chosenModel ? modelName(chosenModel) : brandName(chosenBrand),
        brandId: chosenBrand.id,
        ...(chosenModel ? { modelId: chosenModel.id } : {}),
      } satisfies SavedMotorcycle)
    }

    getProductCompatibility(modelId ? { model_id: modelId } : { brand_id: brandId })
      .then(async ({ compatibilities }) => {
        if (cancelled) return
        setRows(compatibilities)
        const ids = [
          ...new Set(compatibilities.map((row) => row.product_id).filter((id): id is string => Boolean(id))),
        ]
        if (!ids.length) {
          setProducts([])
          return
        }
        const region = await getRegion()
        const raw = await getStoreProductsByIds(ids, region.id)
        if (!cancelled) setProducts(raw.map(mapStoreProduct))
      })
      .catch((caught: unknown) => {
        if (!cancelled) setMatchError(describeError(caught, language, t.genericError))
      })
      .finally(() => {
        if (!cancelled) setLoadingMatches(false)
      })

    return () => {
      cancelled = true
    }
  }, [brandId, brands, language, modelId, models, t.genericError])

  const compatibilityByProduct = useMemo(() => {
    const map = new Map<string, { guaranteed: boolean; from: number | null; to: number | null }>()
    for (const row of rows) {
      if (!row.product_id) continue
      const current = map.get(row.product_id)
      map.set(row.product_id, {
        guaranteed: Boolean(row.is_guaranteed) || Boolean(current?.guaranteed),
        from: row.year_from ?? current?.from ?? null,
        to: row.year_to ?? current?.to ?? null,
      })
    }
    return map
  }, [rows])

  const selectedBrand = brands.find((brand) => brand.id === brandId)
  const selectedModel = models.find((model) => model.id === modelId) ?? null
  const brandName = (brand: MaxxBrand) =>
    language === 'my' ? brand.name_my || brand.name : brand.name_en || brand.name
  const modelName = (model: MaxxMotorcycleModel) =>
    language === 'my' ? model.name_my || model.name : model.name_en || model.name

  return (
    <>
      <div className="catalog-heading">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault()
            navigate('/')
          }}
        >
          ← {t.home}
        </a>
        <span className="eyebrow">{t.finder}</span>
        <h1>{t.finderPageTitle}</h1>
        <p className="catalog-intro">{t.finderPageIntro}</p>
      </div>

      <section className="finder-panel" aria-label={t.finderPageTitle}>
        <div className="finder-field">
          <label htmlFor="finder-brand">{t.finderBrandLabel}</label>
          <select
            id="finder-brand"
            value={brandId}
            onChange={(event) => {
              setBrandId(event.target.value)
              setModelId('')
            }}
            disabled={loadingBrands}
          >
            <option value="">{t.finderBrandPlaceholder}</option>
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brandName(brand)}
              </option>
            ))}
          </select>
        </div>

        <div className="finder-field">
          <label htmlFor="finder-model">{t.finderModelLabel}</label>
          <select
            id="finder-model"
            value={modelId}
            onChange={(event) => setModelId(event.target.value)}
            disabled={!brandId || loadingModels}
          >
            <option value="">{t.finderModelPlaceholder}</option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {modelName(model)}
                {model.year_from
                  ? ` · ${model.year_from}${
                      model.year_to && model.year_to !== model.year_from ? `–${model.year_to}` : ''
                    }`
                  : ''}
              </option>
            ))}
          </select>
        </div>

        {brandId && !loadingModels && !models.length && (
          <p className="filter-note">{t.finderModelNone}</p>
        )}
        {brandId && models.length > 0 && <p className="filter-note">{t.finderModelHint}</p>}

        {brandId && (
          <button
            type="button"
            className="filter-reset"
            onClick={() => {
              setBrandId('')
              setModelId('')
              setModels([])
              removeKey(STORAGE_KEYS.motorcycle)
            }}
          >
            {t.finderClear}
          </button>
        )}

        <p className="finder-note">
          <TriangleAlert size={15} aria-hidden="true" /> {t.finderModelNote}
        </p>
        {(selectedModel || selectedBrand) && (
          <p className="finder-saved">
            {t.finderSaved}:{' '}
            {selectedModel
              ? modelName(selectedModel)
              : selectedBrand
                ? brandName(selectedBrand)
                : ''}
          </p>
        )}
      </section>

      {error && <ErrorState message={error} retryLabel={t.retry} onRetry={() => window.location.reload()} />}

      {loadingMatches ? (
        <ProductGridSkeleton count={4} />
      ) : matchError ? (
        <ErrorState message={matchError} retryLabel={t.retry} onRetry={() => window.location.reload()} />
      ) : !brandId ? (
        <EmptyState icon={<Bike size={25} aria-hidden="true" />} title={t.finderPageTitle} text={t.finderPageIntro} />
      ) : products.length ? (
        <>
          <p className="catalog-count">{fillTemplate(t.finderResults, { count: products.length })}</p>
          <ul className="compat-list">
            {products.map((product) => {
              const info = compatibilityByProduct.get(product.id)
              return (
                <li key={`compat-${product.id}`}>
                  <strong>{product.title}</strong>
                  <span className={info?.guaranteed ? 'is-guaranteed' : 'is-unverified'}>
                    {info?.guaranteed ? (
                      <>
                        <ShieldQuestion size={13} aria-hidden="true" /> {t.compatibilityGuaranteed}
                      </>
                    ) : (
                      <>
                        <TriangleAlert size={13} aria-hidden="true" /> {t.compatibilityConfirmWithShop}
                      </>
                    )}
                  </span>
                  {info?.from && (
                    <span>
                      {fillTemplate(t.finderYears, { from: info.from, to: info.to ?? info.from })}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          <ProductGrid products={products} />
        </>
      ) : (
        <EmptyState
          icon={<Bike size={25} aria-hidden="true" />}
          title={t.finderNone}
          text={t.finderModelNote}
          actionLabel={t.catalog}
          onAction={() => navigate('/products')}
        />
      )}
    </>
  )
}
