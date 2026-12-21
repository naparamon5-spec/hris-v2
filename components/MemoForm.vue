<template>
  <!-- Write a memo, or change a draft. It only saves a draft: issuing happens on the memo's
       own page, after HR has read it as the employee will. -->
  <p v-if="loading" class="state">Loading…</p>
  <p v-else-if="loadError" class="state bad">{{ loadError }} <a href="#" @click.prevent="load">Try again</a></p>
  <form v-else class="cols" @submit.prevent="save">
    <div class="card main">
      <div v-if="person" class="who">
        <div><small class="m">Employee</small><b>{{ person.name }}</b><span class="m">{{ [person.position, person.department].filter(Boolean).join(' · ') }}</span></div>
        <button type="button" class="btn btn-ghost btn-sm" @click="pick('')">Change</button>
      </div>
      <PersonPicker v-else :model-value="f.employeeId" label="Employee" :people="people" wide @update:model-value="pick" />

      <template v-if="person">
        <div class="two">
          <div class="field">
            <label for="mf-type">Memo type</label>
            <AppSelect id="mf-type" v-model="f.typeId" :options="typeOptions" full />
            <small v-if="type?.description" class="m">{{ type.description }}</small>
          </div>
          <div v-if="followable.length" class="field">
            <label for="mf-follows">Follows an earlier memo</label>
            <AppSelect id="mf-follows" v-model="f.relatedMemoId" :options="[{ value: '', label: 'No' }, ...followable]" full />
            <small v-if="type?.needsPriorNotice && !f.relatedMemoId" class="warn">A {{ type.name }} should follow a Notice to Explain.</small>
          </div>
          <div v-if="type?.needsViolation" class="field"><label for="mf-vio">Violation</label><AppSelect id="mf-vio" v-model="f.violationId" :options="violationOptions" full /></div>
          <div v-if="type?.countsAsOffense" class="field">
            <label for="mf-off">Offense level</label>
            <div class="inline">
              <input id="mf-off" v-model="f.offenseNo" class="input tiny" type="number" min="1" max="99" step="1">
              <span v-if="offenses" class="m">
                {{ offenses.total ? `${offenses.total} earlier for this violation, ${offenses.last12Months} in the last 12 months.` : 'None earlier for this violation in HRIS.' }}
                <button v-for="n in suggestions" :key="n" type="button" class="link" @click="f.offenseNo = n">Use {{ offenseLabel(n) }}</button>
              </span>
            </div>
            <small v-if="offenses && history.oldMemos.length" class="m">Memos from the old website aren't counted. Check the list beside this form.</small>
          </div>
        </div>
        <div class="dates">
          <div class="field"><label for="mf-date">Memo date</label><input id="mf-date" v-model="f.memoDate" class="input" type="date" :max="today"></div>
          <div v-if="type?.kind !== 'recognition'" class="field"><label for="mf-inc">Incident date</label><input id="mf-inc" v-model="f.incidentDate" class="input" type="date" :max="f.memoDate || today"></div>
          <div v-if="type?.hasReplyDeadline" class="field">
            <label for="mf-due">Explanation due</label><input id="mf-due" v-model="f.replyDue" class="input" type="date" :min="f.memoDate || undefined">
            <small v-if="shortNotice" class="warn">That is fewer than {{ minReplyDays }} calendar days.</small>
          </div>
          <template v-if="type?.hasSuspensionDates">
            <div class="field"><label for="mf-sf">First day of suspension</label><input id="mf-sf" v-model="f.suspensionFrom" class="input" type="date"></div>
            <div class="field"><label for="mf-st">Last day of suspension</label><input id="mf-st" v-model="f.suspensionTo" class="input" type="date" :min="f.suspensionFrom || undefined" title="The suspension can't end before it starts."></div>
          </template>
        </div>
        <div class="field"><label for="mf-sub">Subject</label><input id="mf-sub" v-model="f.subject" class="input" maxlength="255"></div>
        <div class="field"><label for="mf-body">Memo</label><textarea id="mf-body" v-model="f.body" class="input" rows="12" maxlength="20000" /></div>
        <div class="field"><label for="mf-rem">HR remarks (internal, never printed)</label><textarea id="mf-rem" v-model="f.remarks" class="input" rows="2" maxlength="20000" /></div>

        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <div class="foot">
          <span class="m">You can review it before issuing.</span>
          <button class="btn btn-primary" :disabled="busy" :aria-busy="busy">Save draft</button>
        </div>
      </template>
    </div>

    <aside v-if="person" class="card side">
      <h2>Earlier memos</h2>
      <p v-if="historyError" class="err">{{ historyError }}</p>
      <p v-else-if="!history" class="m">Loading…</p>
      <MemoHistory v-else :memos="history.memos.filter(m => m.id !== id)" :old-memos="history.oldMemos" />
    </aside>
  </form>
