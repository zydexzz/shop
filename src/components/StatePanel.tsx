import type { ReactNode } from 'react'
import { cn } from 'cn'
import { buttonVariants } from '@/components/ui/button'
import { Link } from './Link'

interface StatePanelProps {
  icon: ReactNode
  title: string
  text: string
  action: { to: string; label: string }
  tone?: 'neutral' | 'success'
}

/** Centered message for empty, success and not-found states. */
export function StatePanel({ icon, title, text, action, tone = 'neutral' }: StatePanelProps) {
  return (
    <div className="mx-auto flex max-w-[480px] flex-col items-center gap-3 pt-18 pb-10 text-center">
      <span
        className={cn(
          'mb-1 grid size-18 place-items-center rounded-full',
          tone === 'success' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        {icon}
      </span>
      <h1 className="text-[1.625rem] leading-tight font-extrabold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
      <Link to={action.to} className={cn(buttonVariants(), 'mt-3')}>
        {action.label}
      </Link>
    </div>
  )
}
