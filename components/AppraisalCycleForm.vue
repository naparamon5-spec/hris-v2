<template>
  <!-- Create a cycle, or change one. Emits the saved cycle. -->
  <AppDialog :title="cycle ? 'Edit cycle' : 'New cycle'" confirm-text="Save" wide :busy="busy" :error="error" @close="$emit('close')" @submit="save">
    <div class="field"><label for="cy-name">Name</label><input id="cy-name" v-model="f.name" class="input" maxlength="255" required placeholder="Annual Appraisal 2026"></div>
    <div class="field">
      <label for="cy-form">Main form</label>
      <AppSelect id="cy-form" v-model="f.versionId" :options="forms" full required :disabled="!!cycle && cycle.status !== 'draft'" />
      <small class="m">You can pick a different form for some people when you add them.</small>
    </div>
    <div class="two">
      <div class="field"><label for="cy-ps">Period from</label><input id="cy-ps" v-model="f.periodStart" class="input" type="date" required></div>
      <div class="field"><label for="cy-pe">Period to</label><input id="cy-pe" v-model="f.periodEnd" class="input" type="date" :min="f.periodStart || undefined" required></div>
    </div>

    <h3>Rating dates</h3>
    <p class="m note">Leave a date empty for no limit. Nobody can save or submit outside their dates.</p>
    <div class="two">
      <div v-for="d in DATES" :key="d.key" class="field"><label :for="`cy-${d.key}`">{{ d.label }}</label><input :id="`cy-${d.key}`" v-model="f[d.key]" class="input" type="datetime-local"></div>
    </div>

    <h3>Scoring</h3>
    <div class="three">
      <div v-for="w in WEIGHTS" :key="w.key" class="field"><label :for="`cy-${w.key}`">{{ w.label }} %</label><input :id="`cy-${w.key}`" v-model.number="f[w.key]" class="input" type="number" min="0" max="100" step="any" required></div>
    </div>
    <p class="note" :class="total === 100 ? 'm' : 'warn'">These add up to {{ total }}%{{ total === 100 ? '.' : '. They must add up to 100%.' }} HR-only sections, like attendance, count fully either way.</p>

    <h3>Rules</h3>
    <label class="check"><input v-model="f.hrReviewRequired" type="checkbox"> HR has to rate before results can be released</label>
    <label class="check"><input v-model="f.requireSelfBeforeSupervisor" type="checkbox"> The employee submits before the immediate head can</label>
    <label class="check"><input v-model="f.blindRating" type="checkbox"> The immediate head can't see the employee's answers until they submit</label>
  </AppDialog>
</template>

<script setup>
const props = defineProps({ cycle: { type: Object, default: null }, templates: { type: Array, required: true } })
const emit = defineEmits(['close', 'saved'])
const api = useApi()

const DATES = [
  { key: 'selfOpensAt', label: 'Employee rating opens' },
  { key: 'selfClosesAt', label: 'Employee rating closes' },
  { key: 'supervisorOpensAt', label: 'Immediate head rating opens' },
  { key: 'supervisorClosesAt', label: 'Immediate head rating closes' },
  { key: 'hrClosesAt', label: 'HR rating closes' }
]
const WEIGHTS = [
  { key: 'weightSelf', from: 'self', label: 'Employee' },
  { key: 'weightSupervisor', from: 'supervisor', label: 'Immediate head' },
  { key: 'weightHr', from: 'hr', label: 'HR' }
]
const c = props.cycle
const f = reactive({
  name: c?.name || '', versionId: c?.versionId || '', periodStart: c?.periodStart || '', periodEnd: c?.periodEnd || '',
  ...Object.fromEntries(DATES.map(d => [d.key, toManilaInput(c?.[d.key])])),
  weightSelf: c ? c.weights.self : 40, weightSupervisor: c ? c.weights.supervisor : 60, weightHr: c ? c.weights.hr : 0,
  hrReviewRequired: c ? c.hrReviewRequired : false,
  requireSelfBeforeSupervisor: c ? c.requireSelfBeforeSupervisor : true,
  blindRating: c ? c.blindRating : true
})
const forms = computed(() => publishedForms(props.templates))
const total = computed(() => Math.round(WEIGHTS.reduce((n, w) => n + (Number(f[w.key]) || 0), 0) * 100) / 100)

// PARS Part III is HR's alone: choosing such a form ticks the HR rule.
watch(() => f.versionId, async (id) => {
  if (!id) return
  try {
    const v = await api(`/appraisals/admin/versions/${id}`)
    if (f.versionId === id) f.hrReviewRequired = v.sections.some(s => s.isScored && s.items.some(q => String(q.ratedBy) === 'hr'))
  } catch { /* HR can still tick it */ }
})

const busy = ref(false)
const error = ref('')
const save = async () => {
  if (total.value !== 100) { error.value = 'The scoring percentages must add up to 100%.'; return }
  busy.value = true
  error.value = ''
  try {
    const body = { ...f, ...Object.fromEntries(DATES.map(d => [d.key, f[d.key] || null])) }
    emit('saved', await api(`/appraisals/admin/cycles${c ? `/${c.id}` : ''}`, { method: c ? 'PUT' : 'POST', body }))
  } catch (e) {
    error.value = apiError(e, 'Unable to save the cycle.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
h3 { font-size: .95rem; margin: 1.1rem 0 .5rem; }
.note { margin: 0 0 .8rem; font-size: .8rem; }
.note.warn { color: var(--ardent-alert); font-weight: 600; }
.two, .three { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 .9rem; }
.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.input { width: 100%; }
.check { display: flex; align-items: flex-start; gap: .6rem; font-size: .87rem; margin: .55rem 0; cursor: pointer; }
.check input { margin-top: .2rem; }
@media (max-width: 560px) { .two { grid-template-columns: minmax(0, 1fr); } }
</style>
