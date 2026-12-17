<template>
  <div>
    <NuxtLink to="/appraisal-admin" class="back">‹ Back</NuxtLink>
    <p v-if="loading" class="state">Loading…</p>
    <p v-else-if="!cycle" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>

    <div v-else class="body">
      <div class="page-head">
        <div>
          <h1>{{ cycle.name }} <span class="badge" :class="`badge-${CYCLE_STATUS[cycle.status].tone}`">{{ CYCLE_STATUS[cycle.status].label }}</span></h1>
          <p>{{ subtitle }}</p>
        </div>
        <div class="head-actions">
          <button v-if="!['closed', 'cancelled'].includes(cycle.status)" class="btn btn-ghost" @click="dialog = 'edit'">Edit</button>
          <button v-for="a in statusActions" :key="a.action" class="btn" :class="a.primary ? 'btn-primary' : 'btn-ghost'" :disabled="busy" @click="setStatus(a)">{{ a.label }}</button>
        </div>
      </div>

      <div class="chips" role="group" aria-label="Show">
        <button v-for="g in groups" :key="g.key" class="chip" :class="{ on: group === g.key }" :aria-pressed="group === g.key" @click="group = g.key">{{ g.label }} ({{ g.count }})</button>
      </div>

      <div class="toolbar">
        <input v-model="q" class="input" type="search" aria-label="Search people" placeholder="Search name, department or head">
        <button v-if="['draft', 'active'].includes(cycle.status)" class="btn btn-ghost" @click="dialog = 'add'"><AppIcon name="plus" :size="16" /> Add people</button>
      </div>

      <div class="card list">
        <table v-if="rows.length" class="table stack">
          <thead>
            <tr>
              <th class="ck"><input type="checkbox" aria-label="Select everyone shown" :checked="allPicked" :indeterminate="!allPicked && picked.size > 0" @change="toggleAll"></th>
              <th>Employee</th><th>Immediate head</th><th>HR rater</th><th>Status</th><th>Score</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in pageRows" :key="a.id">
              <td class="ck"><input type="checkbox" :aria-label="`Select ${a.employee.name}`" :checked="picked.has(a.id)" :disabled="!a.canManage" @change="toggle(a.id)"></td>
              <td data-label="Employee">
                <NuxtLink :to="{ path: `/appraisals/${a.id}`, query: { from: 'hr' } }" class="name">{{ a.employee.name }}</NuxtLink>
                <small class="m">{{ [a.employee.position, a.employee.department].filter(Boolean).join(' · ') }}</small>
                <small v-if="a.form.versionId !== cycle.versionId" class="m">{{ a.form.name }}</small>
              </td>
              <td data-label="Immediate head"><RaterCell :rater="raterOf(a, 'supervisor')" missing="Not assigned" /></td>
              <td data-label="HR rater"><RaterCell :rater="raterOf(a, 'hr')" :missing="a.missingHr ? 'Not assigned' : ''" /></td>
              <td data-label="Status"><span class="badge" :class="`badge-${APPRAISAL_STATUS[a.status].tone}`">{{ APPRAISAL_STATUS[a.status].label }}</span></td>
              <td data-label="Score">
                <div v-if="a.displayScore !== null"><b>{{ appraisalScore(a.displayScore) }}</b><small class="m">{{ a.grade }}{{ a.isOverridden ? ' (adjusted)' : '' }}</small></div>
                <span v-else class="m">—</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty">{{ people.length ? 'Nobody matches.' : 'Nobody in this cycle yet. Add the people to appraise, then activate the cycle.' }}</p>
      </div>
      <Pager v-model:page="page" :pages="pages" :total="total" :size="size" class="bar-space" />

      <Transition name="bar">
        <div v-if="picked.size" class="action-bar">
          <span class="ab-count"><b>{{ picked.size }}</b> <span>selected</span></span>
          <div class="ab-btns">
            <button class="btn btn-sm ab-ghost" @click="picked.clear()">Clear</button>
            <button class="btn btn-sm ab-dis" @click="openAssign">Assign HR rater</button>
            <button class="btn btn-sm btn-primary" :disabled="busy" :aria-busy="busy" @click="doRelease">Release results</button>
          </div>
        </div>
      </Transition>
    </div>

    <AppraisalCycleForm v-if="dialog === 'edit'" :cycle="cycle" :templates="templates" @close="dialog = ''" @saved="onSaved" />
    <AppraisalAddPeople v-if="dialog === 'add'" :cycle="cycle" :templates="templates" @close="dialog = ''" @added="load" />
    <AppDialog v-if="dialog === 'assign'" title="Assign HR rater" :confirm-text="`Assign for ${picked.size}`" :busy="busy" :disabled="!hrId" :error="dialogError" @close="dialog = ''" @submit="doAssign">
      <p v-if="!staff" class="state">Loading…</p>
      <template v-else>
        <PersonPicker v-model="hrId" label="Who in HR rates them" :people="staff" empty="Nobody is in an HR department" />
        <label class="check"><input v-model="replace" type="checkbox"> Also replace HR raters who are already assigned. Answers they started are archived.</label>
      </template>
    </AppDialog>
    <AppDialog v-if="report" :title="report.title" @close="report = null">
      <p class="m">{{ report.text }}</p>
      <ul class="why"><li v-for="t in report.list" :key="t">{{ t }}</li></ul>
    </AppDialog>
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
// One cycle: who is in it, how far they are, and the bulk actions. Clicking a person opens
// their appraisal, which has the HR actions for that person.
const base = `/appraisals/admin/cycles/${useRoute().params.cycleId}`
const api = useApi()
const { confirm } = useConfirm()
const cycle = ref(null)
const people = ref([])
const templates = ref([])
const loading = ref(true)
const error = ref('')
const load = async () => {
  error.value = ''
  try {
    const [p, t] = await Promise.all([api(`${base}/progress`), api('/appraisals/admin/templates')])
    cycle.value = p.cycle
    people.value = p.appraisals
    templates.value = t
    const ids = new Set(people.value.map(a => a.id))
    for (const id of [...picked]) if (!ids.has(id)) picked.delete(id)
  } catch (e) {
    error.value = apiError(e, 'Unable to load this cycle.')
    if (cycle.value) flash(error.value)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const toast = ref('')
const flash = (m) => { toast.value = ''; nextTick(() => { toast.value = m }) }
const dialog = ref('')
const dialogError = ref('')
const report = ref(null)
const busy = ref(false)

// A rater's name with how far they are.
const RaterCell = (p) => (p.rater
  ? h('div', [p.rater.employee.name, h('small', { class: 'm' }, RATER_STATUS[p.rater.status].label)])
  : h('span', { class: p.missing ? 'missing' : 'm' }, p.missing || '—'))
RaterCell.props = ['rater', 'missing']
const raterOf = (a, role) => a.raters.find(r => r.role === role)

const subtitle = computed(() => {
  const c = cycle.value
  const form = templates.value.find(t => t.versions.some(v => v.id === c.versionId))?.name
  return [appraisalPeriod(c), form, `Employee ${c.weights.self}%, head ${c.weights.supervisor}%${c.weights.hr ? `, HR ${c.weights.hr}%` : ''}`].filter(Boolean).join(' · ')
})

const released = (a) => !!a.releasedAt
const GROUPS = [
  { key: 'all', label: 'Everyone', test: () => true },
  { key: 'missing', label: 'Missing a rater', test: a => !released(a) && (a.missingSupervisor || a.missingHr) },
  { key: 'self', label: 'Waiting for employee', test: a => ['draft', 'self_in_progress'].includes(a.status) },
  { key: 'head', label: 'Waiting for head', test: a => ['self_submitted', 'supervisor_in_progress'].includes(a.status) },
  { key: 'hr', label: 'Waiting for HR', test: a => ['supervisor_submitted', 'hr_review', 'calibration'].includes(a.status) && !!a.releaseProblem },
  { key: 'ready', label: 'Ready to release', test: a => !a.releaseProblem },
  { key: 'done', label: 'Released', test: released }
]
const group = ref('all')
const groups = computed(() => GROUPS.map(g => ({ ...g, count: people.value.filter(g.test).length })).filter(g => g.key === 'all' || g.key === group.value || g.count))
const q = ref('')
const rows = computed(() => {
  const test = GROUPS.find(g => g.key === group.value).test
  const s = q.value.trim().toLowerCase()
  return people.value.filter(a => test(a) && `${a.employee.name} ${a.employee.department} ${raterOf(a, 'supervisor')?.employee.name || ''}`.toLowerCase().includes(s))
})
const { page, size, total, pages, pageRows } = usePagination(rows, 20)

const picked = reactive(new Set())
const toggle = (id) => (picked.has(id) ? picked.delete(id) : picked.add(id))
const selectable = computed(() => rows.value.filter(a => a.canManage))
const allPicked = computed(() => !!selectable.value.length && selectable.value.every(a => picked.has(a.id)))
// Never act on someone who is no longer on screen.
watch([group, q], () => picked.clear())
const toggleAll = () => { const on = !allPicked.value; selectable.value.forEach(a => (on ? picked.add(a.id) : picked.delete(a.id))) }

const statusActions = computed(() => ({
  draft: [{ action: 'activate', label: 'Activate', primary: true }],
  active: [{ action: 'lock', label: 'Lock' }, { action: 'close', label: 'Close' }],
  locked: [{ action: 'activate', label: 'Unlock', primary: true }, { action: 'close', label: 'Close' }],
  closed: [{ action: 'activate', label: 'Open again' }]
}[cycle.value.status] || []))
const setStatus = async (a) => {
  const n = people.value.length
  const say = {
    activate: cycle.value.status === 'draft'
      ? { title: 'Activate this cycle?', message: n ? `${n} ${n === 1 ? 'person and their head are' : 'people and their heads are'} notified and can start rating.` : 'Nobody is in it yet. People you add later are notified right away.' }
      : { title: `${a.label} this cycle?`, message: 'People can rate again, within the rating dates.' },
    lock: { title: 'Lock this cycle?', message: 'Nobody can save or submit ratings until you unlock it. You can still release results.' },
    close: { title: 'Close this cycle?', message: 'Nobody can save or submit ratings any more. You can open it again later.' }
  }[a.action]
  if (!(await confirm({ ...say, confirmText: a.label }))) return
  busy.value = true
  try {
    cycle.value = await api(`${base}/${a.action}`, { method: 'POST' })
    flash('Cycle updated')
    await load()
  } catch (e) {
    flash(apiError(e, 'Unable to change the cycle.'))
  } finally {
    busy.value = false
  }
}
const onSaved = async (c) => {
  dialog.value = ''
  flash(c.recalculated ? `Cycle saved and ${c.recalculated} scores recalculated` : 'Cycle saved')
  await load()
}

const staff = ref(null)
const hrId = ref('')
const replace = ref(false)
const openAssign = async () => {
  dialog.value = 'assign'
  dialogError.value = ''
  hrId.value = ''
  replace.value = false
  if (staff.value) return
  try {
    staff.value = (await api(`${base}/eligible`)).filter(p => p.isHr)
  } catch (e) {
    dialogError.value = apiError(e, 'Unable to load the HR staff.')
  }
}
const doAssign = async () => {
  busy.value = true
  dialogError.value = ''
  try {
    const r = await api(`${base}/assign-rater`, { method: 'POST', body: { role: 'hr', employeeId: hrId.value, appraisalIds: [...picked], replace: replace.value } })
    dialog.value = ''
    picked.clear()
    if (r.skipped.length) report.value = { title: `${r.assigned} assigned, ${r.skipped.length} skipped`, text: 'These were left as they are:', list: namesWithReasons(r.skipped, 20) }
    else flash('HR rater saved')
    await load()
  } catch (e) {
    dialogError.value = apiError(e, 'Unable to assign the HR rater.')
  } finally {
    busy.value = false
  }
}

const doRelease = async () => {
  const chosen = people.value.filter(a => picked.has(a.id))
  const ready = chosen.filter(a => !a.releaseProblem)
  const blocked = chosen.filter(a => a.releaseProblem).map(a => ({ name: a.employee.name, reason: a.releaseProblem }))
  if (!ready.length) { report.value = { title: 'Nobody here is ready yet', text: 'Why they can’t be released:', list: namesWithReasons(blocked, 20) }; return }
  const ok = await confirm({
    title: `Release ${ready.length} ${ready.length === 1 ? 'result' : 'results'}?`,
    message: `${ready.length === 1 ? `${ready[0].employee.name} is` : 'They are'} notified and can see the score and everyone's comments.${blocked.length ? ` ${blocked.length} of the people you selected are not ready and will be left out.` : ''}`,
    confirmText: 'Release'
  })
  if (!ok) return
  busy.value = true
  try {
    const r = await api(`${base}/release`, { method: 'POST', body: { appraisalIds: ready.map(a => a.id) } })
    picked.clear()
    if (r.skipped.length) report.value = { title: `${r.released} released, ${r.skipped.length} skipped`, text: 'Not released:', list: namesWithReasons(r.skipped, 20) }
    else flash(`${r.released} ${r.released === 1 ? 'result' : 'results'} sent`)
    await load()
  } catch (e) {
    flash(apiError(e, 'Unable to release the results.'))
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
h1 .badge { vertical-align: middle; letter-spacing: 0; }
.chips { margin-bottom: 1rem; }
.chip { white-space: nowrap; }
.list { padding: .5rem .75rem; }
.table td { white-space: normal; vertical-align: top; overflow-wrap: anywhere; }
.table td :deep(small) { display: block; font-size: .76rem; }
.table .badge { white-space: nowrap; }
.ck { width: 2.4rem; }
.name { font-weight: 700; }
:deep(.missing) { color: #a35a0b; font-weight: 600; }
.check { display: flex; align-items: flex-start; gap: .6rem; font-size: .85rem; cursor: pointer; }
.check input { margin-top: .2rem; }
.why { margin: .5rem 0 0; padding-left: 1.2rem; font-size: .88rem; overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .table.stack tr { position: relative; padding-left: 2.2rem; }
  .table.stack td.ck { position: absolute; left: 0; top: .85rem; width: auto; padding: .2rem .3rem; }
  .table.stack td[data-label="Employee"] { display: block; text-align: left; }
  .table.stack td[data-label="Employee"]::before { display: none; }
}
</style>
