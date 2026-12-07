import { describe, expect, it } from 'vitest'
import { vec } from './candies'
import { cleanItemName, parseLayout, prepareSources, recognizeShop, type CandyPicture, type Detection, type Raster } from './screenshot'

const S = 30
const det = (type: number, x: number, y: number): Detection => ({ type, x, y, size: S, score: 0.95, runnerUp: 0.4 })
const row = (types: number[], x0: number, y: number, pitch = 33) => types.map((t, i) => det(t, x0 + i * pitch, y))

/** Layout of the shop: item prices on the left, «Ваши конфеты» and the recipes on the right. */
function shopLayout(): Detection[] {
  return [
    det(1, 960, 60), // a candy drawn on the cauldron — decoration, not the inventory
    ...row([0, 0, 1, 3], 900, 200),
    ...row([2], 900, 233),
    ...row([4, 4], 900, 320),
    ...row([0, 2, 2], 1020, 320),
    ...row([3, 3], 900, 380),
    ...row([1, 1, 1, 1], 1020, 380),
    ...row([0, 0, 0], 900, 440), // «Свой рецепт»
    det(1, 1080, 440),
    ...row([1, 3], 100, 400),
    ...row([0, 0, 2], 400, 400),
    ...row([4, 4, 4], 400, 433),
    ...row([1], 700, 400),
  ]
}

const expected = {
  inventory: vec({ nut: 2, gear: 1, bolt: 1, spring: 1 }),
  recipes: [
    { in: vec({ stone: 2 }), out: vec({ nut: 1, bolt: 2 }) },
    { in: vec({ spring: 2 }), out: vec({ gear: 4 }) },
  ],
  items: [vec({ gear: 1, spring: 1 }), vec({ nut: 2, bolt: 1, stone: 3 }), vec({ gear: 1 })],
}

describe('parseLayout', () => {
  it('reads inventory, recipes and prices; skips «Свой рецепт» and the cauldron decoration', () => {
    const p = parseLayout(shopLayout())
    expect(p.inventory).toEqual(expected.inventory)
    expect(p.recipes).toEqual(expected.recipes)
    expect(p.items).toEqual(expected.items)
    expect(p.warnings).toEqual([])
  })

  it('puts a name box above each item price', () => {
    const p = parseLayout(shopLayout())
    expect(p.nameBoxes).toHaveLength(3)
    p.nameBoxes.forEach((b, i) => {
      const col = [116.5, 433, 700][i]
      expect(b.x + b.w / 2).toBeCloseTo(col, 0)
      expect(b.y + b.h).toBeLessThan(400 - S / 2) // ends above the first row of the price
    })
  })

  it('works on a crop of the panel only', () => {
    const p = parseLayout(shopLayout().filter((d) => d.x >= 900))
    expect(p.inventory).toEqual(expected.inventory)
    expect(p.recipes).toEqual(expected.recipes)
    expect(p.items).toEqual([])
  })

  it('reports an empty picture', () => {
    const p = parseLayout([])
    expect(p.inventory).toBeNull()
    expect(p.warnings.length).toBeGreaterThan(0)
  })
})

describe('cleanItemName', () => {
  const line = (text: string, confidence = 90) => ({ text, confidence })

  it('joins a wrapped name and drops the «Набор» prefix', () => {
    expect(cleanItemName([line('Набор Ardor of the Scarlet'), line('Raven')])).toBe('Ardor of the Scarlet Raven')
  })

  it('drops the «Уже имеется» mark, noise and unsure lines', () => {
    expect(cleanItemName([line('Набор The Subtle Demon'), line('✓ УЖЕ ИМЕЕТСЯ'), line('— ~', 80), line('xyz qq', 20)])).toBe(
      'The Subtle Demon',
    )
  })

  it('keeps apostrophes', () => {
    expect(cleanItemName([line("Maraxiform's Ire")])).toBe("Maraxiform's Ire")
  })
})

// ---------------------------------------------------------------- detection on a synthetic picture

/** Deterministic PRNG so the test picture is always the same. */
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}

type Paint = (x: number, y: number) => [number, number, number] | null

/**
 * Five distinct "candies" drawn in a unit square (coordinates 0..1); null = transparent.
 * Smooth shapes, like the real icons: matching is done on shrunk pictures, so fine stripes would vanish.
 */
const PAINTS: Paint[] = [
  // green hexagon-ish disc with a hole
  (x, y) => {
    const r = Math.hypot(x - 0.5, y - 0.5)
    return r > 0.45 ? null : r < 0.15 ? [20, 60, 10] : [110 + 120 * x, 210, 40]
  },
  // red disc with a white centre
  (x, y) => {
    const r = Math.hypot(x - 0.5, y - 0.5)
    return r > 0.45 ? null : r < 0.25 ? [245, 235, 220] : [230, 40, 50]
  },
  // blue L shape
  (x, y) => (x < 0.4 || y > 0.6 ? [70, 170 + 60 * y, 240] : null),
  // dark square with a light band across
  (x, y) => (x < 0.1 || x > 0.9 || y < 0.1 || y > 0.9 ? null : Math.abs(y - x) < 0.2 ? [200, 200, 215] : [25, 25, 35]),
  // purple diamond with a light corner
  (x, y) => (Math.abs(x - 0.5) + Math.abs(y - 0.5) > 0.48 ? null : x + y < 0.7 ? [200, 150, 255] : [70, 30, 110]),
]

function picture(paint: Paint, size: number): Raster {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const c = paint((x + 0.5) / size, (y + 0.5) / size)
      const o = (y * size + x) * 4
      if (c) data.set([...c, 255], o)
    }
  return { width: size, height: size, data }
}

function render(dets: Detection[], width: number, height: number): Raster {
  const rand = rng(7)
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const n = rand() * 14
    data.set([40 + n, 30 + n, 55 + n, 255], i * 4)
  }
  for (const d of dets) {
    const x0 = Math.round(d.x - d.size / 2)
    const y0 = Math.round(d.y - d.size / 2)
    for (let y = 0; y < d.size; y++)
      for (let x = 0; x < d.size; x++) {
        const c = PAINTS[d.type]((x + 0.5) / d.size, (y + 0.5) / d.size)
        if (c) data.set([...c, 255], ((y0 + y) * width + x0 + x) * 4)
      }
  }
  return { width, height, data }
}

describe('recognizeShop', () => {
  it('finds every candy of a synthetic shop drawn bigger than the reference pictures', () => {
    const refs: CandyPicture[] = PAINTS.map((p, type) => ({ type, picture: picture(p, 24) }))
    const layout = shopLayout()
    const p = recognizeShop(render(layout, 1200, 600), prepareSources(refs))
    expect(p.detections.length).toBe(layout.length)
    expect(p.inventory).toEqual(expected.inventory)
    expect(p.recipes).toEqual(expected.recipes)
    expect(p.items).toEqual(expected.items)
    expect(Math.abs(p.iconSize - S)).toBeLessThan(4)
    // full template matching over a 1200×600 picture: ~1.5 s locally, 4–5 s on GitHub Actions runners
  }, 30_000)
})
