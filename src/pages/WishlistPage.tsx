import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { useLanguage } from '../contexts/LanguageContext'
import { useAuth } from '../contexts/AuthContext'
import { useWishlist } from '../contexts/WishlistContext'
import { getStoreProductsByIds, getStoreRegion } from '../lib/maxx-api'
import { mapStoreProduct } from '../lib/catalog'
import { navigate } from '../lib/router'
import type { ProductView } from '../types/maxx'
import { ProductGrid } from '../components/product/ProductCard'
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/common/States'

export function WishlistPage() {
  const { t, language } = useLanguage()
  const { isAuthenticated } = useAuth()
  const { ids } = useWishlist()
  const [products, setProducts] = useState<ProductView[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const idsKey = ids.join('|')

  useEffect(() => {
    if (!ids.length) {
      setProducts([])
      setLoading(false)
      setError(false)
      return
    }
    let active = true
    setLoading(true)
    setError(false)
    void (async () => {
      const region = await getStoreRegion()
      const rows = await getStoreProductsByIds(ids, region.id)
      if (!active) return
      const byId = new Map(rows.map((row) => [row.id, mapStoreProduct(row)]))
      setProducts(ids.flatMap((id) => {
        const product = byId.get(id)
        return product ? [product] : []
      }))
      setLoading(false)
    })().catch(() => {
      if (active) { setError(true); setLoading(false) }
    })
    return () => { active = false }
    // idsKey represents the saved product ids in their display order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, attempt])

  return <>
    <div className="catalog-heading">
      <span className="eyebrow">{t.wishlist}</span>
      <h1>{t.wishlistTitle}</h1>
      <p className="catalog-intro">{isAuthenticated ? (language === 'my' ? 'သင့်အကောင့်တွင် သိမ်းထားသော ပစ္စည်းများ။' : 'Products saved to your account.') : t.wishlistIntro}</p>
    </div>
    {loading ? <ProductGridSkeleton count={4} /> : error ? (
      <ErrorState message={t.loadProductsError} onRetry={() => setAttempt((value) => value + 1)} retryLabel={t.retry} />
    ) : products.length ? <section className="products-section"><ProductGrid products={products} /></section> : (
      <EmptyState icon={<Heart size={25} aria-hidden="true" />} title={t.wishlistEmpty}
        text={t.wishlistEmptyText} actionLabel={t.catalog} onAction={() => navigate('/products')} />
    )}
  </>
}
