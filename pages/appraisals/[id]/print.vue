<template>
  <!-- The finished sheet, laid out like the paper PARS form. The browser's own print dialog
       makes the PDF (like the payslips), so what you see here is what comes out. -->
  <div class="pars">
    <div class="bar">
      <NuxtLink :to="`/appraisals/${id}`" class="btn btn-ghost btn-sm">‹ Back</NuxtLink>
      <button class="btn btn-primary btn-sm" :disabled="!ready" @click="print">Print / Save as PDF</button>
    </div>
    <p v-if="loading" class="state">Loading…</p>
    <p v-else-if="error" class="state bad">{{ error }}</p>
    <p v-else-if="!ready" class="state">This appraisal can be printed once HR releases the results.</p>

    <article v-else class="sheet">
      <h1>PERFORMANCE APPRAISAL RATING SHEET</h1>
      <h2>{{ form.templateName.replace(/^PARS\s+/i, '').toUpperCase() }}</h2>

      <table>
        <caption>INFORMATION</caption>
        <tbody>
          <tr><th>Name of Ratee:</th><td>{{ a.employee.name }}</td><th>Immediate Head:</th><td>{{ a.supervisor?.name }}</td></tr>
          <tr><th>Position:</th><td>{{ a.employee.position }}</td><th>Department:</th><td>{{ a.employee.department }}</td></tr>
          <tr><th>Appraisal Period:</th><td>{{ appraisalPeriod(cycle) }}</td><th>Date of Appraisal:</th><td>{{ appraisalDate(a.releasedAt) }}</td></tr>
        </tbody>
      </table>

      <table>
        <caption>SCORING</caption>
        <thead><tr><th>OVER-ALL RATING</th><th class="n">EMPLOYEE<br>({{ cycle.weights.self }}%)</th><th class="n">SUPERIOR<br>({{ cycle.weights.supervisor }}%)</th></tr></thead>
        <tbody>
          <tr v-for="s in scored" :key="s.id">
            <td>{{ s.title }} <b>({{ s.weight }}%)</b></td>
            <td class="n">{{ average(s, 'self') }}</td>
            <td class="n">{{ average(s, 'supervisor') }}</td>
          </tr>
          <tr class="total"><td>OVERALL</td><td class="n" colspan="2">{{ appraisalScore(a.displayScore) }}</td></tr>
          <tr class="total"><td>ALPHA RATING</td><td class="n" colspan="2">{{ a.finalBand?.label }}</td></tr>
        </tbody>
      </table>
      <p v-if="a.isOverridden" class="small">The overall rating was adjusted by HR from {{ appraisalScore(a.computedDisplayScore) }}. Reason: {{ a.overrideReason }}</p>

      <table class="half">
        <thead><tr><th>NUMERIC SCORE</th><th>ALPHA SCORE</th></tr></thead>
        <tbody><tr v-for="b in legend" :key="b.id"><td>{{ rangeOf(b) }}</td><td>{{ b.label }}</td></tr></tbody>
      </table>

      <table v-for="s in scored" :key="s.id">
        <caption>{{ s.title }} ({{ s.weight }}%)</caption>
        <thead>
          <tr v-if="s.objective"><th>RECORD</th><th class="n">RATING</th></tr>
          <tr v-else><th>ITEM</th><th class="n">EMPLOYEE</th><th class="n">SUPERIOR</th></tr>
        </thead>
        <tbody>
          <template v-for="q in s.items" :key="q.id">
            <tr>
              <td><b v-if="q.helpText">{{ q.helpText }}: </b>{{ q.label }}</td>
              <td v-for="r in columns(s)" :key="r" class="n">{{ mark(q, r) }}</td>
            </tr>
            <tr v-if="columns(s).some(r => reply(q, r)?.comment)" class="note">
              <td :colspan="columns(s).length + 1">
                <template v-for="r in columns(s)" :key="r"><div v-if="reply(q, r)?.comment">{{ PRINT_NAMES[r] }}: {{ reply(q, r).comment }}</div></template>
              </td>
            </tr>
          </template>
          <tr class="total"><td>AVERAGE</td><td v-for="r in columns(s)" :key="r" class="n">{{ average(s, r) }}</td></tr>
        </tbody>
      </table>

      <table v-for="s in unscored" :key="s.id">
        <caption>{{ s.title }}</caption>
        <tbody><tr v-for="q in s.items" :key="q.id"><th class="third">{{ q.label }}</th><td class="pre">{{ texts(q) }}</td></tr></tbody>
      </table>

      <table v-if="comments.length">
        <caption>OVERALL COMMENTS</caption>
        <tbody><tr v-for="r in comments" :key="r.id"><th class="third">{{ PRINT_NAMES[r.role] }}</th><td class="pre">{{ r.overallComment }}</td></tr></tbody>
      </table>

      <!-- Signed by hand -->
      <table class="sign">
        <caption>CONFIRMATIONS</caption>
        <tbody>
          <tr>
            <td>Rater (Immediate Head):<i />Printed Name &amp; Signature</td>
            <td>Ratee (Being Rated):<i />Printed Name &amp; Signature</td>
            <td>Approved By:<i />Executive Vice President</td>
          </tr>
          <tr>
            <td>Noted By (Dept. Executive):<i />Printed Name &amp; Signature</td>
            <td>Received &amp; Processed By (HRD):<i />Printed Name &amp; Signature</td>
            <td />
          </tr>
        </tbody>
      </table>
      <p v-if="a.acknowledgedAt" class="small">
        Acknowledged in HRIS by {{ a.employee.name }} on {{ appraisalDate(a.acknowledgedAt) }}.
        <template v-if="a.acknowledgementComment">“{{ a.acknowledgementComment }}”</template>
      </p>
    </article>
  </div>
