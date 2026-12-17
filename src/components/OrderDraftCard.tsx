import { CheckIcon, PencilIcon, ShoppingCartIcon } from 'lucide-react'
import { cn } from 'cn'
import { useCart } from '@/cart/cart'
import { Button } from '@/components/ui/button'
import type { OrderDraft } from '@/lib/consultant-api'
import { formatPrice, plural } from '@/lib/format'

export type DraftState = 'active' | 'added' | 'outdated'

interface OrderDraftCardProps {
  draft: OrderDraft
  state: DraftState
  /** Puts the draft into the cart. Only the customer's click calls this; the model cannot. */
  onConfirm: () => void
  onEdit: () => void
}

/** Order draft from the consultant: lines, discount, delivery, total, and the customer's confirm button. */
export function OrderDraftCard({ draft, state, onConfirm, onEdit }: OrderDraftCardProps) {
  const { count: inCart } = useCart()

  return (
    <section
      aria-label="Черновик заказа"
      className={cn('flex flex-col gap-3 rounded-2xl border bg-card p-4', state === 'outdated' && 'opacity-60')}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-extrabold tracking-tight">Черновик заказа</h3>
        <span className="text-xs text-muted-foreground">
          {state === 'added' ? 'собран в корзине' : state === 'outdated' ? 'устарел' : 'ещё не оформлен'}
        </span>
      </div>

      <ul className="flex flex-col divide-y">
        {draft.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="text-[0.9375rem] leading-snug font-semibold [overflow-wrap:anywhere]">{item.name}</p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {formatPrice(item.price)}
                {item.oldPrice && <s className="ml-1.5 text-xs">{formatPrice(item.oldPrice)}</s>} × {item.quantity}
              </p>
            </div>
            <span className="shrink-0 font-semibold whitespace-nowrap tabular-nums">{formatPrice(item.sum)}</span>
          </li>
        ))}
      </ul>

      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t pt-3 text-sm tabular-nums">
        <dt className="text-muted-foreground">
          Товары, {draft.units} {plural(draft.units, ['штука', 'штуки', 'штук'])}
        </dt>
        {/* Before the discount, so that goods − discount + delivery = total reads right. */}
        <dd className="text-right">{formatPrice(draft.subtotal + draft.savings)}</dd>
        {draft.savings > 0 && (
          <>
            <dt className="text-muted-foreground">Скидка</dt>
            <dd className="text-right font-semibold text-destructive">−{formatPrice(draft.savings)}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Доставка</dt>
        <dd className="text-right">{draft.delivery === 0 ? 'бесплатно' : formatPrice(draft.delivery)}</dd>
        {draft.leftForFreeDelivery > 0 && (
          <dd className="col-span-2 text-xs text-muted-foreground">
            До бесплатной доставки (от {formatPrice(draft.freeDeliveryFrom)}) не хватает {formatPrice(draft.leftForFreeDelivery)}
          </dd>
        )}
        <dt className="pt-1 text-base font-extrabold">Итого</dt>
        <dd className="pt-1 text-right text-base font-extrabold">{formatPrice(draft.total)}</dd>
      </dl>

      {state === 'active' && (
        <>
          {inCart > 0 && (
            <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
              В корзине уже есть {inCart} {plural(inCart, ['товар', 'товара', 'товаров'])},{' '}
              {inCart === 1 ? 'он останется' : 'они останутся'}. Одинаковые товары сложатся, но не больше 10 штук.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={onConfirm} className="flex-1">
              <ShoppingCartIcon aria-hidden="true" />
              Собрать заказ в корзине
            </Button>
            <Button variant="outline" onClick={onEdit}>
              <PencilIcon aria-hidden="true" />
              Изменить
            </Button>
          </div>
        </>
      )}
      {state === 'added' && (
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <CheckIcon className="size-4" aria-hidden="true" />
          Товары добавлены в корзину
        </p>
      )}
      {state === 'outdated' && (
        <p className="text-xs text-muted-foreground">Есть более новый черновик ниже.</p>
      )}
    </section>
  )
}
