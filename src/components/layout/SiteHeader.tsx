import { useState, type MouseEvent } from 'react'
import { ArrowRight, ChevronDown, Heart, LayoutGrid, Menu, Phone, Search, ShoppingCart, UserRound, X } from 'lucide-react'
import { categoryLabel } from '../../i18n'
import { interceptNavigation, navigate } from '../../lib/router'
import { supportTelLink } from '../../lib/support'
import type { CategoryView } from '../../types/maxx'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useWishlist } from '../../contexts/WishlistContext'

type SiteHeaderProps = {
  categories: CategoryView[]
  query: string
  onQueryChange: (value: string) => void
  onSearchSubmit: () => void
  selectedCategoryId: string
  onSelectCategory: (id: string) => void
}

export function UtilityBar() {
  const { t, language, toggleLanguage } = useLanguage()
  const link = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    navigate(to)
  }
  return (
    <div className="utility-bar">
      <div className="page-width utility-inner">
        <p className="utility-contact">
          <Phone size={13} className="utility-phone-icon" aria-hidden="true" />
          <a className="utility-phone" href={supportTelLink} aria-label={`${t.hotline} ${t.hotlineNumber}`}>
            {t.hotlineNumber}
          </a>
          <span className="utility-sep" aria-hidden="true">
            ·
          </span>
          <span className="utility-hours">{t.hours}</span>
        </p>
        <nav aria-label={t.utilityLinks}>
          <a href="/track" onClick={link('/track')}>
            {t.trackOrder}
          </a>
          <a href="/contact" onClick={link('/contact')}>
            {t.contact}
          </a>
          <button
            className="language-toggle"
            type="button"
            aria-label={t.switchLanguageLabel}
            onClick={toggleLanguage}
            lang={language === 'my' ? 'en' : 'my'}
          >
            {t.switchLanguage}
          </button>
        </nav>
      </div>
    </div>
  )
}

export function SiteHeader({
  categories,
  query,
  onQueryChange,
  onSearchSubmit,
  selectedCategoryId,
  onSelectCategory,
}: SiteHeaderProps) {
  const { t, language } = useLanguage()
  const { itemCount, openCart } = useCart()
  const { count: wishlistCount } = useWishlist()
  const [categoryOpen, setCategoryOpen] = useState(false)

  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    setCategoryOpen(false)
    navigate(to)
  }

  const homeLabel = language === 'my' ? 'Maxx Moto — ပင်မစာမျက်နှာ' : 'Maxx Moto — home'
  const selected = categories.find((category) => category.id === selectedCategoryId)

  return (
    <header className="site-header">
      <div className="page-width header-inner">
        <a href="/" className="brand" aria-label={homeLabel} onClick={go('/')}>
          <span className="maxx-mark" aria-hidden="true">
            <span>MAX</span>
            <i>X</i>
            <b />
          </span>
          <span className="brand-name">
            Maxx<span> Moto</span>
            <small>MOTORCYCLE PARTS &amp; ACCESSORIES</small>
          </span>
        </a>

        <div className="category-menu-wrap">
          <button
            className={`category-toggle ${categoryOpen ? 'is-open' : ''}`}
            type="button"
            onClick={() => setCategoryOpen((open) => !open)}
            aria-expanded={categoryOpen}
          >
            <LayoutGrid size={17} aria-hidden="true" />
            <span>{selected ? categoryLabel(selected.name, language) : t.categories}</span>
            <ChevronDown size={15} className="category-chevron" aria-hidden="true" />
          </button>
          {categoryOpen && (
            <div className="category-dropdown">
              <p className="dropdown-kicker">{t.shopByCategory}</p>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('')
                  setCategoryOpen(false)
                }}
              >
                <Menu size={17} aria-hidden="true" />
                <span>{t.allCategories}</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(category.id)
                    setCategoryOpen(false)
                  }}
                >
                  <Menu size={17} aria-hidden="true" />
                  <span>{categoryLabel(category.name, language)}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          className="search-form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            onSearchSubmit()
          }}
        >
          <Search size={18} className="search-leading" aria-hidden="true" />
          <input
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            autoComplete="off"
            type="search"
          />
          {query && (
            <button type="button" className="clear-search" aria-label={t.clearFilters} onClick={() => onQueryChange('')}>
              <X size={16} aria-hidden="true" />
            </button>
          )}
          <button className="search-submit" type="submit" aria-label={t.search}>
            <Search size={18} aria-hidden="true" />
          </button>
        </form>

        <div className="header-actions">
          <a className="icon-button wishlist-button" href="/wishlist" aria-label={t.wishlist} onClick={go('/wishlist')}>
            <Heart size={19} aria-hidden="true" />
            {wishlistCount > 0 && <span className="wishlist-count">{wishlistCount}</span>}
          </a>
          <a className="icon-button account-button" href="/orders" aria-label={t.orders} onClick={go('/orders')}>
            <UserRound size={19} aria-hidden="true" />
          </a>
          <button className="cart-button" type="button" aria-label={`${t.cart}, ${itemCount}`} onClick={() => openCart('cart')}>
            <ShoppingCart size={19} aria-hidden="true" />
            <span className="cart-label">{t.cart}</span>
            <span className="cart-count">{itemCount}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
