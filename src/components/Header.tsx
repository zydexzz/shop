import { useCart } from '../cart/cart'
import { useTheme } from '../lib/theme'
import { BoltIcon, CartIcon, MoonIcon, SunIcon } from './icons'
import { Link } from './Link'

export function Header() {
  const { count } = useCart()
  const { theme, toggle } = useTheme()
  const nextThemeLabel = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'

  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="logo" aria-label="Импульс — на главную">
          <span className="logo__mark">
            <BoltIcon width={18} height={18} />
          </span>
          <span className="logo__text">Импульс</span>
        </Link>

        <nav className="header__actions" aria-label="Основное меню">
          <button
            type="button"
            className="icon-button"
            onClick={toggle}
            aria-label={nextThemeLabel}
            title={nextThemeLabel}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>

          <Link to="/cart" className="icon-button cart-link" aria-label={`Корзина, товаров: ${count}`}>
            <CartIcon />
            <span className="cart-link__label">Корзина</span>
            {count > 0 && (
              <span key={count} className="cart-link__badge">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  )
}
