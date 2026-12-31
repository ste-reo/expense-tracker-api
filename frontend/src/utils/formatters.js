const nairaWholeFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})
const decimalSeparator = new Intl.NumberFormat('en-NG', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
  .formatToParts(1.1)
  .find((part) => part.type === 'decimal').value

const monthNames = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

export function getLocalCalendarDate(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getCalendarDate(value) {
  if (typeof value !== 'string') {
    return ''
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value
  }

  // PostgreSQL DATE values currently arrive as ISO timestamps. Recovering
  // their calendar date assumes the browser and backend use the same timezone.
  const timestamp = new Date(value)
  return Number.isNaN(timestamp.getTime()) ? '' : getLocalCalendarDate(timestamp)
}

export function formatCalendarDate(value) {
  const calendarDate = getCalendarDate(value)

  if (!calendarDate) {
    return 'Date unavailable'
  }

  const [year, month, day] = calendarDate.split('-')
  const monthName = monthNames[Number(month) - 1]

  if (!monthName) {
    return calendarDate
  }

  return `${monthName} ${Number(day)}, ${year}`
}

export function amountToKobo(value) {
  const amount = typeof value === 'number' ? String(value) : value
  const match = typeof amount === 'string'
    ? /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount)
    : null

  if (!match) {
    return null
  }

  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0') || '0')
}

export function formatKobo(kobo) {
  if (typeof kobo !== 'bigint' || kobo < 0n) {
    return '—'
  }

  const naira = kobo / 100n
  const cents = String(kobo % 100n).padStart(2, '0')
  return `${nairaWholeFormatter.format(naira)}${decimalSeparator}${cents}`
}

export function formatCurrency(value) {
  const kobo = amountToKobo(value)
  return kobo === null ? '—' : formatKobo(kobo)
}
