import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthProvider } from './contexts/AuthContext'
import { CartProvider } from './contexts/CartContext'
import { LanguageProvider } from './contexts/LanguageContext'
import { OrdersProvider } from './contexts/OrdersContext'
import { ToastProvider } from './contexts/ToastContext'
import { WishlistProvider } from './contexts/WishlistContext'
import { useLanguage } from './contexts/LanguageContext'
import { useMaxxCatalog, useMaxxCatalogOptions } from './hooks/useMaxxCatalog'
import { mapMaxxCatalogProduct } from './lib/maxx-catalog-view'
import { currentLocation, navigate, parseRoute, subscribeToRoute } from './lib/router'
import type { CategoryView } from './types/maxx'
import { SiteHeader, UtilityBar } from './components/layout/SiteHeader'
import { MobileHelp, SiteFooter } from './components/layout/SiteFooter'
import { BottomNav } from './components/layout/BottomNav'
import { CartDrawer } from './components/cart/CartDrawer'
import { HomePage } from './pages/HomePage'
import type { MaxxCatalogOptions } from './lib/maxx-api'

const MaxxCatalogPage = lazy(() => import('./pages/MaxxCatalogPage').then((module) => ({ default: module.MaxxCatalogPage })))
const ProductPage = lazy(() => import('./pages/ProductPage').then((module) => ({ default: module.ProductPage })))
const FinderPage = lazy(() => import('./pages/FinderPage').then((module) => ({ default: module.FinderPage })))
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((module) => ({ default: module.OrdersPage })))
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage').then((module) => ({ default: module.TrackOrderPage })))
const InfoPage = lazy(() => import('./pages/InfoPage').then((module) => ({ default: module.InfoPage })))
const WishlistPage = lazy(() => import('./pages/WishlistPage').then((module) => ({ default: module.WishlistPage })))

class RouteLoadBoundary extends Component<{ children: ReactNode; message: string; retryLabel: string }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  render() {
    if (this.state.failed) return <div className="route-loading" role="alert"><p>{this.props.message}</p><button type="button" onClick={() => window.location.reload()}>{this.props.retryLabel}</button></div>
    return this.props.children
  }
}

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

function shouldShowIntro() {
  if (parseRoute(currentLocation().pathname).name !== 'home') return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return window.sessionStorage.getItem('maxx.intro.seen') !== 'true'
  } catch {
    return true
  }
}

function Shell() {
  const { language } = useLanguage()
  const [location, setLocation] = useState(currentLocation)
  const route = useMemo(() => parseRoute(location.pathname), [location.pathname])
  const [showIntro, setShowIntro] = useState(shouldShowIntro)
  const search = useMemo(() => new URLSearchParams(location.search), [location.search])
  const { data: catalogOptions, error: optionsError, retry: retryOptions } = useMaxxCatalogOptions()
  const categories: CategoryView[] = catalogOptions?.categories.map((item) => ({ id: item.id, name: item.name, handle: null, parentId: item.parent_category_id })) ?? []

  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '')
  const [categoryId, setCategoryId] = useState(
    () => new URLSearchParams(window.location.search).get('category') ?? '',
  )

  useEffect(() => subscribeToRoute(() => setLocation(currentLocation())), [])

  useEffect(() => {
    if (!showIntro) return
    try { window.sessionStorage.setItem('maxx.intro.seen', 'true') } catch { /* Storage may be unavailable. */ }
  }, [showIntro])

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
      {showIntro && (
        <div
          className="site-intro"
          aria-hidden="true"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setShowIntro(false)
          }}
        >
          <img className="site-intro-logo" src={`${import.meta.env.BASE_URL}max-x-logo-on-light.png`} alt="" />
        </div>
      )}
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
          <RouteLoadBoundary key={location.pathname} message={language === 'my' ? 'စာမျက်နှာကို ဖွင့်မရပါ။ ထပ်စမ်းကြည့်ပါ။' : 'Page could not load. Please try again.'} retryLabel={language === 'my' ? 'ထပ်စမ်းပါ' : 'Try again'}>
          <Suspense fallback={<div className="route-loading" role="status">{language === 'my' ? 'စာမျက်နှာ ဖွင့်နေသည်…' : 'Loading page…'}</div>}>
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
          </Suspense>
          </RouteLoadBoundary>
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
