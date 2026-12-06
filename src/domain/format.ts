export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b > 1 && b < 5) return few
  if (b === 1) return one
  return many
}

export const exchangesText = (n: number) => `${n} ${plural(n, 'обмен', 'обмена', 'обменов')}`
export const itemsText = (n: number) => `${n} ${plural(n, 'предмет', 'предмета', 'предметов')}`
/** "после 1 обмена / после 3 обменов" */
export const afterExchangesText = (n: number) => `${n} ${plural(n, 'обмена', 'обменов', 'обменов')}`
