import {
  MAX_HISTORY_ANSWER_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
  type ChatTurn,
  type ConsultantCall,
  type ConsultantErrorResponse,
  type ConsultantResponse,
} from '../src/lib/consultant-api.ts'
import {
  calcCartTotal,
  calcCartTotalTool,
  findProducts,
  findProductsTool,
  tools,
  validateCalcCartTotalArgs,
  validateFindProductsArgs,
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
function runToolCall(call: ToolCall): { log: ConsultantCall; result: unknown; sentArguments: string } {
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

  if (name !== findProductsTool.function.name && name !== calcCartTotalTool.function.name) {
    return reject(`Неизвестная функция. Доступны только ${tools.map((tool) => tool.function.name).join(' и ')}.`)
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

  const validation = validateCalcCartTotalArgs(args)
  if (!validation.ok) return reject(validation.error)
  const { result, count, summary, note } = calcCartTotal(validation.value)
  log.count = count
  log.summary = summary
  log.note = [note, ignoredNote(validation.ignored)].filter(Boolean).join('; ') || undefined
  return { log, result, sentArguments }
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
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const lastRound = round === MAX_ROUNDS - 1
      const completion = (await ai.run(MODEL, {
        messages,
        tools,
        tool_choice: lastRound ? 'none' : 'auto',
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
        return json({
          answer: answer || 'Не получилось сформулировать ответ. Попробуйте переспросить.',
          calls,
        })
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
      for (const { call, log, result } of handled) {
        calls.push(log)
        messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
      }
    }
  } catch (error) {
    console.error('consultant: Workers AI call failed', error)
    return json({ error: 'Консультант сейчас недоступен. Попробуйте чуть позже.', calls }, 502)
  }

  return json({ error: 'Консультант не смог ответить. Попробуйте переспросить.', calls }, 502)
}
