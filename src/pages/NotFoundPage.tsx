import { Link } from '../components/Link'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Страница не найдена')
  return (
    <div className="state">
      <span className="state__code">404</span>
      <h1 className="state__title">Страница не найдена</h1>
      <p className="muted">Возможно, товар закончился или ссылка устарела.</p>
      <Link to="/" className="button button--primary">
        Перейти в каталог
      </Link>
    </div>
  )
}
