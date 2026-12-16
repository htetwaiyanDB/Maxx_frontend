import { useEffect, useState, type MouseEvent } from 'react'
import { ArrowRight, MessageCircle, Phone } from 'lucide-react'
import { infoPages, type InfoPageId } from '../content/infoPages'
import { useLanguage } from '../contexts/LanguageContext'
import { navigate } from '../lib/router'
import { getPublishedSiteContent } from '../lib/maxx-api'
import type { InfoPageContent } from '../content/infoPages'
import { supportTelLink, supportViberLink } from '../lib/support'

/**
 * One renderer for the static information pages (F3): about, contact, FAQ and
 * the two policies. Copy lives in `src/content/infoPages.ts` in both languages.
 */
export function InfoPage({ page }: { page: InfoPageId }) {
  const { t, language } = useLanguage()
  const [published, setPublished] = useState<{ content_my: InfoPageContent; content_en: InfoPageContent } | null>(null)
  useEffect(() => {
    let active = true
    setPublished(null)
    void getPublishedSiteContent<InfoPageContent>(page).then((result) => {
      if (active) setPublished(result)
    }).catch(() => {})
    return () => { active = false }
  }, [page])
  const content = (published ? (language === 'my' ? published.content_my : published.content_en) : null) ?? infoPages[page][language]
  const link = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    navigate(to)
  }

  return (
    <article className="info-page">
      <div className="catalog-heading">
        <a href="/" onClick={link('/')}>
          ← {t.infoBackHome}
        </a>
        <span className="eyebrow">{content.eyebrow}</span>
        <h1>{content.title}</h1>
        <p className="catalog-intro">{content.intro}</p>
      </div>

      <div className="info-sections">
        {content.sections.map((section) => (
          <section className="info-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body.map((line, index) => (
              <p key={`${section.heading}-${index}`}>{line}</p>
            ))}
          </section>
        ))}
      </div>

      <aside className="info-contact">
        <p>{t.productSupport}</p>
        <div className="order-actions">
          <a className="support-phone" href={supportTelLink}>
            <Phone size={14} aria-hidden="true" /> {t.hotlineNumber}
          </a>
          <a className="support-phone" href={supportViberLink}>
            <MessageCircle size={14} aria-hidden="true" /> {t.viberSupport}
          </a>
          <a className="support-phone" href="/track" onClick={link('/track')}>
            <ArrowRight size={14} aria-hidden="true" /> {t.trackOrderCta}
          </a>
          <a className="support-phone" href="/orders" onClick={link('/orders')}>
            <ArrowRight size={14} aria-hidden="true" /> {t.orders}
          </a>
        </div>
      </aside>
    </article>
  )
}
