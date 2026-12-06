import { prepareSources, recognizeShop, type CandySources, type Raster } from '../domain/screenshot'
import { cropReferences } from '../domain/references'

let sources: CandySources | null = null

self.onmessage = (e: MessageEvent<{ id: number; shot: Raster; references?: Raster[] }>) => {
  const { id, shot, references } = e.data
  try {
    if (references && !sources) sources = prepareSources(cropReferences(references))
    if (!sources) throw new Error('reference pictures were not sent')
    self.postMessage({ id, result: recognizeShop(shot, sources) })
  } catch (err) {
    self.postMessage({ id, error: String(err) })
  }
}
