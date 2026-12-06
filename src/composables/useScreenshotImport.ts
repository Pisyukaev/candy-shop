import { shallowRef } from 'vue'
import reference1 from '../assets/reference/shop-screenshot.webp'
import reference2 from '../assets/reference/shop-screenshot-2.webp'
import ScreenshotWorker from '../workers/screenshot.worker?worker'
import type { Raster, ScreenshotParse } from '../domain/screenshot'

export interface ScreenshotImport {
  status: 'reading' | 'done' | 'error'
  /** Object URL of the pasted picture, for the preview. */
  preview: string
  /** Size of the picture the detections refer to. */
  width: number
  height: number
  result?: ScreenshotParse
  error?: string
}

/** The import dialog's state; null when it's closed. */
export const screenshotImport = shallowRef<ScreenshotImport | null>(null)

/** Bigger pictures are shrunk first: the icons are still large enough, and matching is faster. */
const MAX_HEIGHT = 1600

let worker: Worker | null = null
let references: Promise<Raster[]> | null = null
let seq = 0

async function decode(blob: Blob, maxHeight = Infinity): Promise<ImageData> {
  const bmp = await createImageBitmap(blob)
  const k = Math.min(1, maxHeight / bmp.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

/** The screenshots the candy templates are cut from (see domain/references.ts), in that order. */
function loadReferences(): Promise<Raster[]> {
  references ??= Promise.all(
    [reference1, reference2].map((url) =>
      fetch(url)
        .then((r) => r.blob())
        .then((b) => decode(b)),
    ),
  )
  return references
}

export async function readScreenshot(blob: Blob) {
  if (!blob.type.startsWith('image/')) return
  closeScreenshotImport()
  const id = ++seq
  const preview = URL.createObjectURL(blob)
  screenshotImport.value = { status: 'reading', preview, width: 0, height: 0 }
  const fail = (error: string) => {
    if (id === seq) screenshotImport.value = { ...screenshotImport.value!, status: 'error', error }
  }
  try {
    const [shot, refs] = await Promise.all([decode(blob, MAX_HEIGHT), loadReferences()])
    if (id !== seq) return
    screenshotImport.value = { ...screenshotImport.value!, width: shot.width, height: shot.height }
    const firstUse = !worker
    worker ??= new ScreenshotWorker()
    worker.onmessage = (e: MessageEvent<{ id: number; result?: ScreenshotParse; error?: string }>) => {
      if (e.data.id !== seq) return
      if (e.data.error) fail(e.data.error)
      else screenshotImport.value = { ...screenshotImport.value!, status: 'done', result: e.data.result }
    }
    worker.onerror = () => fail('Ошибка при распознавании.')
    // the references are copied into the worker once; it keeps the prepared templates
    worker.postMessage({ id, shot, references: firstUse ? refs : undefined }, [shot.data.buffer])
  } catch {
    fail('Не удалось открыть картинку.')
  }
}

export function closeScreenshotImport() {
  if (screenshotImport.value) URL.revokeObjectURL(screenshotImport.value.preview)
  screenshotImport.value = null
  seq++
}

/** First image among pasted / dropped files. */
export function imageFrom(data: DataTransfer | null): File | null {
  for (const f of Array.from(data?.files ?? [])) if (f.type.startsWith('image/')) return f
  for (const item of Array.from(data?.items ?? []))
    if (item.kind === 'file' && item.type.startsWith('image/')) return item.getAsFile()
  return null
}
