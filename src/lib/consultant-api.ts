/** Contract between the consultant chat and the Worker endpoint (worker/consultant.ts). */

export const CONSULTANT_ENDPOINT = '/api/consultant'
export const MAX_QUESTION_LENGTH = 500
/** Earlier chat messages sent with a question (user/assistant pairs), so "посчитай эти два" has context. */
export const MAX_HISTORY_MESSAGES = 8
export const MAX_HISTORY_ANSWER_LENGTH = 2000

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ConsultantRequest {
  question: string
  /** Earlier messages, oldest first, alternating user → assistant. */
  history?: ChatTurn[]
}

/** One function call the model asked for, as the code handled it. */
export interface ConsultantCall {
  /** Function name the model asked for. */
  name: string
  /** Arguments exactly as the model sent them (a JSON string, possibly broken). */
  rawArguments: string
  /** Arguments the code sent back to the model; {} when the model's ones were not a JSON object. */
  arguments: Record<string, unknown>
  /** True when rawArguments could not be read as a JSON object and were replaced with {}. */
  replaced: boolean
  /** Number of products the code returned, or null when the call was rejected. */
  count: number | null
  /** Short result of a calculation, e.g. "сумма 43 980 ₸, доставка 2 490 ₸". */
  summary?: string
  /** Something the code skipped or could not match; the call still ran. */
  note?: string
  /** Why the call was rejected; also reported to the model. */
  error?: string
}

export interface ConsultantResponse {
  answer: string
  /** Set when the code rejected the model's first answer (e.g. prices not from the functions) and asked again. */
  notice?: string
  /** Empty when the model answered without calling a function. */
  calls: ConsultantCall[]
}

export interface ConsultantErrorResponse {
  error: string
  calls?: ConsultantCall[]
}
