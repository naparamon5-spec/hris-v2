// Amount fields shown as 10,000.00. Same rules as hris_mobile lib/data/money_input.dart.
const AMOUNT = /^\d*\.?\d{0,2}$/
// The plain number to send: "₱10,000.00" → "10000.00".
export const moneyPlain = (v) => String(v ?? '').replace(/[^0-9.]/g, '')
const grouped = (plain) => {
  const [whole, ...cents] = plain.split('.')
  return [whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ','), ...cents].join('.')
}
// While typing: numbers only, up to 2 decimals, with commas. `before` is the last good text.
export const moneyTyped = (text, before = '') => {
  const old = moneyPlain(before)
  let plain = moneyPlain(text)
  // Deleting just the "." also drops the decimals: 100.00 must not turn into 10,000.
  if (old.includes('.') && old.replace('.', '') === plain) plain = old.split('.')[0]
  return AMOUNT.test(plain) ? grouped(plain) : before
}
// When the field is left: "10000" → "10,000.00".
export const moneyFixed = (v) => {
  const plain = moneyPlain(v)
  if (!/\d/.test(plain) || !AMOUNT.test(plain)) return v
  const [whole, cents = ''] = plain.split('.')
  return grouped(`${whole || '0'}.${cents.padEnd(2, '0')}`)
}
