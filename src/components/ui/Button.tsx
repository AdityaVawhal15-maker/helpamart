import { ArrowRight, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'lime' | 'gold' | 'outline-gold'
  size?: 'sm' | 'md' | 'lg'
  to?: string
  href?: string
  loading?: boolean
  arrow?: boolean
  children: ReactNode
}

export function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  loading,
  className,
  children,
  disabled,
  arrow,
  ...props
}: Props) {
  const styles = clsx(
    'group/btn inline-flex items-center justify-center gap-2 font-display font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
    size === 'sm' && 'rounded-full px-4 py-2 text-sm min-h-[38px]',
    size === 'md' && 'rounded-full px-5 py-2.5 text-sm min-h-[44px]',
    size === 'lg' && 'rounded-full px-7 py-3.5 text-base min-h-[52px]',
    variant === 'primary' &&
      'bg-ink text-white hover:bg-ink-soft hover:shadow-[0_10px_28px_rgba(21,21,21,0.16)]',
    variant === 'secondary' &&
      'border border-ink/20 bg-white text-ink hover:border-ink hover:bg-ivory',
    variant === 'ghost' && 'text-ink hover:bg-ivory bg-transparent',
    (variant === 'lime' || variant === 'gold') &&
      'bg-lime text-ink border border-ink/15 hover:bg-lime-deep',
    variant === 'outline-gold' &&
      'border border-ink/20 text-ink hover:border-ink hover:bg-ivory',
    className,
  )

  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
      {arrow && !loading && (
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-1" aria-hidden="true" />
      )}
    </>
  )

  if (to) return <Link to={to} className={styles}>{content}</Link>
  if (href) return <a href={href} className={styles}>{content}</a>
  return (
    <button className={styles} disabled={disabled || loading} {...props}>
      {content}
    </button>
  )
}

export function ArrowCta({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/btn:translate-x-1.5" aria-hidden="true" />
    </>
  )
}
