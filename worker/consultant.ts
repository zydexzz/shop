import {
  MAX_HISTORY_ANSWER_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
  type ChatTurn,
  type ConsultantCall,
  type ConsultantErrorResponse,
  type ConsultantResponse,
  type OrderDraft,
} from '../src/lib/consultant-api.ts'
import {
  calcCartTotal,
  calcCartTotalTool,
  findProducts,
  findProductsTool,
  prepareOrder,
  prepareOrderTool,
  tools,
  validateCalcCartTotalArgs,
  validateFindProductsArgs,
  validatePrepareOrderArgs,
} from './catalog.ts'

/** Free-tier Workers AI model with function calling. Do not swap for another model without checking its price. */
const MODEL = '@cf/google/gemma-4-26b-a4b-it'

/** Output limit per model turn (sent as max_completion_tokens: max_tokens is deprecated in this API). */
const MAX_TOKENS = 250

/** Model turns per question: up to three rounds of function calls, then a final answer without tools. */
const MAX_ROUNDS = 4

const SYSTEM_PROMPT = `Ты — консультант интернет-магазина электроники «Импульс». Цены в тенге (₸).
Правила:
- Отвечай по-русски, коротко и дружелюбно, простым текстом без Markdown: без звёздочек, решёток и таблиц. Перечисляй товары строками, которые начинаются с «— ». Называй не больше 5 товаров.
- Названия товаров, цены, скидки, наличие, суммы и условия доставки бери только из результатов функций в этом ответе. Не придумывай их и не бери из своих знаний или прошлых сообщений: если нужны данные, вызови функцию. Не добавляй условий, которых нет в результате (сроков, городов, способов доставки).
- find_products ищет товары. calc_cart_total считает сумму нескольких товаров и бесплатную доставку: передавай ей точные названия из каталога, а если не знаешь их, сначала вызови find_products.
- prepare_order собирает черновик заказа, когда покупатель хочет купить или заказать товары. Передавай точные названия из каталога и количество. Черновик покажется карточкой под твоим ответом со всеми товарами и ценами, поэтому не перечисляй их: в одном-двух предложениях назови итог и скажи, что заказ соберётся в корзине, только когда покупатель сам нажмёт кнопку «Собрать заказ в корзине». Никогда не говори, что заказ оформлен или отправлен.
- Черновик меняется только новым вызовом prepare_order. Если покупатель меняет количество или состав («лучше три», «убери мышь», «добавь ещё»), вызови prepare_order заново со всеми товарами, которые должны остаться. calc_cart_total черновик не меняет. Не говори, что что-то добавил, заменил или убрал, если не вызвал prepare_order в этом ответе.
- Если функция ничего не нашла (пустой список, not_found или ambiguous), прямо скажи, что в каталоге ничего не нашлось или что название нужно уточнить.
- Если функция вернула ошибку, исправь аргументы и вызови её снова.
- Цены пиши с пробелами между тысячами и знаком ₸, например 54 990 ₸.
- На вопросы не о товарах магазина вежливо отвечай, что помогаешь только с выбором техники в «Импульсе».`

export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>
}

interface ToolCall {
  id: string
  type: string
  function?: { name?: unknown; arguments?: unknown }
}

interface ChatCompletion {
  choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] }; finish_reason?: string }[]
}

type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[] }
  | { role: 'tool'; tool_call_id: string; content: string }

