import type { ReactNode } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { backendConfigProblem } from '../../lib/maxx-api'

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="product-card skeleton-card" key={index}>
          <div className="skeleton skeleton-image" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line short" />
        </div>
      ))}
    </div>
  )
}

export function InlineLoader({ label }: { label: string }) {
  return (
    <p className="state-inline" role="status">
      <Loader2 size={16} className="spin" aria-hidden="true" /> {label}
    </p>
  )
}

export function SkeletonLines({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton skeleton-line" key={index} />
      ))}
    </div>
  )
}

export function ErrorState({ message, onRetry, retryLabel }: { message: string; onRetry?: () => void; retryLabel: string }) {
  return (
    <div className="state-block" role="alert">
      <AlertCircle size={22} aria-hidden="true" />
      <p>{message}</p>
      {backendConfigProblem && <p className="state-hint">{backendConfigProblem}</p>}
      {onRetry && (
        <button type="button" className="state-action" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  actionLabel,
  onAction,
  children,
}: {
  icon: ReactNode
  title: string
  text: string
  actionLabel?: string
  onAction?: () => void
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      {icon}
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
