<template>
  <!-- On <body>, so the dim background also covers the sticky header. -->
  <Teleport to="body">
  <div class="overlay">
    <form class="card modal" @submit.prevent="submit(true)">
      <DialogClose @click="$emit('close')" />
      <h2>{{ title }}</h2>

      <!-- ===== Leave of Absence: leave type + date/time range ===== -->
      <template v-if="kind === 'leave-of-absence'">
        <div class="field" :class="{ bad: bad === 'type' }">
          <label for="rf-type">Leave Type</label>
          <AppSelect id="rf-type" v-model="f.leaveType" :options="leaveTypes" placeholder="Select…" full required />
        </div>
        <div>
          <!-- Date and time picked separately (a calendar + a time box you can type any minute into, e.g. 8:01) — easier than
               the browser's combined date-time box. -->
          <div class="field" :class="{ bad: bad === 'dates' }">
            <label for="rf-from">From</label>
            <div class="dt">
              <input id="rf-from" v-model="fromDay" data-error="From date is required." class="input" type="date" required @click="openPicker">
              <input v-model="fromTime" class="input" type="time" step="60" aria-label="From time" required>
            </div>
          </div>
          <div class="field" :class="{ bad: bad === 'dates' || bad === 'to' }">
            <label for="rf-to">To</label>
            <div class="dt">
              <input id="rf-to" v-model="toDay" data-error="To date is required." class="input" type="date" :min="fromDay || undefined" required @click="openPicker">
              <input v-model="toTime" class="input" type="time" step="60" aria-label="To time" required>
            </div>
          </div>
        </div>
        <!-- Same as the mobile form: read-only Applied Hours and Current Remaining (HH:MM). -->
        <div class="two">
          <div class="field"><label for="rf-applied">Applied Hours</label><input id="rf-applied" :value="appliedHours" class="input ro" readonly tabindex="-1"></div>
          <div class="field"><label for="rf-remaining">Current Remaining</label><input id="rf-remaining" :value="remaining" class="input ro" readonly tabindex="-1"></div>
        </div>
        <small class="m hint">Applied Hours: daily From–To time (less a 1-hour lunch) × number of days. Up to 45 days back.</small>
      </template>

      <!-- ===== Call Approval: one date, one or more time rows ===== -->
      <template v-else-if="kind === 'call-approval'">
        <div class="field" :class="{ bad: bad === 'dates' }"><label for="rf-date">Call Approval Date</label><input id="rf-date" v-model="f.date" class="input" type="date" required></div>
        <div v-for="(row, i) in f.rows" :key="i" class="ca-row">
          <div class="ca-head">
            <b>Detail {{ i + 1 }}</b>
            <button v-if="f.rows.length > 1" type="button" class="btn btn-ghost btn-sm" @click="f.rows.splice(i, 1)">Remove</button>
          </div>
          <!-- Hrs. = read-only, like the mobile form (lunch 12:00–1:00 PM not counted). -->
          <div class="ca-times">
            <div class="field" :class="{ bad: bad === 'dates' }"><label :for="`rf-tf-${i}`">Time From</label><input :id="`rf-tf-${i}`" v-model="row.from" class="input" type="time" required></div>
            <div class="field" :class="{ bad: bad === 'dates' || bad === 'to' }"><label :for="`rf-tt-${i}`">Time To</label><input :id="`rf-tt-${i}`" v-model="row.to" class="input" type="time" required></div>
            <div class="field"><label :for="`rf-hr-${i}`">Hrs.</label><input :id="`rf-hr-${i}`" :value="callHrs(row)" class="input ro" readonly tabindex="-1"></div>
          </div>
          <div class="field"><label :for="`rf-cu-${i}`">Customer</label>
            <input :id="`rf-cu-${i}`" v-model="row.customer" class="input" maxlength="200" placeholder="Customer or client name" required></div>
          <div class="field"><label :for="`rf-pu-${i}`">Purpose</label>
            <textarea :id="`rf-pu-${i}`" v-model="row.purpose" class="input" maxlength="200" placeholder="What is the call or visit for?" required />
            <small class="m count">{{ row.purpose.length }}/200</small></div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm add-row" @click="f.rows.push(blankRow(f.rows.at(-1)?.to))"><AppIcon name="plus" :size="14" /> Add detail</button>
      </template>

      <!-- ===== Manual Arrival/Departure & Overtime: date + times ===== -->
      <template v-else-if="kind === 'manual-arrival-departure' || kind === 'overtime'">
        <div class="field" :class="{ bad: bad === 'dates' }"><label for="rf-date">Date</label><input id="rf-date" v-model="f.date" class="input" type="date" required></div>
        <div class="ca-times">
          <div class="field" :class="{ bad: bad === 'dates' }"><label for="rf-from">Time From</label><input id="rf-from" v-model="f.timeFrom" class="input" type="time" required></div>
          <div class="field" :class="{ bad: bad === 'dates' || bad === 'to' }"><label for="rf-to">Time To</label><input id="rf-to" v-model="f.timeTo" class="input" type="time" required></div>
          <!-- Read-only Hrs., like the mobile form (MAD: 1-hour break off spans of 5 hrs or more;
               Overtime: every hour counts). -->
          <div class="field"><label for="rf-hrs">Hrs.</label><input id="rf-hrs" :value="timeHrs" class="input ro" readonly tabindex="-1"></div>
        </div>
        <small v-if="kind === 'overtime'" class="m hint">Overtime may end at 12:00 AM (next day).</small>
      </template>

      <!-- ===== Other Requests: fields per request type ===== -->
      <template v-else-if="kind === 'other-requests'">
        <div class="field" :class="{ bad: bad === 'type' }">
          <label for="rf-otype">Request Type</label>
          <AppSelect id="rf-otype" v-model="f.otherType" :options="otherOptions" placeholder="Select…" full required />
        </div>
        <template v-if="f.otherType === 'ID'">
          <div class="field"><label for="o-ec">Emergency Contact Name</label><input id="o-ec" v-model="f.o.emergency_contact_name" class="input" required></div>
          <div class="field"><label for="o-em">Email</label><input id="o-em" v-model="f.o.email" class="input" type="email"></div>
          <div class="two">
            <div class="field"><label for="o-cn">Contact Number</label>
              <!-- +63 is fixed; only the 10 digits after it are typed (or pasted in any format). -->
              <div class="ph"><span aria-hidden="true">+63</span><input id="o-cn" :value="f.o.contact_number" class="input" type="tel" inputmode="numeric" autocomplete="off" pattern="9[0-9]{2}-[0-9]{3}-[0-9]{4}" title="Enter 10 digits starting with 9, e.g. 917-123-4567." required aria-describedby="o-cn-fmt" @input="onContact"></div>
              <small id="o-cn-fmt" class="m fmt" :class="{ wrong: phMobileWrong(f.o.contact_number) }">{{ phMobileWrong(f.o.contact_number) ? 'The number must start with 9' : 'Format: +63 917-123-4567' }}</small></div>
            <div class="field"><label for="o-rel">Relationship with Employee</label><input id="o-rel" v-model="f.o.relationship" class="input" required></div>
          </div>
          <div class="field"><label for="o-ad">Address</label><textarea id="o-ad" v-model="f.o.address" class="input" required /></div>
        </template>
        <div v-if="f.otherType === 'COE'" class="field radios">
          <label v-for="c in ['Without Compensation', 'With Compensation']" :key="c" class="check"><input v-model="f.o.compensation" type="radio" :value="c"> {{ c }}</label>
        </div>
        <template v-if="f.otherType === 'COL'">
          <div class="field radios">
            <label v-for="t in ['5', '10']" :key="t" class="check"><input v-model="f.o.terms" type="radio" :value="t"> {{ t }} Months</label>
          </div>
          <div class="field"><label for="o-la">Loan Amount</label><input id="o-la" :value="f.o.loan_amount" class="input" inputmode="decimal" autocomplete="off" placeholder="0.00" pattern="(?=.*[1-9])[0-9,]*[.]?[0-9]{0,2}" title="Enter a loan amount greater than 0, numbers only." required @input="onLoan" @blur="f.o.loan_amount = moneyFixed(f.o.loan_amount)"></div>
        </template>
        <template v-if="f.otherType === 'BUP'">
          <div class="field"><label for="o-mo">Choose Month</label><AppSelect id="o-mo" v-model="f.o.month" :options="MONTHS" full /></div>
          <div class="field radios">
            <label v-for="p in ['PREMIUM', 'ELITE']" :key="p" class="check"><input v-model="f.o.plan" type="radio" :value="p" @change="f.o.benefit_upgrade = ''"> {{ p }}</label>
          </div>
          <div class="field"><label for="o-bu">Choose your benefit upgrade</label>
            <AppSelect id="o-bu" v-model="f.o.benefit_upgrade" :options="f.o.plan === 'ELITE' ? BUP_ELITE : BUP_PREMIUM" placeholder="Select…" full required /></div>
        </template>
        <template v-if="f.otherType === 'EPP'">
          <div class="field radios">
            <label v-for="t in ['Cash', 'Charge']" :key="t" class="check"><input v-model="f.o.epp_type" type="radio" name="epp-type" data-error="Please choose Cash or Charge." :value="t" required> {{ t }}</label>
          </div>
          <template v-if="f.o.epp_type === 'Cash'">
            <div v-for="(it, i) in f.o.items" :key="i" class="ca-row">
              <div class="ca-head"><b>Item {{ i + 1 }}</b>
                <button v-if="f.o.items.length > 1" type="button" class="btn btn-ghost btn-sm" @click="f.o.items.splice(i, 1)">Remove</button></div>
              <div class="field"><label :for="`e-it-${i}`">Item Description</label><input :id="`e-it-${i}`" v-model="it.item" class="input" required></div>
              <div class="two">
                <div class="field"><label :for="`e-q-${i}`">Quantity</label><input :id="`e-q-${i}`" v-model.number="it.qty" class="input" type="number" min="1" required></div>
                <div class="field"><label :for="`e-u-${i}`">Unit Price</label><input :id="`e-u-${i}`" v-model.number="it.uprice" class="input" type="number" min="0.01" step="0.01" required></div>
              </div>
              <small class="m">Amount: {{ peso((it.qty || 0) * (it.uprice || 0)) }}</small>
            </div>
            <button type="button" class="btn btn-ghost btn-sm add-row" @click="f.o.items.push({ item: '', qty: 1, uprice: null })"><AppIcon name="plus" :size="14" /> Add item</button>
          </template>
          <template v-if="f.o.epp_type === 'Charge'">
            <div class="field radios">
              <label v-for="t in ['3', '6', '9', '12']" :key="t" class="check"><input v-model="f.o.charge_terms" type="radio" :value="t"> {{ t }} Months</label>
            </div>
            <div class="field"><label for="e-ci">Item Description</label><input id="e-ci" v-model="f.o.item" class="input" required></div>
            <div class="field"><label for="e-ca">Amount</label><input id="e-ca" v-model="f.o.amt" class="input" type="number" min="1" step="0.01" required></div>
          </template>
        </template>
      </template>

      <!-- Reason: everything except Call Approval (per-row Purpose), BUP and EPP. -->
      <div v-if="needsReason" class="field" :class="{ bad: bad === 'reason' }">
        <label for="rf-reason">Reason</label>
        <textarea id="rf-reason" v-model="f.reason" class="input" :maxlength="maxLen" :required="reasonRequired" :placeholder="reasonHint" />
        <small class="m count">{{ f.reason.length }}/{{ maxLen }}</small>
      </div>

      <p v-if="err" ref="errBox" class="err" role="alert">{{ err }}</p>
      <div class="foot">
        <button type="button" class="btn btn-ghost" @click="$emit('close')">Cancel</button>
        <button type="submit" class="btn btn-primary" :disabled="busy" :aria-busy="busy">{{ busy ? 'Saving…' : 'Submit' }}</button>
      </div>
    </form>
  </div>
  </Teleport>
