import { useEffect, useState, type FormEvent } from 'react'
import { CheckIcon, DownloadIcon, ImageUpIcon, LockOpenIcon, PlusIcon, ScanSearchIcon, SparklesIcon, Undo2Icon, XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { products } from '@/data/products'
import { PRODUCT_WIDTHS, productImageUrl } from '@/lib/images'
import { setLivePhotos, useLivePhotos } from '@/lib/live-photos'
import { squarePhoto } from '@/lib/photo'
import {
  MAX_ATTEMPTS,
  MAX_STUDIO_PROMPT_LENGTH,
  STUDIO_CHECK_ENDPOINT,
  STUDIO_CHECK_SIZE,
  STUDIO_FIX_ENDPOINT,
  STUDIO_IMAGE_ENDPOINT,
  STUDIO_INPUT_SIZE,
  STUDIO_LOGIN_ENDPOINT,
  STUDIO_PHOTO_PREFIX,
  STUDIO_REPLACE_ENDPOINT,
  STUDIO_TRANSLATE_ENDPOINT,
  STUDIO_VERSIONS_ENDPOINT,
  type CheckRequest,
  type CheckResponse,
  type FixRequest,
  type PhotoAnswer,
  type PhotoVersion,
  type PromptFix,
  type ReplaceRequest,
  type ReplaceResponse,
  type StudioImageRequest,
  type StudioImageResponse,
  type TranslateResponse,
  type VersionsResponse,
} from '@/lib/studio-api'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** GET without a body, POST with one. */
async function api<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(
    url,
    body === undefined
      ? undefined
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
  )
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null
  if (!response.ok || !data) {
    throw new ApiError(data?.error ?? 'Сервер не ответил. Попробуйте ещё раз.', response.status)
  }
  return data
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Что-то пошло не так. Попробуйте ещё раз.'
}

function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function signIn(event: FormEvent) {
    event.preventDefault()
    if (busy || password === '') return
    setBusy(true)
    setError('')
    try {
      await api(STUDIO_LOGIN_ENDPOINT, { password })
      onSignedIn()
    } catch (reason) {
      setError(errorText(reason))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={signIn} className="grid max-w-sm gap-4 rounded-3xl border bg-card p-4 sm:p-6">
      <div className="grid gap-1.5">
        <label htmlFor="studio-password" className="text-sm font-semibold">
          Пароль
        </label>
        <Input
          id="studio-password"
          type="password"
          autoComplete="current-password"
          value={password}
          aria-describedby="studio-password-error"
          onChange={(event) => setPassword(event.target.value)}
        />
        <p id="studio-password-error" role="alert" className="text-sm font-medium text-destructive empty:hidden">
          {error}
        </p>
      </div>
      <Button type="submit" disabled={busy || password === ''}>
        <LockOpenIcon aria-hidden="true" />
        {busy ? 'Проверяю…' : 'Войти'}
      </Button>
    </form>
  )
}

function OnSite() {
  return (
    <p className="mt-auto flex h-8 items-center gap-1.5 text-sm font-semibold">
      <CheckIcon className="size-4" aria-hidden="true" />
      Сейчас на сайте
    </p>
  )
}

