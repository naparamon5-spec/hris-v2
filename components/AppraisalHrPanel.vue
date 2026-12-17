<template>
  <!-- What HR can do with one person's appraisal. Only shown to HR, never on their own. -->
  <section class="card">
    <div class="top">
      <div>
        <h2>HR actions</h2>
        <p class="m">{{ status }}</p>
      </div>
      <div v-if="a.displayScore !== null && !a.releasedAt" class="score">
        <small class="m">{{ a.isOverridden ? 'Adjusted score' : 'Score so far' }}</small>
        <b>{{ appraisalScore(a.displayScore) }}</b>
        <small class="m">{{ a.isOverridden ? `calculated ${appraisalScore(a.computedDisplayScore)}` : a.finalBand?.label }}</small>
      </div>
    </div>
    <div class="acts">
      <button v-for="x in actions" :key="x.key" type="button" class="btn btn-sm" :class="x.tone || 'btn-ghost'" :disabled="busy" @click="start(x.key)">{{ x.label }}</button>
      <button type="button" class="btn btn-ghost btn-sm" :aria-expanded="showHistory" @click="toggleHistory">{{ showHistory ? 'Hide history' : 'History' }}</button>
    </div>

    <div v-if="showHistory" class="history">
      <p v-if="historyError" class="err">{{ historyError }}</p>
      <p v-else-if="!events" class="m">Loading…</p>
      <p v-else-if="!events.length" class="m">Nothing recorded yet.</p>
      <ol v-else>
        <li v-for="e in events" :key="e.id">
          <b>{{ describe(e) }}</b>
          <small class="m">{{ e.actor.name }}, {{ appraisalDate(e.createdAt, true) }}</small>
          <small v-if="e.payload?.reason" class="m">Reason: {{ e.payload.reason }}</small>
        </li>
      </ol>
    </div>

    <AppDialog
      v-if="dialog" :title="TITLES[dialog]" :confirm-text="CONFIRM[dialog]" :danger="dialog === 'remove'" :busy="busy" :error="error"
      :disabled="(isAssign && !f.employeeId) || (dialog === 'form' && !f.versionId)" @close="dialog = ''" @submit="send"
    >
      <template v-if="isAssign">
        <p v-if="!people" class="state">Loading…</p>
        <template v-else>
          <p v-if="currentRater && currentRater.status !== 'pending'" class="warn">{{ currentRater.employee.name }} has started. Their answers will be archived and the new rater starts fresh.</p>
          <PersonPicker v-model="f.employeeId" :label="dialog === 'hr' ? 'Who in HR rates them' : 'Who rates them'" :people="choices" :empty="dialog === 'hr' ? 'Nobody is in an HR department' : 'Nobody to choose from'" />
        </template>
      </template>

      <template v-else-if="dialog === 'reopen'">
        <div class="field"><label for="hp-role">Rating to reopen</label><AppSelect id="hp-role" v-model="f.role" :options="reopenable" full required /></div>
        <p v-if="a.releasedAt" class="warn">This result is already released. Reopening hides it again, and {{ a.employee.name }} will have to acknowledge it again.</p>
        <div class="field"><label for="hp-reason">Reason (the rater sees this)</label><textarea id="hp-reason" v-model="f.reason" class="input" maxlength="300" rows="3" /></div>
      </template>

      <template v-else-if="dialog === 'override'">
        <p class="m">The calculated score is {{ appraisalScore(a.computedDisplayScore) }}. It is kept in the history.</p>
        <div class="field"><label for="hp-score">New score ({{ appraisalScore(a.scoreScale.min) }} to {{ appraisalScore(a.scoreScale.max) }})</label><input id="hp-score" v-model="f.score" class="input" type="number" step="0.01" :min="a.scoreScale.min" :max="a.scoreScale.max" required></div>
        <div class="field"><label for="hp-why">Reason (the employee sees this)</label><textarea id="hp-why" v-model="f.reason" class="input" maxlength="1000" rows="3" required /></div>
      </template>

      <template v-else-if="dialog === 'form'">
        <div class="field"><label for="hp-form">New form</label><AppSelect id="hp-form" v-model="f.versionId" :options="forms" full required /></div>
        <label class="check"><input v-model="f.keepAnswers" type="checkbox"> Keep the answers that fit the new form</label>
        <div v-if="plan" class="plan">
          <p v-if="!plan.total">Nobody has answered yet, so no answers are affected.</p>
          <p v-else>{{ plan.carriedOver }} of {{ plan.total }} answers carry over and are marked for checking. {{ plan.archived }} are archived.</p>
          <p v-if="plan.indicatorsMoved || plan.indicatorsRemoved">{{ plan.indicatorsMoved }} KPI/KRA rows move. {{ plan.indicatorsRemoved }} don't fit and are removed.</p>
          <p>Anyone who already submitted has to submit again{{ a.isOverridden ? ', and the adjusted score is cleared' : '' }}.</p>
        </div>
        <div class="field"><label for="hp-fr">Reason</label><input id="hp-fr" v-model="f.reason" class="input" maxlength="300"></div>
      </template>

      <template v-else-if="dialog === 'remove'">
        <p>{{ a.employee.name }}'s appraisal and every answer in it will be deleted. This can't be undone.</p>
        <div class="field"><label for="hp-rr">Reason</label><input id="hp-rr" v-model="f.reason" class="input" maxlength="300" required></div>
      </template>
    </AppDialog>
  </section>
