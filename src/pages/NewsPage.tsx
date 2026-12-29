import { NewspaperIcon } from 'lucide-react'
import { Link } from '@/components/Link'
import { StatePanel } from '@/components/StatePanel'
import { formatDate } from '@/lib/format'
import { NEWS_ENDPOINT, newsPhotoUrl, type NewsList } from '@/lib/news-api'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useFetch } from '@/lib/useFetch'

export function NewsPage() {
  useDocumentTitle('Новости')
  const loaded = useFetch<NewsList>(NEWS_ENDPOINT)

  if (loaded.state === 'loading') return <p className="text-muted-foreground">Загружаю новости…</p>
  if (loaded.state !== 'ready' || loaded.data.news.length === 0) {
    return (
      <StatePanel
        icon={<NewspaperIcon className="size-8" aria-hidden="true" />}
        title={loaded.state === 'ready' ? 'Новостей пока нет' : 'Новости не загрузились'}
        text={loaded.state === 'ready' ? 'Они появятся здесь после первого запуска.' : 'Обновите страницу или загляните позже.'}
        action={{ to: '/', label: 'Перейти в каталог' }}
      />
    )
  }

  return (
    <div>
      <h1 className="text-[clamp(1.75rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight">Новости техники</h1>
      <p className="mt-1 mb-5 text-muted-foreground">
        Нейросеть отбирает и пересказывает новости других сайтов. Под каждой есть ссылка на источник.
      </p>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {loaded.data.news.map(({ id, title, lead, photoId, publishedAt, source }, index) => (
          <li key={id} className="relative flex flex-col overflow-hidden rounded-3xl border bg-card transition-shadow hover:shadow-md">
            {photoId ? (
              <img
                src={newsPhotoUrl(photoId)}
                alt=""
                width={1024}
                height={576}
                loading={index < 3 ? 'eager' : 'lazy'}
                className="aspect-video w-full object-cover"
              />
            ) : (
              <span className="grid aspect-video w-full place-items-center bg-muted text-muted-foreground">
                <NewspaperIcon className="size-10" aria-hidden="true" />
              </span>
            )}
            <div className="flex flex-1 flex-col gap-2 p-4">
              <h2 className="text-lg leading-snug font-extrabold tracking-tight [overflow-wrap:anywhere]">
                <Link to={`/news/${id}`} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-3 focus-visible:after:ring-ring">
                  {title}
                </Link>
              </h2>
              <p className="line-clamp-3 text-[0.9375rem] text-muted-foreground">{lead}</p>
              <p className="mt-auto pt-1 text-sm text-muted-foreground">
                <time dateTime={new Date(publishedAt).toISOString()}>{formatDate(publishedAt)}</time> · {source}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
