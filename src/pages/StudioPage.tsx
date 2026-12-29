import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckIcon, DownloadIcon, ImageUpIcon, LockOpenIcon, PlusIcon, ScanSearchIcon, SparklesIcon, Trash2Icon, TrophyIcon, Undo2Icon } from 'lucide-react'
import { Node } from '@/components/graph/parts'
import { NewsStudio } from '@/components/news/NewsStudio'
import { CheckAnswers } from '@/components/studio/CheckAnswers'
import { TournamentGraph } from '@/components/studio/TournamentGraph'
import { ZoomPhoto } from '@/components/studio/ZoomPhoto'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { products } from '@/data/products'
import { PRODUCT_WIDTHS, productImageUrl } from '@/lib/images'
import { api, ApiError, errorText } from '@/lib/studio-client'
import { setLivePhotos, useLivePhotos } from '@/lib/live-photos'
import { photoSheet, squarePhoto } from '@/lib/photo'
import {
  MAX_ATTEMPTS,
  MAX_BRANCH_PHOTOS,
  MAX_DELETE,
  MAX_SIZE_LENGTH,
  MAX_STUDIO_PROMPT_LENGTH,
  MIN_BRANCH_PHOTOS,
  SHEET_TILE_SIZE,
  STUDIO_CHECK_ENDPOINT,
  STUDIO_CHECK_SIZE,
  STUDIO_DELETE_ENDPOINT,
  STUDIO_FIX_ENDPOINT,
  STUDIO_IMAGE_ENDPOINT,
  STUDIO_IMPROVE_ENDPOINT,
  STUDIO_INPUT_SIZE,
  STUDIO_LOGIN_ENDPOINT,
  STUDIO_PHOTO_PREFIX,
  STUDIO_REPLACE_ENDPOINT,
  STUDIO_SETTINGS_ENDPOINT,
  STUDIO_SIZE_ENDPOINT,
  STUDIO_TRANSLATE_ENDPOINT,
  STUDIO_VERSIONS_ENDPOINT,
  STUDIO_VOTE_ENDPOINT,
  sizeLine,
  type CheckRequest,
  type CheckResponse,
  type DeleteRequest,
  type DeleteResponse,
  type FixRequest,
  type ImproveRequest,
  type ImproveResponse,
  type PhotoAnswer,
  type PhotoVersion,
  type PromptFix,
  type ReplaceRequest,
  type ReplaceResponse,
  type SizeRequest,
  type SizeResponse,
  type StudioImageRequest,
  type StudioImageResponse,
  type StudioSettings,
  type TranslateRequest,
  type TranslateResponse,
  type VersionsResponse,
  type VoteRequest,
  type VoteResponse,
} from '@/lib/studio-api'
import { decide, ranking, runTournament, shuffle, type Tournament } from '@/lib/tournament'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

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

