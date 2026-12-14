<template>
  <div>
    <div class="page-head"><div><h1>Directory</h1><p>Office local numbers · {{ filtered.length }} record{{ filtered.length === 1 ? '' : 's' }}</p></div></div>
    <div class="toolbar">
      <input v-model="q" class="input" type="search" aria-label="Search by employee name" placeholder="Search by employee name…">
    </div>

    <div ref="tableCard" class="card table-wrap no-x" style="padding:.5rem">
      <table class="table stack">
        <colgroup><col style="width: 9%"><col style="width: 33%"><col style="width: 30%"><col style="width: 16%"><col style="width: 12%"></colgroup>
        <thead><tr><th>ID</th><th>Employee</th><th>Position</th><th>Location</th><th>Local #</th></tr></thead>
        <tbody>
          <tr v-for="e in pageRows" :key="e.id">
            <td data-label="ID"><b>{{ e.id }}</b></td>
            <td data-label="Employee" :title="e.name">{{ e.name }}</td>
            <td data-label="Position" :title="e.position">{{ e.position || '—' }}</td>
            <td data-label="Location">{{ e.location || '—' }}</td>
            <td data-label="Local #"><b v-if="e.local">{{ e.local }}</b><template v-else>—</template></td>
          </tr>
        </tbody>
      </table>
      <p v-if="pending" class="empty">Loading…</p>
      <p v-else-if="error" class="empty">{{ apiError(error, 'Unable to load the directory.') }} <a href="#" @click.prevent="refresh()">Try again</a></p>
      <p v-else-if="!filtered.length" class="empty">No matches</p>
    </div>
    <Pager v-model:page="page" :pages="pages" :total="total" :size="size" />
  </div>
</template>

<script setup>
import { apiError } from '~/composables/useApi'
// Directory (Apps → Directory), like the old HRIS: the office phone directory —
// ID, Employee, Position, Location, Local #. GET /auth/directory/locals reads the old
// HRIS "directory" database (BACKEND.md G13). Colleagues as cards are My Community.
const api = useApi()
const { data: rows, pending, error, refresh } = await useAsyncData('phone-directory',
  () => api('/auth/directory/locals').then(r => r.data || []), { default: () => [], server: false })

const route = useRoute()
const q = ref(String(route.query.q || ''))
watch(() => route.query.q, v => { if (v) q.value = String(v) })
const filtered = computed(() => rows.value.filter(e =>
  `${e.name} ${e.alias} ${e.position} ${e.location} ${e.local}`.toLowerCase().includes(q.value.toLowerCase())))
const { page, size, total, pages, pageRows } = usePagination(filtered, 10)

// As many rows as fit above the pager (desktop); phones scroll.
const tableCard = ref(null)
const fitRows = () => {
  const el = tableCard.value
  if (!el || window.innerWidth <= 640) { size.value = 10; return }
  const top = el.getBoundingClientRect().top + window.scrollY
  const head = el.querySelector('thead')?.offsetHeight || 40
  const row = Math.max(44, ...[...el.querySelectorAll('tbody tr')].map(r => r.offsetHeight))
  const fit = Math.max(3, Math.floor((window.innerHeight - top - head - 104) / row))
  if (fit === size.value) return
  const first = (page.value - 1) * size.value
  size.value = fit
  page.value = Math.floor(first / fit) + 1
}
const refit = () => nextTick(fitRows)
onMounted(() => { refit(); window.addEventListener('resize', refit) })
onBeforeUnmount(() => window.removeEventListener('resize', refit))
watch([filtered, page], refit)
</script>