function CheckAnswers({ answers }: { answers: PhotoAnswer[] }) {
  return (
    <ul className="grid gap-2.5 rounded-2xl bg-muted p-3 text-sm [overflow-wrap:anywhere]">
      {answers.map(({ question, ok, reason }) => (
        <li key={question} className="flex gap-2">
          {ok ? (
            <CheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          ) : (
            <XIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p className="text-muted-foreground">{question}</p>
            <p>
              <strong className={ok ? undefined : 'text-destructive'}>{ok ? 'Да' : 'Нет'}.</strong> {reason}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** One attempt of «Создать с проверкой»; answers and the added line appear as they arrive. */
interface Attempt {
  version: PhotoVersion
  answers?: PhotoAnswer[]
  /** Line added after this photo, for the next one. */
  fix?: PromptFix
}

function AttemptCard({ attempt, number, productName }: { attempt: Attempt; number: number; productName: string }) {
  const { version, answers, fix } = attempt
  return (
    <li className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
      <h3 className="font-extrabold tracking-tight">Попытка {number}</h3>
      <img
        src={STUDIO_PHOTO_PREFIX + version.id}
        alt={`${productName}, попытка ${number}`}
        width={1024}
        height={1024}
        className="aspect-square w-full rounded-2xl object-cover"
      />
      <div className="text-sm [overflow-wrap:anywhere]">
        <p className="text-muted-foreground">Промпт</p>
        <p className="whitespace-pre-line">{version.prompt}</p>
      </div>
      {answers && <CheckAnswers answers={answers} />}
      {fix && (
        <div className="rounded-2xl border border-dashed p-3 text-sm [overflow-wrap:anywhere]">
          <p className="flex items-center gap-1.5 font-semibold">
            <PlusIcon className="size-4 shrink-0" aria-hidden="true" />
            Дописано в промпт
          </p>
          <p className="mt-1">{fix.line}</p>
          <p className="mt-1 text-muted-foreground">Из-за вопроса: {fix.question}</p>
        </div>
      )}
    </li>
  )
}

const stepText = {
  idle: '',
  translating: 'Перевожу промпт…',
  creating: 'Рисую фото…',
  checking: 'Проверяю фото по вопросам…',
  fixing: 'Дописываю строку в промпт…',
}

export function StudioPage() {
  useDocumentTitle('Фотостудия')
  const [productId, setProductId] = useState(products[0].id)
  const [prompt, setPrompt] = useState('')
  const [translation, setTranslation] = useState('')
  const [step, setStep] = useState<keyof typeof stepText>('idle')
  /** Steps of the last «Создать с проверкой»; null after a plain «Создать». */
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  /** Whether the owner is signed in; known after the first request. */
  const [access, setAccess] = useState<'checking' | 'locked' | 'open'>('checking')
  const [versions, setVersions] = useState<PhotoVersion[]>([])
  /** Version being put on the site, or 'original'. */
  const [replacing, setReplacing] = useState<string | null>(null)
  /** Check answers by version id; kept until the page is closed. */
  const [checks, setChecks] = useState<Record<string, PhotoAnswer[]>>({})
  const [checking, setChecking] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const livePhotos = useLivePhotos()

  function showError(error: unknown) {
    // The session has expired: ask for the password again.
    if (error instanceof ApiError && error.status === 401) setAccess('locked')
    else setMessage({ tone: 'error', text: errorText(error) })
  }

  useEffect(() => {
    if (access === 'locked') return
    let cancelled = false
    api<VersionsResponse>(`${STUDIO_VERSIONS_ENDPOINT}?product=${productId}`).then(
      (data) => {
        if (cancelled) return
        setAccess('open')
        // KV may list a just created photo with a delay: keep the ones this page already knows.
        setVersions((current) => {
          const loaded = new Set(data.versions.map((version) => version.id))
          return [...current.filter((version) => !loaded.has(version.id)), ...data.versions]
        })
      },
      (error: unknown) => {
        if (cancelled) return
        if (!(error instanceof ApiError && error.status === 401)) setAccess('open')
        showError(error)
      },
    )
    return () => {
      cancelled = true
    }
  }, [access, productId])

  const product = products.find((item) => item.id === productId) ?? products[0]
  // Edits always start from the original photo, not from an edit.
  const original = productImageUrl(product.image, 900)
  const liveVersion = livePhotos[product.id]
  const busy = step !== 'idle'

  async function translatePrompt(text: string): Promise<string> {
    setStep('translating')
    const translated = await api<TranslateResponse>(STUDIO_TRANSLATE_ENDPOINT, { prompt: text })
    setTranslation(translated.translation)
    return translated.translation
  }

  async function draw(text: string, english: string): Promise<PhotoVersion> {
    setStep('creating')
    const source = await squarePhoto(original, STUDIO_INPUT_SIZE, 'image/jpeg')
    const { version } = await api<StudioImageResponse>(STUDIO_IMAGE_ENDPOINT, {
      productId: product.id,
      prompt: text,
      translation: english,
      image: source,
    } satisfies StudioImageRequest)
    setVersions((current) => [version, ...current])
    return version
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    const text = prompt.trim()
    if (!text || busy) return
    setMessage(null)
    setTranslation('')
    setAttempts(null)
    try {
      await draw(text, await translatePrompt(text))
    } catch (error) {
      showError(error)
    } finally {
      setStep('idle')
    }
  }

  /** Draws, checks and, after a «нет», adds one line to the prompt and draws again from the original photo. */
  async function createChecked() {
    let text = prompt.trim()
    if (!text || busy) return
    setMessage(null)
    setTranslation('')
    const steps: Attempt[] = []
    const show = () => setAttempts([...steps])
    show()
    try {
      let english = await translatePrompt(text)
      for (let number = 1; number <= MAX_ATTEMPTS; number++) {
        const attempt: Attempt = { version: await draw(text, english) }
        steps.push(attempt)
        show()
        setStep('checking')
        attempt.answers = await askQuestions(attempt.version)
        show()
        const problems = attempt.answers.filter((answer) => !answer.ok)
        if (problems.length === 0) {
          setMessage({ tone: 'success', text: `Готово: на попытке ${number} все ответы «да».` })
          return
        }
        if (number === MAX_ATTEMPTS) {
          setMessage({
            tone: 'error',
            text: `После ${MAX_ATTEMPTS} попыток ещё есть «нет». Посмотрите сами: модель могла ошибиться, или нужен другой промпт.`,
          })
          return
        }
        setStep('fixing')
        attempt.fix = await api<PromptFix>(STUDIO_FIX_ENDPOINT, { prompt: text, problems } satisfies FixRequest)
        show()
        // Earlier lines always stay: the new one only goes to the end.
        text = `${text}\n${attempt.fix.line}`
        english = `${english}\n${attempt.fix.translation}`
        setTranslation(english)
      }
    } catch (error) {
      showError(error)
    } finally {
      setStep('idle')
    }
  }

  async function askQuestions(version: PhotoVersion): Promise<PhotoAnswer[]> {
    const [source, result] = await Promise.all([
      squarePhoto(original, STUDIO_CHECK_SIZE, 'image/jpeg'),
      squarePhoto(STUDIO_PHOTO_PREFIX + version.id, STUDIO_CHECK_SIZE, 'image/jpeg'),
    ])
    const request: CheckRequest = { original: source, result }
    const { answers } = await api<CheckResponse>(STUDIO_CHECK_ENDPOINT, request)
    setChecks((current) => ({ ...current, [version.id]: answers }))
    return answers
  }

  async function check(version: PhotoVersion) {
    setMessage(null)
    setChecking(version.id)
    try {
      await askQuestions(version)
    } catch (error) {
      showError(error)
    } finally {
      setChecking(null)
    }
  }

  /** Puts a version on the site for every visitor; null puts the original photo back. */
  async function replace(version: PhotoVersion | null) {
    const question = version
      ? `Заменить фото товара «${product.name}» на сайте? Его увидят все посетители.`
      : `Вернуть исходное фото товара «${product.name}»?`
    if (!window.confirm(question)) return
    setMessage(null)
    setReplacing(version?.id ?? 'original')
    try {
      const request: ReplaceRequest = { productId: product.id, versionId: version?.id ?? null }
      if (version) {
        request.files = {}
        for (const width of PRODUCT_WIDTHS) {
          request.files[width] = await squarePhoto(STUDIO_PHOTO_PREFIX + version.id, width, 'image/webp')
        }
      }
      const { photos } = await api<ReplaceResponse>(STUDIO_REPLACE_ENDPOINT, request)
      setLivePhotos(photos)
      setMessage({
        tone: 'success',
        text: `${version ? 'Фото заменено' : 'Исходное фото возвращено'}. Все посетители увидят его в течение минуты.`,
      })
    } catch (error) {
      showError(error)
    } finally {
      setReplacing(null)
    }
  }

  return (
    <div>
      <h1 className="text-[clamp(1.75rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight">Фотостудия</h1>
      <p className="mt-1 mb-5 text-muted-foreground">
        Выберите товар и напишите по-русски, что изменить на фото. Версии сохраняются, их видно с любого устройства.
      </p>

      {access === 'locked' && <SignIn onSignedIn={() => setAccess('checking')} />}
      {access === 'open' && (
        <>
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
                  setVersions([])
                  setTranslation('')
                  setAttempts(null)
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
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={busy || prompt.trim() === ''} className="w-full sm:w-fit">
                <SparklesIcon aria-hidden="true" />
                Создать
              </Button>
              <Button
                variant="outline"
                disabled={busy || prompt.trim() === ''}
                onClick={createChecked}
                className="w-full sm:w-fit"
              >
                <ScanSearchIcon aria-hidden="true" />
                Создать с проверкой
              </Button>
              <p role="status" className="text-sm text-muted-foreground empty:hidden">
                {stepText[step]}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              «Создать с проверкой»: если есть ответ «нет», модель сама допишет в промпт одну строку и нарисует снова, не
              больше {MAX_ATTEMPTS} попыток.
            </p>
            {translation && (
              <p className="text-sm whitespace-pre-line [overflow-wrap:anywhere]">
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

          {attempts && attempts.length > 0 && (
            <section aria-labelledby="attempts-title" className="mt-6">
              <h2 id="attempts-title" className="mb-3 text-xl font-extrabold tracking-tight">
                Шаги проверки
              </h2>
              <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {attempts.map((attempt, index) => (
                  <AttemptCard key={attempt.version.id} attempt={attempt} number={index + 1} productName={product.name} />
                ))}
              </ol>
              <h2 className="mt-8 text-xl font-extrabold tracking-tight">Все версии</h2>
            </section>
          )}

          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <li className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
              <img src={original} alt={product.name} width={900} height={900} className="aspect-square w-full rounded-2xl object-cover" />
              <h2 className="font-extrabold tracking-tight">Исходное фото</h2>
              {liveVersion ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-auto w-fit"
                  disabled={replacing !== null}
                  onClick={() => replace(null)}
                >
                  <Undo2Icon aria-hidden="true" />
                  {replacing === 'original' ? 'Возвращаю…' : 'Вернуть на сайт'}
                </Button>
              ) : (
                <OnSite />
              )}
            </li>
            {versions.map((version, index) => {
              const number = versions.length - index
              return (
                <li key={version.id} className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
                  <img
                    src={STUDIO_PHOTO_PREFIX + version.id}
                    alt={`${product.name}, версия ${number}`}
                    width={1024}
                    height={1024}
                    className="aspect-square w-full rounded-2xl object-cover"
                  />
                  <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                    <h2 className="text-base font-extrabold tracking-tight">Версия {number}</h2>
                    <p className="whitespace-pre-line">{version.prompt}</p>
                    <p lang="en" className="mt-1 whitespace-pre-line text-muted-foreground">
                      {version.translation}
                    </p>
                  </div>
                  <div role="status" className="empty:hidden">
                    {checks[version.id] && <CheckAnswers answers={checks[version.id]} />}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={busy || checking !== null} onClick={() => check(version)}>
                      <ScanSearchIcon aria-hidden="true" />
                      {checking === version.id ? 'Проверяю…' : 'Проверить'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={
                        <a href={STUDIO_PHOTO_PREFIX + version.id} download={`${product.id}-${number}.jpg`} />
                      }
                    >
                      <DownloadIcon aria-hidden="true" />
                      Скачать
                    </Button>
                    {version.id === liveVersion ? (
                      <OnSite />
                    ) : (
                      <Button size="sm" disabled={replacing !== null} onClick={() => replace(version)}>
                        <ImageUpIcon aria-hidden="true" />
                        {replacing === version.id ? 'Заменяю…' : 'Заменить на сайте'}
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
