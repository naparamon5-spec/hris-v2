// Leave of absence filing rule, same as hris-server (utils/legacyRules.js
// loaRangeProblem, which enforces it) and hris_mobile (lib/data/leave_rules.dart).
// One leave must not run across a weekend (pay cut-offs not checked for now): Friday + Monday is filed as two leaves, not
// one Fri–Mon leave that would also charge Saturday and Sunday. A leave on weekend
// days only (for those who work weekends) is allowed.
// from / to: "YYYY-MM-DD…" strings. Returns { title, message } or null.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY = 86400000

export const leaveRangeProblem = (from, to) => {
  const day = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN }
  const a = day(from)
  const b = day(to)
  if (!(b > a)) return null
  let weekend = null
  let weekday = false
  for (let t = a; t <= b; t += DAY) {
    const wd = new Date(t).getUTCDay()
    if (wd === 0 || wd === 6) weekend = weekend ?? new Date(t)
    else weekday = true
  }
  if (weekend && weekday) {
    return { title: 'Weekend in between', message: `Leave cannot include a weekend (${MONTHS[weekend.getUTCMonth()]} ${weekend.getUTCDate()}). Please file the days before and after the weekend as separate leaves.` }
  }
  return null
}
