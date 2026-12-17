<template>
  <div>
    <div class="page-head"><div><h1>Appraisals</h1><p>Your performance reviews, and the people you rate.</p></div></div>

    <p v-if="loading" class="state">Loading…</p>
    <p v-else-if="error" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>
    <template v-else>
      <template v-for="g in groups" :key="g.title">
        <h3 class="section-title">{{ g.title }}</h3>
        <div class="list">
          <NuxtLink v-for="a in g.items" :key="a.id + a.myRole" :to="`/appraisals/${a.id}`" class="card row">
            <span class="icon-tile"><AppIcon :name="a.myRole === 'self' ? 'award' : 'user'" /></span>
            <div class="info">
              <b>{{ a.myRole === 'self' ? a.cycle.name : a.employee.name }}</b>
              <small class="m">{{ detail(a) }}</small>
              <small v-if="dueOf(a)" class="due" :class="{ late: isPast(a.closesAt) }">{{ dueOf(a) }}</small>
            </div>
            <span v-if="a.displayScore !== null" class="score"><b>{{ appraisalScore(a.displayScore) }}</b><small>{{ a.grade }}</small></span>
            <span class="badge" :class="`badge-${statusOf(a).tone}`">{{ statusOf(a).label }}</span>
            <AppIcon name="chevron" :size="16" class="go" />
          </NuxtLink>
        </div>
      </template>
      <div v-if="!groups.length" class="card empty">No appraisals yet. You will see yours here when HR opens a cycle.</div>
    </template>
  </div>
</template>

<script setup>
// GET /appraisals/mine → { mine, toRate } (hris-server docs/APPRAISAL_API.md).
const api = useApi()
const mine = ref([])
const toRate = ref([])
const loading = ref(true)
const error = ref('')
const load = async () => {
  error.value = ''
  try {
    const r = await api('/appraisals/mine')
    mine.value = r.mine
    toRate.value = r.toRate
  } catch (e) {
    error.value = apiError(e, 'Unable to load your appraisals.')
  } finally {
    loading.value = false
  }
}
onMounted(load)

const isOpen = (a) => a.cycle.status === 'active' && !a.releasedAt && !['submitted', 'skipped'].includes(a.myStatus)
const groups = computed(() => [
  { title: 'People to rate', items: toRate.value.filter(isOpen) },
  { title: 'My appraisals', items: mine.value },
  { title: 'People you have rated', items: toRate.value.filter(a => !isOpen(a)) }
].filter(g => g.items.length))

const statusOf = (a) => (isOpen(a) ? RATER_STATUS[a.myStatus] : APPRAISAL_STATUS[a.status]) || { label: a.status, tone: 'gray' }
const detail = (a) => (a.myRole === 'self'
  ? appraisalPeriod(a.cycle)
  : [a.employee.position, a.cycle.name, a.myRole === 'hr' && 'HR rating'].filter(Boolean).join(' · '))
const isPast = (v) => !!v && new Date(v) < new Date()
const dueOf = (a) => {
  if (a.myRole === 'self' && a.releasedAt && !a.acknowledgedAt) return 'Please review and acknowledge your results'
  if (!isOpen(a) || !a.closesAt || a.myStatus === 'reopened') return ''
  return `${isPast(a.closesAt) ? 'Closed' : 'Due'} ${appraisalDate(a.closesAt, true)}`
}
</script>

<style scoped>
.section-title:first-of-type { margin-top: 0; }
.list { display: grid; gap: .7rem; }
.row { display: flex; align-items: center; gap: 1rem; padding: 1rem 1.15rem; color: inherit; transition: box-shadow .15s, border-color .15s; }
.row:hover, .row:focus-visible { box-shadow: var(--shadow-lg); border-color: var(--ardent-gray); }
.icon-tile { flex: none; }
.info { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
.info small { font-size: .8rem; }
.due { font-weight: 600; color: #a35a0b; }
.due.late { color: var(--ardent-alert); }
.score { display: flex; flex-direction: column; align-items: flex-end; text-align: right; }
.score b { font-size: 1.3rem; font-weight: 800; line-height: 1.1; }
.score small { color: var(--muted); font-size: .72rem; }
.badge { flex: none; }
.go { flex: none; color: var(--muted); }
@media (max-width: 640px) {
  .row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .35rem .85rem; }
  .icon-tile { grid-row: 1 / 3; align-self: start; }
  .go { grid-row: 1 / 3; grid-column: 3; }
  .score { grid-column: 2; align-items: flex-start; text-align: left; }
  .badge { grid-column: 2; justify-self: start; }
}
</style>
