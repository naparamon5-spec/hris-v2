// Memos (hris-server docs/MEMO_API.md). HR only; the server checks every call again.
export const useMemos = () => {
  const { memoAccess } = useSession()
  return {
    canManage: computed(() => !!memoAccess.value?.canManage),
    minReplyDays: computed(() => memoAccess.value?.minReplyDays || 0)
  }
}

export const MEMO_STATUS = {
  draft: { label: 'Draft', tone: 'warn' },
  issued: { label: 'Issued', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'gray' }
}

// Plain calendar dates ("2026-12-16").
export const memoDay = (d) => (d ? appraisalDate(`${d}T00:00:00+08:00`) : '')
export const manilaDay = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
export const addDays = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10)

// 1 -> "1st offense"
export const offenseLabel = (n) => {
  if (!n) return ''
  const t = n % 100
  const end = t > 10 && t < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'
  return `${n}${end} offense`
}

// Saves rows as a CSV that Excel opens correctly. columns: [['Heading', row => value], …]
export const downloadCsv = (filename, columns, rows) => {
  const cell = (v) => {
    let s = String(v ?? '')
    // Excel would run text starting like this as a formula.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [columns.map(c => cell(c[0])), ...rows.map(r => columns.map(c => cell(c[1](r))))]
  const url = URL.createObjectURL(new Blob(['﻿' + lines.map(l => l.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