function json(body: ConsultantResponse | ConsultantErrorResponse, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

/** The chat shows plain text; strips the Markdown the model sometimes adds despite the prompt. */
function toPlainText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^\s*[*-]\s+/gm, '— ')
    .replace(/^#+\s*/gm, '')
    // The chat history marks drafts as "[Черновик заказа: …]"; the model sometimes copies that line.
    .replace(/^\s*\[Черновик заказа:.*\]\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Reads the model's arguments string. Anything that is not a JSON object is reported as an error. */
function parseArguments(raw: unknown): { args: Record<string, unknown>; error?: string } {
  if (typeof raw !== 'string') {
    return { args: {}, error: 'Аргументы должны быть JSON-строкой с объектом.' }
  }
  try {
    const parsed: unknown = JSON.parse(raw.trim() === '' ? '{}' : raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { args: {}, error: 'Аргументы должны быть JSON-объектом, например {"category":"audio"}.' }
    }
    return { args: parsed as Record<string, unknown> }
  } catch {
    return { args: {}, error: 'Аргументы не читаются как JSON. Повтори вызов с корректным JSON-объектом.' }
  }
}

function ignoredNote(ignored: string[]): string | undefined {
  return ignored.length > 0 ? `лишние поля проигнорированы: ${ignored.join(', ')}` : undefined
}

/** Runs one function call from the model: checks the arguments, runs the code, logs the result. */
function runToolCall(call: ToolCall): { log: ConsultantCall; result: unknown; sentArguments: string; draft?: OrderDraft } {
  const name = typeof call.function?.name === 'string' ? call.function.name : String(call.function?.name ?? '')
  const rawArguments =
    typeof call.function?.arguments === 'string' ? call.function.arguments : JSON.stringify(call.function?.arguments ?? null)

  const { args, error: parseError } = parseArguments(call.function?.arguments)
  // Broken arguments are never echoed back to the model: it sees {} plus the error.
  const sentArguments = JSON.stringify(args)
  const log: ConsultantCall = { name, rawArguments, arguments: args, replaced: Boolean(parseError), count: null }
  const reject = (error: string) => {
    log.error = error
    return { log, result: { error }, sentArguments }
  }

  if (!tools.some((tool) => tool.function.name === name)) {
    return reject(`Неизвестная функция. Доступны только ${tools.map((tool) => tool.function.name).join(', ')}.`)
  }
  if (parseError) return reject(parseError)

  if (name === findProductsTool.function.name) {
    const validation = validateFindProductsArgs(args)
    if (!validation.ok) return reject(validation.error)
    const found = findProducts(validation.value)
    log.count = found.length
    log.note = ignoredNote(validation.ignored)
    return { log, result: { count: found.length, products: found, ...(log.note ? { note: log.note } : {}) }, sentArguments }
  }

  if (name === prepareOrderTool.function.name) {
    const validation = validatePrepareOrderArgs(args)
    if (!validation.ok) return reject(validation.error)
    const outcome = prepareOrder(validation.value)
    if (!outcome.ok) return reject(outcome.error)
    log.count = outcome.draft.units
    log.summary = outcome.summary
    log.note = ignoredNote(validation.ignored)
    return { log, result: outcome.result, sentArguments, draft: outcome.draft }
  }

  if (name !== calcCartTotalTool.function.name) return reject('Неизвестная функция.')
  const validation = validateCalcCartTotalArgs(args)
  if (!validation.ok) return reject(validation.error)
  const { result, count, summary, note } = calcCartTotal(validation.value)
  log.count = count
  log.summary = summary
  log.note = [note, ignoredNote(validation.ignored)].filter(Boolean).join('; ') || undefined
  return { log, result, sentArguments }
}

const FALLBACK_ANSWER = 'Не получилось сформулировать ответ. Попробуйте переспросить.'

/**
 * Most model calls take 0.5–3 s, but now and then one hangs in Workers AI for 15–75 s with the same
 * tiny output. Such a call is abandoned after MODEL_TIMEOUT_MS and sent again once.
 */
const MODEL_TIMEOUT_MS = 8000

class ModelTimeout extends Error {}

async function runModel(ai: AiBinding, input: Record<string, unknown>): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new ModelTimeout('Workers AI did not answer in time')), MODEL_TIMEOUT_MS)
    })
    try {
      return await Promise.race([ai.run(MODEL, input), timeout])
    } catch (error) {
      if (!(error instanceof ModelTimeout) || attempt >= 2) throw error
      console.warn(`consultant: model call took over ${MODEL_TIMEOUT_MS} ms, retrying`)
    } finally {
      clearTimeout(timer)
    }
  }
}

