<template>
  <!-- Create a rating scale, or change one. Marks people already chose keep their value. -->
  <AppDialog :title="scale ? 'Edit rating scale' : 'New rating scale'" confirm-text="Save" wide :busy="busy" :error="error" @close="$emit('close')" @submit="save">
    <div class="field"><label for="sc-name">Name</label><input id="sc-name" v-model="f.name" class="input" maxlength="255" required placeholder="Core Values 1–4"></div>
    <p class="m note">List the highest mark first. A mark people have already chosen can't be removed or given another value.</p>
    <div v-for="(o, i) in f.options" :key="o.key" class="opt">
      <div class="field"><label :for="`sc-l${o.key}`">Mark</label><input :id="`sc-l${o.key}`" v-model="o.label" class="input" maxlength="255" required></div>
      <div class="field"><label :for="`sc-v${o.key}`">Value</label><input :id="`sc-v${o.key}`" v-model="o.value" class="input" type="number" step="any" required></div>
      <div class="field desc"><label :for="`sc-d${o.key}`">What it means</label><textarea :id="`sc-d${o.key}`" v-model="o.description" class="input" rows="1" maxlength="2000" /></div>
      <button type="button" class="btn btn-ghost btn-sm" :disabled="f.options.length <= 2" :aria-label="`Remove mark ${o.label}`" @click="f.options.splice(i, 1)">Remove</button>
    </div>
    <button type="button" class="btn btn-ghost btn-sm" @click="f.options.push(blank())"><AppIcon name="plus" :size="14" /> Add mark</button>
    <label class="check"><input v-model="f.allowNa" type="checkbox"> Raters can answer "not applicable". It doesn't count in the score.</label>
  </AppDialog>
</template>

<script setup>
const props = defineProps({ scale: { type: Object, default: null } })
const emit = defineEmits(['close', 'saved'])
const api = useApi()
let n = 0
const blank = (o = {}) => ({ id: null, label: '', description: '', value: '', ...o, key: ++n })
// A stored N/A choice isn't edited here, but has to be sent back or it would be removed.
const naOptions = (props.scale?.options || []).filter(o => o.isNa)
const f = reactive({
  name: props.scale?.name || '',
  allowNa: !!props.scale?.allowNa,
  options: props.scale ? props.scale.options.filter(o => !o.isNa).map(blank) : [4, 3, 2, 1].map(v => blank({ label: String(v), value: v }))
})
const busy = ref(false)
const error = ref('')
const save = async () => {
  busy.value = true
  error.value = ''
  try {
    const options = [...f.options, ...naOptions].map(({ id, label, description, value, isNa }) => ({ ...(id ? { id } : {}), label, description, value: Number(value), isNa: !!isNa }))
    emit('saved', await api(`/appraisals/admin/scales${props.scale ? `/${props.scale.id}` : ''}`, { method: props.scale ? 'PUT' : 'POST', body: { name: f.name, allowNa: f.allowNa, options } }))
  } catch (e) {
    error.value = apiError(e, 'Unable to save the scale.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.note { margin: 0 0 .9rem; font-size: .8rem; }
.opt { display: grid; grid-template-columns: 5.5rem 5.5rem minmax(0, 1fr) auto; gap: .7rem; align-items: start; }
.opt .btn { margin-top: 1.75rem; }
.opt .field { margin-bottom: .7rem; }
.opt textarea { min-height: 46px; }
.input { width: 100%; }
.check { display: flex; align-items: flex-start; gap: .6rem; font-size: .87rem; margin-top: 1.1rem; cursor: pointer; }
@media (max-width: 560px) {
  .opt { grid-template-columns: 1fr 1fr auto; border-bottom: 1px solid var(--border); margin-bottom: .7rem; }
  .opt .desc { grid-column: 1 / -1; grid-row: 2; }
}
</style>
