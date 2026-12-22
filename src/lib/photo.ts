/** Draws a photo into a square canvas (center crop) and returns it as base64 without the data: prefix. */
export async function squarePhoto(src: string, size: number, type: 'image/jpeg' | 'image/webp'): Promise<string> {
  const image = new Image()
  image.src = src
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  const side = Math.min(image.naturalWidth, image.naturalHeight)
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  )
  return canvas.toDataURL(type, type === 'image/jpeg' ? 0.92 : 0.82).split(',')[1]
}
