import { useState, type MouseEvent } from 'react'
import { Heart, ImageOff, Plus } from 'lucide-react'
import { categoryLabel } from '../../i18n'
import { interceptNavigation, navigate } from '../../lib/router'
import type { ProductView } from '../../types/maxx'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useToast } from '../../contexts/ToastContext'
import { useWishlist } from '../../contexts/WishlistContext'

type ProductCardProps = { product: ProductView; index?: number; stagger?: boolean }

/**
 * One card, one action.
 *
 * The frame is a fixed square so a grid keeps its rhythm whatever the photo
 * ratio; the title clamps to two lines; the price is the MMK figure; and the
 * only button that is not an icon is "add to cart". The photo carousel that
 * used to live on the card is gone — the product page owns gallery duty.
 */
export function ProductCard({ product, index = 0, stagger = false }: ProductCardProps) {
  const { t, language, formatPrice } = useLanguage()
  const { addItem, isBusy } = useCart()
  const wishlist = useWishlist()
  const { notify } = useToast()
  const [imageBroken, setImageBroken] = useState(false)

  const image = product.images[0]
  const displayTitle = language === 'my' ? product.titleMy || product.title : product.title
  const href = `/product/${product.id}`
  const variant = product.variants.find((entry) => entry.inventoryQuantity == null || entry.inventoryQuantity > 0)
  const hasPrice = product.price > 0
  const saved = wishlist.has(product.id)
  const discountPercent =
    product.originalPrice && product.price > 0
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0
  const badge = !product.inStock ? t.outOfStock : discountPercent > 0 ? `-${discountPercent}%` : ''

  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    navigate(href)
  }

  const add = async () => {
    if (!variant || !product.inStock) return
    await addItem({ variantId: variant.id, quantity: 1 })
  }

  return (
    <article className="product-card" style={stagger ? { animationDelay: `${index * 70}ms` } : undefined}>
      <div className="product-media">
        <a href={href} onClick={open} className="product-image-link" aria-label={displayTitle}>
          {image && !imageBroken ? (
            <img
              src={image}
              alt={displayTitle}
              loading={stagger && index < 4 ? 'eager' : 'lazy'}
              decoding="async"
              onError={() => setImageBroken(true)}
            />
          ) : (
            <span className="product-image-fallback">
              <ImageOff size={22} aria-hidden="true" /> {t.imageFallback}
            </span>
          )}
        </a>

        {badge && <span className={`product-tag${product.inStock ? '' : ' sold-out'}`}>{badge}</span>}

        <button
          type="button"
          className={saved ? 'product-wish is-saved' : 'product-wish'}
          aria-label={saved ? t.wishlistRemove : t.wishlistAdd}
          aria-pressed={saved}
          onClick={() => {
            const added = wishlist.toggle(product.id)
            notify(added ? t.wishlistAdded : t.wishlistRemoved)
          }}
        >
          <Heart size={15} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="product-info">
        <span className="product-brand">
          {product.brand && (
            <>
              {product.brand} <span>·</span>{' '}
            </>
          )}
          {categoryLabel(product.categoryName, language)}
        </span>
        {product.compatibility && <span className="product-fitment">
          {product.compatibility.is_guaranteed ? t.compatibilityGuaranteed : product.compatibility.type === 'universal' ? (language === 'my' ? 'ဆိုင်ကယ်အမျိုးမျိုးအတွက်' : 'Universal fit') : t.compatibilityConfirmWithShop}
        </span>}
        <h3>
          <a href={href} onClick={open}>
            {displayTitle}
          </a>
        </h3>
        <div className="product-price">
          <strong>{hasPrice ? formatPrice(product.price) : t.priceUnavailable}</strong>
          {hasPrice && product.originalPrice && (
            <s className="product-original-price">{formatPrice(product.originalPrice)}</s>
          )}
        </div>
        <button
          className="product-add"
          type="button"
          aria-label={`${displayTitle} — ${!hasPrice ? t.priceUnavailable : t.addToCart}`}
          disabled={!variant || variant.price <= 0 || !product.inStock || isBusy}
          onClick={() => void add()}
        >
          <Plus size={15} aria-hidden="true" />
          <span>{!hasPrice ? t.priceUnavailable : product.inStock ? t.addToCart : t.outOfStock}</span>
        </button>
      </div>
    </article>
  )
}

export function ProductGrid({ products, stagger = false }: { products: ProductView[]; stagger?: boolean }) {
  return (
    <div className={`product-grid${stagger ? ' catalog-cascade' : ''}`}>
      {products.map((product, index) => (
        <ProductCard product={product} index={index} stagger={stagger} key={product.id} />
      ))}
    </div>
  )
}
