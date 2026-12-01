import type { MouseEvent } from 'react'
import { HelpCircle } from 'lucide-react'
import { useLanguage } from '../../contexts/LanguageContext'
import { interceptNavigation, navigate } from '../../lib/router'
import { supportTelLink } from '../../lib/support'

/** Footer keeps the hotline visible and links every policy / help page (F3). */
export function SiteFooter() {
  const { t } = useLanguage()
  const link = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (!interceptNavigation(event)) return
    event.preventDefault()
    navigate(to)
  }

  const links: Array<{ href: string; label: string }> = [
    { href: '/products', label: t.catalog },
    { href: '/finder', label: t.finder },
    { href: '/track', label: t.trackOrder },
    { href: '/policies/delivery', label: t.deliveryPolicyTitle },
    { href: '/policies/return-refund', label: t.returnRefundPolicyTitle },
    { href: '/faq', label: t.faqs },
    { href: '/about', label: t.about },
    { href: '/contact', label: t.contact },
  ]

  return (
    <footer className="site-footer" id="about">
      <div className="page-width footer-inner">
        <a href="/" className="brand footer-brand">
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
        <p>{t.footerTagline}</p>
        <nav className="footer-links" aria-label={t.policies}>
          {links.map((entry) => (
            <a key={entry.href} href={entry.href} onClick={link(entry.href)}>
              {entry.label}
            </a>
          ))}
        </nav>
        <span>
          © 2026 Maxx Motorcycle · Myanmar ·{' '}
          <a href={supportTelLink}>{t.hotlineNumber}</a>
        </span>
      </div>
    </footer>
  )
}

export function MobileHelp() {
  const { t } = useLanguage()
  return (
    <a className="mobile-help" href={supportTelLink} aria-label={t.callHelp}>
      <HelpCircle size={19} aria-hidden="true" />
    </a>
  )
}

