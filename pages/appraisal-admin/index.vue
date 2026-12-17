<template>
  <div>
    <div class="page-head">
      <div><h1>Manage appraisals</h1><p>Open a cycle, follow its progress and release the results.</p></div>
      <div class="head-actions">
        <NuxtLink to="/appraisal-admin/forms" class="btn btn-ghost"><AppIcon name="doc" :size="16" /> Forms</NuxtLink>
        <button class="btn btn-primary" :disabled="loading || !!error" @click="creating = true"><AppIcon name="plus" :size="16" /> New cycle</button>
      </div>
    </div>

    <p v-if="loading" class="state">Loading…</p>
    <p v-else-if="error" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>
    <div v-else-if="!cycles.length" class="card empty">No cycles yet. Create one, add the people to appraise, then activate it.</div>
    <div v-else class="list">
      <NuxtLink v-for="c in cycles" :key="c.id" :to="`/appraisal-admin/${c.id}`" class="card row">
        <span class="icon-tile"><AppIcon name="award" /></span>
        <div class="info">
          <b>{{ c.name }}</b>
          <small class="m">{{ appraisalPeriod(c) }}</small>
          <small class="m">{{ formName(c.versionId) }}</small>
        </div>
        <span class="badge" :class="`badge-${CYCLE_STATUS[c.status].tone}`">{{ CYCLE_STATUS[c.status].label }}</span>
        <AppIcon name="chevron" :size="16" class="go" />
      </NuxtLink>
    </div>
    <AppraisalCycleForm v-if="creating" :templates="templates" @close="creating = false" @saved="c => navigateTo(`/appraisal-admin/${c.id}`)" />
  </div>
</template>

<script setup>
// HR only (middleware/auth.global.js); the server checks every call again.
const api = useApi()
const cycles = ref([])
const templates = ref([])
const loading = ref(true)
const error = ref('')
const creating = ref(false)
const load = async () => {
  error.value = ''
  try {
    [cycles.value, templates.value] = await Promise.all([api('/appraisals/admin/cycles'), api('/appraisals/admin/templates')])
  } catch (e) {
    error.value = apiError(e, 'Unable to load the cycles.')
  } finally {
    loading.value = false
  }
}
onMounted(load)
const formName = (id) => templates.value.find(t => t.versions.some(v => v.id === id))?.name || ''
</script>

<style scoped>
.list { display: grid; gap: .7rem; }
.row { display: flex; align-items: center; gap: 1rem; padding: 1rem 1.15rem; color: inherit; transition: box-shadow .15s, border-color .15s; }
.row:hover, .row:focus-visible { box-shadow: var(--shadow-lg); border-color: var(--ardent-gray); }
.info { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
.info small { font-size: .8rem; }
.badge, .go { flex: none; }
.go { color: var(--muted); }
</style>
