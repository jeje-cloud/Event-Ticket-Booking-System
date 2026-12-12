const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

export function priceCents(price: string): number {
  const [whole = '0', fraction = ''] = price.trim().split('.')
  const cents = Number.parseInt((fraction + '00').slice(0, 2), 10) || 0
  const wholeCents = (Number.parseInt(whole, 10) || 0) * 100
  return wholeCents + cents
}

export function formatCents(cents: number): string {
  return money.format(cents / 100)
}

export function formatPrice(price: string): string {
  return formatCents(priceCents(price))
}