/**
 * One model conversation: up to MAX_ROUNDS turns with function calls, then a final text answer.
 * Calls are appended to `calls`; `results` are this conversation's function results.
 */
async function converse(ai: AiBinding, base: Message[], calls: ConsultantCall[], requireTool: boolean) {
  const messages = [...base]
  const results: unknown[] = []
  let draft: OrderDraft | undefined

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const lastRound = round === MAX_ROUNDS - 1
    const completion = (await runModel(ai, {
      messages,
      tools,
      tool_choice: lastRound ? 'none' : requireTool && round === 0 ? 'required' : 'auto',
      temperature: 0.2,
      max_completion_tokens: MAX_TOKENS,
      // Reasoning is on by default for this model: it adds ~20 s and eats the token budget.
      chat_template_kwargs: { enable_thinking: false },
    })) as ChatCompletion

    const choice = completion.choices?.[0]
    const message = choice?.message
    const toolCalls = lastRound ? [] : (message?.tool_calls ?? []).filter((call) => call.type === 'function')

    if (toolCalls.length === 0) {
      let answer = toPlainText(message?.content ?? '')
      // The answer hit MAX_TOKENS: show that it was cut instead of ending mid-word silently.
      if (answer && choice?.finish_reason === 'length') answer += '…'
      return { answer, results, draft }
    }

    const handled = toolCalls.map((call) => ({ call, ...runToolCall(call) }))
    messages.push({
      role: 'assistant',
      content: message?.content ?? '',
      tool_calls: handled.map(({ call, log, sentArguments }) => ({
        id: call.id,
        type: 'function',
        function: { name: log.name, arguments: sentArguments },
      })),
    })
    for (const { call, log, result, draft: callDraft } of handled) {
      if (callDraft) draft = callDraft
      calls.push(log)
      results.push(result)
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
  }
  return { answer: '', results, draft }
}

const PRICE_PATTERN = /(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)\s*(?:₸|тг\b|тенге)/giu
const NUMBER_PATTERN = /\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+/gu

function toNumber(text: string): number {
  return Number(text.replace(/[ \u00a0\u202f]/g, ''))
}

function formatKzt(value: number): string {
  return `${new Intl.NumberFormat('ru-RU').format(value).replace(/\u00a0/g, ' ')} ₸`
}

function collectNumbers(value: unknown, into: Set<number>) {
  if (typeof value === 'number') into.add(value)
  else if (Array.isArray(value)) value.forEach((item) => collectNumbers(item, into))
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => collectNumbers(item, into))
}

/** Prices in the answer that neither a function result of this answer nor the question contains. */
function unverifiedPrices(answer: string, question: string, results: unknown[]): number[] {
  const allowed = new Set<number>()
  collectNumbers(results, allowed)
  for (const match of question.matchAll(NUMBER_PATTERN)) allowed.add(toNumber(match[0]))
  const unknown = [...answer.matchAll(PRICE_PATTERN)].map((match) => toNumber(match[1])).filter((price) => !allowed.has(price))
  return [...new Set(unknown)]
}

/** "Заменил", "добавила", "обновлён": the answer says the order draft was changed. */
const DRAFT_CHANGE_PATTERN =
  /(?<!\p{L})(?:(?:собра|замени|измени|поменя|обнови|добави|исправи|убра)ла?|(?:собран|замен[её]н|измен[её]н|обновл[её]н|добавл[её]н)[аоы]?)(?!\p{L})/iu

/** Why the shop must not show this answer; an empty list means it is fine. */
function answerProblems(question: string, turn: { answer: string; results: unknown[]; draft?: OrderDraft }): string[] {
  const problems: string[] = []
  const prices = unverifiedPrices(turn.answer, question, turn.results)
  if (prices.length > 0) problems.push(`цены ${prices.map(formatKzt).join(', ')} не из результатов функций`)
  if (!turn.draft && DRAFT_CHANGE_PATTERN.test(turn.answer)) {
    problems.push('сказано, что черновик изменён, но функция prepare_order его не собрала')
  }
  return problems
}

