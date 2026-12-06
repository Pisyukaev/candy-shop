/**
 * Reading the candy shop from a screenshot.
 *
 * In the game every quantity is drawn as a row of candy icons (no digits), so the screen is read by finding
 * the icons with template matching (masked normalised cross-correlation against the candy pictures) and then
 * interpreting their layout: the shop panel on the right holds «Ваши конфеты» (rows of icons) and the
 * recipes (two groups of icons separated by an arrow), the item cards on the left hold item prices.
 *
 * Pure functions over RGBA rasters, so they run in a Worker and in tests without a DOM.
 */
import { K, zeros } from './candies'
import type { CandyVector } from './types'

/** 8-bit RGBA pixels, like ImageData. */
export interface Raster {
  width: number
  height: number
  data: ArrayLike<number>
}

export interface Detection {
  type: number
  /** Centre and size of the icon, in pixels of the original screenshot. */
  x: number
  y: number
  size: number
  score: number
  /** Score of the best other candy type — a small margin means the type is uncertain. */
  runnerUp: number
}

/** Rectangle in pixels of the screenshot. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface ParsedRecipe {
  in: CandyVector
  out: CandyVector
}

/** A problem found while parsing the picture; the UI turns it into text in the current language. */
export interface ScreenshotWarning {
  code: 'noCandies' | 'badRows' | 'noPanel' | 'tooManyItems' | 'noItems' | 'unsure'
  n?: number
}

export interface ScreenshotParse {
  /** null when the «Ваши конфеты» block wasn't found. */
  inventory: CandyVector | null
  recipes: ParsedRecipe[]
  /** Item prices, left to right. */
  items: CandyVector[]
  /** Where each item's name is written (above its price), same order as `items`. */
  nameBoxes: Box[]
  detections: Detection[]
  iconSize: number
  warnings: ScreenshotWarning[]
  ms: number
}

// ---------------------------------------------------------------- images

/** Float image with `ch` interleaved channels (values 0..1). */
interface Img {
  w: number
  h: number
  ch: number
  px: Float32Array
}

function fromRaster(r: Raster, withAlpha: boolean): Img {
  const ch = withAlpha ? 4 : 3
  const n = r.width * r.height
  const px = new Float32Array(n * ch)
  for (let i = 0; i < n; i++) {
    const a = withAlpha ? r.data[i * 4 + 3] / 255 : 1
    // alpha is premultiplied so that resampling doesn't bleed the transparent colour into the icon
    for (let c = 0; c < 3; c++) px[i * ch + c] = (r.data[i * 4 + c] / 255) * a
    if (withAlpha) px[i * ch + 3] = a
  }
  return { w: r.width, h: r.height, ch, px }
}

/** Resampling taps for one axis: area average when shrinking, linear interpolation when enlarging. */
function taps(n: number, nn: number): { idx: number[]; w: number[] }[] {
  const scale = n / nn
  const out: { idx: number[]; w: number[] }[] = []
  for (let i = 0; i < nn; i++) {
    const idx: number[] = []
    const w: number[] = []
    if (scale > 1) {
      const a = i * scale
      const b = a + scale
      for (let j = Math.floor(a); j < Math.min(n, Math.ceil(b)); j++) {
        const cover = Math.min(b, j + 1) - Math.max(a, j)
        if (cover > 1e-6) {
          idx.push(j)
          w.push(cover / scale)
        }
      }
    } else {
      const c = Math.min(n - 1, Math.max(0, (i + 0.5) * scale - 0.5))
      const j = Math.floor(c)
      const f = c - j
      idx.push(j)
      w.push(1 - f)
      if (f > 0 && j + 1 < n) {
        idx.push(j + 1)
        w.push(f)
      }
    }
    out.push({ idx, w })
  }
  return out
}

function resize(src: Img, nw: number, nh: number): Img {
  const { w, h, ch } = src
  nw = Math.max(1, Math.round(nw))
  nh = Math.max(1, Math.round(nh))
  const tx = taps(w, nw)
  const ty = taps(h, nh)
  const tmp = new Float32Array(nw * h * ch)
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < nw; i++) {
      const { idx, w: wt } = tx[i]
      const o = (y * nw + i) * ch
      for (let k = 0; k < idx.length; k++) {
        const s = (y * w + idx[k]) * ch
        for (let c = 0; c < ch; c++) tmp[o + c] += src.px[s + c] * wt[k]
      }
    }
  }
  const px = new Float32Array(nw * nh * ch)
  for (let j = 0; j < nh; j++) {
    const { idx, w: wt } = ty[j]
    for (let k = 0; k < idx.length; k++) {
      const s0 = idx[k] * nw * ch
      const o0 = j * nw * ch
      const f = wt[k]
      for (let i = 0; i < nw * ch; i++) px[o0 + i] += tmp[s0 + i] * f
    }
  }
  return { w: nw, h: nh, ch, px }
}

