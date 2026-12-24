import type { ComponentProps } from 'react'
import type { Product } from '@/data/products'
import { PRODUCT_WIDTHS, productImageUrl, productSizes } from '@/lib/images'
import { useLivePhotos } from '@/lib/live-photos'
import { livePhotoUrl } from '@/lib/studio-api'

interface ProductImageProps extends Omit<ComponentProps<'img'>, 'src' | 'srcSet' | 'sizes'> {
  product: Product
  layout: keyof typeof productSizes
}

/** Square product photo that lets the browser pick the smallest file that is sharp enough. */
export function ProductImage({ product, layout, alt = '', ...props }: ProductImageProps) {
  const version = useLivePhotos()[product.id]
  const url = (width: (typeof PRODUCT_WIDTHS)[number]) =>
    version ? livePhotoUrl(version, width) : productImageUrl(product.image, width)

  return (
    <img
      src={url(600)}
      srcSet={PRODUCT_WIDTHS.map((width) => `${url(width)} ${width}w`).join(', ')}
      sizes={productSizes[layout]}
      alt={alt}
      width={900}
      height={900}
      {...props}
    />
  )
}
