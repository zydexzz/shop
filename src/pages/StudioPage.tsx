import { useEffect, useState, type FormEvent } from 'react'
import { DownloadIcon, ImageUpIcon, SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { products } from '@/data/products'
import { PRODUCT_WIDTHS, productImageUrl } from '@/lib/images'
import { squarePhoto } from '@/lib/photo'
import {
  MAX_STUDIO_PROMPT_LENGTH,
  STUDIO_IMAGE_ENDPOINT,
  STUDIO_INPUT_SIZE,
  STUDIO_REPLACE_ENDPOINT,
  STUDIO_TRANSLATE_ENDPOINT,
  type ReplaceResponse,
  type StudioImageResponse,
  type TranslateResponse,
} from '@/lib/studio-api'
import { loadVersions, saveVersion, type PhotoVersion } from '@/lib/studio-store'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

/** Photos can be written into the project only by the local dev server. */
const CAN_REPLACE = import.meta.env.DEV

/** The dev server reloads the page once the catalog file changes; this carries the message over. */
const REPLACED_KEY = 'shop-studio-replaced'

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok || !data) throw new Error(data?.error ?? 'Сервер не ответил. Попробуйте ещё раз.')
  return data
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Что-то пошло не так. Попробуйте ещё раз.'
}

export function StudioPage() {
  useDocumentTitle('Фотостудия')
  const [productId, setProductId] = useState(products[0].id)
  const [prompt, setPrompt] = useState('')
  const [translation, setTranslation] = useState('')
  const [step, setStep] = useState<'idle' | 'translating' | 'creating'>('idle')
  const [versions, setVersions] = useState<PhotoVersion[]>([])
  const [replacing, setReplacing] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(() => {
    const text = sessionStorage.getItem(REPLACED_KEY)
    return text ? { tone: 'success', text } : null
  })

  useEffect(() => {
    sessionStorage.removeItem(REPLACED_KEY)
    loadVersions().then(setVersions, () =>
      setMessage({ tone: 'error', text: 'Браузер не даёт сохранять версии: они пропадут после обновления страницы.' }),
    )
  }, [])

  const product = products.find((item) => item.id === productId) ?? products[0]
  // Replaced photos are named <name>-v2, -v3…; edits always start from the first photo, not from an edit.
  const original = productImageUrl(product.image.replace(/-v\d+$/, ''), 900)
  const productVersions = versions.filter((version) => version.productId === product.id)
  const busy = step !== 'idle'

  async function create(event: FormEvent) {
    event.preventDefault()
    const text = prompt.trim()
    if (!text || busy) return
    setMessage(null)
    setTranslation('')
    try {
      setStep('translating')
      const translated = await post<TranslateResponse>(STUDIO_TRANSLATE_ENDPOINT, { prompt: text })
      setTranslation(translated.translation)
      setStep('creating')
      const source = await squarePhoto(original, STUDIO_INPUT_SIZE, 'image/jpeg')
      const { image } = await post<StudioImageResponse>(STUDIO_IMAGE_ENDPOINT, {
        prompt: translated.translation,
        image: source,
      })
      const version: PhotoVersion = {
        id: crypto.randomUUID(),
        productId: product.id,
        prompt: text,
        translation: translated.translation,
        image,
        createdAt: Date.now(),
      }
      setVersions((current) => [version, ...current])
      await saveVersion(version).catch(() =>
        setMessage({ tone: 'error', text: 'Фото готово, но браузер его не сохранил. Скачайте его, чтобы не потерять.' }),
      )
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(error) })
    } finally {
      setStep('idle')
    }
  }

  async function replace(version: PhotoVersion) {
    if (!window.confirm(`Заменить фото товара «${product.name}»? Старое фото останется в папке проекта.`)) return
    setMessage(null)
    setReplacing(version.id)
    try {
      const files: Record<string, string> = {}
      for (const width of PRODUCT_WIDTHS) files[width] = await squarePhoto(version.image, width, 'image/webp')
      const { image } = await post<ReplaceResponse>(STUDIO_REPLACE_ENDPOINT, { productId: product.id, files })
      const text = `Фото заменено в проекте (${image}). Чтобы оно появилось на живом сайте, отправьте изменения на GitHub.`
      sessionStorage.setItem(REPLACED_KEY, text)
      setMessage({ tone: 'success', text })
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(error) })
    } finally {
      setReplacing(null)
    }
  }

  return (
    <div>
      <h1 className="text-[clamp(1.75rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight">Фотостудия</h1>
      <p className="mt-1 mb-5 text-muted-foreground">
        Выберите товар и напишите по-русски, что изменить на фото. Версии хранятся только в этом браузере.
      </p>

      <form onSubmit={create} className="grid gap-4 rounded-3xl border bg-card p-4 sm:p-6">
        <div className="grid gap-1.5">
          <label htmlFor="studio-product" className="text-sm font-semibold">
            Товар
          </label>
          <NativeSelect
            id="studio-product"
            className="w-full sm:w-96"
            value={product.id}
            disabled={busy}
            onChange={(event) => {
              setProductId(event.target.value)
              setTranslation('')
              setMessage(null)
            }}
          >
            {products.map((item) => (
              <NativeSelectOption key={item.id} value={item.id}>
                {item.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="studio-prompt" className="text-sm font-semibold">
            Промпт
          </label>
          <Textarea
            id="studio-prompt"
            value={prompt}
            maxLength={MAX_STUDIO_PROMPT_LENGTH}
            placeholder="Например: светлый студийный фон, мягкая тень, сам товар не менять"
            onChange={(event) => setPrompt(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={busy || prompt.trim() === ''} className="w-full sm:w-fit">
          <SparklesIcon aria-hidden="true" />
          {step === 'translating' ? 'Перевожу…' : step === 'creating' ? 'Создаю фото…' : 'Создать'}
        </Button>
        {translation && (
          <p className="text-sm [overflow-wrap:anywhere]">
            <span className="text-muted-foreground">Перевод для модели: </span>
            <span lang="en">{translation}</span>
          </p>
        )}
      </form>

      <p
        role="status"
        className={
          message
            ? `mt-4 rounded-2xl bg-muted px-4 py-3 text-sm font-medium ${message.tone === 'error' ? 'text-destructive' : ''}`
            : 'sr-only'
        }
      >
        {message?.text}
      </p>

      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <li className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
          <img src={original} alt={product.name} width={900} height={900} className="aspect-square w-full rounded-2xl object-cover" />
          <h2 className="font-extrabold tracking-tight">Исходное фото</h2>
        </li>
        {productVersions.map((version, index) => {
          const number = productVersions.length - index
          return (
            <li key={version.id} className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
              <img
                src={version.image}
                alt={`${product.name}, версия ${number}`}
                width={1024}
                height={1024}
                className="aspect-square w-full rounded-2xl object-cover"
              />
              <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                <h2 className="text-base font-extrabold tracking-tight">Версия {number}</h2>
                <p>{version.prompt}</p>
                <p lang="en" className="mt-1 text-muted-foreground">
                  {version.translation}
                </p>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={
                    <a
                      href={version.image}
                      download={`${product.id}-${number}.${version.image.startsWith('data:image/png') ? 'png' : 'jpg'}`}
                    />
                  }
                >
                  <DownloadIcon aria-hidden="true" />
                  Скачать
                </Button>
                <Button size="sm" disabled={!CAN_REPLACE || replacing !== null} onClick={() => replace(version)}>
                  <ImageUpIcon aria-hidden="true" />
                  {replacing === version.id ? 'Заменяю…' : 'Заменить на сайте'}
                </Button>
              </div>
              {!CAN_REPLACE && (
                <p className="text-xs text-muted-foreground">
                  Заменить фото может только владелец: на своём компьютере, через npm run dev.
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
