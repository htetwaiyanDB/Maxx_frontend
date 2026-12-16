import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthProvider } from './contexts/AuthContext'
import { CartProvider } from './contexts/CartContext'
import { LanguageProvider } from './contexts/LanguageContext'
import { OrdersProvider } from './contexts/OrdersContext'
import { ToastProvider } from './contexts/ToastContext'
import { WishlistProvider } from './contexts/WishlistContext'
import { useMaxxCatalog, useMaxxCatalogOptions } from './hooks/useMaxxCatalog'
import { mapMaxxCatalogProduct } from './lib/maxx-catalog-view'
import { currentLocation, navigate, parseRoute, subscribeToRoute } from './lib/router'
import type { CategoryView } from './types/maxx'
import { SiteHeader, UtilityBar } from './components/layout/SiteHeader'
import { MobileHelp, SiteFooter } from './components/layout/SiteFooter'
import { BottomNav } from './components/layout/BottomNav'
import { CartDrawer } from './components/cart/CartDrawer'
import { HomePage } from './pages/HomePage'
import { MaxxCatalogPage } from './pages/MaxxCatalogPage'
import { ProductPage } from './pages/ProductPage'
import { FinderPage } from './pages/FinderPage'
import { OrdersPage } from './pages/OrdersPage'
import { TrackOrderPage } from './pages/TrackOrderPage'
import { InfoPage } from './pages/InfoPage'
import { WishlistPage } from './pages/WishlistPage'
import type { MaxxCatalogOptions } from './lib/maxx-api'

/** Home owns its catalog subscription so other routes do not fetch it. */
function HomeRoute({
  categories,
  onSelectCategory,
  options,
}: {
  categories: CategoryView[]
  onSelectCategory: (id: string) => void
  options: MaxxCatalogOptions | null
}) {
  const { products, loading, error, retry } = useMaxxCatalog({ limit: '8', sort: 'recommended' })
  return (
    <HomePage
      categories={categories}
      products={products.map(mapMaxxCatalogProduct)}
      loading={loading}
      error={error}
      onRetry={retry}
      onSelectCategory={onSelectCategory}
      catalogOptions={options}
    />
  )
}

function Shell() {
  const [location, setLocation] = useState(currentLocation)
  const route = useMemo(() => parseRoute(location.pathname), [location.pathname])
  const search = useMemo(() => new URLSearchParams(location.search), [location.search])
  const { data: catalogOptions, error: optionsError, retry: retryOptions } = useMaxxCatalogOptions()
  const categories: CategoryView[] = catalogOptions?.categories.map((item) => ({ id: item.id, name: item.name, handle: null, parentId: item.parent_category_id })) ?? []

  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '')
  const [categoryId, setCategoryId] = useState(
    () => new URLSearchParams(window.location.search).get('category') ?? '',
  )

  useEffect(() => subscribeToRoute(() => setLocation(currentLocation())), [])

  useEffect(() => {
    if (route.name !== 'catalog') return
    setQuery(search.get('q') ?? '')
    setCategoryId(search.get('category') ?? '')
  }, [route.name, search])

  useEffect(() => {
    if (!location.hash) return
    const target = document.getElementById(location.hash.replace('#', ''))
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [location.hash, location.pathname])

  const catalogUrl = useCallback((nextQuery: string, nextCategory: string) => {
    const params = new URLSearchParams()
    if (nextQuery.trim()) params.set('q', nextQuery.trim())
    if (nextCategory) params.set('category', nextCategory)
    return `/products${params.toString() ? `?${params}` : ''}`
  }, [])

  const updateCatalogUrl = useCallback(
    (nextQuery: string, nextCategory: string, replace: boolean) => {
      navigate(catalogUrl(nextQuery, nextCategory), { replace, keepScroll: replace })
    },
    [catalogUrl],
  )

  const submitSearch = () => {
    updateCatalogUrl(query, categoryId, route.name === 'catalog')
    if (route.name !== 'catalog') setLocation(currentLocation())
  }

  const selectCategory = useCallback(
    (id: string) => {
      setCategoryId(id)
      if (route.name === 'catalog') updateCatalogUrl(query, id, true)
      else navigate(catalogUrl('', id))
    },
    [catalogUrl, query, route.name, updateCatalogUrl],
  )

  return (
    <>
      <UtilityBar />
      <SiteHeader
        categories={categories}
        query={query}
        onQueryChange={setQuery}
        onSearchSubmit={submitSearch}
        selectedCategoryId={categoryId}
        onSelectCategory={selectCategory}
      />
      <main id="top">
        <div className="page-width">
          {route.name === 'home' && <HomeRoute categories={categories} onSelectCategory={selectCategory} options={catalogOptions} />}
          {route.name === 'catalog' && (
            <MaxxCatalogPage search={search} options={catalogOptions} optionsError={optionsError} retryOptions={retryOptions} />
          )}
          {route.name === 'product' && <ProductPage productId={route.id} />}
          {route.name === 'finder' && <FinderPage />}
          {route.name === 'orders' && <OrdersPage orderId={route.id} />}
          {route.name === 'track' && <TrackOrderPage />}
          {route.name === 'info' && <InfoPage page={route.page} />}
          {route.name === 'wishlist' && <WishlistPage />}
        </div>
      </main>
      <SiteFooter />
      <MobileHelp />
      <BottomNav />
      <CartDrawer />
    </>
  )
}

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <OrdersProvider>
          <CartProvider>
            <AuthProvider>
              <WishlistProvider>
                <Shell />
              </WishlistProvider>
            </AuthProvider>
          </CartProvider>
        </OrdersProvider>
      </ToastProvider>
    </LanguageProvider>
  )
}
