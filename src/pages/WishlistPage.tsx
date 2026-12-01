import { Heart } from 'lucide-react'
import { useCatalog } from '../hooks/useCatalog'
import { useLanguage } from '../contexts/LanguageContext'
import { useWishlist } from '../contexts/WishlistContext'
import { ProductGrid } from '../components/product/ProductCard'
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/common/States'

export function WishlistPage() {
  const { t } = useLanguage()
  const { ids } = useWishlist()
  const { data, loading, error, reload } = useCatalog()

  const products = (data?.products ?? []).filter((product) => ids.includes(product.id))

  return (
    <>
      <div className="catalog-heading">
        <span className="eyebrow">{t.wishlist}</span>
        <h1>{t.wishlistTitle}</h1>
        <p className="catalog-intro">{t.wishlistIntro}</p>
        <p className="filter-note">{t.wishlistAccountGap}</p>
      </div>

      {loading && !data ? (
        <ProductGridSkeleton count={4} />
      ) : error && !data ? (
        <ErrorState message={t.loadProductsError} onRetry={reload} retryLabel={t.retry} />
      ) : products.length ? (
        <section className="products-section">
          <ProductGrid products={products} />
        </section>
      ) : (
        <EmptyState
          icon={<Heart size={25} aria-hidden="true" />}
          title={t.wishlistEmpty}
          text={t.wishlistEmptyText}
          actionLabel={t.catalog}
          onAction={() => {
            window.location.assign('/products')
          }}
        />
      )}
    </>
  )
}
