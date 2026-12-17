<template>
  <div>
    <div class="page-head">
      <div><h1>Memos</h1><p>Write, issue and look up employee memos.</p></div>
      <div class="head-actions">
        <NuxtLink to="/memos/setup" class="btn btn-ghost">Setup</NuxtLink>
        <NuxtLink to="/memos/new" class="btn btn-primary"><AppIcon name="plus" :size="16" /> New memo</NuxtLink>
      </div>
    </div>

    <div class="toolbar">
      <input v-model="q" class="input" type="search" aria-label="Search memos" placeholder="Search name, memo no. or subject">
      <FilterMenu v-model="filters" :fields="fields" />
      <button class="btn btn-ghost" :disabled="exporting || !total" :aria-busy="exporting" @click="exportCsv"><AppIcon name="download" :size="16" /> CSV</button>
    </div>

    <div class="card list">
      <p v-if="error" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>
      <p v-else-if="loading && !rows.length" class="state">Loading…</p>
      <p v-else-if="!rows.length" class="empty">{{ searching ? 'Nothing matches.' : 'No memos yet.' }}</p>
      <table v-else class="table stack" :class="{ busy: loading }">
        <thead><tr><th>Memo</th><th>Employee</th><th>Type</th><th>Violation</th><th>Date</th><th>Status</th></tr></thead>
        <tbody>
          <tr v-for="m in rows" :key="m.id">
            <td data-label="Memo"><NuxtLink :to="`/memos/${m.id}`" class="name">{{ m.memoNo || 'Draft' }}</NuxtLink><small class="m">{{ m.subject || 'No subject' }}</small></td>
            <td data-label="Employee"><div>{{ m.employee.name }}<small class="m">{{ m.employee.department }}</small></div></td>
            <td data-label="Type">{{ m.type?.name || '—' }}</td>
            <td data-label="Violation"><div>{{ m.violation?.name || '—' }}<small class="m">{{ offenseLabel(m.offenseNo) }}</small></div></td>
            <td data-label="Date">{{ memoDay(m.memoDate) || '—' }}</td>
            <td data-label="Status"><span class="badge" :class="`badge-${MEMO_STATUS[m.status].tone}`">{{ MEMO_STATUS[m.status].label }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <Pager v-if="total" v-model:page="page" :pages="Math.ceil(total / SIZE)" :total="total" :size="SIZE" />
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
// GET /memos. Filtering and paging happen on the server.
const SIZE = 20
const api = useApi()
const q = ref('')
const filters = ref({})
const page = ref(1)
const rows = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')

const query = computed(() => {
  const { dateFrom, dateTo, ...rest } = filters.value
  const all = { ...rest, from: dateFrom, to: dateTo, q: q.value.trim() }
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v))
})
const searching = computed(() => Object.keys(query.value).length > 0)

// Only the latest request may fill the list.
let turn = 0
const load = async () => {
  const mine = ++turn
  loading.value = true
  error.value = ''
  try {
    const r = await api('/memos', { query: { ...query.value, page: page.value, size: SIZE } })
    if (mine !== turn) return
    rows.value = r.memos
    total.value = r.total
  } catch (e) {
    if (mine !== turn) return
    rows.value = []
    total.value = 0
    error.value = apiError(e, 'Unable to load the memos.')
  } finally {
    if (mine === turn) loading.value = false
  }
}
let timer
const reload = () => { if (page.value === 1) load(); else page.value = 1 }
watch(page, load)
watch(q, () => { clearTimeout(timer); timer = setTimeout(reload, 300) })
watch(filters, reload)
onBeforeUnmount(() => clearTimeout(timer))

const types = ref([])
const violations = ref([])
const departments = ref([])
onMounted(async () => {
  load()
  try {
    const [t, v, p] = await Promise.all([api('/memos/types'), api('/memos/violations'), api('/memos/employees')])
    types.value = t
    violations.value = v
    departments.value = uniq(p, x => x.department)
  } catch { /* the list works without these filters */ }
})
const named = (list) => list.map(x => ({ value: x.id, label: x.name }))
const fields = computed(() => [
  { key: 'status', label: 'Status', options: Object.entries(MEMO_STATUS).map(([value, s]) => ({ value, label: s.label })) },
  { key: 'typeId', label: 'Memo type', options: named(types.value) },
  { key: 'violationId', label: 'Violation', options: named(violations.value) },
  { key: 'department', label: 'Department', options: departments.value },
  { key: 'date', label: 'Memo date', type: 'date-range' }
])

const toast = ref('')
const exporting = ref(false)
const exportCsv = async () => {
  exporting.value = true
  toast.value = ''
  try {
    const { memos } = await api('/memos/export', { query: query.value })
    downloadCsv(`memos-${manilaDay()}.csv`, [
      ['Memo no.', m => m.memoNo], ['Status', m => MEMO_STATUS[m.status].label], ['Memo date', m => m.memoDate], ['Employee ID', m => m.employee.id],
      ['Employee', m => m.employee.name], ['Department', m => m.employee.department], ['Position', m => m.employee.position], ['Type', m => m.type?.name],
      ['Violation', m => m.violation?.name], ['Category', m => m.violation?.category], ['Offense level', m => m.offenseNo], ['Incident date', m => m.incidentDate], ['Subject', m => m.subject]
    ], memos)
  } catch (e) {
    toast.value = apiError(e, 'Unable to export the memos.')
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
.list { padding: .5rem .75rem; }
.table td { white-space: normal; vertical-align: top; overflow-wrap: anywhere; }
.table td small { display: block; font-size: .76rem; }
.table .badge { white-space: nowrap; }
.table.busy { opacity: .55; }
.name { font-weight: 700; white-space: nowrap; }
</style>
