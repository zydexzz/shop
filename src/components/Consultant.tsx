import { lazy, Suspense, useRef, useState } from 'react'
import { SparklesIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'

const loadSheet = () => import('./ConsultantSheet')
const ConsultantSheet = lazy(loadSheet)

/**
 * Header button for the AI consultant. The panel (Base UI dialog + chat) is a separate
 * chunk, fetched on hover/focus or the first click, so it does not slow down page load.
 */
export function Consultant() {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <Button
        ref={triggerRef}
        variant="outline"
        className="px-3 xs:px-4"
        aria-label="Консультант"
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={() => void loadSheet()}
        onFocus={() => void loadSheet()}
        onClick={() => {
          setLoaded(true)
          setOpen(true)
        }}
      >
        <SparklesIcon aria-hidden="true" />
        <span className="hidden xs:inline">Консультант</span>
      </Button>

      {loaded && (
        <Suspense fallback={null}>
          <ConsultantSheet open={open} onOpenChange={setOpen} triggerRef={triggerRef} />
        </Suspense>
      )}
    </>
  )
}
