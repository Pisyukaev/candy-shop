import type { CandyPicture, Raster } from './screenshot'

/**
 * Reference screenshots the candy pictures are cut from (src/assets/reference/), in this order:
 * 0 — shop-screenshot.webp (2000×1056), 1 — shop-screenshot-2.webp (2000×957).
 *
 * The game draws the candies differently from the wiki pictures (angle, lighting), so the matcher uses crops of
 * real screenshots. Some candies need several looks:
 * - a stone and a spring are dark and differ little from the background, so they also have crops on a highlighted
 *   recipe row;
 * - a candy the player doesn't have is drawn faded; for the dark spring that's almost invisible,
 *   so the faded spring has its own crops (on a recipe row and in an item price slot).
 */
export const REFERENCE_CROPS: readonly { shot: number; type: number; x: number; y: number }[] = [
  { shot: 0, type: 0, x: 1372, y: 358 }, // nut — «Ваши конфеты»
  { shot: 0, type: 1, x: 1532, y: 357 }, // gear
  { shot: 0, type: 2, x: 1589, y: 359 }, // bolt
  { shot: 0, type: 3, x: 1697, y: 358 }, // spring
  { shot: 0, type: 3, x: 1490, y: 645 }, // spring — 2nd recipe, highlighted row
  { shot: 0, type: 4, x: 1386, y: 590 }, // stone — 1st recipe, dark row
  { shot: 0, type: 4, x: 1686, y: 762 }, // stone — 4th recipe, highlighted row
  { shot: 1, type: 3, x: 1528, y: 538 }, // faded spring — 1st recipe
  { shot: 1, type: 3, x: 1025, y: 665 }, // faded spring — price of the 3rd item
]
/** Crop size around each centre, px of each reference screenshot (the icons are the same size on both). */
export const REFERENCE_SIZE = [46, 45]
/** Only a disc of this relative radius is compared, so the slot corners don't matter. */
export const REFERENCE_RADIUS = 0.8

/** Cut the reference candies out of the reference screenshots; pixels outside the disc become transparent. */
export function cropReferences(shots: Raster[]): CandyPicture[] {
  return REFERENCE_CROPS.map(({ shot: n, type, x: cx, y: cy }) => {
    const shot = shots[n]
    const S = REFERENCE_SIZE[n]
    const data = new Uint8ClampedArray(S * S * 4)
    const x0 = Math.round(cx - S / 2)
    const y0 = Math.round(cy - S / 2)
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const src = ((y0 + y) * shot.width + (x0 + x)) * 4
        const dst = (y * S + x) * 4
        for (let c = 0; c < 3; c++) data[dst + c] = shot.data[src + c]
        const r = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) / (S / 2)
        data[dst + 3] = r < REFERENCE_RADIUS ? 255 : 0
      }
    }
    return { type, picture: { width: S, height: S, data } }
  })
}
