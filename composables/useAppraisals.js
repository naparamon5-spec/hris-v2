// Appraisals (hris-server docs/APPRAISAL_API.md): who may see the module, and the labels
// shared by the list, the form and the printed sheet.
export const useAppraisals = () => {
  const { appraisalAccess } = useSession()
  return {
    enabled: computed(() => !!appraisalAccess.value?.enabled),
    canManage: computed(() => !!appraisalAccess.value?.canManage)
  }
}

export const RATER_LABELS = { self: 'Employee', supervisor: 'Immediate head', hr: 'HR' }

export const RATER_STATUS = {
  pending: { label: 'Not started', tone: 'gray' },
  in_progress: { label: 'In progress', tone: 'warn' },
  reopened: { label: 'Reopened', tone: 'warn' },
  submitted: { label: 'Submitted', tone: 'ok' },
  skipped: { label: 'Skipped', tone: 'gray' }
}

export const APPRAISAL_STATUS = {
  draft: { label: 'Not started', tone: 'gray' },
  self_in_progress: { label: 'Employee rating in progress', tone: 'warn' },
  self_submitted: { label: 'Waiting for the immediate head', tone: 'blue' },
  supervisor_in_progress: { label: 'Immediate head rating in progress', tone: 'blue' },
  supervisor_submitted: { label: 'Immediate head done', tone: 'blue' },
  hr_review: { label: 'With HR', tone: 'blue' },
  calibration: { label: 'Being finalized by HR', tone: 'blue' },
  released: { label: 'Results ready', tone: 'ok' },
  acknowledged: { label: 'Acknowledged', tone: 'ok' },
  closed: { label: 'Closed', tone: 'gray' }
}

// Times come in UTC; everyone reads them in Manila time.
export const appraisalDate = (v, withTime = false) => {
  const d = new Date(v || NaN)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-US', {
    timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {})
  })
}

// "Jan 1, 2026 – Dec 31, 2026" from the cycle's date-only values.
export const appraisalPeriod = (c) => {
  const day = (v) => (v ? appraisalDate(`${v}T00:00:00+08:00`) : '')
  return [day(c?.periodStart), day(c?.periodEnd)].filter(Boolean).join(' – ')
}

// The score as the form reports it: PARS signs off on 1.00 – 4.00.
export const appraisalScore = (v) => (v === null || v === undefined ? '' : Number(v).toFixed(2))

// ── HR side ─────────────────────────────────────────────────────────────────
export const CYCLE_STATUS = {
  draft: { label: 'Draft', tone: 'gray' },
  active: { label: 'Active', tone: 'ok' },
  locked: { label: 'Locked', tone: 'warn' },
  closed: { label: 'Closed', tone: 'gray' },
  cancelled: { label: 'Cancelled', tone: 'gray' }
}
export const FORM_STATUS = {
  draft: { label: 'Draft', tone: 'warn' },
  published: { label: 'Published', tone: 'ok' },
  archived: { label: 'Archived', tone: 'gray' }
}

// UTC time -> the Manila value a datetime-local field shows. The API reads it back as Manila time.
export const toManilaInput = (v) => {
  const t = new Date(v || NaN).getTime()
  return Number.isNaN(t) ? '' : new Date(t + 8 * 3600000).toISOString().slice(0, 16)
}

// Published forms as { value, label } for a dropdown, newest version first.
export const publishedForms = (templates) =>
  templates.filter(t => t.isActive).flatMap(t => t.versions.filter(v => v.status === 'published')
    .map(v => ({ value: v.id, label: `${t.name} (v${v.versionNo})` })))

// "Reyes, Ana M.: No approver is set in HRIS" lists, cut short.
export const namesWithReasons = (list, max = 8) => [
  ...list.slice(0, max).map(x => `${x.name}: ${x.reason}`),
  ...(list.length > max ? [`and ${list.length - max} more`] : [])
]
