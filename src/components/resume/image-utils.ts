/** 图片压缩：头像与证书图都以 base64 存在 localStorage 的同一份数据里 */

export function estimateBase64Size(base64String: string): number {
  const base64 = base64String.split(',')[1] ?? base64String
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('image decode failed'))
    image.src = src
  })
}

export async function compressImage(file: File, maxWidth = 1200, maxHeight = 1200, quality = 0.8): Promise<string> {
  const image = await loadImage(await readAsDataURL(file))
  const ratio = Math.min(1, maxWidth / image.width, maxHeight / image.height)
  const width = Math.max(1, Math.round(image.width * ratio))
  const height = Math.max(1, Math.round(image.height * ratio))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas unavailable')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.drawImage(image, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', quality)
}

export async function compressToLimit(
  file: File,
  ladder: readonly { maxWidth: number; quality: number }[],
  limitBytes: number
): Promise<string> {
  let result = await compressImage(file, ladder[0].maxWidth, ladder[0].maxWidth, ladder[0].quality)
  for (const step of ladder.slice(1)) {
    if (estimateBase64Size(result) <= limitBytes) return result
    result = await compressImage(file, step.maxWidth, step.maxWidth, step.quality)
  }
  return result
}

export async function imageFileToDataUrl(file: File): Promise<string> {
  return readAsDataURL(file)
}
