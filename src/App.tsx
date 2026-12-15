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
      <main className="page-container flex-1 pt-4 pb-14">
        <Page />
      </main>
      <footer data-slot="site-footer" className="border-t text-sm text-muted-foreground">
        <div className="page-container flex flex-wrap justify-between gap-x-6 gap-y-2 py-6">
          <span>© {YEAR} Импульс — демо-магазин электроники</span>
          <span>
            Фото:{' '}
            <a
              href="https://unsplash.com"
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-3"
            >
              Unsplash
            </a>
          </span>
        </div>
      </footer>
    </CartProvider>
  )
}