// ---------------------------------------------------------------- templates

/** A candy icon prepared for matching at one size: only its opaque pixels count. */
interface Tpl {
  type: number
  size: number
  ch: number
  dx: Int32Array
  dy: Int32Array
  /** Zero-mean, unit-norm values of the opaque pixels (n × ch). */
  t: Float32Array
}

/** A reference picture of a candy as the game draws it; transparent pixels are ignored when matching. */
export interface CandyPicture {
  type: number
  picture: Raster
}

/** Reference pictures prepared for matching (premultiplied RGBA floats). */
export type CandySources = { type: number; img: Img; id: number }[]

let sourceIds = 0

export function prepareSources(pictures: CandyPicture[]): CandySources {
  for (let t = 0; t < K; t++)
    if (!pictures.some((p) => p.type === t)) throw new Error(`no reference picture for candy type ${t}`)
  return pictures.map((p) => ({ type: p.type, img: fromRaster(p.picture, true), id: ++sourceIds }))
}

const tplCache = new Map<string, Tpl>()

function template(source: CandySources[number], size: number, ch: 1 | 3): Tpl {
  const key = `${source.id}:${size}:${ch}`
  const hit = tplCache.get(key)
  if (hit) return hit
  if (tplCache.size > 2000) tplCache.clear()
  const { img: src, type } = source
  // keep the aspect ratio; the icon is centred in a size × size box
  const k = size / Math.max(src.w, src.h)
  const small = resize(src, src.w * k, src.h * k)
  const ox = Math.floor((size - small.w) / 2)
  const oy = Math.floor((size - small.h) / 2)
  const dx: number[] = []
  const dy: number[] = []
  const vals: number[] = []
  for (let y = 0; y < small.h; y++) {
    for (let x = 0; x < small.w; x++) {
      const i = (y * small.w + x) * 4
      const a = small.px[i + 3]
      if (a < 0.75) continue
      dx.push(x + ox)
      dy.push(y + oy)
      const r = small.px[i] / a
      const g = small.px[i + 1] / a
      const b = small.px[i + 2] / a
      if (ch === 1) vals.push((r + g + b) / 3)
      else vals.push(r, g, b)
    }
  }
  const t = Float32Array.from(vals)
  // every channel is centred on its own mean: a tinted background then can't pass for a candy of that colour
  for (let c = 0; c < ch; c++) {
    let mean = 0
    for (let i = c; i < t.length; i += ch) mean += t[i]
    mean /= t.length / ch || 1
    for (let i = c; i < t.length; i += ch) t[i] -= mean
  }
  let norm = 0
  for (let i = 0; i < t.length; i++) norm += t[i] * t[i]
  norm = Math.sqrt(norm) || 1
  for (let i = 0; i < t.length; i++) t[i] /= norm
  const tpl: Tpl = { type, size, ch, dx: Int32Array.from(dx), dy: Int32Array.from(dy), t }
  tplCache.set(key, tpl)
  return tpl
}

/** Normalised cross-correlation of the template placed with its top-left corner at (x, y). */
function ncc(img: Img, tpl: Tpl, offs: Int32Array, x: number, y: number): number {
  const { px, ch } = img
  const base = y * img.w + x
  const t = tpl.t
  let sp = 0
  let sg = 0
  let sb = 0
  let spp = 0
  let spt = 0
  if (ch === 1) {
    for (let k = 0; k < offs.length; k++) {
      const v = px[base + offs[k]]
      sp += v
      spp += v * v
      spt += v * t[k]
    }
  } else {
    for (let k = 0; k < offs.length; k++) {
      const o = (base + offs[k]) * 3
      const k3 = k * 3
      const r = px[o]
      const g = px[o + 1]
      const b = px[o + 2]
      sp += r
      sg += g
      sb += b
      spp += r * r + g * g + b * b
      spt += r * t[k3] + g * t[k3 + 1] + b * t[k3 + 2]
    }
  }
  const n = offs.length
  const variance = spp - (sp * sp + sg * sg + sb * sb) / n
  // flat patches (empty background) can't be an icon
  if (variance < t.length * 0.0004) return 0
  return spt / Math.sqrt(variance)
}

