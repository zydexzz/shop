import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react'
import { CircleAlertIcon, LoaderCircleIcon, RotateCcwIcon, SendHorizontalIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useCart } from '@/cart/cart'
import { navigate } from '@/lib/router'
import { OrderDraftCard } from './OrderDraftCard'
import {
  CONSULTANT_ENDPOINT,
  MAX_HISTORY_ANSWER_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
  type ChatTurn,
  type ConsultantCall,
  type ConsultantErrorResponse,
  type ConsultantResponse,
  type OrderDraft,
} from '@/lib/consultant-api'
import { plural } from '@/lib/format'

const EXAMPLES = [
  'Посоветуйте подарок до 30 000 ₸',
  'Какие есть наушники?',
  'Сколько стоят вместе мышь Glide M2 и геймпад Volt Pad?',
  'Будет ли бесплатная доставка, если взять смартфон Nova X12?',
]

/** One question in the chat and what came back for it. */
interface Exchange {
  id: number
  question: string
  state: 'loading' | 'done' | 'error'
  answer?: string
  error?: string
  /** The code rejected the model's first answer and asked again. */
  notice?: string
  /** Order draft from prepare_order, with buttons while it is the latest one. */
  draft?: OrderDraft
  /** The customer pressed the button and the draft went into the cart. */
  draftAdded?: boolean
  calls: ConsultantCall[]
}

interface ConsultantSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The header button, which gets focus back when the panel closes. */
  triggerRef: RefObject<HTMLButtonElement | null>
}

/** The answer plus what was in its draft (names and quantities only), so "убери клавиатуру" makes sense later. */
function withDraft(exchange: Exchange): string {
  const answer = exchange.answer ?? ''
  if (!exchange.draft) return answer
  const lines = exchange.draft.items.map((item) => `${item.name} × ${item.quantity}`).join('; ')
  return `${answer}\n[Черновик заказа: ${lines}${exchange.draftAdded ? '; покупатель добавил его в корзину' : ''}]`
}

/** Earlier answered questions, sent with the next one so the model knows what "эти два" refers to. */
function toHistory(exchanges: Exchange[]): ChatTurn[] {
  return exchanges
    .filter((exchange) => exchange.state === 'done' && exchange.answer)
    .slice(-MAX_HISTORY_MESSAGES / 2)
    .flatMap((exchange) => [
      { role: 'user' as const, content: exchange.question },
      { role: 'assistant' as const, content: withDraft(exchange).slice(0, MAX_HISTORY_ANSWER_LENGTH) },
    ])
}

/**
 * The AI consultant chat: messages, a log of function calls under each answer, and the question field.
 * Loaded on demand by Consultant; stays mounted after that, so the chat survives closing the panel.
 */
