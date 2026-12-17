<template>
  <!-- Choose who is appraised in this cycle, and on which form. -->
  <AppDialog
    :title="result ? 'People added' : 'Add people'" :confirm-text="result ? '' : `Add ${picked.size || ''} ${picked.size === 1 ? 'person' : 'people'}`.replace('  ', ' ')" wide
    :busy="busy" :disabled="!picked.size" :error="error" @close="$emit('close')" @submit="add"
  >
    <template v-if="result">
      <p class="done">{{ result.created }} added to {{ cycle.name }}.</p>
      <template v-if="result.withoutSupervisor.length">
        <p><b>{{ result.withoutSupervisor.length }} without an immediate head.</b> Assign one to each before they can be rated:</p>
        <ul><li v-for="t in namesWithReasons(result.withoutSupervisor)" :key="t">{{ t }}</li></ul>
      </template>
    </template>
    <p v-else-if="loading" class="state">Loading…</p>
    <template v-else>
      <div class="field"><label for="ap-form">Form</label><AppSelect id="ap-form" v-model="versionId" :options="forms" full required /></div>
      <div class="two">
        <div class="field"><label for="ap-dept">Department</label><AppSelect id="ap-dept" v-model="dept" :options="[{ value: '', label: 'All departments' }, ...depts]" full /></div>
        <div class="field"><label for="ap-q">Search</label><input id="ap-q" v-model="q" class="input" type="search" placeholder="Name or position"></div>
      </div>
      <label class="p all"><input type="checkbox" :checked="allShown" :indeterminate="!allShown && shown.some(p => picked.has(p.id))" :disabled="!shown.length" @change="toggleAll"> <b>Select all {{ shown.length }} shown</b><span class="m">{{ picked.size }} selected</span></label>
      <div class="list">
        <label v-for="p in shown" :key="p.id" class="p">
          <input type="checkbox" :checked="picked.has(p.id)" @change="toggle(p.id)">
          <span class="who"><b>{{ p.name }}</b><small>{{ [p.position, p.department].filter(Boolean).join(' · ') }}</small></span>
          <small :class="p.supervisor ? 'm' : 'warn'">{{ p.supervisor ? `Rated by ${p.supervisor.name}` : p.supervisorProblem }}</small>
        </label>
        <p v-if="!shown.length" class="empty">{{ people.length ? 'Nobody matches' : 'Everyone is already in this cycle' }}</p>
      </div>
    </template>
  </AppDialog>
</template>

<script setup>
const props = defineProps({ cycle: { type: Object, required: true }, templates: { type: Array, required: true } })
const emit = defineEmits(['close', 'added'])
const api = useApi()
const people = ref([])
const loading = ref(true)
const error = ref('')
onMounted(async () => {
  try {
    people.value = (await api(`/appraisals/admin/cycles/${props.cycle.id}/eligible`)).filter(p => !p.inCycle)
  } catch (e) {
    error.value = apiError(e, 'Unable to load the employees.')
  } finally {
    loading.value = false
  }
})

const forms = computed(() => publishedForms(props.templates))
const versionId = ref(props.cycle.versionId)
const dept = ref('')
const q = ref('')
const depts = computed(() => uniq(people.value, p => p.department))
const shown = computed(() => people.value.filter(p =>
  (!dept.value || p.department === dept.value) && `${p.name} ${p.position}`.toLowerCase().includes(q.value.trim().toLowerCase())))
const picked = reactive(new Set())
const toggle = (id) => (picked.has(id) ? picked.delete(id) : picked.add(id))
const allShown = computed(() => !!shown.value.length && shown.value.every(p => picked.has(p.id)))
const toggleAll = () => { const on = !allShown.value; shown.value.forEach(p => (on ? picked.add(p.id) : picked.delete(p.id))) }

const busy = ref(false)
const result = ref(null)
const add = async () => {
  busy.value = true
  error.value = ''
  try {
    result.value = await api(`/appraisals/admin/cycles/${props.cycle.id}/generate`, { method: 'POST', body: { employeeIds: [...picked], versionId: versionId.value } })
    emit('added')
  } catch (e) {
    error.value = apiError(e, 'Unable to add them.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 .9rem; }
.input { width: 100%; }
.list { height: 300px; overflow-y: auto; border: 1px solid var(--border); border-radius: 12px; }
.p { display: flex; align-items: center; gap: .75rem; padding: .6rem .85rem; font-size: .86rem; cursor: pointer; }
.list .p + .p { border-top: 1px solid var(--border); }
.list .p:hover { background: #fafbfc; }
.all span { margin-left: auto; font-size: .8rem; }
.who { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
.p small { font-size: .75rem; }
.who small { color: var(--muted); }
.p > small { max-width: 45%; text-align: right; }
.warn { color: #a35a0b; font-weight: 600; }
.done { margin-top: 0; }
ul { margin: .5rem 0 0; padding-left: 1.2rem; font-size: .86rem; }
@media (max-width: 560px) { .two { grid-template-columns: minmax(0, 1fr); } }
</style>
