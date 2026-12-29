import { MoonIcon, NewspaperIcon, ShoppingCartIcon, SunIcon, ZapIcon } from 'lucide-react'
import { cn } from 'cn'
import { useCart } from '@/cart/cart'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { useTheme } from '@/lib/theme'
import { Consultant } from './Consultant'
import { Link } from './Link'

export function Header() {
  const { count } = useCart()
  const { theme, toggle } = useTheme()
  const nextThemeLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md backdrop-saturate-150">
      <div className="page-container flex h-16 items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight"
          aria-label="Импульс — на главную"
        >
          <span className="grid size-[34px] place-items-center rounded-[11px] bg-primary text-primary-foreground">
            <ZapIcon className="size-[18px]" fill="currentColor" strokeWidth={0} aria-hidden="true" />
          </span>
          <span>Импульс</span>
        </Link>

        <nav className="flex items-center gap-2" aria-label="Основное меню">
          <Button variant="outline" size="icon" onClick={toggle} aria-label={nextThemeLabel} title={nextThemeLabel}>
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </Button>

          <Link to="/news" className={cn(buttonVariants({ variant: 'outline' }), 'px-3 xs:px-4')} aria-label="Новости">
            <NewspaperIcon aria-hidden="true" />
            <span className="hidden sm:inline">Новости</span>
          </Link>

          <Consultant />

          <Link
            to="/cart"
            className={cn(buttonVariants({ variant: 'outline' }), 'relative px-3 xs:px-4')}
            aria-label={`Корзина, товаров: ${count}`}
          >
            <ShoppingCartIcon aria-hidden="true" />
            <span className="hidden xs:inline">Корзина</span>
            {count > 0 && (
              <Badge
                key={count}
                className="absolute -top-1.5 -right-1.5 h-[21px] min-w-[21px] border-2 border-background px-1.5 text-[11px] font-extrabold tabular-nums duration-300 animate-in zoom-in-50"
              >
                {count}
              </Badge>
            )}
          </Link>
        </nav>
      </div>
    </header>
  )
}
