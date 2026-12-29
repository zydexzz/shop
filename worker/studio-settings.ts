import questionsFile from '../src/data/photo-questions.txt?raw'
import rulesFile from '../src/data/photo-rules.txt?raw'
import {
  MAX_QUESTIONS,
  MAX_QUESTION_LENGTH,
  MAX_RULES_LENGTH,
  type StudioSettings,
} from '../src/lib/studio-api.ts'
import type { PhotoKv } from './photo-store.ts'

const SETTINGS_KEY = 'studio-settings'

/** Non-empty lines without # comments. */
export const readLines = (file: string) =>
  file
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))

const defaults: StudioSettings = { questions: readLines(questionsFile), rules: readLines(rulesFile) }

/** Trimmed non-empty strings; null when the value is not a list of strings. */
export function readList(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) return null
  return value.map((item) => item.replace(/\s+/g, ' ').trim()).filter((item) => item !== '')
}

/** Questions for one check; null when there are none, too many or a too long one. */
export function readQuestions(value: unknown): string[] | null {
  const questions = readList(value)
  if (!questions || questions.length === 0 || questions.length > MAX_QUESTIONS) return null
  return questions.every((question) => question.length <= MAX_QUESTION_LENGTH) ? questions : null
}

export async function readSettings(kv: PhotoKv): Promise<StudioSettings> {
  return ((await kv.get(SETTINGS_KEY, 'json')) as StudioSettings | null) ?? defaults
}

/** Saves the owner's settings for every product. Without questions the default ones come back; rules may be empty. */
export async function saveSettings(kv: PhotoKv, body: Record<string, unknown>): Promise<StudioSettings | null> {
  const empty = Array.isArray(body.questions) && readList(body.questions)?.length === 0
  const questions = empty ? defaults.questions : readQuestions(body.questions)
  const rules = readList(body.rules)
  if (!questions || !rules || rules.join('\n').length > MAX_RULES_LENGTH) return null
  const settings: StudioSettings = { questions: [...new Set(questions)], rules }
  await kv.put(SETTINGS_KEY, JSON.stringify(settings))
  return settings
}