</template>

<script setup>
const props = defineProps({ appraisal: { type: Object, required: true }, cycle: { type: Object, required: true } })
// changed(message): reload the page's appraisal. removed: it no longer exists.
const emit = defineEmits(['changed', 'failed', 'removed'])
const api = useApi()
const { confirm } = useConfirm()
const a = computed(() => props.appraisal)
const url = computed(() => `/appraisals/admin/appraisals/${a.value.id}`)
const rater = (role) => a.value.raters.find(r => r.role === role)
const released = computed(() => !!a.value.releasedAt)

const status = computed(() => {
  if (released.value) return 'Results are released. Reopen a rating to change anything.'
  const missing = [!rater('supervisor') && 'an immediate head', props.cycle.hrReviewRequired && !rater('hr') && 'an HR rater'].filter(Boolean)
  return missing.length ? `Still needs ${missing.join(' and ')}.` : `${APPRAISAL_STATUS[a.value.status].label}.`
})
// Same rule as the server's releaseProblem.
const doneRating = computed(() => ['calibration', 'hr_review', 'supervisor_submitted'].includes(a.value.status)
  && (!props.cycle.hrReviewRequired || rater('hr')?.status === 'submitted'))
const reopenable = computed(() => a.value.raters.filter(r => r.status !== 'reopened').map(r => ({ value: r.role, label: `${RATER_LABELS[r.role]}: ${r.employee.name} (${RATER_STATUS[r.status].label.toLowerCase()})` })))
const actions = computed(() => {
  const open = !released.value
  const can = (role) => open && rater(role)?.status !== 'submitted'
  return [
    doneRating.value && a.value.displayScore !== null && { key: 'release', label: 'Release result', tone: 'btn-primary' },
    can('supervisor') && { key: 'supervisor', label: rater('supervisor') ? 'Change immediate head' : 'Assign immediate head', tone: rater('supervisor') ? '' : 'btn-primary' },
    can('hr') && { key: 'hr', label: rater('hr') ? 'Change HR rater' : 'Assign HR rater' },
    props.cycle.status === 'active' && reopenable.value.length && { key: 'reopen', label: 'Reopen a rating' },
    open && a.value.computedScore !== null && { key: 'override', label: 'Adjust score' },
    open && a.value.isOverridden && { key: 'clear', label: 'Undo adjustment' },
    open && { key: 'form', label: 'Change form' },
    open && { key: 'remove', label: 'Remove from cycle', tone: 'btn-danger' }
  ].filter(Boolean)
})

const TITLES = { supervisor: 'Immediate head', hr: 'HR rater', reopen: 'Reopen a rating', override: 'Adjust the score', form: 'Change form', remove: 'Remove from this cycle' }
const CONFIRM = { supervisor: 'Assign', hr: 'Assign', reopen: 'Reopen', override: 'Save score', form: 'Change form', remove: 'Remove' }
const dialog = ref('')
const isAssign = computed(() => ['supervisor', 'hr'].includes(dialog.value))
const currentRater = computed(() => rater(dialog.value))
const error = ref('')
const busy = ref(false)
const f = reactive({})
const people = ref(null)
const templates = ref([])
const choices = computed(() => people.value.filter(p => p.id !== a.value.employee.id && p.id !== currentRater.value?.employee.id && (dialog.value !== 'hr' || p.isHr)))
const forms = computed(() => publishedForms(templates.value).filter(x => x.value !== a.value.versionId))

const start = async (key) => {
  error.value = ''
  if (key === 'release') return doRelease()
  if (key === 'clear') return clear()
  Object.assign(f, { employeeId: '', role: '', score: '', reason: '', versionId: '', keepAnswers: true })
  plan.value = null
  dialog.value = key
  try {
    if (isAssign.value && !people.value) people.value = await api(`/appraisals/admin/cycles/${props.cycle.id}/eligible`)
    if (key === 'form') templates.value = await api('/appraisals/admin/templates')
  } catch (e) {
    error.value = apiError(e, 'Unable to load the list.')
  }
}

// What moving to the chosen form would do, before doing it.
const plan = ref(null)
watch(() => [f.versionId, f.keepAnswers], async ([versionId, keepAnswers]) => {
  plan.value = null
  if (dialog.value !== 'form' || !versionId) return
  error.value = ''
  try {
    const r = await api(`${url.value}/version/preview`, { method: 'POST', body: { versionId, keepAnswers } })
    if (f.versionId === versionId && f.keepAnswers === keepAnswers) plan.value = r
  } catch (e) {
    error.value = apiError(e, 'Unable to check that form.')
  }
})