function offsets(tpl: Tpl, w: number): Int32Array {
  const o = new Int32Array(tpl.dx.length)
  for (let k = 0; k < o.length; k++) o[k] = tpl.dy[k] * w + tpl.dx[k]
  return o
}

interface Peak {
  x: number
  y: number
  size: number
  score: number
  type: number
}

/** Best template score at every position (on a grid with `stride`), reduced to non-overlapping peaks. */
function scan(img: Img, tpls: Tpl[], stride: number, minScore: number, nmsFrac = 0.6): Peak[] {
  const gw = Math.ceil(img.w / stride)
  const gh = Math.ceil(img.h / stride)
  const best = new Float32Array(gw * gh).fill(-1)
  const bestTpl = new Int16Array(gw * gh).fill(-1)
  tpls.forEach((tpl, ti) => {
    const offs = offsets(tpl, img.w)
    for (let y = 0; y + tpl.size <= img.h; y += stride) {
      for (let x = 0; x + tpl.size <= img.w; x += stride) {
        const s = ncc(img, tpl, offs, x, y)
        // indexed by the centre so that templates of different sizes compete for the same spot
        const gx = Math.min(gw - 1, Math.round((x + tpl.size / 2) / stride))
        const gy = Math.min(gh - 1, Math.round((y + tpl.size / 2) / stride))
        const g = gy * gw + gx
        if (s > best[g]) {
          best[g] = s
          bestTpl[g] = ti
        }
      }
    }
  })
  const cand: Peak[] = []
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const g = gy * gw + gx
      const s = best[g]
      if (s < minScore) continue
      let isMax = true
      for (let ny = Math.max(0, gy - 1); ny <= Math.min(gh - 1, gy + 1) && isMax; ny++)
        for (let nx = Math.max(0, gx - 1); nx <= Math.min(gw - 1, gx + 1); nx++)
          if (best[ny * gw + nx] > s) {
            isMax = false
            break
          }
      if (!isMax) continue
      const tpl = tpls[bestTpl[g]]
      cand.push({ x: gx * stride, y: gy * stride, size: tpl.size, score: s, type: tpl.type })
    }
  }
  return nms(cand, nmsFrac)
}

/** Greedy non-maximum suppression: drop peaks closer than `frac` × size to a stronger one. */
function nms<T extends { x: number; y: number; size: number; score: number }>(list: T[], frac: number): T[] {
  const sorted = list.slice().sort((a, b) => b.score - a.score)
  const kept: T[] = []
  for (const p of sorted) {
    const r = frac * p.size
    if (!kept.some((q) => Math.abs(q.x - p.x) < r && Math.abs(q.y - p.y) < r)) kept.push(p)
  }
  return kept
}

// ---------------------------------------------------------------- detection

const SCALE_HEIGHT = 360
const SCAN_ICON = 16
const REFINE_ICON = 32
/** An icon is accepted when its best match is at least this good. */
export const ACCEPT_SCORE = 0.8

/** Size of the candy icons in pixels of the screenshot, found by trying a range of template sizes. */
function findIconSize(screen: Img, sources: CandySources): number {
  const k = Math.min(1, SCALE_HEIGHT / screen.h)
  const small = resize(screen, screen.w * k, screen.h * k)
  const tried: { size: number; score: number }[] = []
  // the icon is ~4.3% of the full-screen height; a cropped screenshot makes it relatively bigger
  for (let size = 9; size <= 30; size = Math.round(size * 1.1 + 0.5)) {
    const tpls = sources.map((src) => template(src, size, 3))
    const peaks = scan(small, tpls, 2, 0.7)
    // a real icon size gives many strong matches; a wrong one gives few and weaker
    const score = peaks
      .map((p) => p.score)
      .slice(0, 40)
      .reduce((a, s) => a + (s - 0.7), 0)
    tried.push({ size, score })
  }
  // a too small template also fits parts of the icons, so of the nearly best sizes the largest wins
  const best = Math.max(...tried.map((t) => t.score))
  const size = Math.max(...tried.filter((t) => t.score >= 0.85 * best).map((t) => t.size))
  return size / k
}