</template>

<script setup>
import { peso, LEAVE_TYPES } from '~/utils/format'
// Builds the hris_server create/edit body per request type (docs/BACKEND.md §7.4).
// Submit = save + send for approval (no Save as draft button).
const props = defineProps({ title: String, record: { type: Object, default: null }, kind: String, busy: Boolean, error: { type: String, default: '' } })
const emit = defineEmits(['close', 'save'])

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const BUP_PREMIUM = ['Medicine Allowance', 'Rice Allowance', 'Grocery Reimbursement', 'Cash']
const BUP_ELITE = [...BUP_PREMIUM,
  'Additional 5 days vacation leave valid for 1year only',
  'Enroll 1 dependent HMO (subject for approval of provider)',
  'Education/Training/Certification Reimbursement']
const otherOptions = Object.entries(OTHER_TYPES).map(([value, label]) => ({ value, label }))

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// The time right now as HH:MM; the form is rebuilt each time it opens, so it's always current.
const nowTime = (d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)(new Date())
const raw = props.record?.raw || null
const blankRow = (from = '', to = '') => ({ from, to, customer: '', purpose: '' })
const f = reactive({
  // LOA
  leaveType: raw?.leave_type || '',
  // New LOA: today 08:00 AM → 06:00 PM (same defaults as the mobile app).
  dateFrom: raw?.date_from ? `${isoDay(raw.date_from)}T${isoClock(raw.date_from)}` : `${todayIso()}T08:00`,
  dateTo: raw?.date_to ? `${isoDay(raw.date_to)}T${isoClock(raw.date_to)}` : `${todayIso()}T18:00`,
  // CA / MAD / OT
  date: raw ? isoDay(raw.date_from || (raw.rows && raw.rows[0]?.date_from)) : todayIso(),
  rows: raw?.rows?.length
    ? raw.rows.map(x => ({ from: isoClock(x.date_from), to: isoClock(x.date_to), customer: x.customer || '', purpose: x.purpose || '' }))
    // New Call Approval: today, From and To at the current time (like the mobile app). An added detail starts where the last one ends
    // (the server rejects overlapping details).
    : [blankRow(nowTime, nowTime)],
  // New MAD: today, From and To at the current time. New Overtime: today 07:00 PM → 12:00 AM (next day).
  timeFrom: raw ? raw.time_from || '' : props.kind === 'overtime' ? '19:00' : nowTime,
  timeTo: raw ? raw.time_to || '' : props.kind === 'overtime' ? '00:00' : nowTime,
  reason: raw?.reason || '',
  // Other Requests
  otherType: '',
  o: {
    emergency_contact_name: '', relationship: '', contact_number: '', email: '', address: '',
    compensation: 'Without Compensation', terms: '5', loan_amount: '',
    month: 'January', plan: 'PREMIUM', benefit_upgrade: '',
    epp_type: '', items: [{ item: '', qty: 1, uprice: null }], charge_terms: '3', item: '', amt: ''
  }
})

