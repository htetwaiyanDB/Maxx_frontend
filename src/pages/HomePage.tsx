import { useState, type MouseEvent } from 'react'
import {
  ArrowRight,
  Bike,
  Briefcase,
  Check,
  Headphones,
  Lightbulb,
  Lock,
  PackageCheck,
  Shirt,
  Shield,
  Smartphone,
  Sparkles,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react'
import { categoryLabel } from '../i18n'
import { interceptNavigation, navigate } from '../lib/router'
import { supportTelLink, supportViberLink } from '../lib/support'
import type { CategoryView, ProductView } from '../types/maxx'
import { useLanguage } from '../contexts/LanguageContext'
import { ProductGrid } from '../components/product/ProductCard'
import { ErrorState, ProductGridSkeleton } from '../components/common/States'

const HERO_IMAGES = ['photo-1558981806-ec527fa84c39', 'photo-1558981403-c5f9899a28bc', 'photo-1558981782-8d4c5fbaa1b7']
const FALLBACK_BRANDS = ['HJC', 'OXFORD', 'GIVI', 'MOTUL', 'PUIG', 'KAPPA', 'MAXX']
const CATEGORY_ICONS = [Shield, Shirt, Briefcase, Lightbulb, Smartphone, Lock, Sparkles, Wrench]
const BENEFIT_ICONS = [Truck, Zap, PackageCheck, Check, Headphones]

type HomePageProps = {
  categories: CategoryView[]
  products: ProductView[]
  loading: boolean
  error: unknown
  onRetry: () => void
  onSelectCategory: (id: string) => void
}

export function HomePage({ categories, products, loading, error, onRetry, onSelectCategory }: HomePageProps) {
  const { t, language } = useLanguage()
  const [activeSlide, setActiveSlide] = useState(0)

  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    navigate(to)
  }

  const bestSellers = products.filter((product) => product.isBestSeller)
  const primary = (bestSellers.length ? bestSellers : products).slice(0, 4)
  const secondary = products.filter((product) => !primary.includes(product)).slice(0, 4)
  const brands = [...new Set(products.map((product) => product.brand))].slice(0, 7)

  return (
    <>
      <section className="hero-grid" aria-label={t.shopCategories}>
        <aside className="category-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{t.categoryEyebrow}</span>
              <h2>{t.shopCategories}</h2>
            </div>
            <Sparkles size={17} aria-hidden="true" />
          </div>
          <div className="category-list">
            {categories.slice(0, 8).map((category, index) => {
              const Icon = CATEGORY_ICONS[index % CATEGORY_ICONS.length]
              return (
                <button key={category.id} type="button" onClick={() => onSelectCategory(category.id)}>
                  <span className="category-icon">
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span>{categoryLabel(category.name, language)}</span>
                  <span className="category-index">0{index + 1}</span>
                </button>
              )
            })}
            {!categories.length && <p className="state-inline">{t.loadingReviewsHint}</p>}
          </div>
          <a className="category-footer" href="/products" onClick={go('/products')}>
            {t.browseCategories} <ArrowRight size={15} aria-hidden="true" />
          </a>
        </aside>

        <section
          className="hero-banner"
          style={{ backgroundImage: `url(https://images.unsplash.com/${HERO_IMAGES[activeSlide]}?auto=format&fit=crop&w=1600&q=85)` }}
          aria-label={t.carouselLabel}
        >
          <div className="banner-overlay" />
          <div className="banner-grain" />
          <div className="banner-content" key={activeSlide}>
            <div className="banner-kicker">
              <span className="kicker-line" />
              {t.slideEyebrows[activeSlide]}
              <span className="kicker-line" />
            </div>
            <h1>
              {t.slideTitles[activeSlide].split('\n').map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <p>{t.slideTexts[activeSlide]}</p>
            <button className="banner-cta" type="button" onClick={() => navigate('/products')}>
              {t.slideActions[activeSlide]} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="banner-meta">
            <span>01 — 03</span>
            <span>{t.heroMeta}</span>
            <span>EST. MMXX</span>
          </div>
          <div className="slide-controls">
            {t.slideEyebrows.map((label, index) => (
              <button
                key={label}
                className={index === activeSlide ? 'active' : ''}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={label}
                aria-pressed={index === activeSlide}
              >
                <span>{label}</span>
                <i />
              </button>
            ))}
          </div>
        </section>

        <aside className="benefits-panel" id="help">
          <div className="benefits-heading">
            <span className="eyebrow">{t.promise}</span>
            <h2>{t.promiseTitle}</h2>
          </div>
          <div className="benefit-list">
            {BENEFIT_ICONS.map((Icon, index) => (
              <div className="benefit-row" key={t.benefits[index]}>
                <span className="benefit-icon">
                  <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <h3>{t.benefits[index]}</h3>
                  <p>{t.benefitText[index]}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="benefit-footnote">{t.terms}</p>
        </aside>
      </section>

      <section className="promo-strip" aria-label={t.promoBadge}>
        <div>
          <span className="eyebrow">{t.promoBadge}</span>
          <h2>{t.promoTitle}</h2>
          <p>{t.promoText}</p>
        </div>
        <a className="promo-cta" href="/products" onClick={go('/products')}>
          {t.catalog} <ArrowRight size={15} aria-hidden="true" />
        </a>
      </section>

      <section className="brand-section" aria-label={t.trusted}>
        <div className="brand-intro">
          <span className="eyebrow">{t.trusted}</span>
          <span>{t.brandsCarry}</span>
        </div>
        <div className="brand-rail">
          {(brands.length ? brands : FALLBACK_BRANDS).map((brand, index) => (
            <div className={`brand-tile brand-${index % 7}`} key={brand}>
              <span>{brand}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="finder-teaser" aria-labelledby="finder-title">
        <div className="finder-teaser-art" aria-hidden="true">
          <Bike size={110} strokeWidth={0.7} />
        </div>
        <div>
          <span className="eyebrow">{t.finder}</span>
          <h2 id="finder-title">{t.finderTitle}</h2>
          <p>{t.finderText}</p>
        </div>
        <a className="promo-cta" href="/finder" onClick={go('/finder')}>
          {t.finderCta} <ArrowRight size={15} aria-hidden="true" />
        </a>
      </section>

      <section className="products-section" id="products">
        <div className="section-title-row">
          <div className="section-title-copy">
            <div className="section-overline">
              <span /> {bestSellers.length ? t.bestSellers : t.featuredProducts}
            </div>
            <h2>
              {bestSellers.length ? t.bestSellers : t.featuredProducts}
              <span className="title-count">{primary.length.toString().padStart(2, '0')}</span>
            </h2>
            <p>{t.productDescription}</p>
          </div>
          <div className="product-tools">
            <a className="all-products" href="/products" onClick={go('/products')}>
              {t.catalog} <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
        </div>

        {loading && !products.length ? (
          <ProductGridSkeleton count={4} />
        ) : error && !products.length ? (
          <ErrorState message={t.loadProductsError} onRetry={onRetry} retryLabel={t.retry} />
        ) : (
          <ProductGrid products={primary} />
        )}
      </section>

      {secondary.length > 0 && (
        <section className="products-section" aria-label={t.popularProducts}>
          <div className="section-title-row">
            <div className="section-title-copy">
              <div className="section-overline">
                <span /> {t.popularProducts}
              </div>
              <h2>{t.popularProducts}</h2>
            </div>
          </div>
          <ProductGrid products={secondary} />
        </section>
      )}

      <section className="support-band" id="contact">
        <div>
          <span className="eyebrow">{t.supportTitle}</span>
          <h2>{t.supportText}</h2>
          <p>{t.deliveryConfirmNotice}</p>
        </div>
        <div className="support-actions">
          <a className="promo-cta" href={supportViberLink}>
            {t.viberSupport}
          </a>
          <a className="support-phone" href={supportTelLink}>
            {t.callUs} · {t.hotlineNumber}
          </a>
        </div>
      </section>

      <section className="newsletter">
        <div>
          <span className="eyebrow">{t.garage}</span>
          <h2>{t.newsletterTitle}</h2>
          <p>{t.newsletterText}</p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            navigate('/products')
          }}
        >
          <label htmlFor="newsletter-email">{t.newsletterLabel}</label>
          <div className="newsletter-input">
            <input id="newsletter-email" type="email" placeholder={t.emailPlaceholder} required />
            <button type="submit" aria-label={t.subscribe}>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
          <small>{t.noSpam}</small>
        </form>
        <div className="newsletter-art" aria-hidden="true">
          <Bike size={155} strokeWidth={0.6} />
        </div>
      </section>
    </>
  )
}
