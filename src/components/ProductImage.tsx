import type { ComponentProps } from 'react'
import { productImageUrl, productSizes, productSrcSet } from '@/lib/images'

interface ProductImageProps extends Omit<ComponentProps<'img'>, 'src' | 'srcSet' | 'sizes'> {
  name: string
  layout: keyof typeof productSizes
}

/** Square product photo that lets the browser pick the smallest file that is sharp enough. */
export function ProductImage({ name, layout, alt = '', ...props }: ProductImageProps) {
  return (
    <img
      src={productImageUrl(name, 600)}
      srcSet={productSrcSet(name)}
      sizes={productSizes[layout]}
      alt={alt}
      width={900}
      height={900}
      {...props}
    />
  )
}
