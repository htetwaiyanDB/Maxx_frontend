import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'
import { useMaxxCatalog } from '../hooks/useMaxxCatalog'
import { mapMaxxCatalogProduct } from '../lib/maxx-catalog-view'
import { navigate } from '../lib/router'
import type { MaxxCatalogOptions, MaxxCatalogQuery } from '../lib/maxx-api'
import { ProductGrid } from '../components/product/ProductCard'
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/common/States'

const PAGE_SIZE = 20
const SORTS = ['recommended', 'newest', 'popular', 'price_asc', 'price_desc'] as const
type Sort = typeof SORTS[number]

export function MaxxCatalogPage({ search, options, optionsError, retryOptions }: {
  search: URLSearchParams
  options: MaxxCatalogOptions | null
  optionsError: unknown
  retryOptions: () => void
}) {
  const { t, language, formatPrice } = useLanguage()
  const [expanded, setExpanded] = useState(false)
  const queryString = search.toString()
  const get = (key: string) => search.get(key) ?? ''
  const sort = SORTS.includes(get('sort') as Sort) ? get('sort') as Sort : 'recommended'
  const page = Math.max(1, Math.min(50001, Number.parseInt(get('page'), 10) || 1))
  const min = get('min_price')
  const max = get('max_price')
  const [draftMin, setDraftMin] = useState(min)
  const [draftMax, setDraftMax] = useState(max)
  useEffect(() => { setDraftMin(min); setDraftMax(max) }, [min, max])

  const query: MaxxCatalogQuery = {
    q: get('q'), category_id: get('category'), product_brand: get('product_brand'),
    motorcycle_brand: get('motorcycle_brand'), motorcycle_model: get('motorcycle_model'),
    model_year: get('model_year'), variant: get('variant'), min_price: min, max_price: max,
    in_stock: get('in_stock') === 'true' ? 'true' : '',
    discounted: get('discounted') === 'true' ? 'true' : '',
    sort, limit: String(PAGE_SIZE), offset: String((page - 1) * PAGE_SIZE),
  }
  const { products: raw, count, loading, error, retry } = useMaxxCatalog(query)
  const products = useMemo(() => raw.map(mapMaxxCatalogProduct), [raw])
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE))
  const brand = options?.motorcycle_brands.find((item) => item.id === get('motorcycle_brand'))
  const showMotorcycleFilters = Boolean(options?.motorcycle_brands.length || get('motorcycle_brand'))
  const models = brand?.models ?? []
  const model = models.find((item) => item.id === get('motorcycle_model'))
  const years = [...new Set(models.filter((item) => !model || item.id === model.id).map((item) => item.model_year).filter((value): value is number => value != null))].sort((a, b) => b - a)
  const variants = [...new Set(models.filter((item) => !model || item.id === model.id).map((item) => item.variant).filter((value): value is string => Boolean(value)))]
  const categoryName = (id: string) => {
    const item = options?.categories.find((category) => category.id === id)
    return item ? language === 'my' && item.name_my || item.name : id
  }
  const motorcycleName = (item: { name: string; name_my: string | null }) => language === 'my' && item.name_my || item.name
  const update = (changes: Record<string, string>, replace = false) => {
    const next = new URLSearchParams(queryString)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (!('page' in changes)) next.delete('page')
    navigate(`/products${next.size ? `?${next}` : ''}`, { replace, keepScroll: true })
  }
  const clear = () => navigate('/products', { keepScroll: true })
  const applyPrices = () => {
    const clean = (value: string) => value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 ? String(Number(value)) : ''
    const low = clean(draftMin)
    const high = clean(draftMax)
    if (low && high && Number(low) > Number(high)) return
    update({ min_price: low, max_price: high }, true)
  }
  const chips: Array<{ key: string; label: string }> = [
    ['category', categoryName(get('category'))],
    ['product_brand', get('product_brand')],
    ['motorcycle_brand', brand ? motorcycleName(brand) : get('motorcycle_brand')],
    ['motorcycle_model', model ? motorcycleName(model) : get('motorcycle_model')],
    ['model_year', get('model_year')], ['variant', get('variant')],
    ['min_price', min ? `${t.filterMinPrice}: ${formatPrice(Number(min))}` : ''],
    ['max_price', max ? `${t.filterMaxPrice}: ${formatPrice(Number(max))}` : ''],
    ['in_stock', get('in_stock') === 'true' ? t.filterInStock : ''],
    ['discounted', get('discounted') === 'true' ? t.filterDiscounted : ''],
  ].filter(([key, label]) => Boolean(get(key) && label)).map(([key, label]) => ({ key, label }))
  const advancedCount = chips.filter((chip) => !['category', 'motorcycle_brand', 'motorcycle_model'].includes(chip.key)).length

  return <>
    <div className="catalog-heading"><h1>{t.catalog}</h1><p className="catalog-intro">{t.catalogIntro}</p>{options?.fallback && <p className="catalog-fallback-note">{language === 'my' ? 'ဆိုင်ကယ်ကိုက်ညီမှုနှင့် လူကြိုက်များမှု စစ်ထုတ်မှုအပြည့်အစုံအတွက် ဆာဗာအပ်ဒိတ် လိုအပ်နေပါသည်။' : 'Motorcycle fitment and popularity filters need the catalog server update.'}</p>}</div>
    <div className="filter-bar" aria-label={t.filters}>
      <div className={`filter-row maxx-filter-row${showMotorcycleFilters ? ' has-motorcycle' : ''}`}>
        <label className="filter-field"><span>{t.filterCategory}</span><select value={get('category')} onChange={(event) => update({ category: event.target.value })}>
          <option value="">{t.allCategories}</option>{options?.categories.map((item) => <option value={item.id} key={item.id}>{categoryName(item.id)}</option>)}
        </select></label>
        {showMotorcycleFilters && <label className="filter-field" id="motorcycle-filter"><span>{t.finderBrandLabel}</span><select value={get('motorcycle_brand')} onChange={(event) => update({ motorcycle_brand: event.target.value, motorcycle_model: '', model_year: '', variant: '' })}>
          <option value="">{t.finderBrandPlaceholder}</option>{options?.motorcycle_brands.map((item) => <option value={item.id} key={item.id}>{motorcycleName(item)}</option>)}
        </select></label>}
        {showMotorcycleFilters && <label className="filter-field"><span>{t.filterModel}</span><select value={get('motorcycle_model')} disabled={!brand} onChange={(event) => update({ motorcycle_model: event.target.value, model_year: '', variant: '' })}>
          <option value="">{t.filterModel}</option>{models.map((item) => <option value={item.id} key={item.id}>{motorcycleName(item)}{item.model_year ? ` ${item.model_year}` : ''}{item.variant ? ` ${item.variant}` : ''}</option>)}
        </select></label>}
        <label className="filter-field"><span>{t.sortBy}</span><select value={sort} onChange={(event) => update({ sort: event.target.value === 'recommended' ? '' : event.target.value })}>
          <option value="recommended">{t.sortRecommended}</option><option value="newest">{t.sortNewest}</option><option value="popular">{t.sortPopular}</option><option value="price_asc">{t.sortPriceLow}</option><option value="price_desc">{t.sortPriceHigh}</option>
        </select></label>
        <button className={`filter-toggle${expanded ? ' is-open' : ''}`} type="button" aria-expanded={expanded} aria-controls="maxx-extra-filters" onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={16} aria-hidden="true" />{t.filters}{advancedCount > 0 && <i className="filter-count">{advancedCount}</i>}<ChevronDown size={14} aria-hidden="true" />
        </button>
      </div>
      {chips.length > 0 && <div className="filter-chips"><span className="filter-chips-label">{t.filterActive}</span>{chips.map((chip) => <button className="filter-chip" type="button" key={chip.key} onClick={() => update(chip.key === 'motorcycle_brand' ? { motorcycle_brand: '', motorcycle_model: '', model_year: '', variant: '' } : chip.key === 'motorcycle_model' ? { motorcycle_model: '', model_year: '', variant: '' } : { [chip.key]: '' })}>{chip.label}<X size={13} aria-hidden="true" /></button>)}<button className="filter-chips-clear" type="button" onClick={clear}>{t.resetFilters}</button></div>}
      {expanded && <div className="filter-advanced maxx-filter-advanced" id="maxx-extra-filters">
        <label className="filter-field"><span>{t.filterBrand}</span><select value={get('product_brand')} onChange={(event) => update({ product_brand: event.target.value })}><option value="">{t.allBrands}</option>{options?.product_brands.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
        {showMotorcycleFilters && years.length > 0 && <label className="filter-field"><span>{language === 'my' ? 'မော်ဒယ်နှစ်' : 'Model year'}</span><select value={get('model_year')} disabled={!brand} onChange={(event) => update({ model_year: event.target.value })}><option value="">{language === 'my' ? 'နှစ်အားလုံး' : 'Any year'}</option>{years.map((year) => <option value={year} key={year}>{year}</option>)}</select></label>}
        {showMotorcycleFilters && variants.length > 0 && <label className="filter-field"><span>{language === 'my' ? 'ဗားရှင်း' : 'Variant'}</span><select value={get('variant')} disabled={!brand} onChange={(event) => update({ variant: event.target.value })}><option value="">{language === 'my' ? 'ဗားရှင်းအားလုံး' : 'Any variant'}</option>{variants.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>}
        <div className="filter-field filter-price"><span>{t.filterPrice} (MMK)</span><div><input type="number" min="0" inputMode="numeric" aria-label={t.filterMinPrice} placeholder={t.filterMinPrice} value={draftMin} onChange={(event) => setDraftMin(event.target.value)} onBlur={applyPrices} onKeyDown={(event) => { if (event.key === 'Enter') applyPrices() }} /><span>–</span><input type="number" min="0" inputMode="numeric" aria-label={t.filterMaxPrice} placeholder={t.filterMaxPrice} value={draftMax} onChange={(event) => setDraftMax(event.target.value)} onBlur={applyPrices} onKeyDown={(event) => { if (event.key === 'Enter') applyPrices() }} /></div>{draftMin && draftMax && Number(draftMin) > Number(draftMax) && <small role="alert">{language === 'my' ? 'အများဆုံးဈေးသည် အနည်းဆုံးထက် ကြီးရပါမည်' : 'Maximum must be at least minimum'}</small>}</div>
        <label className="filter-check"><input type="checkbox" checked={get('in_stock') === 'true'} onChange={(event) => update({ in_stock: event.target.checked ? 'true' : '' })} />{t.filterInStock}</label>
        <label className="filter-check"><input type="checkbox" checked={get('discounted') === 'true'} onChange={(event) => update({ discounted: event.target.checked ? 'true' : '' })} />{t.filterDiscounted}</label>
      </div>}
    </div>
    {Boolean(optionsError) && <ErrorState message={language === 'my' ? 'ရွေးချယ်စရာများကို ယူ၍မရပါ' : 'Filter options could not be loaded'} onRetry={retryOptions} retryLabel={t.retry} />}
    <section className="products-section" aria-live="polite"><div className="section-title-row"><p className="catalog-count">{t.resultsCount.replace('{count}', String(count))}</p>{loading && <span role="status">{language === 'my' ? 'ရှာဖွေနေသည်…' : 'Loading…'}</span>}</div>
      {loading ? <ProductGridSkeleton count={8} /> : error ? <ErrorState message={t.loadProductsError} onRetry={retry} retryLabel={t.retry} /> : products.length ? <ProductGrid key={queryString} products={products} stagger /> : <EmptyState icon={<SlidersHorizontal size={22} aria-hidden="true" />} title={t.noProducts} text={t.noProductsText} actionLabel={t.clearFilters} onAction={clear} />}
      {!loading && !error && count > PAGE_SIZE && <nav className="catalog-pagination" aria-label={language === 'my' ? 'စာမျက်နှာများ' : 'Pages'}><button type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>{language === 'my' ? 'ရှေ့စာမျက်နှာ' : 'Previous'}</button><span>{page} / {totalPages}</span><button type="button" disabled={page >= totalPages} onClick={() => update({ page: String(page + 1) })}>{language === 'my' ? 'နောက်စာမျက်နှာ' : 'Next'}</button></nav>}
    </section>
  </>
}
