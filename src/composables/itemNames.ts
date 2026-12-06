import type { Box, OcrLine } from '../domain/screenshot'
import { cleanItemName } from '../domain/screenshot'
import type { Worker as OcrWorker } from 'tesseract.js'

/**
 * Item names are read with Tesseract (in its own worker). The engine and the English + Russian models
 * (~5–10 MB) come from the jsDelivr CDN on first use and are then cached by the browser; only the models are
 * downloaded — the screenshot never leaves the page.
 */
let ocr: Promise<OcrWorker> | null = null

function getOcr(): Promise<OcrWorker> {
  ocr ??= import('tesseract.js').then(async ({ createWorker, PSM }) => {
    const w = await createWorker(['eng', 'rus'])
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
    return w
  })
  ocr.catch(() => (ocr = null)) // allow a retry after a network error
  return ocr
}

/** Height of the name box after scaling: the text is then ~40 px tall, which Tesseract reads best. */
const BOX_HEIGHT = 170

/** Cut the box out, enlarge it and turn the light-on-dark text into dark-on-light. */
function prepare(shot: ImageData, box: Box): HTMLCanvasElement | null {
  const x0 = Math.max(0, Math.round(box.x))
  const y0 = Math.max(0, Math.round(box.y))
  const x1 = Math.min(shot.width, Math.round(box.x + box.w))
  const y1 = Math.min(shot.height, Math.round(box.y + box.h))
  if (x1 - x0 < 8 || y1 - y0 < 8) return null
  const src = document.createElement('canvas')
  src.width = x1 - x0
  src.height = y1 - y0
  src.getContext('2d')!.putImageData(shot, -x0, -y0, x0, y0, x1 - x0, y1 - y0)
  const k = Math.max(1, BOX_HEIGHT / box.h)
  const out = document.createElement('canvas')
  out.width = Math.round(src.width * k)
  out.height = Math.round(src.height * k)
  const ctx = out.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, out.width, out.height)
  const img = ctx.getImageData(0, 0, out.width, out.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    // the text is cream / white, the card is dark violet: brightness alone separates them
    const lum = 0.3 * d[i] + 0.55 * d[i + 1] + 0.15 * d[i + 2]
    const v = 255 - Math.min(255, Math.max(0, (lum - 70) * 1.8))
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return out
}

/** Read the item names; an empty string where nothing readable was found. */
export async function readItemNames(shot: ImageData, boxes: Box[]): Promise<string[]> {
  const w = await getOcr()
  const names: string[] = []
  for (const box of boxes) {
    const canvas = prepare(shot, box)
    if (!canvas) {
      names.push('')
      continue
    }
    const { data } = await w.recognize(canvas, {}, { blocks: true })
    const lines: OcrLine[] = (data.blocks ?? []).flatMap((b) =>
      b.paragraphs.flatMap((p) => p.lines.map((l) => ({ text: l.text, confidence: l.confidence }))),
    )
    names.push(cleanItemName(lines))
  }
  return names
}