</template>

<script setup>
const props = defineProps({
  // The draft to change; empty for a new memo.
  id: { type: String, default: '' },
  // A new memo that follows this one.
  follows: { type: String, default: '' }
})
const api = useApi()
const { confirm } = useConfirm()
const { minReplyDays } = useMemos()
const today = manilaDay()

const FIELDS = ['typeId', 'violationId', 'offenseNo', 'memoDate', 'incidentDate', 'subject', 'body', 'remarks', 'replyDue', 'suspensionFrom', 'suspensionTo', 'relatedMemoId']
const f = reactive({ employeeId: '', ...Object.fromEntries(FIELDS.map(k => [k, ''])), memoDate: today })
const people = ref([])
const types = ref([])
const violations = ref([])
const draft = ref(null)
const loading = ref(true)
const loadError = ref('')
const clean = ref('')
const load = async () => {
  loadError.value = ''
  loading.value = true
  try {
    const source = props.id || props.follows
    const [p, t, v, m] = await Promise.all([api('/memos/employees'), api('/memos/types'), api('/memos/violations'), source ? api(`/memos/${source}`) : null])
    people.value = p
    types.value = t
    violations.value = v
    if (props.id) {
      if (m.status !== 'draft') return navigateTo(`/memos/${m.id}`, { replace: true })
      draft.value = m
      f.employeeId = m.employee.id
      for (const k of FIELDS) f[k] = m[k] ?? ''
      f.typeId = m.type?.id || ''
      f.violationId = m.violation?.id || ''
    } else if (m) {
      f.employeeId = m.employee.id
      f.relatedMemoId = m.id
      f.violationId = m.violation?.id || ''
      f.incidentDate = m.incidentDate || ''
    }
    clean.value = JSON.stringify(f)
  } catch (e) {
    loadError.value = apiError(e, 'Unable to open this memo.')
  } finally {
    loading.value = false
  }
}
onMounted(load)

// A draft may be about someone who has left since; they aren't in the picker any more.
const person = computed(() => people.value.find(p => p.id === f.employeeId) || (draft.value?.employee.id === f.employeeId ? draft.value.employee : null))
const pick = (id) => { f.employeeId = id; f.relatedMemoId = ''; f.offenseNo = '' }
const type = computed(() => types.value.find(t => t.id === f.typeId))
const usable = (list, chosen) => list.filter(x => x.isActive || x.id === chosen)
const typeOptions = computed(() => usable(types.value, f.typeId).map(t => ({ value: t.id, label: t.name })))
const violationOptions = computed(() => usable(violations.value, f.violationId).map(v => ({ value: v.id, label: `${v.category}: ${v.name}` })))
const shortNotice = computed(() => f.replyDue && f.memoDate && f.replyDue < addDays(f.memoDate, minReplyDays.value))
// A Notice to Explain starts with the shortest allowed deadline.
watch(type, (t) => { if (t?.hasReplyDeadline && !f.replyDue && f.memoDate) f.replyDue = addDays(f.memoDate, minReplyDays.value || 1) })

