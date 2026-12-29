import { ArrowLeftIcon, ExternalLinkIcon } from 'lucide-react'
import { cn } from 'cn'
import { Link } from '@/components/Link'
import { NewsGraph } from '@/components/news/NewsGraph'
import { StatePanel } from '@/components/StatePanel'
import { buttonVariants } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { NEWS_ENDPOINT, newsPhotoUrl, type NewsItem } from '@/lib/news-api'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useFetch } from '@/lib/useFetch'

export function NewsItemPage({ id }: { id: string }) {
  const loaded = useFetch<NewsItem>(`${NEWS_ENDPOINT}/${id}`)
  useDocumentTitle(loaded.state === 'ready' ? loaded.data.title : 'Новости')

  if (loaded.state === 'loading') return <p className="text-muted-foreground">Загружаю новость…</p>
  if (loaded.state !== 'ready') {
    return (
      <StatePanel
        icon={<span className="text-2xl font-black tracking-tighter text-brand">404</span>}
        title={loaded.state === 'missing' ? 'Новость не найдена' : 'Новость не загрузилась'}
        text={loaded.state === 'missing' ? 'Возможно, она устарела и удалена.' : 'Обновите страницу или загляните позже.'}
        action={{ to: '/news', label: 'Все новости' }}
      />
    )
  }

  const item = loaded.data
  return (
    <article className="mx-auto max-w-3xl [overflow-wrap:anywhere]">
      <Link to="/news" className="inline-flex items-center gap-1.5 text-sm font-semibold">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Все новости
      </Link>
      <h1 className="mt-4 text-[clamp(1.625rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight">{item.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        <time dateTime={new Date(item.publishedAt).toISOString()}>{formatDate(item.publishedAt)}</time>
      </p>
      {item.photoId && (
        <img src={newsPhotoUrl(item.photoId)} alt="" width={1024} height={576} className="mt-4 aspect-video w-full rounded-3xl object-cover" />
      )}
      <div className="mt-5 grid gap-3 text-[1.0625rem] leading-[1.65]">
        <p className="font-semibold">{item.lead}</p>
        {item.paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
      <a href={item.url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: 'outline' }), 'mt-5')}>
        <ExternalLinkIcon aria-hidden="true" />
        Источник: {item.source}
      </a>
      <p className="mt-3 text-sm text-muted-foreground">
        Текст пересказала, а картинку нарисовала нейросеть. На картинке не настоящее фото товара, подробности смотрите в источнике.
      </p>

      <section aria-labelledby="path-title" className="mt-10">
        <h2 id="path-title" className="mb-3 text-xl font-extrabold tracking-tight">
          Путь этой новости
        </h2>
        <NewsGraph item={item} />
      </section>
    </article>
  )
}