export default function ConsultantSheet({ open, onOpenChange, triggerRef }: ConsultantSheetProps) {
  const [question, setQuestion] = useState('')
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const requestRef = useRef<AbortController | null>(null)
  const nextId = useRef(1)

  useEffect(() => () => requestRef.current?.abort(), [])

  // Show the latest question at the top of the chat, so the start of its answer is always visible
  // even when answer + log are taller than a phone screen. Runs again a frame later because
  // the panel content mounts slightly after it opens.
  useEffect(() => {
    if (!open) return
    const scroll = () => {
      const box = scrollRef.current
      const last = box?.querySelector<HTMLElement>(':scope > ol > li:last-child')
      if (box && last) box.scrollTo({ top: last.offsetTop - 20 })
    }
    scroll()
    const frame = requestAnimationFrame(scroll)
    return () => cancelAnimationFrame(frame)
  }, [exchanges, open])

  const loading = exchanges.some((exchange) => exchange.state === 'loading')
  const { add } = useCart()
  // Only the newest draft can be put into the cart; older ones are shown as outdated.
  const latestDraftId = exchanges.findLast((exchange) => exchange.draft)?.id

  /** The only way an order gets assembled: the customer's own click on the draft card. */
  function confirmDraft(exchange: Exchange) {
    if (!exchange.draft || exchange.draftAdded || exchange.id !== latestDraftId) return
    for (const item of exchange.draft.items) add(item.id, item.quantity)
    update(exchange.id, { draftAdded: true })
    onOpenChange(false)
    navigate('/cart')
  }

  function editDraft() {
    setQuestion('Измени заказ: ')
    textareaRef.current?.focus()
  }
  const trimmed = question.trim()

  function update(id: number, patch: Partial<Exchange>) {
    setExchanges((current) => current.map((exchange) => (exchange.id === id ? { ...exchange, ...patch } : exchange)))
  }

  async function ask(text: string) {
    const id = nextId.current++
    const history = toHistory(exchanges)
    const controller = new AbortController()
    requestRef.current = controller
    setExchanges((current) => [...current, { id, question: text, state: 'loading', calls: [] }])
    setQuestion('')

    try {
      const response = await fetch(CONSULTANT_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: text, history }),
        signal: controller.signal,
      })
      const data = (await response.json().catch(() => null)) as ConsultantResponse | ConsultantErrorResponse | null

      if (!response.ok || !data || 'error' in data) {
        update(id, {
          state: 'error',
          error: data && 'error' in data ? data.error : 'Консультант сейчас недоступен. Попробуйте чуть позже.',
          calls: data?.calls ?? [],
        })
        return
      }
      update(id, { state: 'done', answer: data.answer, notice: data.notice, draft: data.draft, calls: data.calls })
    } catch {
      if (controller.signal.aborted) return
      update(id, { state: 'error', error: 'Нет связи с магазином. Проверьте интернет и попробуйте ещё раз.' })
    }
  }

  function restart() {
    requestRef.current?.abort()
    setExchanges([])
    setQuestion('')
    textareaRef.current?.focus()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (trimmed && !loading) void ask(trimmed)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter starts a new line.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        // Do not pop up the phone keyboard over the examples; on desktop start typing right away.
        initialFocus={(openType) => (openType === 'touch' ? true : textareaRef.current)}
        finalFocus={triggerRef}
      >
        <SheetHeader className="gap-1 border-b px-5 py-4 pr-24">
          <SheetTitle>Консультант</SheetTitle>
          <SheetDescription>Подберу технику и посчитаю сумму заказа. Цены беру только из каталога «Импульса».</SheetDescription>
        </SheetHeader>
        {exchanges.length > 0 && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-3 right-13"
            onClick={restart}
            aria-label="Начать новый чат"
            title="Начать новый чат"
          >
            <RotateCcwIcon />
          </Button>
        )}

        <div
          ref={scrollRef}
          className="relative flex-1 overflow-y-auto overscroll-contain px-5 py-5"
          role="log"
          aria-label="Переписка с консультантом"
          aria-busy={loading}
        >
          {exchanges.length === 0 ? (
            <div className="flex flex-col gap-3">
              <p className="text-muted-foreground">Спросите о товаре, цене, подарке или доставке. Например:</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <Button
                    key={example}
                    variant="outline"
                    size="sm"
                    className="h-auto min-h-9 max-w-full py-2 text-left whitespace-normal"
                    onClick={() => void ask(example)}
                  >
                    {example}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="flex flex-col gap-6">
              {exchanges.map((exchange) => (
                <li key={exchange.id} className="flex flex-col gap-3">
                  <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[0.9375rem] [overflow-wrap:anywhere] whitespace-pre-line text-primary-foreground">
                    {exchange.question}
                  </p>

                  {exchange.state === 'loading' && (
                    <p className="flex items-center gap-2 text-muted-foreground">
                      <LoaderCircleIcon className="size-[18px] animate-spin" aria-hidden="true" />
                      Ищу в каталоге…
                    </p>
                  )}

                  {exchange.state === 'done' && (
                    <p className="max-w-[92%] rounded-2xl rounded-bl-md bg-muted px-4 py-3 text-[0.9375rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
                      {exchange.answer}
                    </p>
                  )}

                  {exchange.state === 'error' && (
                    <p className="flex max-w-[92%] gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-[0.9375rem] text-destructive">
                      <CircleAlertIcon className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
                      {exchange.error}
                    </p>
                  )}

                  {exchange.state === 'done' && exchange.draft && (
                    <OrderDraftCard
                      draft={exchange.draft}
                      state={exchange.draftAdded ? 'added' : exchange.id === latestDraftId ? 'active' : 'outdated'}
                      onConfirm={() => confirmDraft(exchange)}
                      onEdit={editDraft}
                    />
                  )}

                  {exchange.state !== 'loading' && <CallLog calls={exchange.calls} notice={exchange.notice} />}
                </li>
              ))}
            </ol>
          )}
        </div>

        <form onSubmit={handleSubmit} className="border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <label htmlFor="consultant-question" className="sr-only">
            Вопрос консультанту
          </label>
          <Textarea
            ref={textareaRef}
            id="consultant-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={MAX_QUESTION_LENGTH}
            rows={2}
            placeholder="Например: нужны наушники до 40 000 ₸"
            className="max-h-40 resize-none"
            aria-describedby="consultant-counter"
          />
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <span id="consultant-counter" className="text-xs text-muted-foreground tabular-nums">
              {question.length}/{MAX_QUESTION_LENGTH}
            </span>
            <Button type="submit" disabled={!trimmed || loading}>
              {loading ? (
                <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
              ) : (
                <SendHorizontalIcon aria-hidden="true" />
              )}
              Спросить
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

/** Which function the model asked for, with which arguments, and what the code returned. */
function CallLog({ calls, notice }: { calls: ConsultantCall[]; notice?: string }) {
  return (
    <section aria-label="Журнал вызовов функций" className="flex flex-col gap-2">
      <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Журнал</h3>
      {notice && (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-[13px] text-destructive">{notice}</p>
      )}
      {calls.length === 0 ? (
        <p className="rounded-xl border border-dashed px-3 py-2 font-mono text-[13px] text-muted-foreground">
          без функции
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {calls.map((call, index) => (
            <li key={index} className="flex flex-col gap-1 rounded-xl border bg-card px-3 py-2.5 text-[13px]">
              <code className="font-mono font-semibold [overflow-wrap:anywhere]">
                {call.name}({formatArguments(call)})
              </code>
              {call.replaced && (
                <span className="text-muted-foreground">
                  не JSON-объект → модели отправлено <code className="font-mono">{'{}'}</code>
                </span>
              )}
              {call.count === null ? (
                <span className="text-destructive">ошибка: {call.error ?? 'вызов отклонён'}</span>
              ) : (
                <span className="text-muted-foreground">
                  код вернул {call.count} {plural(call.count, ['товар', 'товара', 'товаров'])}
                  {call.summary && `: ${call.summary}`}
                </span>
              )}
              {call.note && <span className="text-muted-foreground [overflow-wrap:anywhere]">{call.note}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** Arguments as the model sent them: JSON with spaces (so long lines wrap between fields), the raw text when broken. */
function formatArguments(call: ConsultantCall): string {
  if (call.replaced) return call.rawArguments
  const fields = Object.entries(call.arguments).map(([key, value]) => `${JSON.stringify(key)}: ${formatValue(value)}`)
  return `{${fields.join(', ')}}`
}

function formatValue(value: unknown): string {
  return Array.isArray(value) ? `[${value.map((item) => JSON.stringify(item)).join(', ')}]` : JSON.stringify(value)
}