// ── Earlier memos and the suggested offense level ───────────────────────────
const history = ref(null)
const historyError = ref('')
let turn = 0
watch(() => [f.employeeId, f.violationId, f.memoDate, f.relatedMemoId], async ([employeeId], before) => {
  if (employeeId !== before?.[0]) history.value = null
  if (!employeeId) return
  const mine = ++turn
  historyError.value = ''
  try {
    const query = Object.fromEntries(Object.entries({ violationId: f.violationId, asOf: f.memoDate, relatedMemoId: f.relatedMemoId, excludeId: props.id }).filter(([, v]) => v))
    const r = await api(`/memos/employees/${employeeId}/history`, { query })
    if (mine === turn) history.value = r
  } catch (e) {
    if (mine === turn) historyError.value = apiError(e, 'Unable to load their earlier memos.')
  }
})
const offenses = computed(() => (f.violationId ? history.value?.offenses : null))
const suggestions = computed(() => [...new Set([offenses.value.suggested.allTime, offenses.value.suggested.last12Months])])
const followable = computed(() => (history.value?.memos || []).filter(m => m.id !== props.id && (m.status === 'issued' || m.id === f.relatedMemoId))
  .map(m => ({ value: m.id, label: `${m.memoNo}, ${m.type?.name}, ${memoDay(m.memoDate)}` })))

// ── Saving ──────────────────────────────────────────────────────────────────
const busy = ref(false)
const error = ref('')
const save = async () => {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const body = { ...f, ...(draft.value ? { updatedAt: draft.value.updatedAt } : {}) }
    const m = await api(`/memos${props.id ? `/${props.id}` : ''}`, { method: props.id ? 'PUT' : 'POST', body })
    clean.value = JSON.stringify(f)
    await navigateTo(`/memos/${m.id}`)
  } catch (e) {
    error.value = apiError(e, 'Unable to save the memo.')
  } finally {
    busy.value = false
  }
}

const dirty = computed(() => !loading.value && !loadError.value && JSON.stringify(f) !== clean.value)
const warn = (e) => { if (dirty.value) e.preventDefault() }
onMounted(() => window.addEventListener('beforeunload', warn))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warn))
onBeforeRouteLeave(() => !dirty.value || confirm({ title: 'Leave without saving?', message: 'What you changed in this memo will be lost.', confirmText: 'Leave', cancelText: 'Stay', tone: 'danger', icon: 'doc' }))
</script>

<style scoped>
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 1rem; align-items: start; }
.main:only-child { grid-column: 1 / -1; }
.side { position: sticky; top: 90px; max-height: calc(100vh - 110px); overflow-y: auto; }
h2 { font-size: 1rem; margin-bottom: .8rem; }
.who { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--border); }
.who > div { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.who small { font-size: .75rem; }
.who span { font-size: .84rem; }
.who .btn { flex: none; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1.25rem; align-items: start; }
.dates { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 0 1.25rem; align-items: start; }
.two > *, .dates > * { min-width: 0; }
.input { width: 100%; }
.input.tiny { width: 90px; flex: none; }
.inline { display: flex; align-items: center; gap: .9rem; font-size: .83rem; }
.link { border: 0; background: none; padding: 0; margin-right: .7rem; font: inherit; font-weight: 600; color: var(--ardent-red); cursor: pointer; }
.link:hover { text-decoration: underline; }
.warn { color: #a35a0b; font-weight: 600; }
.foot { display: flex; justify-content: space-between; align-items: center; gap: 1rem; font-size: .83rem; }
@media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } .side { position: static; max-height: none; } }
@media (max-width: 560px) { .two { grid-template-columns: minmax(0, 1fr); } .inline { align-items: flex-start; } .foot { flex-direction: column; align-items: stretch; } }
</style>
