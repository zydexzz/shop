import { StatePanel } from '@/components/StatePanel'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Страница не найдена')
  return (
    <StatePanel
      icon={<span className="text-2xl font-black tracking-tighter text-brand">404</span>}
      title="Страница не найдена"
      text="Возможно, товар закончился или ссылка устарела."
      action={{ to: '/', label: 'Перейти в каталог' }}
    />
  )
}