/** Questions and prompt lines for all products, one per line. */
function SettingsForm({ settings, onSaved }: { settings: StudioSettings; onSaved: (settings: StudioSettings) => void }) {
  const [rules, setRules] = useState(settings.rules.join('\n'))
  const [questions, setQuestions] = useState(settings.questions.join('\n'))
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setResult(null)
    try {
      const request: StudioSettings = { rules: rules.split('\n'), questions: questions.split('\n') }
      const saved = await api<StudioSettings>(STUDIO_SETTINGS_ENDPOINT, request)
      setRules(saved.rules.join('\n'))
      setQuestions(saved.questions.join('\n'))
      onSaved(saved)
      setResult({ ok: true, text: 'Сохранено. Действует для всех товаров.' })
    } catch (error) {
      setResult({ ok: false, text: errorText(error) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="mb-4 rounded-3xl border bg-card p-4 sm:px-6">
      <summary className="cursor-pointer font-semibold">Общие правила для всех товаров</summary>
      <form onSubmit={save} className="mt-4 grid gap-4">
        <div className="grid gap-1.5">
          <label htmlFor="studio-rules" className="text-sm font-semibold">
            Дописывать к каждому промпту
          </label>
          <Textarea
            id="studio-rules"
            value={rules}
            aria-describedby="studio-rules-hint"
            onChange={(event) => setRules(event.target.value)}
          />
          <p id="studio-rules-hint" className="text-sm text-muted-foreground">
            Одно правило на строке. Можно оставить пустым.
          </p>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="studio-questions" className="text-sm font-semibold">
            Вопросы проверки
          </label>
          <Textarea
            id="studio-questions"
            value={questions}
            aria-describedby="studio-questions-hint"
            onChange={(event) => setQuestions(event.target.value)}
          />
          <p id="studio-questions-hint" className="text-sm text-muted-foreground">
            Один вопрос на строке. «Да» должно значить «всё хорошо». Пустое поле вернёт стандартные вопросы.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="outline" disabled={busy}>
            {busy ? 'Сохраняю…' : 'Сохранить'}
          </Button>
          <p role="status" className={`text-sm font-medium ${result && !result.ok ? 'text-destructive' : ''}`}>
            {result?.text}
          </p>
        </div>
      </form>
    </details>
  )
}

/** One attempt of «Создать с проверкой»; answers and the added line appear as they arrive. */
interface Attempt {
  version: PhotoVersion
  answers?: PhotoAnswer[]
  /** Line added after this photo, for the next one. */
  fix?: PromptFix
}

const countProblems = (attempt: Attempt) => attempt.answers?.filter((answer) => !answer.ok).length ?? Infinity

/** Index of the checked attempt with the fewest «нет»; the earliest one when equal, -1 before any check. */
function bestAttempt(attempts: Attempt[]): number {
  const fewest = Math.min(...attempts.map(countProblems))
  return fewest === Infinity ? -1 : attempts.findIndex((attempt) => countProblems(attempt) === fewest)
}

function AttemptCard({
  attempt,
  number,
  best,
  productName,
}: {
  attempt: Attempt
  number: number
  best: boolean
  productName: string
}) {
  const { version, answers, fix } = attempt
  return (
    <li className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-extrabold tracking-tight">Попытка {number}</h3>
        {best && (
          <p className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">Лучшая</p>
        )}
      </div>
      <ZoomPhoto src={STUDIO_PHOTO_PREFIX + version.id} alt={`${productName}, попытка ${number}`} />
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

/** Product sizes the owner has named, so the studio asks about each product once. Kept in this browser. */
const SIZES_KEY = 'studio-sizes'

function readSizes(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(SIZES_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

const stepText = {
  idle: '',
  sizing: 'Смотрю, понятен ли размер товара…',
  translating: 'Перевожу промпт…',
  creating: 'Рисую фото…',
  checking: 'Проверяю фото по вопросам…',
  fixing: 'Дописываю строку в промпт…',
  tournament: 'Идёт турнир…',
}

export function StudioPage() {
  useDocumentTitle('Фотостудия')
  const [productId, setProductId] = useState(products[0].id)
  const [prompt, setPrompt] = useState('')
  const [translation, setTranslation] = useState('')
  const [step, setStep] = useState<keyof typeof stepText>('idle')
  /** Steps of the last «Создать с проверкой»; null after a plain «Создать». */
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  const [tournament, setTournament] = useState<Tournament | null>(null)
  const [sizes, setSizes] = useState(readSizes)
  /** The one question before a tournament, when the size of the product is unclear. */
  const [sizeQuestion, setSizeQuestion] = useState('')
  /** Whether the owner is signed in; known after the first request. */
  const [access, setAccess] = useState<'checking' | 'locked' | 'open'>('checking')
  const [settings, setSettings] = useState<StudioSettings | null>(null)
  const [versions, setVersions] = useState<PhotoVersion[]>([])
  /** Version being put on the site, or 'original'. */
  const [replacing, setReplacing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  /** KV may list a deleted version for about a minute more. */
  const deletedIds = useRef(new Set<string>())
  /** Check answers by version id; kept until the page is closed. */
  const [checks, setChecks] = useState<Record<string, PhotoAnswer[]>>({})
  const [checking, setChecking] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const livePhotos = useLivePhotos()

  const lock = useCallback(() => setAccess('locked'), [])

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
          return [...current.filter((version) => !loaded.has(version.id)), ...data.versions.filter((version) => !deletedIds.current.has(version.id))]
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

  useEffect(() => {
    if (access !== 'open' || settings) return
    let cancelled = false
    api<StudioSettings>(STUDIO_SETTINGS_ENDPOINT).then(
      (data) => {
        if (!cancelled) setSettings(data)
      },
      (error: unknown) => {
        if (!cancelled) showError(error)
      },
    )
    return () => {
      cancelled = true
    }
  }, [access, settings])

  const product = products.find((item) => item.id === productId) ?? products[0]
  // Edits always start from the original photo, not from an edit.
  const original = productImageUrl(product.image, 900)
  const liveVersion = livePhotos[product.id]
  const busy = step !== 'idle'

  const size = sizes[product.id]?.trim() ?? ''

  function setSize(value: string) {
    const next = { ...sizes, [product.id]: value }
    setSizes(next)
    try {
      localStorage.setItem(SIZES_KEY, JSON.stringify(next))
    } catch {
      // Private mode: the size lives until the page is closed.
    }
  }

  /** What the models get: the prompt from the form, the permanent lines and the size. */
  const withRules = (text: string) => [text, ...(settings?.rules ?? []), ...(size ? [sizeLine(size)] : [])].join('\n')
  const fullPrompt = () => withRules(prompt.trim())
  const canCreate = !busy && settings !== null && prompt.trim() !== ''

  /** Clears the results of the previous run. */
  function startRun() {
    setMessage(null)
    setTranslation('')
    setAttempts(null)
    setTournament(null)
    setSizeQuestion('')
  }

  async function translate(text: string): Promise<string> {
    const request: TranslateRequest = { productId: product.id, prompt: text }
    return (await api<TranslateResponse>(STUDIO_TRANSLATE_ENDPOINT, request)).translation
  }

  async function translatePrompt(text: string): Promise<string> {
    setStep('translating')
    const english = await translate(text)
    setTranslation(english)
    return english
  }

  /** `request` is the first prompt, before models changed it. */
  async function draw(text: string, english: string, request: string): Promise<PhotoVersion> {
    const source = await squarePhoto(original, STUDIO_INPUT_SIZE, 'image/jpeg')
    const { version } = await api<StudioImageResponse>(STUDIO_IMAGE_ENDPOINT, {
      productId: product.id,
      prompt: text,
      translation: english,
      request,
      image: source,
    } satisfies StudioImageRequest)
    setVersions((current) => [version, ...current])
    return version
  }

  async function create(event: FormEvent) {
    event.preventDefault()
    if (!canCreate) return
    const text = fullPrompt()
    startRun()
    try {
      const english = await translatePrompt(text)
      setStep('creating')
      await draw(text, english, text)
    } catch (error) {
      showError(error)
    } finally {
      setStep('idle')
    }
  }

  /** Draws, checks and, after a «нет», adds one line to the prompt and draws again from the original photo. */
  async function createChecked() {
    if (!canCreate) return
    const request = fullPrompt()
    let text = request
    startRun()
    const steps: Attempt[] = []
    const show = () => setAttempts([...steps])
    show()
    try {
      let english = await translatePrompt(text)
      for (let number = 1; number <= MAX_ATTEMPTS; number++) {
        setStep('creating')
        const attempt: Attempt = { version: await draw(text, english, request) }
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
            text: `После ${MAX_ATTEMPTS} попыток ещё есть «нет». Меньше всего их у попытки ${bestAttempt(steps) + 1}, она отмечена.`,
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

  /** Asks for the size first when nobody can tell it; the owner may skip the question. */
  async function startTournament() {
    if (!canCreate) return
    if (!size && !sizeQuestion) {
      startRun()
      setStep('sizing')
      try {
        const body: SizeRequest = {
          productId: product.id,
          prompt: prompt.trim(),
          original: await squarePhoto(original, STUDIO_CHECK_SIZE, 'image/jpeg'),
        }
        const { question } = await api<SizeResponse>(STUDIO_SIZE_ENDPOINT, body)
        if (question) {
          setSizeQuestion(question)
          setStep('idle')
          return
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          showError(error)
          setStep('idle')
          return
        }
        // Any other failure: the question is only a help, the tournament goes on without it.
      }
    }
    await playTournament()
  }

  async function playTournament() {
    const request = prompt.trim()
    startRun()
    setStep('tournament')
    try {
      const result = await runTournament(
        request,
        {
          draw: async (next) => {
            const full = withRules(next.prompt)
            return draw(full, await translate(full), withRules(request))
          },
          check: askQuestions,
          improve: async (text, seen) => {
            const body: ImproveRequest = {
              productId: product.id,
              request,
              prompt: text,
              original: await squarePhoto(original, STUDIO_CHECK_SIZE, 'image/jpeg'),
              result: seen && (await squarePhoto(STUDIO_PHOTO_PREFIX + seen.version.id, STUDIO_CHECK_SIZE, 'image/jpeg')),
              problems: seen?.answers?.filter((answer) => !answer.ok) ?? [],
              size,
            }
            return api<ImproveResponse>(STUDIO_IMPROVE_ENDPOINT, body)
          },
          vote: async (model, candidates) => {
            const order = shuffle(candidates)
            const sheet = await photoSheet(
              original,
              order.map((version) => STUDIO_PHOTO_PREFIX + version.id),
              SHEET_TILE_SIZE,
            )
            const body: VoteRequest = { productId: product.id, request: size ? `${request}\n${sizeLine(size)}` : request, model, sheet, count: candidates.length }
            const { winner, reason } = await api<VoteResponse>(STUDIO_VOTE_ENDPOINT, body)
            return { winner: candidates.indexOf(order[winner - 1]) + 1, reason }
          },
          isFatal: (error) => error instanceof ApiError && error.status === 401,
          errorText,
        },
        setTournament,
      )
      const { winner } = decide(result)
      setMessage(
        ranking(result).length > 0
          ? { tone: 'success', text: winner ? `Турнир окончен: победил ${winner.label}.` : 'Турнир окончен: ничья, выберите фото сами.' }
          : { tone: 'error', text: 'Ни один судья не проголосовал. Посмотрите варианты и выберите сами.' },
      )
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
    const request: CheckRequest = {
      productId: product.id,
      // Not the prompt with added lines: otherwise every attempt is checked against new requirements.
      request: version.request ?? version.prompt,
      original: source,
      result,
      questions: settings?.questions ?? [],
    }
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

  /** Everything except the photo on the site and the results shown above. */
  const shownIds = new Set([
    liveVersion,
    ...(tournament?.variants ?? []).map((variant) => variant.version.id),
    ...(attempts ?? []).map((attempt) => attempt.version.id),
  ])
  const oldVersions = versions.filter((version) => !shownIds.has(version.id))

  async function remove(ids: string[], question: string) {
    if (!window.confirm(`${question} Отменить удаление будет нельзя.`)) return
    setMessage(null)
    setDeleting(true)
    let count = 0
    try {
      for (let start = 0; start < ids.length; start += MAX_DELETE) {
        const body: DeleteRequest = { productId: product.id, ids: ids.slice(start, start + MAX_DELETE) }
        const { deleted } = await api<DeleteResponse>(STUDIO_DELETE_ENDPOINT, body)
        deleted.forEach((id) => deletedIds.current.add(id))
        count += deleted.length
        setVersions((current) => current.filter((version) => !deleted.includes(version.id)))
      }
      setMessage(
        count === ids.length
          ? { tone: 'success', text: `Удалено версий: ${count}.` }
          : { tone: 'error', text: `Удалено версий: ${count} из ${ids.length}. Остальные ещё сохраняются или стоят на сайте, попробуйте через минуту.` },
      )
    } catch (error) {
      showError(error)
    } finally {
      setDeleting(false)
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
          <NewsStudio onLocked={lock} />
          {settings && <SettingsForm settings={settings} onSaved={setSettings} />}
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
                  setTournament(null)
                  setSizeQuestion('')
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
            {(sizeQuestion || product.id in sizes) && (
              <div className="grid gap-1.5 rounded-2xl bg-muted p-3">
                <label htmlFor="studio-size" className="text-sm font-semibold">
                  {sizeQuestion || 'Настоящий размер товара'}
                </label>
                <Input
                  id="studio-size"
                  className="sm:w-96"
                  value={sizes[product.id] ?? ''}
                  maxLength={MAX_SIZE_LENGTH}
                  disabled={busy}
                  placeholder="Например: высота 20 см"
                  aria-describedby="studio-size-hint"
                  onChange={(event) => setSize(event.target.value)}
                />
                <p id="studio-size-hint" className="text-sm text-muted-foreground">
                  {sizeQuestion
                    ? 'Ответьте и снова нажмите «Турнир». Можно оставить пустым, тогда размер угадает модель.'
                    : 'Студия дописывает его к каждому промпту этого товара.'}
                </p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={!canCreate} className="w-full sm:w-fit">
                <SparklesIcon aria-hidden="true" />
                Создать
              </Button>
              <Button
                variant="outline"
                disabled={!canCreate}
                onClick={createChecked}
                className="w-full sm:w-fit"
              >
                <ScanSearchIcon aria-hidden="true" />
                Создать с проверкой
              </Button>
              <Button variant="outline" disabled={!canCreate} onClick={startTournament} className="w-full sm:w-fit">
                <TrophyIcon aria-hidden="true" />
                Турнир
              </Button>
              <p role="status" className="text-sm text-muted-foreground empty:hidden">
                {stepText[step]}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              «Создать с проверкой»: если есть ответ «нет», модель сама допишет в промпт одну строку и нарисует снова, не
              больше {MAX_ATTEMPTS} попыток.
            </p>
            <p className="text-sm text-muted-foreground">
              «Турнир»: ветка А начинает с вашего промпта, ветка Б с промпта, который поправил ИИ. Каждая рисует от{' '}
              {MIN_BRANCH_PHOTOS} до {MAX_BRANCH_PHOTOS} вариантов и останавливается сама, когда проверка довольна. Лучшее фото
              выбирают три модели.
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

          {tournament && (
            <section aria-labelledby="tournament-title" className="mx-auto mt-6 max-w-3xl">
              <h2 id="tournament-title" className="mb-3 text-xl font-extrabold tracking-tight">
                Турнир: {product.name}
              </h2>
              <TournamentGraph
                tournament={tournament}
                photo={{ name: product.name, url: (id) => STUDIO_PHOTO_PREFIX + id }}
                root={
                  <Node title="Исходное фото" className="mx-auto w-40 gap-2 p-2 sm:w-56 sm:p-3">
                    <ZoomPhoto src={original} alt={`${product.name}, исходное фото`} />
                  </Node>
                }
              />
              <p className="mt-4 text-sm text-muted-foreground">
                К каждому промпту студия дописала общие правила. Полный промпт и перевод видны ниже, у версий.
              </p>
            </section>
          )}

          {attempts && attempts.length > 0 && (
            <section aria-labelledby="attempts-title" className="mt-6">
              <h2 id="attempts-title" className="mb-3 text-xl font-extrabold tracking-tight">
                Шаги проверки
              </h2>
              <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {attempts.map((attempt, index) => (
                  <AttemptCard key={attempt.version.id} attempt={attempt} number={index + 1} best={!busy && index === bestAttempt(attempts)} productName={product.name} />
                ))}
              </ol>
            </section>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold tracking-tight">Все версии</h2>
            {oldVersions.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy || deleting || replacing !== null}
                onClick={() =>
                  remove(
                    oldVersions.map((version) => version.id),
                    `Удалить старые версии товара «${product.name}», всего ${oldVersions.length}? Фото на сайте и последний результат останутся.`,
                  )
                }
              >
                <Trash2Icon aria-hidden="true" />
                {deleting ? 'Удаляю…' : `Удалить старые (${oldVersions.length})`}
              </Button>
            )}
          </div>
          <ul className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <li className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
              <ZoomPhoto src={original} alt={`${product.name}, исходное фото`} />
              <h3 className="font-extrabold tracking-tight">Исходное фото</h3>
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
                  <ZoomPhoto src={STUDIO_PHOTO_PREFIX + version.id} alt={`${product.name}, версия ${number}`} />
                  <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                    <h3 className="text-base font-extrabold tracking-tight">Версия {number}</h3>
                    <p className="whitespace-pre-line">{version.prompt}</p>
                    <p lang="en" className="mt-1 whitespace-pre-line text-muted-foreground">
                      {version.translation}
                    </p>
                  </div>
                  <div role="status" className="empty:hidden">
                    {checks[version.id] && <CheckAnswers answers={checks[version.id]} />}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" disabled={busy || settings === null || checking !== null} onClick={() => check(version)}>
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
                      <>
                        <Button size="sm" disabled={replacing !== null || deleting} onClick={() => replace(version)}>
                          <ImageUpIcon aria-hidden="true" />
                          {replacing === version.id ? 'Заменяю…' : 'Заменить на сайте'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy || deleting || replacing !== null}
                          onClick={() => remove([version.id], `Удалить версию ${number}?`)}
                        >
                          <Trash2Icon aria-hidden="true" />
                          Удалить
                        </Button>
                      </>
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
