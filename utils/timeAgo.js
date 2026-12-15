// "Just now" / "5m ago" / "2h ago" / "Yesterday" / "3 days ago" / "Dec 1, 2026".
// Same wording as hris_server utils/notify.js and hris_mobile lib/data/time_ago.dart.
export const timeAgo = (at, now = Date.now()) => {
  const t = new Date(at || NaN).getTime()
  if (Number.isNaN(t)) return ''
  const m = Math.floor((now - t) / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d === 1) return 'Yesterday'
  if (d < 7) return `${d} days ago`
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
