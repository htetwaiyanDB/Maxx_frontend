import type { MouseEvent } from 'react'
import { Home, LayoutGrid, ReceiptText, Search, ShoppingCart } from 'lucide-react'
import { currentLocation, interceptNavigation, navigate } from '../../lib/router'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'

/**
 * Persistent mobile navigation (F1): home, categories, search, cart, orders.
 *
 * It is a CSS-only mobile bar — the desktop header already carries the same five
 * destinations, so nothing is duplicated for large screens. The cart opens the
 * drawer instead of navigating, matching the header cart button.
 */
export function BottomNav() {
  const { t } = useLanguage()
  const { itemCount, openCart } = useCart()
  const { pathname } = currentLocation()

  const isActive = (path: string) =>
    path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)

  const link = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    navigate(to)
  }

  const focusSearch = () => {
    if (pathname !== '/products') navigate('/products')
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('.search-form input')?.focus()
    }, 60)
  }

  const itemClass = (path: string) => (isActive(path) ? 'is-active' : undefined)

  return (
    <nav className="bottom-nav" aria-label={t.navCategories}>
      <a
        href="/"
        className={itemClass('/')}
        aria-current={isActive('/') ? 'page' : undefined}
        onClick={link('/')}
      >
        <Home size={19} aria-hidden="true" />
        <span>{t.navHome}</span>
      </a>
      <a
        href="/products"
        className={itemClass('/products')}
        aria-current={isActive('/products') ? 'page' : undefined}
        onClick={link('/products')}
      >
        <LayoutGrid size={19} aria-hidden="true" />
        <span>{t.navCategories}</span>
      </a>
      <button type="button" onClick={focusSearch} aria-label={t.navSearchLabel}>
        <Search size={19} aria-hidden="true" />
        <span>{t.navSearch}</span>
      </button>
      <button
        type="button"
        className="bottom-nav-cart"
        aria-label={`${t.cart}, ${itemCount}`}
        onClick={() => openCart('cart')}
      >
        <ShoppingCart size={19} aria-hidden="true" />
        <span>{t.navCart}</span>
        {itemCount > 0 && <i className="bottom-nav-badge">{itemCount}</i>}
      </button>
      <a
        href="/orders"
        className={itemClass('/orders')}
        aria-current={isActive('/orders') ? 'page' : undefined}
        onClick={link('/orders')}
      >
        <ReceiptText size={19} aria-hidden="true" />
        <span>{t.navOrders}</span>
      </a>
    </nav>
  )
}
