import type { ReactNode } from 'react'
import { ArrowDownIcon } from 'lucide-react'
import { cn } from 'cn'

/** Pieces of the top-to-bottom graphs: tournaments and the way of a news. */

/** Line from one node to the centres of two equal columns, or back when `up`. */
export function Fork({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" className={cn('block h-10 w-full text-muted-foreground', up && '-scale-y-100')}>
      <path d="M50 0V20M25 40V20H75V40" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Line({ className = 'h-4' }: { className?: string }) {
  return <span aria-hidden="true" className={cn('mx-auto block w-0.5 shrink-0 bg-muted-foreground', className)} />
}

/** Arrow down with the change written on it. */
export function Arrow({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center">
      <Line />
      {children && (
        <div className="max-w-full rounded-2xl border border-dashed bg-background px-3 py-1.5 text-center text-xs [overflow-wrap:anywhere] sm:text-sm">
          {children}
        </div>
      )}
      {children && <Line className="h-2" />}
      <ArrowDownIcon className="-mt-2 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </div>
  )
}

export function Node({ title, children, className }: { title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-3 rounded-3xl border bg-card p-4', className)}>
      {title && <h3 className="text-center font-extrabold tracking-tight">{title}</h3>}
      {children}
    </div>
  )
}
