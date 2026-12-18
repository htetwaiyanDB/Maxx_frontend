import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Heart, ImageOff, Minus, Plus, ShieldCheck, ShoppingCart, TriangleAlert } from 'lucide-react'
import { categoryLabel, fillTemplate, productOptionLabel } from '../i18n'
import { findMatchingVariant, getRegion, mapStoreProduct, variantMatches } from '../lib/catalog'
import { getProductAttributes, getProductCompatibility, getQuantityPriceTier, getStoreProduct, type MaxxProductAttribute } from '../lib/maxx-api'
import { describeError } from '../lib/errors'
import { navigate } from '../lib/router'
import { supportTelLink, supportViberLink } from '../lib/support'
import type { MaxxCompatibility, ProductView } from '../types/maxx'
import { useCart } from '../contexts/CartContext'
import { useLanguage } from '../contexts/LanguageContext'
import { useToast } from '../contexts/ToastContext'
import { useWishlist } from '../contexts/WishlistContext'
import { useDebouncedValue } from '../hooks/useCatalog'
import { ErrorState, SkeletonLines } from '../components/common/States'

const stripTags = (value: string | null) =>
  value ? value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : ''

export function ProductPage({ productId }: { productId: string }) {
  const { t, language, formatPrice } = useLanguage()
  const cart = useCart()
  const wishlist = useWishlist()
  const { notify } = useToast()

  const [product, setProduct] = useState<ProductView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [selection, setSelection] = useState<Record<string, string>>({})
  const [quantity, setQuantity] = useState(1)
  const [imageIndex, setImageIndex] = useState(0)
  const [tier, setTier] = useState<{ applied: boolean; unitPrice: number | null; minQty: number | null } | null>(null)
  const [tierError, setTierError] = useState('')
  const [compatibility, setCompatibility] = useState<MaxxCompatibility[]>([])
  const [compatibilityError, setCompatibilityError] = useState('')
  const [attributes, setAttributes] = useState<MaxxProductAttribute[]>([])

  useEffect(() => {
    let active = true
    setAttributes([])
    void getProductAttributes(productId).then((result) => {
      if (active) setAttributes(result.fields)
    }).catch(() => {})
    return () => { active = false }
  }, [productId])

  const debouncedQuantity = useDebouncedValue(quantity, 400)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setSelection({})
    setQuantity(1)
    setImageIndex(0)

    const load = async () => {
      const region = await getRegion()
      const fresh = await getStoreProduct(productId, region.id)
      return fresh ? mapStoreProduct(fresh) : null
    }

    load()
      .then((value) => {
        if (cancelled) return
        setProduct(value)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(caught)
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [productId, loadAttempt])

  const variant = useMemo(
    () => (product ? findMatchingVariant(product.variants, selection, product.options) : null),
    [product, selection],
  )

  useEffect(() => {
    const stock = variant?.inventoryQuantity
    if (stock != null && stock > 0) setQuantity((value) => Math.min(value, stock))
  }, [variant])

  useEffect(() => {
    if (!variant) {
      setTier(null)
      return
    }
    let cancelled = false
    setTier(null)
    setTierError('')
    getQuantityPriceTier(variant.id, debouncedQuantity)
      .then((result) => {
        if (cancelled) return
        const tierRecord = result.tier as { min_qty?: number } | null
        setTier({
          applied: Boolean(result.tier_applied) && result.unit_price_mmk != null,
          unitPrice: result.unit_price_mmk,
          minQty: tierRecord?.min_qty ?? null,
        })
      })
      .catch((caught: unknown) => {
        if (!cancelled) setTierError(describeError(caught, language, ''))
      })
    return () => {
      cancelled = true
    }
  }, [debouncedQuantity, language, variant])

  // Fitment list for this product (F14); the badge label comes from the row's
  // `verification_code` so an unchecked fitment never reads as confirmed.
  useEffect(() => {
    let cancelled = false
    setCompatibilityError('')
    getProductCompatibility({ product_id: productId })
      .then(({ compatibilities }) => {
        if (!cancelled) setCompatibility(compatibilities)
      })
      .catch((caught: unknown) => {
        if (!cancelled) setCompatibilityError(describeError(caught, language, ''))
      })
    return () => {
      cancelled = true
    }
  }, [language, productId])

  if (loading) {
    return (
      <section className="product-detail" aria-busy="true">
        <div className="pd-gallery">
          <div className="skeleton skeleton-hero" />
        </div>
        <div className="pd-info">
          <SkeletonLines count={5} />
        </div>
      </section>
    )
  }

  if (error) {
    return (
      <ErrorState
        message={t.loadProductsError}
        retryLabel={t.retry}
        onRetry={() => setLoadAttempt((value) => value + 1)}
      />
    )
  }

  if (!product) {
    return (
      <div className="empty-state">
        <ImageOff size={25} aria-hidden="true" />
        <h3>{t.productNotFound}</h3>
        <p>{t.productNotFoundText}</p>
        <button type="button" onClick={() => navigate('/products')}>
          {t.backToCatalog}
        </button>
      </div>
    )
  }

  const images = product.images.slice(0, 4)
  const saved = wishlist.has(product.id)
  const stock = variant?.inventoryQuantity ?? null
  const soldOut = !variant || (stock != null && stock <= 0)
  const price = variant?.price ?? product.price
  const originalPrice = variant?.originalPrice ?? product.originalPrice
  const discountPercent =
    originalPrice && price > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0
  const effectiveUnitPrice = tier?.applied && tier.unitPrice != null ? tier.unitPrice : price
  const maxQuantity = stock != null && stock > 0 ? stock : 99
  const description = stripTags(product.description)

  const optionValueAvailable = (optionId: string, value: string) =>
    product.variants.some((candidate) => {
      if (candidate.inventoryQuantity != null && candidate.inventoryQuantity <= 0) return false
      return variantMatches(candidate, { ...selection, [optionId]: value }, product.options)
    })

  return (
    <div className="product-detail">
      <div className="pd-gallery">
        <div className="pd-main-image">
          {images.length ? (
            <img
              src={images[imageIndex] ?? images[0]}
              alt={language === 'my' ? product.titleMy || product.title : product.title}
              loading="eager"
              decoding="async"
              onError={(event) => {
                event.currentTarget.style.visibility = 'hidden'
              }}
            />
          ) : (
            <span className="product-image-fallback">
              <ImageOff size={26} aria-hidden="true" /> {t.imageFallback}
            </span>
          )}
          {discountPercent > 0 && <span className="pd-discount">-{discountPercent}%</span>}
        </div>
        {images.length > 1 && (
          <div className="pd-thumbs" role="group" aria-label={t.imageFallback}>
            {images.map((image, index) => (
              <button
                key={image}
                type="button"
                className={index === imageIndex ? 'is-active' : ''}
                onClick={() => setImageIndex(index)}
                aria-label={`${language === 'my' ? product.titleMy || product.title : product.title} ${index + 1}`}
                aria-pressed={index === imageIndex}
              >
                <img src={image} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pd-info">
        <a
          className="pd-back"
          href="/products"
          onClick={(event) => {
            event.preventDefault()
            navigate('/products')
          }}
        >
          ← {t.backToCatalog}
        </a>
        <span className="product-brand">
          {product.brand}
          {product.categoryName ? ` · ${categoryLabel(product.categoryName, language)}` : ''}
        </span>
        <h1>{language === 'my' ? product.titleMy || product.title : product.title}</h1>

        <div className="pd-meta">
          <span>
            {t.sku}: <strong>{variant?.sku ?? product.sku ?? '—'}</strong>
          </span>
          <span>
            {t.brandLabel}: <strong>{product.brand}</strong>
          </span>
        </div>

        <div className="pd-price">
          <strong>{formatPrice(effectiveUnitPrice)}</strong>
          {originalPrice && originalPrice > price && <s>{formatPrice(originalPrice)}</s>}
        </div>

        <p className={soldOut ? 'pd-stock is-out' : 'pd-stock'}>
          {soldOut
            ? t.outOfStock
            : stock != null && stock <= 5
              ? fillTemplate(t.lowStock, { count: stock })
              : stock == null
                ? t.stockUnknown
                : t.inStock}
        </p>

        {product.options.length > 0 && (
          <div className="pd-options">
            <h2>{t.optionsTitle}</h2>
            {product.options.map((option) => (
              <fieldset key={option.id}>
                <legend>{productOptionLabel(option.title, language)}</legend>
                <div className="pd-option-values">
                  {option.values.map((value) => {
                    const active = selection[option.id] === value
                    const available = optionValueAvailable(option.id, value)
                    return (
                      <button
                        key={value}
                        type="button"
                        className={active ? 'is-active' : ''}
                        disabled={!available}
                        aria-pressed={active}
                        onClick={() => setSelection((current) => ({ ...current, [option.id]: value }))}
                      >
                        {productOptionLabel(value, language)}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            ))}
            {!variant && <p className="checkout-error">{t.variantUnavailable}</p>}
          </div>
        )}

        <div className="pd-quantity">
          <span>{t.quantity}</span>
          <div className="quantity-controls">
            <button
              type="button"
              onClick={() => setQuantity((value) => Math.max(1, value - 1))}
              disabled={quantity <= 1}
              aria-label={t.remove}
            >
              <Minus size={13} aria-hidden="true" />
            </button>
            <span aria-live="polite">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
              disabled={quantity >= maxQuantity}
              aria-label={t.addToCart}
            >
              <Plus size={13} aria-hidden="true" />
            </button>
          </div>
          {stock != null && stock > 0 && stock <= 10 && (
            <span className="pd-max">{fillTemplate(t.maxQuantity, { count: stock })}</span>
          )}
        </div>

        <div className="pd-tier" aria-live="polite">
          <h3>{t.tierTitle}</h3>
          {tier?.applied && tier.unitPrice != null ? (
            <p>
              {fillTemplate(t.tierApplied, {
                qty: tier.minQty ?? quantity,
                price: formatPrice(tier.unitPrice),
              })}
            </p>
          ) : (
            <p>{tierError || t.tierNotApplied}</p>
          )}
          <small>{t.tierNote}</small>
        </div>

        <div className="pd-actions">
          <button
            className="checkout-button"
            type="button"
            disabled={soldOut || cart.isBusy}
            onClick={async () => {
              if (!variant) return
              if (await cart.addItem({ variantId: variant.id, quantity })) cart.openCart('cart')
            }}
          >
            <ShoppingCart size={16} aria-hidden="true" /> {t.addToCart}
          </button>
          <button
            className={saved ? 'pd-wish is-saved' : 'pd-wish'}
            type="button"
            aria-pressed={saved}
            onClick={() => {
              const added = wishlist.toggle(product.id)
              notify(added ? t.wishlistAdded : t.wishlistRemoved)
            }}
          >
            <Heart size={16} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />{' '}
            {saved ? t.wishlistRemove : t.wishlistAdd}
          </button>
        </div>

        <section className="pd-compatibility">
          <h2>{t.compatibilityTitle}</h2>
          {compatibility.length ? (
            <>
              <ul className="compat-list">
                {compatibility.map((row) => (
                  <li key={row.id || `${row.brand_id}-${row.model_id ?? ''}`}>
                    <strong>
                      {[row.brand_name, row.model_name].filter(Boolean).join(' ') || '—'}
                      {row.variant ? ` · ${row.variant}` : ''}
                    </strong>
                    <span className={row.is_guaranteed ? 'is-guaranteed' : 'is-unverified'}>
                      {row.is_guaranteed ? (
                        <>
                          <ShieldCheck size={13} aria-hidden="true" /> {t.compatibilityGuaranteed}
                        </>
                      ) : (
                        <>
                          <TriangleAlert size={13} aria-hidden="true" /> {t.compatibilityConfirmWithShop}
                        </>
                      )}
                    </span>
                    {row.year_from && (
                      <span>
                        {fillTemplate(t.finderYears, {
                          from: row.year_from,
                          to: row.year_to ?? row.year_from,
                        })}
                      </span>
                    )}
                    {row.notes && <span>{row.notes}</span>}
                  </li>
                ))}
              </ul>
              <p className="checkout-hint">{t.compatibilitySourceNote}</p>
            </>
          ) : (
            <p className="filter-note">{compatibilityError || t.compatibilityEmpty}</p>
          )}
        </section>

        {attributes.some((field) => field.value_my || field.value_en || field.value) && <section className="pd-description">
          <h2>{language === 'my' ? 'á€‘á€¯á€á€ºá€€á€¯á€”á€ºá€¡á€á€»á€€á€ºá€¡á€œá€€á€ºá€™á€»á€¬á€¸' : 'Specifications'}</h2>
          <dl className="detail-list">{attributes.filter((field) => field.value_my || field.value_en || field.value).map((field) => <div key={field.key}>
            <dt>{language === 'my' ? field.label_my : field.label_en || field.label_my}</dt>
            <dd>{(language === 'my' ? field.value_my : field.value_en) || field.value_en || field.value_my || String(field.value?.raw ?? '')}</dd>
          </div>)}</dl>
        </section>}

        {description && (
          <section className="pd-description">
            <h2>{t.descriptionTitle}</h2>
            <p>{description}</p>
          </section>
        )}

        <div className="pd-support">
          <p>{t.productSupport}</p>
          <a href={supportTelLink}>{t.hotlineNumber}</a>
          <a className="pd-support-viber" href={supportViberLink}>
            {t.viberSupport} <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  )
}