export function detectCandies(raster: Raster, sources: CandySources): { detections: Detection[]; iconSize: number } {
  const screen = fromRaster(raster, false)
  const iconSize = findIconSize(screen, sources)

  // 1) every position at a small scale — finds candidates
  const k1 = Math.min(1.5, SCAN_ICON / iconSize)
  const lvl1 = resize(screen, screen.w * k1, screen.h * k1)
  const size1 = Math.round(iconSize * k1)
  const tpls1 = sources.map((src) => template(src, size1, 3))
  // candidates are kept close together: a wrong template may peak slightly off an icon and must not hide it
  const cand = scan(lvl1, tpls1, 1, ACCEPT_SCORE - 0.2, 0.3)

  // 2) each candidate at a larger scale, all types, a few sizes and shifts — picks the type reliably
  const k2 = Math.min(1.5, REFINE_ICON / iconSize)
  const lvl2 = resize(screen, screen.w * k2, screen.h * k2)
  const sizes2 = [0.9, 0.95, 1, 1.05, 1.1].map((f) => Math.round(iconSize * k2 * f))
  const tpls2 = sizes2.flatMap((size) => sources.map((src) => template(src, size, 3)))
  const offs2 = tpls2.map((tpl) => offsets(tpl, lvl2.w))
  const shift = Math.max(2, Math.round(iconSize * k2 * 0.12))

  const found: Detection[] = []
  for (const c of cand) {
    const cx = ((c.x + 0.5) / k1) * k2
    const cy = ((c.y + 0.5) / k1) * k2
    const perType = new Float32Array(K).fill(-1)
    const at: { x: number; y: number; size: number }[] = Array.from({ length: K }, () => ({ x: 0, y: 0, size: 0 }))
    tpls2.forEach((tpl, ti) => {
      const x0 = Math.round(cx - tpl.size / 2)
      const y0 = Math.round(cy - tpl.size / 2)
      for (let dy = -shift; dy <= shift; dy++) {
        for (let dx = -shift; dx <= shift; dx++) {
          const x = x0 + dx
          const y = y0 + dy
          if (x < 0 || y < 0 || x + tpl.size > lvl2.w || y + tpl.size > lvl2.h) continue
          const s = ncc(lvl2, tpl, offs2[ti], x, y)
          if (s > perType[tpl.type]) {
            perType[tpl.type] = s
            at[tpl.type] = { x: x + tpl.size / 2, y: y + tpl.size / 2, size: tpl.size }
          }
        }
      }
    })
    let type = 0
    for (let t = 1; t < K; t++) if (perType[t] > perType[type]) type = t
    const runnerUp = Math.max(...Array.from(perType).filter((_, t) => t !== type))
    if (perType[type] < ACCEPT_SCORE) continue
    found.push({
      type,
      x: at[type].x / k2,
      y: at[type].y / k2,
      size: at[type].size / k2,
      score: perType[type],
      runnerUp,
    })
  }
  return { detections: nms(found, 0.6).sort((a, b) => a.y - b.y || a.x - b.x), iconSize }
}

// ---------------------------------------------------------------- layout

const median = (xs: number[]) => {
  const s = xs.slice().sort((a, b) => a - b)
  return s.length ? s[s.length >> 1] : 0
}

function countTypes(ds: Detection[]): CandyVector {
  const v = zeros()
  for (const d of ds) v[d.type]++
  return v
}

/** Group icons into horizontal rows (top to bottom), each sorted left to right. */
function rows(ds: Detection[], s: number): Detection[][] {
  const out: { y: number; ds: Detection[] }[] = []
  for (const d of ds.slice().sort((a, b) => a.y - b.y)) {
    const row = out.find((r) => Math.abs(r.y - d.y) < 0.45 * s)
    if (row) {
      row.ds.push(d)
      row.y = row.ds.reduce((a, q) => a + q.y, 0) / row.ds.length
    } else out.push({ y: d.y, ds: [d] })
  }
  return out.sort((a, b) => a.y - b.y).map((r) => r.ds.sort((a, b) => a.x - b.x))
}

/** Split a row into runs of evenly spaced icons. */
function segments(row: Detection[], s: number): Detection[][] {
  const out: Detection[][] = []
  for (const d of row) {
    const last = out[out.length - 1]
    if (last && d.x - last[last.length - 1].x < 1.8 * s) last.push(d)
    else out.push([d])
  }
  return out
}

/** Split icons into vertical columns where there is a wide empty strip between them. */
function columns(ds: Detection[], s: number): Detection[][] {
  const sorted = ds.slice().sort((a, b) => a.x - b.x)
  const out: Detection[][] = []
  for (const d of sorted) {
    const last = out[out.length - 1]
    if (last && d.x - last[last.length - 1].x < 3.3 * s) last.push(d)
    else out.push([d])
  }
  return out
}