const needsReason = computed(() => props.kind !== 'call-approval' &&
  !(props.kind === 'other-requests' && (!f.otherType || f.otherType === 'BUP' || f.otherType === 'EPP')))
const reasonRequired = computed(() => props.kind !== 'other-requests' || ['ID', 'COE', 'ITR'].includes(f.otherType))
// hris_server limits: LOA / MAD / OT reason ≤ 75, Other Requests ≤ 150.
const maxLen = computed(() => (props.kind === 'other-requests' ? 150 : 75))
const reasonHint = computed(() => ({
  ID: 'Please specify i.e. lost, change of name, etc.',
  COE: 'Please specify i.e. loan application, visa application, etc.',
  COL: 'Please specify i.e. medical emergency, death of immediate family, etc.'
})[f.otherType] || 'Add a reason for this request…')

// LOA: show the remaining hours for the chosen leave type (GET /auth/leaves/hours).
const api = useApi()
const hours = ref(null)
if (props.kind === 'leave-of-absence') api('/auth/leaves/hours').then(r => { hours.value = r }).catch(() => {})
const CREDIT_KEY = { 'Vacation Leave': 'vl_paid', 'Sick Leave': 'sl_paid', 'Additional VL': 'additional_vl', 'Accumulated Leave': 'accumulated_leave' }
// Only the leave types this employee can file: Approved Leave / Approved UT (no credits
// needed), plus those with hours left ("hh:mm", null = not assigned). Until the hours load
// (or if they can't), just the first two. Editing keeps the record's own type.
const leaveTypes = computed(() => {
  const list = LEAVE_TYPES.filter(t => {
    if (!CREDIT_KEY[t]) return true
    const v = String(hours.value?.[CREDIT_KEY[t]] ?? '')
    return /[1-9]/.test(v) && !v.includes('-')
  })
  const own = raw?.leave_type
  return own && !list.includes(own) ? [own, ...list] : list
})
const remaining = computed(() => {
  const h = hours.value
  if (!h) return ''
  const key = CREDIT_KEY[f.leaveType]
  return key && h[key] != null && h[key] !== '' ? String(h[key]) : '—'
})
// LOA From/To: date and time edited separately, stored as "YYYY-MM-DDTHH:MM".
const part = (key, i) => computed({
  get: () => (f[key] || 'T').split('T')[i] || '',
  set: (v) => {
    const [d, t] = (f[key] || 'T').split('T')
    f[key] = i === 0 ? `${v}T${t || '08:00'}` : `${d || todayIso()}T${v}`
  }
})
const fromDay = part('dateFrom', 0), fromTime = part('dateFrom', 1)
const toDay = part('dateTo', 0), toTime = part('dateTo', 1)
// Clicking anywhere in a date box opens the calendar (not only the small icon).
const openPicker = (e) => { try { e.target.showPicker?.() } catch {} }
// Moving From past To pulls To along to the same day.
watch(fromDay, (d) => { if (d && (!toDay.value || toDay.value < d)) toDay.value = d })
// Call Approval Hrs. per detail, as H:MM — same as the mobile app: To − From (past
// midnight wraps to the next day), less any part of the 12:00–1:00 PM lunch hour.
const callHrs = (row) => {
  if (!row.from || !row.to) return '0:00'
  const min = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m }
  const start = min(row.from)
  let end = min(row.to)
  if (end < start) end += 24 * 60
  let mins = end - start
  for (const day of [0, 24 * 60]) {
    const overlap = Math.min(end, 13 * 60 + day) - Math.max(start, 12 * 60 + day)
    if (overlap > 0) mins -= overlap
  }
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`
}

// Manual Arrival/Departure and Overtime Hrs., as H:MM — same as the mobile app: To − From
// (past midnight wraps, e.g. 7 PM–12 AM). MAD takes off a 1-hour break when the span is
// 5 hours or more; overtime counts every hour.
const timeHrs = computed(() => {
  if (!f.timeFrom || !f.timeTo) return '0:00'
  const min = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m }
  let mins = min(f.timeTo) - min(f.timeFrom)
  if (mins < 0) mins += 24 * 60
  if (props.kind === 'manual-arrival-departure' && mins >= 300) mins -= 60
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`
})

