import { useMemo, useState, type MouseEvent } from 'react'
import { ArrowRight } from 'lucide-react'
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
  const { t, language } = useLanguage()
  const debouncedQuery = useDebouncedValue(query, 300)
  const [brand, setBrand] = useState('')
  const [sort, setSort] = useState<SortKey>('recommended')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [discountedOnly, setDiscountedOnly] = useState(false)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')

  const order = sort === 'newest' ? '-created_at' : undefined
  const { data, loading, error, reload } = useCatalog({ q: debouncedQuery, categoryId, order })

  const products = data?.products ?? []
  const brands = useMemo(() => [...new Set(products.map((product) => product.brand))].sort(), [products])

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
          <input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} />
          {t.filterInStock}
        </label>
        <label className="filter-check">
          <input type="checkbox" checked={discountedOnly} onChange={(event) => setDiscountedOnly(event.target.checked)} />
          {t.filterDiscounted}
        </label>

        <button className="filter-reset" type="button" onClick={resetFilters}>
          {t.resetFilters}
        </button>
      </div>

      <p className="filter-note">
        {t.finderFilterNote}{' '}
        <a href="/finder" onClick={go('/finder')}>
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
