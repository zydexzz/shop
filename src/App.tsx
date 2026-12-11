import { CartProvider } from './cart/CartProvider'
import { Header } from './components/Header'
import { useLocation } from './lib/router'
import { CartPage } from './pages/CartPage'
import { CatalogPage } from './pages/CatalogPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProductPage } from './pages/ProductPage'

const YEAR = new Date().getFullYear()

function Page() {
  const { pathname } = useLocation()

  if (pathname === '/') return <CatalogPage />
  if (pathname === '/cart' || pathname === '/cart/') return <CartPage />

  const productMatch = pathname.match(/^\/product\/([\w-]+)\/?$/)
  if (productMatch) return <ProductPage key={productMatch[1]} id={productMatch[1]} />

  return <NotFoundPage />
}

export default function App() {
  return (
    <CartProvider>
      <Header />
      <main className="container main">
        <Page />
      </main>
      <footer className="footer">
        <div className="container footer__inner">
          <span>© {YEAR} Импульс — демо-магазин электроники</span>
          <span>
            Фото:{' '}
            <a href="https://unsplash.com" target="_blank" rel="noreferrer">
              Unsplash
            </a>
          </span>
        </div>
      </footer>
    </CartProvider>
  )
}
