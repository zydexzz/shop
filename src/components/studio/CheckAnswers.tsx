import { CheckIcon, XIcon } from 'lucide-react'
import type { PhotoAnswer } from '@/lib/studio-api'

export function CheckAnswers({ answers }: { answers: PhotoAnswer[] }) {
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