const CALLS = {
  supervisor: () => ['assign-rater', { role: 'supervisor', employeeId: f.employeeId }, 'Immediate head saved'],
  hr: () => ['assign-rater', { role: 'hr', employeeId: f.employeeId }, 'HR rater saved'],
  reopen: () => ['reopen', { role: f.role, reason: f.reason }, 'Rating reopened and saved'],
  override: () => ['override', { score: Number(f.score), reason: f.reason }, 'Score saved'],
  form: () => ['version', { versionId: f.versionId, keepAnswers: f.keepAnswers, reason: f.reason }, 'Form updated'],
  remove: () => ['remove', { reason: f.reason }, '']
}
const done = (message) => {
  events.value = null
  if (showHistory.value) loadHistory()
  emit('changed', message)
}
const send = async () => {
  const key = dialog.value
  const [path, body, message] = CALLS[key]()
  busy.value = true
  error.value = ''
  try {
    await api(`${url.value}/${path}`, { method: 'POST', body })
    dialog.value = ''
    if (key === 'remove') emit('removed')
    else done(message)
  } catch (e) {
    error.value = apiError(e, 'Unable to save.')
  } finally {
    busy.value = false
  }
}
const direct = async (fn) => {
  busy.value = true
  try {
    done(await fn())
  } catch (e) {
    emit('failed', apiError(e, 'Unable to save.'))
  } finally {
    busy.value = false
  }
}
const clear = async () => {
  if (!(await confirm({ title: 'Undo the adjustment?', message: `The score goes back to the calculated ${appraisalScore(a.value.computedDisplayScore)}.`, confirmText: 'Undo it' }))) return
  await direct(async () => { await api(`${url.value}/override/clear`, { method: 'POST' }); return 'Adjustment removed' })
}
const doRelease = async () => {
  if (!(await confirm({ title: 'Release this result?', message: `${a.value.employee.name} is notified and can see the score and everyone's comments.`, confirmText: 'Release' }))) return
  await direct(async () => {
    const r = await api(`/appraisals/admin/cycles/${props.cycle.id}/release`, { method: 'POST', body: { appraisalIds: [a.value.id] } })
    return r.released ? 'Result sent' : `Unable to release. ${r.skipped[0]?.reason || ''}`
  })
}

// ── History ─────────────────────────────────────────────────────────────────
const showHistory = ref(false)
const events = ref(null)
const historyError = ref('')
const loadHistory = async () => {
  historyError.value = ''
  try { events.value = await api(`${url.value}/events`) } catch (e) { historyError.value = apiError(e, 'Unable to load the history.') }
}
const toggleHistory = () => { showHistory.value = !showHistory.value; if (showHistory.value && !events.value) loadHistory() }
const describe = (e) => {
  const p = e.payload || {}
  const who = RATER_LABELS[p.role] || ''
  return ({
    generated: () => 'Added to the cycle',
    submitted: () => `${who || 'Rating'} submitted`,
    reopened: () => `${who} rating reopened`,
    overridden: () => `Score adjusted to ${appraisalScore(p.score)}${p.computed != null ? ` (calculated ${appraisalScore(p.computed)})` : ''}`,
    override_cleared: () => 'Score adjustment undone',
    rater_assigned: () => `${who} ${p.from ? 'changed' : 'assigned'}`,
    released: () => 'Result released',
    acknowledged: () => 'Result acknowledged',
    version_changed: () => `Form changed. ${p.carriedOver} answers kept, ${p.archived} archived`
  }[e.eventType] || (() => e.eventType.replace(/_/g, ' ')))()
}
</script>

<style scoped>
h2 { font-size: 1.05rem; }
.top { display: flex; justify-content: space-between; gap: 1rem; }
.top p { margin: .2rem 0 0; font-size: .86rem; }
.score { flex: none; display: flex; flex-direction: column; text-align: right; }
.score b { font-size: 1.5rem; font-weight: 800; line-height: 1.15; }
.score small { font-size: .74rem; }
.acts { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
.history { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border); font-size: .86rem; }
.history ol { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; max-height: 320px; overflow-y: auto; }
.history li { display: flex; flex-direction: column; overflow-wrap: anywhere; }
.history p { margin: 0; }
.input { width: 100%; }
.warn { margin: 0 0 1rem; font-size: .85rem; font-weight: 600; color: #a35a0b; }
.check { display: flex; align-items: flex-start; gap: .6rem; font-size: .87rem; margin-bottom: 1rem; cursor: pointer; }
.plan { margin-bottom: 1rem; padding: .7rem .9rem; border-radius: 12px; background: #f1f5f7; font-size: .85rem; }
.plan p { margin: 0; }
.plan p + p { margin-top: .35rem; }
</style>
