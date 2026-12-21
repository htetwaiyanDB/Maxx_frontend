import { useEffect, useState, type MouseEvent } from 'react'
import {
  ArrowRight,
  Bike,
  Briefcase,
  Check,
  Lightbulb,
  LayoutGrid,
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
import { getPublishedSiteContent, type MaxxCatalogOptions } from '../lib/maxx-api'
import { useLanguage } from '../contexts/LanguageContext'
import { ProductGrid } from '../components/product/ProductCard'
import { ErrorState, ProductGridSkeleton } from '../components/common/States'

type HomeSlide = { image_url: string; eyebrow: string; title: string; text: string; action: string; action_url: string }

const HERO_IMAGES = ['photo-1558981806-ec527fa84c39', 'photo-1558981403-c5f9899a28bc', 'photo-1558981359-219d6364c9c8']
/**
 * Right-rail promos reuse the hero shoot with a tighter crop: the narrow cards
 * have their own art direction, but no new (and unverifiable) image ids.
 */
const PROMO_IMAGES = [HERO_IMAGES[1], HERO_IMAGES[2]]
const heroPhoto = (id: string, width: number) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=72`
const FALLBACK_BRANDS = ['HJC', 'OXFORD', 'GIVI', 'MOTUL', 'PUIG', 'KAPPA', 'MAX-X']
const CATEGORY_ICONS = [Shield, Shirt, Briefcase, Lightbulb, Smartphone, Lock, Sparkles, Wrench]
const BENEFIT_ICONS = [Truck, Zap, PackageCheck, Check]
const usePublishedBanners = import.meta.env.VITE_PUBLISHED_HOME_BANNERS === 'true'

type HomePageProps = {
  categories: CategoryView[]
  products: ProductView[]
  loading: boolean
  error: unknown
  onRetry: () => void
  onSelectCategory: (id: string) => void
  catalogOptions: MaxxCatalogOptions | null
}

export function HomePage({ categories, products, loading, error, onRetry, onSelectCategory, catalogOptions }: HomePageProps) {
  const { t, language } = useLanguage()
  const [activeSlide, setActiveSlide] = useState(0)
  const [publishedSlides, setPublishedSlides] = useState<HomeSlide[] | null>(null)
  useEffect(() => {
    if (!usePublishedBanners) return
    let active = true
    void getPublishedSiteContent<{ slides: HomeSlide[] }>('home-banners').then((result) => {
      if (active) { setPublishedSlides(result?.content_my?.slides && language === 'my' ? result.content_my.slides : result?.content_en?.slides ?? null); setActiveSlide(0) }
    }).catch(() => {})
    return () => { active = false }
  }, [language])
  const fallbackSlides: HomeSlide[] = t.slideEyebrows.map((eyebrow, index) => ({
    image_url: heroPhoto(HERO_IMAGES[index], 1600), eyebrow, title: t.slideTitles[index],
    text: t.slideTexts[index], action: t.slideActions[index], action_url: '/products',
  }))
  const slides = publishedSlides?.length ? publishedSlides : fallbackSlides
  const slide = slides[activeSlide % slides.length]
  const hasMotorcycleChoices = Boolean(catalogOptions?.motorcycle_brands.length)
  const motorcycleTarget = hasMotorcycleChoices ? '/products#motorcycle-filter' : '/#browse-categories'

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

        <section className="hero-banner" aria-label={t.carouselLabel}>
          <img
            key={activeSlide}
            className="banner-photo"
            src={slide.image_url}
            alt=""
            decoding="async"
          />
          <div className="banner-overlay" />
          <div className="banner-grain" />
          <a className="banner-finder-link" href={motorcycleTarget} onClick={go(motorcycleTarget)}>
            {hasMotorcycleChoices ? <Bike size={16} aria-hidden="true" /> : <LayoutGrid size={16} aria-hidden="true" />}
            <span>{hasMotorcycleChoices ? t.finderCta : t.browseCategories}</span>
          </a>
          <div className="banner-content" key={activeSlide}>
            <span className="banner-kicker">
              <span className="kicker-line" aria-hidden="true" />
              {slide.eyebrow}
            </span>
            <h1>
              {slide.title.split('\n').map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <p>{slide.text}</p>
            <button className="banner-cta" type="button" onClick={() => navigate(slide.action_url)}>
              {slide.action} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="banner-dots">
            {slides.map((item, index) => (
              <button
                key={`${index}-${item.image_url}`}
                className={index === activeSlide ? 'active' : ''}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={item.eyebrow || `${t.carouselLabel} ${index + 1}`}
                aria-pressed={index === activeSlide}
              />
            ))}
          </div>
        </section>

        <aside className="hero-rail" aria-label={t.heroRailLabel}>
          <a className="hero-promo" href="/products" onClick={go('/products')}>
            <img
              className="hero-promo-photo"
              src={heroPhoto(PROMO_IMAGES[0], 900)}
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span className="hero-promo-shade" aria-hidden="true" />
            <span className="hero-promo-body">
              <span className="hero-promo-kicker">
                <span className="kicker-line" aria-hidden="true" />
                {t.promoBadge}
              </span>
              <strong>{t.heroPromoTitle}</strong>
              <span className="hero-promo-cta">
                {t.heroPromoCta} <ArrowRight size={14} aria-hidden="true" />
              </span>
            </span>
          </a>

          <a className="hero-promo" href={motorcycleTarget} onClick={go(motorcycleTarget)}>
            <img
              className="hero-promo-photo"
              src={heroPhoto(PROMO_IMAGES[1], 900)}
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span className="hero-promo-shade" aria-hidden="true" />
            <span className="hero-promo-body">
              <span className="hero-promo-kicker">
                <span className="kicker-line" aria-hidden="true" />
                {hasMotorcycleChoices ? t.finder : t.shopByCategory}
              </span>
              <strong>{hasMotorcycleChoices ? t.heroFinderTitle : t.shopCategories}</strong>
              <span className="hero-promo-cta">
                {hasMotorcycleChoices ? t.heroFinderCta : t.browseCategories} <ArrowRight size={14} aria-hidden="true" />
              </span>
            </span>
          </a>
        </aside>

        <aside className="benefits-panel" id="help">
          <div className="benefits-heading">
            <span className="eyebrow">{t.promise}</span>
            <h2>{t.promiseTitle}</h2>
          </div>
          <div className="benefit-list">
            {BENEFIT_ICONS.map((Icon, index) => (
              <div className="benefit-row" key={t.benefits[index]}>
                <span className="benefit-icon">
                  <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <h3>{t.benefits[index]}</h3>
                <p>{t.benefitText[index]}</p>
              </div>
            ))}
          </div>
          <p className="benefit-footnote">{t.terms}</p>
        </aside>
      </section>

      <section className="home-category-strip" id="browse-categories" aria-labelledby="browse-category-title">
        <div className="home-category-strip-heading">
          <h2 id="browse-category-title">{t.shopByCategory}</h2>
          <a href="/products" onClick={go('/products')}>{t.allCategories} <ArrowRight size={15} aria-hidden="true" /></a>
        </div>
        {catalogOptions?.categories.length ? <div className="home-category-strip-links">
          {catalogOptions.categories.slice(0, 6).map((item, index) => {
            const Icon = CATEGORY_ICONS[index % CATEGORY_ICONS.length]
            return <button key={item.id} type="button" onClick={() => onSelectCategory(item.id)}>
              <span className="home-category-art">
                {item.image_url ? <img src={item.image_url} alt="" loading="lazy" decoding="async" /> : <Icon size={28} strokeWidth={1.6} aria-hidden="true" />}
              </span>
              <span className="home-category-name">{language === 'my' && item.name_my || categoryLabel(item.name, language)}</span>
            </button>
          })}
        </div> : null}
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
