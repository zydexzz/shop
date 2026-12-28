async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/** Center crop of the image into a square. */
function drawSquare(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, size: number) {
  const side = Math.min(image.naturalWidth, image.naturalHeight)
  context.imageSmoothingQuality = 'high'
  context.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    x,
    y,
    size,
    size,
  )
}

/** Draws a photo into a square canvas (center crop) and returns it as base64 without the data: prefix. */
export async function squarePhoto(src: string, size: number, type: 'image/jpeg' | 'image/webp'): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  drawSquare(context, await loadImage(src), 0, 0, size)
  return canvas.toDataURL(type, type === 'image/jpeg' ? 0.92 : 0.82).split(',')[1]
}

/** One JPEG with the original photo first and the others numbered from 1; base64 without the data: prefix. */
export async function photoSheet(original: string, photos: string[], tile: number): Promise<string> {
  const images = await Promise.all([original, ...photos].map(loadImage))
  const label = 48
  const columns = Math.min(4, Math.ceil(Math.sqrt(images.length)))
  const canvas = document.createElement('canvas')
  canvas.width = columns * tile
  canvas.height = Math.ceil(images.length / columns) * (tile + label)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'
  context.font = 'bold 36px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  images.forEach((image, index) => {
    const x = (index % columns) * tile
    const y = Math.floor(index / columns) * (tile + label)
    context.fillText(index === 0 ? 'ORIGINAL' : String(index), x + tile / 2, y + label / 2)
    drawSquare(context, image, x + 4, y + label, tile - 8)
  })
  return canvas.toDataURL('image/jpeg', 0.88).split(',')[1]
}
