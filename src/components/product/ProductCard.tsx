import { useState, type MouseEvent } from 'react'
import { ArrowLeft, ArrowRight, Heart, ImageOff, Plus } from 'lucide-react'
import { categoryLabel } from '../../i18n'
import { interceptNavigation, navigate } from '../../lib/router'
import type { ProductView } from '../../types/maxx'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useToast } from '../../contexts/ToastContext'
import { useWishlist } from '../../contexts/WishlistContext'

type ProductCardProps = { product: ProductView; index?: number }

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { t, language, formatPrice } = useLanguage()
  const { addItem, isBusy } = useCart()
  const wishlist = useWishlist()
  const { notify } = useToast()
  const [imageIndex, setImageIndex] = useState(0)

  const images = product.images.slice(0, 4)
  const href = `/product/${product.id}`
  const variant = product.variants[0]
  const saved = wishlist.has(product.id)
  const discountPercent =
    product.originalPrice && product.price > 0
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0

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
    <article className="product-card" style={{ animationDelay: `${index * 45}ms` }}>
      <div className="product-image-wrap">
        <a href={href} onClick={open} className="product-image-link" aria-label={product.title}>
          {images.length ? (
            <img
              src={images[imageIndex] ?? images[0]}
              alt={product.title}
              loading="lazy"
              decoding="async"
              onError={(event) => {
                event.currentTarget.style.visibility = 'hidden'
              }}
            />
          ) : (
            <span className="product-image-fallback">
              <ImageOff size={22} aria-hidden="true" /> {t.imageFallback}
            </span>
          )}
        </a>
        {images.length > 1 && (
          <>
            <button
              className="product-image-arrow prev"
              type="button"
              aria-label={t.back}
              onClick={() => setImageIndex((current) => (current - 1 + images.length) % images.length)}
            >
              <ArrowLeft size={15} aria-hidden="true" />
            </button>
            <button
              className="product-image-arrow next"
              type="button"
              aria-label={t.viewAll}
              onClick={() => setImageIndex((current) => (current + 1) % images.length)}
            >
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </>
        )}
        <span className={`product-tag ${product.inStock ? '' : 'sold-out'}`}>
          {!product.inStock
            ? t.outOfStock
            : discountPercent > 0
              ? `-${discountPercent}%`
              : product.isBestSeller
                ? t.bestSellers
                : categoryLabel(product.categoryName, language)}
        </span>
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
        <button
          className="quick-add"
          type="button"
          aria-label={`${product.title} — ${t.addToCart}`}
          disabled={!product.inStock || isBusy}
          onClick={() => void add()}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
        {images.length > 1 && (
          <span className="image-index">
            {imageIndex + 1} / {images.length}
          </span>
        )}
      </div>
      <div className="product-info">
        <span className="product-brand">
          {product.brand} <span>·</span> {categoryLabel(product.categoryName, language)}
        </span>
        <h3>
          <a href={href} onClick={open}>
            {product.title}
          </a>
        </h3>
        <div className="product-bottom">
          <strong>{formatPrice(product.price)}</strong>
          {product.originalPrice && (
            <s className="product-original-price">{formatPrice(product.originalPrice)}</s>
          )}
          <button type="button" aria-label={`${product.title} — ${t.addToCart}`} disabled={!product.inStock || isBusy} onClick={() => void add()}>
            <Plus size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  )
}

export function ProductGrid({ products }: { products: ProductView[] }) {
  return (
    <div className="product-grid">
      {products.map((product, index) => (
        <ProductCard product={product} index={index} key={product.id} />
      ))}
    </div>
  )
}