const mean = (ds: Detection[], k: 'x' | 'y') => ds.reduce((a, d) => a + d[k], 0) / ds.length

export function parseLayout(detections: Detection[]): Omit<ScreenshotParse, 'ms'> {
  const warnings: ScreenshotWarning[] = []
  const s = median(detections.map((d) => d.size))
  const result = { inventory: null as CandyVector | null, recipes: [] as ParsedRecipe[], items: [] as CandyVector[], nameBoxes: [] as Box[] }
  if (detections.length === 0) {
    warnings.push({ code: 'noCandies' })
    return { ...result, detections, iconSize: s, warnings }
  }

  // the shop panel (candies + recipes) is the rightmost column, the item cards are to the left of it
  const cols = columns(detections, s)
  const panel = cols[cols.length - 1]
  const itemCols = cols.slice(0, -1)

  const panelRows = rows(panel, s).map((r) => segments(r, s))
  const recipeRows = panelRows.filter((r) => r.length === 2)
  if (panelRows.some((r) => r.length > 2)) warnings.push({ code: 'badRows' })

  // «Свой рецепт» is the last row: 3 identical candies → 1 candy; its rule is fixed, so it's not imported
  const last = recipeRows[recipeRows.length - 1]
  if (last) {
    const inTypes = new Set(last[0].map((d) => d.type))
    if (last[0].length === 3 && inTypes.size === 1 && last[1].length === 1) recipeRows.pop()
  }
  result.recipes = recipeRows.map(([a, b]) => ({ in: countTypes(a), out: countTypes(b) }))

  // «Ваши конфеты»: single-run rows right above the recipes, one under another
  const firstRecipeY = recipeRows.length ? mean(recipeRows[0][0], 'y') : Infinity
  const invRows = panelRows.filter((r) => r.length === 1 && mean(r[0], 'y') < firstRecipeY)
  const chain: Detection[][] = []
  for (let i = invRows.length - 1; i >= 0; i--) {
    const y = mean(invRows[i][0], 'y')
    if (chain.length && mean(chain[0], 'y') - y > 1.8 * s) break
    chain.unshift(invRows[i][0])
  }
  if (chain.length) result.inventory = countTypes(chain.flat())
  else if (recipeRows.length) result.inventory = zeros() // the block is there but empty
  else warnings.push({ code: 'noPanel' })

  // item prices: every card is a separate column, its candies may wrap to a second row
  result.items = itemCols.map((c) => countTypes(c))
  // the name is centred on the card, one or two lines, ~2 icon sizes above the price; the box stops above the
  // «уже имеется» mark that may sit between the name and the price
  result.nameBoxes = itemCols.map((c) => {
    const xs = c.map((d) => d.x)
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2
    const top = Math.min(...c.map((d) => d.y))
    return { x: cx - 3.6 * s, y: top - 3.4 * s, w: 7.2 * s, h: 2.4 * s }
  })
  if (result.items.length > 3) warnings.push({ code: 'tooManyItems', n: result.items.length })
  if (result.items.length === 0) warnings.push({ code: 'noItems' })

  const unsure = detections.filter((d) => d.score - d.runnerUp < 0.05).length
  if (unsure) warnings.push({ code: 'unsure', n: unsure })

  return { ...result, detections, iconSize: s, warnings }
}

export function recognizeShop(raster: Raster, sources: CandySources): ScreenshotParse {
  const t0 = performance.now()
  const { detections } = detectCandies(raster, sources)
  const parsed = parseLayout(detections)
  return { ...parsed, ms: Math.round(performance.now() - t0) }
}

// ---------------------------------------------------------------- item names

/** A line of text found by OCR in an item's name box. */
export interface OcrLine {
  text: string
  /** 0..100 */
  confidence: number
}

/**
 * Turn OCR lines from a name box into the item name: drop noise and the «Уже имеется» mark,
 * join a name wrapped over two lines, drop the «Набор» prefix of item sets.
 */
export function cleanItemName(lines: OcrLine[]): string {
  const kept = lines
    .filter((l) => l.confidence >= 40)
    .map((l) =>
      l.text
        .replace(/[^\p{L}\p{N}\s'’&:,.!-]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((t) => (t.match(/\p{L}/gu) ?? []).length >= 2 && !/име[её]тся|already\s+owned/i.test(t))
  return kept
    .join(' ')
    .replace(/^набор\s+/i, '')
    .trim()
}
