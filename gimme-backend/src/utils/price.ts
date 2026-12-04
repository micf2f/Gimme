/** Same format as the frontend (src/api/items.ts formatPrice): "~1,800 UAH", "~48.99 USD", cents only if any */
export function formatPrice({ amount, currency }: { amount: number, currency: string }): string {
  let digits = 2
  try {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    // unknown code: assume cents
  }
  const fractionDigits = amount % 10 ** digits !== 0 ? digits : 0
  const number = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount / 10 ** digits)
  return `~${number} ${currency}`
}