/** Checks earlier chat messages: alternating user → assistant pairs, within length limits. */
function readHistory(value: unknown): { ok: true; turns: ChatTurn[] } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, turns: [] }
  if (!Array.isArray(value)) return { ok: false, error: 'history должен быть списком сообщений.' }

  const turns = value.slice(-MAX_HISTORY_MESSAGES)
  if (turns.length % 2 !== 0) return { ok: false, error: 'history должен состоять из пар «вопрос — ответ».' }
  for (const [index, turn] of turns.entries()) {
    const role = index % 2 === 0 ? 'user' : 'assistant'
    const limit = role === 'user' ? MAX_QUESTION_LENGTH : MAX_HISTORY_ANSWER_LENGTH
    if (
      typeof turn !== 'object' ||
      turn === null ||
      turn.role !== role ||
      typeof turn.content !== 'string' ||
      turn.content.trim() === '' ||
      turn.content.length > limit
    ) {
      return { ok: false, error: 'В истории чата неверное сообщение.' }
    }
  }
  return { ok: true, turns: turns.map((turn: ChatTurn) => ({ role: turn.role, content: turn.content })) }
}

export async function handleConsultant(request: Request, ai: AiBinding): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ error: 'Используйте POST.' }, 405)
  }

  let body: { question?: unknown; history?: unknown }
  try {
    body = (await request.json()) as typeof body
  } catch {
    return json({ error: 'Запрос должен быть JSON вида {"question": "..."}.' }, 400)
  }
  const question = body?.question
  if (typeof question !== 'string' || question.trim() === '') {
    return json({ error: 'Напишите вопрос.' }, 400)
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return json({ error: `Вопрос длиннее ${MAX_QUESTION_LENGTH} символов.` }, 400)
  }
  const history = readHistory(body.history)
  if (!history.ok) {
    return json({ error: history.error }, 400)
  }

  const messages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.turns,
    { role: 'user', content: question.trim() },
  ]
  const calls: ConsultantCall[] = []

  try {
    const first = await converse(ai, messages, calls, false)
    const problems = answerProblems(question, first)
    if (problems.length === 0) {
      return json({ answer: first.answer || FALLBACK_ANSWER, draft: first.draft, calls })
    }

    // The model named prices no function returned in this answer (made up, or copied from earlier
    // messages), or claimed a draft it did not make. Ask again, this time a function call is required.
    const notice = `Первый ответ отклонён: ${problems.join('; ')}. Модель ответила заново с обязательным вызовом функции.`
    // This model does not always honour tool_choice "required", so the retry also says it in words.
    const retryMessages: Message[] = [
      ...messages.slice(0, -1),
      {
        role: 'user',
        content: `${question.trim()}\n\n(Магазин: прошлый ответ отклонён: ${problems.join('; ')}. Сначала вызови функцию и отвечай только по её результату. Если покупатель заказывает товары или меняет количество либо состав заказа, вызови prepare_order со всеми товарами заказа. Если он только спрашивает о товарах или сумме, вызови find_products или calc_cart_total.)`,
      },
    ]
    const retry = await converse(ai, retryMessages, calls, true)
    if (retry.answer && answerProblems(question, retry).length === 0) {
      return json({ answer: retry.answer, draft: retry.draft, notice, calls })
    }
    if (retry.answer && unverifiedPrices(retry.answer, question, retry.results).length === 0) {
      return json({
        answer: 'Черновик не изменился. Напишите товар и количество целиком, например: «собери заказ: 3 колонки Boom Go».',
        notice: 'Модель дважды сказала, что изменила черновик, но не собрала его, поэтому её ответы не показаны.',
        calls,
      })
    }
    return json({
      answer: 'Не получилось проверить цены по каталогу. Попробуйте спросить точнее, например: «покажи наушники до 40 000 ₸».',
      notice: 'Оба ответа модели не прошли проверку цен по результатам функций, поэтому они не показаны.',
      calls,
    })
  } catch (error) {
    console.error('consultant: Workers AI call failed', error)
    return json({ error: 'Консультант сейчас недоступен. Попробуйте чуть позже.', calls }, 502)
  }
}