// Applied Hours as H:MM, the same as the server stores it (hris_server legacyHours):
// the daily From–To time (less a 1-hour lunch when it covers 12–1 PM) × the number of
// days. 08:00 AM–06:00 PM over 3 days → 9:00 × 3 = 27:00 (not the 57h clock span).
const appliedHours = computed(() => {
  const from = new Date(f.dateFrom), to = new Date(f.dateTo)
  if (!f.dateFrom || !f.dateTo || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return '0:00'
  const DAY = 86400000
  const diff = to - from
  const days = Math.floor(diff / DAY) + 1
  const rem = diff % DAY
  let perDay = Math.floor(rem / 3600000) * 60 + Math.floor((rem % 3600000) / 60000)
  const h1 = from.getHours() || 24
  const h2 = to.getHours() || 24
  if (h1 <= 12 && h2 >= 13) perDay -= 60
  const mins = Math.max(0, perDay) * days
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`
})

const err = ref('')
const errBox = ref(null)
// The server's rejection (`error` prop) stays in the form, and its field(s) turn red.
const bad = computed(() => {
  const e = err.value
  if (!e) return ''
  if (/reason/i.test(e)) return 'reason'
  if (/greater than|after From/i.test(e)) return 'to'
  if (/leave type|request type|insufficient leave/i.test(e)) return 'type'
  if (/duplicate|overlap|\bdates?\b|\bdays?\b|\btime\b|applied leave hours|must between/i.test(e)) return 'dates'
  return ''
})
const showErr = async (msg) => {
  err.value = msg
  await nextTick()
  errBox.value?.scrollIntoView({ block: 'nearest' })
}
watch(() => props.error, (e) => { if (e) showErr(e) })
watch(f, () => { err.value = '' }, { deep: true }) // editing the form clears it
const body = () => {
  const reason = f.reason.trim()
  switch (props.kind) {
    case 'leave-of-absence':
      if (!f.leaveType) throw new Error('Please choose a leave type.')
      if (f.dateTo <= f.dateFrom) throw new Error('To must be after From.')
      return { leave_type: f.leaveType, date_from: f.dateFrom.replace('T', ' '), date_to: f.dateTo.replace('T', ' '), reason }
    case 'call-approval':
      return {
        txn_date: f.date,
        rows: f.rows.map(x => ({
          time_from: `${f.date} ${x.from}`, time_to: `${f.date} ${x.to}`,
          customer: x.customer.trim(), purpose: x.purpose.trim()
        }))
      }
    case 'manual-arrival-departure':
    case 'overtime':
      return { txn_date: f.date, time_from: f.timeFrom, time_to: f.timeTo, reason }
    case 'other-requests': {
      const t = f.otherType
      if (!t) throw new Error('Please choose a request type.')
      const o = f.o
      const b = { request_type: t.toLowerCase(), reason }
      if (t === 'ID') Object.assign(b, { emergency_contact_name: o.emergency_contact_name, relationship: o.relationship, contact_number: `+63${phMobileDigits(o.contact_number)}`, email: o.email, address: o.address })
      if (t === 'COE') b.compensation = o.compensation
      if (t === 'COL') Object.assign(b, { terms: o.terms, loan_amount: moneyPlain(o.loan_amount) })
      if (t === 'BUP') {
        if (!o.benefit_upgrade) throw new Error('Please choose your benefit upgrade.')
        Object.assign(b, { month: o.month, plan: o.plan, benefit_upgrade: o.benefit_upgrade })
      }
      if (t === 'EPP') {
        if (!o.epp_type) throw new Error('Please choose Cash or Charge.')
        b.epp_type = o.epp_type.toLowerCase()
        if (o.epp_type === 'Cash') b.items = o.items.map(it => ({ item: it.item, qty: it.qty, uprice: it.uprice, amt: (it.qty || 0) * (it.uprice || 0) }))
        else Object.assign(b, { terms: o.charge_terms, item: o.item, amt: o.amt })
      }
      return b
    }
  }
  return {}
}
const onContact = (e) => {
  const el = e.target
  const text = phMobileDashed(el.value)
  // Only touch the box when the text changes, and keep the cursor after the same digit.
  if (el.value !== text) {
    const at = phMobileDashed(el.value.slice(0, el.selectionStart ?? el.value.length)).length
    el.value = text
    el.setSelectionRange(at, at)
  }
  f.o.contact_number = text
}
// Loan Amount: commas while typing, ".00" when leaving the field (utils/moneyInput.js).
const onLoan = (e) => {
  const el = e.target
  const text = moneyTyped(el.value, f.o.loan_amount)
  if (el.value !== text) {
    // Keep the cursor after the same digit, counted from the right.
    let after = moneyPlain(el.value.slice(el.selectionStart ?? el.value.length)).length
    let at = text.length
    for (; after > 0 && at > 0; at--) if (text[at - 1] !== ',') after--
    el.value = text
    el.setSelectionRange(at, at)
  }
  f.o.loan_amount = text
}
const submit = (sendNow) => {
  err.value = ''
  try {
    emit('save', { body: body(), sendNow })
  } catch (e) {
    showErr(e.message)
  }
}
</script>

<style scoped>
.err { color: var(--ardent-alert); background: #fff1f1; border: 1px solid #f6c6c7; border-radius: 10px; padding: .6rem .8rem; font-size: .82rem; font-weight: 600; overflow-wrap: anywhere; }
.count { display: block; text-align: right; font-size: .72rem; margin-top: .2rem; }
.hint { display: block; margin: -.4rem 0 .9rem; font-size: .75rem; }
.overlay { position: fixed; inset: 0; background: rgba(19,51,65,.45); display: grid; grid-template-columns: minmax(0, 1fr); overflow-y: auto; overscroll-behavior: contain; place-items: center; z-index: 50; padding: 1rem; }
.modal { position: relative; width: 100%; max-width: 520px; max-height: 92vh; overflow: auto; padding: 1.5rem; }
.modal h2 { padding-right: 2.25rem; font-size: 1.2rem; margin-bottom: 1.25rem; }
.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .75rem; }
.ph { position: relative; display: flex; }
.fmt { font-size: .75rem; }
.fmt.wrong { color: var(--ardent-alert); font-weight: 600; }
.field:has(> .field-err) > .fmt { display: none; } /* the form's own message says it */
.ph span { position: absolute; left: 1rem; top: 50%; transform: translateY(-50%); font-size: .92rem; font-weight: 700; color: var(--muted); pointer-events: none; }
.ph .input { flex: 1; width: 100%; padding-left: 3.3rem; }
.ca-times { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 5.5rem; gap: .75rem; }
.dt { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: .4rem; }
.ro { background: #f4f5f7; color: var(--text); font-weight: 700; cursor: default; }
.modal .input { width: 100%; min-width: 0; box-sizing: border-box; }
.ca-row { border: 1px solid var(--border); border-radius: 12px; padding: .75rem .85rem .25rem; margin-bottom: .75rem; }
.ca-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: .5rem; font-size: .85rem; }
.add-row { margin-bottom: 1rem; }
.radios { display: flex; flex-wrap: wrap; gap: .4rem 1.2rem; }
.foot { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: .5rem; margin-top: .5rem; }
/* Phones: date + time sit side by side only when both fit in full, otherwise they stack. */
@media (max-width: 480px) {
  .modal { padding: 1.25rem 1.1rem; max-height: calc(100dvh - 2rem); }
  .two { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .dt { grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); }
  .ca-times { grid-template-columns: repeat(auto-fit, minmax(125px, 1fr)); gap: 0 .75rem; }
  .ca-times > :last-child { grid-column: 1 / -1; }
  .foot .btn { flex: 1; }
}
</style>
