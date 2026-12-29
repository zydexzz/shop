import { Dialog } from '@base-ui/react/dialog'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'

/** Photo that opens large on click: square, or 16:9 when `wide`. */
export function ZoomPhoto({ src, alt, wide = false }: { src: string; alt: string; wide?: boolean }) {
  const shape = wide ? 'aspect-video' : 'aspect-square'
  return (
    <Dialog.Root>
      <Dialog.Trigger
        aria-label={`Увеличить: ${alt}`}
        className="block w-full cursor-zoom-in rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <img src={src} alt={alt} width={1024} height={wide ? 576 : 1024} loading="lazy" className={cn('w-full rounded-2xl object-cover', shape)} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-max -translate-1/2 rounded-3xl bg-popover p-3 text-popover-foreground outline-none">
          <Dialog.Title className="mb-2 max-w-[min(85vw,75dvh)] pr-12 text-sm font-semibold">{alt}</Dialog.Title>
          <img src={src} alt="" className={cn('max-w-none rounded-2xl object-contain', shape, wide ? 'w-[min(88vw,130dvh,1024px)]' : 'w-[min(88vw,80dvh)]')} />
          <Dialog.Close render={<Button variant="ghost" size="icon-sm" className="absolute top-1.5 right-2" />}>
            <XIcon />
            <span className="sr-only">Закрыть</span>
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