</template>

<script setup>
definePageMeta({ layout: false })
const id = String(useRoute().params.id)
const api = useApi()
const data = ref(null)
const loading = ref(true)
const error = ref('')
onMounted(async () => {
  try {
    data.value = await api(`/appraisals/${id}/form`)
  } catch (e) {
    error.value = apiError(e, 'Unable to open this appraisal.')
  } finally {
    loading.value = false
  }
})
const a = computed(() => data.value?.appraisal)
const form = computed(() => data.value?.form)
const cycle = computed(() => data.value?.cycle)
const ready = computed(() => !!a.value?.visibility.released)
const print = () => window.print()

const PRINT_NAMES = { self: 'Employee', supervisor: 'Superior', hr: 'HRD' }
const scored = computed(() => form.value.sections.filter(s => s.isScored))
const unscored = computed(() => form.value.sections.filter(s => !s.isScored))
const legend = computed(() => [...form.value.bands].sort((x, y) => y.minScore - x.minScore))
const rangeOf = (b) => (b.minScore === b.maxScore ? appraisalScore(b.minScore) : `${appraisalScore(b.minScore)} – ${appraisalScore(b.maxScore)}`)
const comments = computed(() => a.value.raters.filter(r => r.overallComment))

// HR's own sections (attendance, memos) hold one figure from the records.
const columns = (s) => (s.objective ? ['hr'] : ['self', 'supervisor'])
const average = (s, role) => {
  const row = a.value.sectionScores.find(x => x.sectionId === s.id && x.role === (s.objective ? null : role))
  return appraisalScore(row?.displayScore) || '—'
}
const reply = (q, role) => {
  const rater = a.value.raters.find(r => r.role === role)
  return rater && a.value.responses.find(r => r.raterId === rater.id && r.questionId === q.id)
}
const mark = (q, role) => {
  const r = reply(q, role)
  if (!r) return ''
  if (r.isNa) return 'N/A'
  if (q.itemType === 'rating') return q.scale?.options.find(o => o.id === r.optionId)?.label ?? r.numericValue
  return r.numericValue ?? r.textValue
}
const texts = (q) => a.value.responses.filter(r => r.questionId === q.id).map(r => r.textValue ?? r.numericValue).filter(v => v !== null).join('\n')
</script>

<style scoped>
.pars { min-height: 100vh; padding: 1rem; background: #eef0f2; }
.bar { max-width: 210mm; margin: 0 auto 1rem; display: flex; justify-content: space-between; gap: .75rem; }
.sheet { max-width: 210mm; margin: 0 auto; padding: 12mm; background: #fff; color: #000; box-shadow: var(--shadow); font: 10pt/1.35 'Times New Roman', Georgia, serif; overflow-x: auto; }
h1 { font-size: 14pt; text-align: center; letter-spacing: 0; }
h2 { font-size: 11pt; font-weight: 400; text-align: center; letter-spacing: 0; margin: 2px 0 12px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
caption { text-align: left; font-weight: 700; padding: 4px 6px; border: 1px solid #000; border-bottom: 0; background: #e8e8e8; }
th, td { border: 1px solid #000; padding: 4px 6px; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { font-size: 9pt; background: #f2f2f2; }
.n { width: 15%; text-align: center; }
.total td { font-weight: 700; background: #f7f7f7; }
.note td { font-size: 9pt; font-style: italic; }
.half td, .half th { width: 50%; }
.third { width: 30%; }
.pre { white-space: pre-wrap; }
.sign td { width: 33.33%; font-size: 8.5pt; }
.sign i { display: block; height: 34px; margin-bottom: 3px; border-bottom: 1px solid #000; }
.small { font-size: 9pt; font-style: italic; margin: 0 0 10px; }
@media (max-width: 640px) { .sheet { padding: 1rem .75rem; font-size: 9pt; } }
@media print {
  .bar { display: none; }
  .pars { padding: 0; background: #fff; }
  .sheet { max-width: none; padding: 0; box-shadow: none; overflow: visible; }
  caption, th, .total td { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  tr, .sign { break-inside: avoid; }
  caption { break-after: avoid; }
}
</style>

<style>
@page { size: A4 portrait; margin: 12mm; }
</style>
