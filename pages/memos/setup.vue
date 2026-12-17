<template>
  <div>
    <NuxtLink to="/memos" class="back">‹ Back</NuxtLink>
    <div class="body">
      <div class="page-head">
        <div><h1>Memo setup</h1><p>The memo types and violations HR can choose from.</p></div>
        <button class="btn btn-primary" :disabled="loading || !!error" @click="open(null)"><AppIcon name="plus" :size="16" /> {{ isTypes ? 'New type' : 'New violation' }}</button>
      </div>
      <div class="tabs">
        <button :class="{ on: isTypes }" @click="tab = 'types'">Memo types</button>
        <button :class="{ on: !isTypes }" @click="tab = 'violations'">Violations</button>
      </div>

      <p v-if="loading" class="state">Loading…</p>
      <p v-else-if="error" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>
      <div v-for="g in groups" v-else :key="g.title">
        <h3 class="section-title">{{ g.title }}</h3>
        <div class="card list">
          <button v-for="x in g.items" :key="x.id" type="button" class="row" :class="{ off: !x.isActive }" @click="open(x)">
            <span><b>{{ x.name }}</b><small class="m">{{ x.description }}</small></span>
            <span v-if="!x.isActive" class="badge badge-gray">Off</span>
            <AppIcon name="chevron" :size="16" />
          </button>
        </div>
      </div>
    </div>

    <AppDialog v-if="editing" :title="`${editing.id ? 'Edit' : 'New'} ${isTypes ? 'memo type' : 'violation'}`" confirm-text="Save" :busy="busy" :error="dialogError" @close="editing = null" @submit="save">
      <div class="field"><label for="me-name">Name</label><input id="me-name" v-model="editing.name" class="input" maxlength="100" required></div>
      <div v-if="!isTypes" class="field">
        <label for="me-cat">Category</label>
        <input id="me-cat" v-model="editing.category" class="input" maxlength="50" list="me-cats" required>
        <datalist id="me-cats"><option v-for="c in uniq(lists.violations, v => v.category)" :key="c" :value="c" /></datalist>
      </div>
      <div class="field"><label for="me-desc">Description</label><textarea id="me-desc" v-model="editing.description" class="input" maxlength="500" rows="2" /></div>
      <template v-if="isTypes">
        <div class="field"><label for="me-kind">Kind</label><AppSelect id="me-kind" v-model="editing.kind" :options="KINDS" full required /></div>
        <label v-for="f in FLAGS.filter(x => editing.kind === 'disciplinary' || !x.discipline)" :key="f.key" class="check"><input v-model="editing[f.key]" type="checkbox"> {{ f.label }}</label>
      </template>
      <label v-if="editing.id" class="check"><input v-model="editing.isActive" type="checkbox"> HR can choose this for new memos</label>
    </AppDialog>
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
const KINDS = [{ value: 'disciplinary', label: 'Disciplinary' }, { value: 'recognition', label: 'Recognition' }]
const FLAGS = [
  { key: 'needsViolation', label: 'Needs a violation', discipline: true },
  { key: 'countsAsOffense', label: 'Counts as an offense', discipline: true },
  { key: 'hasReplyDeadline', label: 'Asks the employee to explain by a deadline', discipline: true },
  { key: 'needsPriorNotice', label: 'Should follow a Notice to Explain', discipline: true },
  { key: 'hasSuspensionDates', label: 'Has suspension dates', discipline: true }
]
const api = useApi()
const tab = ref('types')
const isTypes = computed(() => tab.value === 'types')
const lists = reactive({ types: [], violations: [] })
const loading = ref(true)
const error = ref('')
const load = async () => {
  error.value = ''
  try {
    [lists.types, lists.violations] = await Promise.all([api('/memos/types'), api('/memos/violations')])
  } catch (e) {
    error.value = apiError(e, 'Unable to load the lists.')
  } finally {
    loading.value = false
  }
}
onMounted(load)
const groups = computed(() => (isTypes.value
  ? KINDS.map(k => ({ title: k.label, items: lists.types.filter(t => t.kind === k.value) }))
  : uniq(lists.violations, v => v.category).map(c => ({ title: c, items: lists.violations.filter(v => v.category === c) }))
).filter(g => g.items.length))

const toast = ref('')
const editing = ref(null)
const busy = ref(false)
const dialogError = ref('')
const open = (x) => {
  dialogError.value = ''
  editing.value = x ? { ...x } : { name: '', description: '', category: '', kind: 'disciplinary', needsViolation: true, countsAsOffense: true, hasReplyDeadline: false, needsPriorNotice: false, hasSuspensionDates: false }
}
const save = async () => {
  const { id, ...body } = editing.value
  if (isTypes.value && body.kind === 'recognition') FLAGS.forEach(f => { body[f.key] = false })
  busy.value = true
  dialogError.value = ''
  toast.value = ''
  try {
    await api(`/memos/${tab.value}${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body })
    editing.value = null
    await load()
    toast.value = 'Saved'
  } catch (e) {
    dialogError.value = apiError(e, 'Unable to save.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.list { padding: .25rem 1.1rem; }
.row { width: 100%; display: flex; align-items: center; gap: 1rem; padding: .85rem 0; border: 0; border-bottom: 1px solid var(--border); background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.row:last-child { border-bottom: 0; }
.row > span:first-child { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
.row b { font-size: .9rem; font-weight: 600; }
.row small { font-size: .8rem; }
.row svg { flex: none; color: var(--muted); }
.row:hover b { color: var(--ardent-red); }
.off b { color: var(--muted); }
.input { width: 100%; }
.check { display: flex; align-items: flex-start; gap: .6rem; font-size: .87rem; margin: .55rem 0; cursor: pointer; }
</style>
