import { useMemo, useState, type MouseEvent } from 'react'
import { ArrowRight, ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { categoryLabel } from '../i18n'
import { interceptNavigation, navigate } from '../lib/router'
import type { CategoryView, ProductView } from '../types/maxx'
import { useCatalog, useDebouncedValue } from '../hooks/useCatalog'
import { useLanguage } from '../contexts/LanguageContext'
import { ProductGrid } from '../components/product/ProductCard'
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/common/States'

type SortKey = 'recommended' | 'newest' | 'popular' | 'price-asc' | 'price-desc'

type CatalogPageProps = {
  query: string
  categoryId: string
  categories: CategoryView[]
  onCategoryChange: (id: string) => void
}

export function CatalogPage({ query, categoryId, categories, onCategoryChange }: CatalogPageProps) {
  const { t, language, formatPrice } = useLanguage()
  const debouncedQuery = useDebouncedValue(query, 300)
  const [brand, setBrand] = useState('')
  const [sort, setSort] = useState<SortKey>('recommended')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [discountedOnly, setDiscountedOnly] = useState(false)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const order = sort === 'newest' ? '-created_at' : undefined
  const { data, loading, error, reload } = useCatalog({ q: debouncedQuery, categoryId, order })

  const products = data?.products ?? []
  const brands = useMemo(() => [...new Set(products.map((product) => product.brand))].sort(), [products])
  const finderParams = new URLSearchParams()
  const linkedBrand = brand || new URLSearchParams(window.location.search).get('brand')
  const linkedModel = new URLSearchParams(window.location.search).get('model')
  if (linkedBrand) finderParams.set('brand', linkedBrand)
  if (linkedModel) finderParams.set('model', linkedModel)
  const finderHref = `/finder${finderParams.size ? `?${finderParams}` : ''}`

  const visible = useMemo(() => {
    const min = Number(minPrice)
    const max = Number(maxPrice)
    const filtered = products.filter((product) => {
      if (brand && product.brand !== brand) return false
      if (inStockOnly && !product.inStock) return false
      if (discountedOnly && !product.originalPrice) return false
      if (minPrice && Number.isFinite(min) && product.price < min) return false
      if (maxPrice && Number.isFinite(max) && product.price > max) return false
      return true
    })

    const sorted = [...filtered]
    switch (sort) {
      case 'newest':
        sorted.sort((left, right) => (right.createdAt ?? '').localeCompare(left.createdAt ?? ''))
        break
      case 'popular':
        sorted.sort((left, right) => Number(right.isBestSeller) - Number(left.isBestSeller))
        break
      case 'price-asc':
        sorted.sort((left, right) => left.price - right.price)
        break
      case 'price-desc':
        sorted.sort((left, right) => right.price - left.price)
        break
      default:
        break
    }
    return sorted as ProductView[]
  }, [brand, discountedOnly, inStockOnly, maxPrice, minPrice, products, sort])

  const activeCategory = categories.find((entry) => entry.id === categoryId)
  const advancedCount = [brand, minPrice, maxPrice, inStockOnly, discountedOnly].filter(Boolean).length

  /**
   * One chip per applied filter, each with its own release. Category and sort
   * stay visible controls, so only the hidden (advanced) filters are counted on
   * the toggle button.
   */
  const chips: Array<{ key: string; label: string; clear: () => void }> = []
  if (activeCategory) {
    chips.push({
      key: 'category',
      label: categoryLabel(activeCategory.name, language),
      clear: () => onCategoryChange(''),
    })
  }
  if (brand) chips.push({ key: 'brand', label: brand, clear: () => setBrand('') })
  if (minPrice) {
    chips.push({
      key: 'min',
      label: `${t.filterMinPrice}: ${formatPrice(Number(minPrice))}`,
      clear: () => setMinPrice(''),
    })
  }
  if (maxPrice) {
    chips.push({
      key: 'max',
      label: `${t.filterMaxPrice}: ${formatPrice(Number(maxPrice))}`,
      clear: () => setMaxPrice(''),
    })
  }
  if (inStockOnly) {
    chips.push({ key: 'stock', label: t.filterInStock, clear: () => setInStockOnly(false) })
  }
  if (discountedOnly) {
    chips.push({ key: 'discount', label: t.filterDiscounted, clear: () => setDiscountedOnly(false) })
  }

  const resetFilters = () => {
    setBrand('')
    setSort('recommended')
    setInStockOnly(false)
    setDiscountedOnly(false)
    setMinPrice('')
    setMaxPrice('')
    onCategoryChange('')
  }

  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    navigate(to)
  }

  return (
    <>
      <div className="catalog-heading">
        <a href="/" onClick={go('/')}>
          ← {t.home}
        </a>
        <span className="eyebrow">{t.catalog}</span>
        <h1>{t.catalog}</h1>
        <p className="catalog-intro">{t.catalogIntro}</p>
      </div>

      <div className="filter-bar" role="search" aria-label={t.filters}>
        <div className="filter-row">
          <label className="filter-field">
            <span>{t.filterCategory}</span>
            <select value={categoryId} onChange={(event) => onCategoryChange(event.target.value)}>
              <option value="">{t.allCategories}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryLabel(category.name, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="filter-field">
            <span>{t.sortBy}</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
              <option value="recommended">{t.sortRecommended}</option>
              <option value="newest">{t.sortNewest}</option>
              <option value="popular">{t.sortPopular}</option>
              <option value="price-asc">{t.sortPriceLow}</option>
              <option value="price-desc">{t.sortPriceHigh}</option>
            </select>
          </label>

          <button
            className={advancedOpen ? 'filter-toggle is-open' : 'filter-toggle'}
            type="button"
            aria-expanded={advancedOpen}
            aria-controls="catalog-advanced-filters"
            onClick={() => setAdvancedOpen((open) => !open)}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>{t.filters}</span>
            {advancedCount > 0 && <i className="filter-count">{advancedCount}</i>}
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        </div>

        {chips.length > 0 && (
          <div className="filter-chips">
            <span className="filter-chips-label">{t.filterActive}</span>
            {chips.map((chip) => (
              <button key={chip.key} className="filter-chip" type="button" onClick={chip.clear}>
                {chip.label}
                <X size={12} aria-hidden="true" />
              </button>
            ))}
            <button className="filter-chips-clear" type="button" onClick={resetFilters}>
              {t.resetFilters}
            </button>
          </div>
        )}

        {advancedOpen && (
          <div className="filter-advanced" id="catalog-advanced-filters">
            <label className="filter-field">
              <span>{t.filterBrand}</span>
              <select value={brand} onChange={(event) => setBrand(event.target.value)}>
                <option value="">{t.allBrands}</option>
                {brands.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>

            <div className="filter-field filter-price">
              <span>{t.filterPrice}</span>
              <div>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder={t.filterMinPrice}
                  aria-label={t.filterMinPrice}
                  value={minPrice}
                  onChange={(event) => setMinPrice(event.target.value)}
                />
                <span aria-hidden="true">—</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder={t.filterMaxPrice}
                  aria-label={t.filterMaxPrice}
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                />
              </div>
            </div>

            <label className="filter-check">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(event) => setInStockOnly(event.target.checked)}
              />
              {t.filterInStock}
            </label>
            <label className="filter-check">
              <input
                type="checkbox"
                checked={discountedOnly}
                onChange={(event) => setDiscountedOnly(event.target.checked)}
              />
              {t.filterDiscounted}
            </label>
          </div>
        )}
      </div>

      <p className="filter-note">
        {t.finderFilterNote}{' '}
        <a href={finderHref} onClick={go(finderHref)}>
          {t.finderCta} <ArrowRight size={13} aria-hidden="true" />
        </a>
      </p>

      <section className="products-section" aria-live="polite">
        <div className="section-title-row">
          <p className="catalog-count">{t.resultsCount.replace('{count}', String(visible.length))}</p>
        </div>

        {loading && !products.length ? (
          <ProductGridSkeleton count={8} />
        ) : error && !products.length ? (
          <ErrorState message={t.loadProductsError} onRetry={reload} retryLabel={t.retry} />
        ) : visible.length ? (
          <ProductGrid products={visible} />
        ) : (
          <EmptyState
            icon={<ArrowRight size={22} aria-hidden="true" />}
            title={t.noProducts}
            text={t.noProductsText}
            actionLabel={t.clearFilters}
            onAction={resetFilters}
          />
        )}
      </section>
    </>
  )
}
