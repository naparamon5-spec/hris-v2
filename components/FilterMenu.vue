<template>
  <div ref="root" class="fm">
    <button type="button" class="fm-btn" :class="{ on: count }" :aria-label="count ? `Filters (${count} on)` : 'Filters'" :aria-expanded="open" aria-haspopup="dialog" @click="open = !open">
      <AppIcon name="filter" :size="16" />
      <span class="fm-text">Filters</span>
      <span v-if="count" class="fm-count">{{ count }}</span>
    </button>

    <!-- Phones: dims the page; a tap on it closes the sheet without pressing what is behind. -->
    <div v-if="open" class="fm-back" @click="open = false" />
    <div v-if="open" class="fm-pop" role="dialog" aria-label="Filters" @keydown.esc="open = false">
      <div v-for="f in fields" :key="f.key" class="fm-field">
        <template v-if="f.type === 'date-range'">
          <span class="fm-label">{{ f.label }}</span>
          <div class="fm-range">
            <label class="sr-only" :for="id(f.key + '-from')">{{ f.label }} from</label>
            <input :id="id(f.key + '-from')" type="date" class="input" :value="draft[f.key + 'From']" :max="draft[f.key + 'To'] || undefined" @input="set(f.key + 'From', $event.target.value)">
            <span class="m">to</span>
            <label class="sr-only" :for="id(f.key + '-to')">{{ f.label }} to</label>
            <input :id="id(f.key + '-to')" type="date" class="input" :value="draft[f.key + 'To']" :min="draft[f.key + 'From'] || undefined" @input="set(f.key + 'To', $event.target.value)">
          </div>
        </template>
        <template v-else>
          <label class="fm-label" :for="id(f.key)">{{ f.label }}</label>
          <AppSelect :id="id(f.key)" :model-value="draft[f.key] || ''" :options="[{ value: '', label: 'All' }, ...f.options]" full @update:model-value="set(f.key, $event)" />
        </template>
      </div>
      <div class="fm-foot">
        <button type="button" class="btn btn-ghost btn-sm" :disabled="!draftCount" @click="clear">Clear all</button>
        <button type="button" class="btn btn-primary btn-sm" @click="apply">Apply</button>
      </div>
    </div>
  </div>
</template>

<script setup>
// Compact "Filters" button + popover. v-model is a plain object, e.g.
// { type: 'Sick Leave', dateFrom: '2026-11-01', dateTo: '' }. A field of type
// 'date-range' with key 'date' writes dateFrom / dateTo.
const props = defineProps({
  modelValue: { type: Object, required: true },
  fields: { type: Array, required: true }
})
const emit = defineEmits(['update:modelValue'])
const open = ref(false)
const draft = ref({ ...props.modelValue })
watch(open, (o) => { if (o) draft.value = { ...props.modelValue } })
watch(() => props.modelValue, (v) => { if (!open.value) draft.value = { ...v } })

const filled = (o) => Object.values(o).filter(v => v !== '' && v != null).length
const count = computed(() => filled(props.modelValue))
const draftCount = computed(() => filled(draft.value))
const set = (k, v) => { draft.value = { ...draft.value, [k]: v } }
const apply = () => { emit('update:modelValue', { ...draft.value }); open.value = false }
const clear = () => {
  const empty = Object.fromEntries(Object.keys(draft.value).map(k => [k, '']))
  draft.value = empty
  emit('update:modelValue', empty)
  open.value = false
}

const uid = Math.random().toString(36).slice(2, 7)
const id = (k) => `fm-${uid}-${k}`

// Close when clicking outside.
const root = ref(null)
// Clicks inside a dropdown list (teleported to <body>) count as inside the menu.
const onDoc = (e) => { if (open.value && root.value && !root.value.contains(e.target) && !e.target.closest?.('.as-list')) open.value = false }
onMounted(() => document.addEventListener('mousedown', onDoc))
onBeforeUnmount(() => document.removeEventListener('mousedown', onDoc))
</script>

<style scoped>
.fm { position: relative; flex: none; }
.fm-btn {
  display: inline-flex; align-items: center; gap: .45rem; height: 40px; padding: 0 .95rem;
  border: 1px solid var(--border); border-radius: 999px; background: #fff; color: var(--text);
  font: 600 .82rem Montserrat, sans-serif; cursor: pointer; transition: border-color .15s, color .15s;
}
.fm-btn:hover, .fm-btn.on { border-color: var(--ardent-red); color: var(--ardent-red); }
.fm-btn:focus-visible { outline: none; box-shadow: var(--ring); }
.fm-count { min-width: 20px; height: 20px; padding: 0 .35rem; border-radius: 999px; background: var(--ardent-red); color: #fff; font-size: .7rem; display: grid; place-items: center; }
.fm-back { display: none; }
.fm-pop {
  position: absolute; right: 0; top: calc(100% + .5rem); z-index: 30; width: 340px;
  background: #fff; border: 1px solid var(--border); border-radius: 16px; padding: 1rem;
  box-shadow: 0 18px 40px -12px rgba(19,51,65,.28); display: flex; flex-direction: column; gap: .8rem;
}
.fm-field { display: flex; flex-direction: column; gap: .35rem; }
.fm-label { font-size: .7rem; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); }
.fm-pop .input { width: 100%; min-width: 0; flex-basis: auto; padding: .55rem .75rem; background: #fff; font-size: .85rem; }
.fm-range { display: flex; align-items: center; gap: .4rem; }
.fm-range .input { flex: 1; min-width: 0; }
.fm-range .m { font-size: .78rem; }
.fm-foot { display: flex; justify-content: space-between; gap: .5rem; padding-top: .3rem; border-top: 1px solid var(--border); margin-top: .1rem; padding-top: .8rem; }
@media (max-width: 640px) {
  /* A sheet at the bottom of the screen: it scrolls when there are many filters, and
     Clear all / Apply always stay in view. */
  .fm-pop { position: fixed; left: 0; right: 0; top: auto; bottom: 0; width: auto; z-index: 60; max-height: 85vh; max-height: 85dvh; overflow-y: auto; overscroll-behavior: contain; border-radius: 20px 20px 0 0; padding: 1.1rem 1rem 0; border-width: 0; }
  .fm-back { display: block; position: fixed; inset: 0; z-index: 59; background: rgba(19,51,65,.45); }
  .fm-foot { position: sticky; bottom: 0; margin: .1rem -1rem 0; padding: .8rem 1rem calc(.9rem + env(safe-area-inset-bottom)); background: #fff; z-index: 1; }
  .fm-foot .btn { flex: 1; padding: .7rem 1rem; font-size: .85rem; }
  .fm-range { flex-wrap: wrap; }
  .fm-range .m { display: none; }
  .fm-range .input[type="date"] { flex: 1 1 150px; padding-left: .6rem; padding-right: .4rem; }
  /* Icon only, as tall as the search box beside it; the number of filters sits on its corner. */
  .fm-btn { position: relative; width: 46px; height: 46px; padding: 0; justify-content: center; border-radius: 12px; }
  .fm-text { display: none; }
  .fm-count { position: absolute; top: -7px; right: -7px; box-shadow: 0 0 0 2px #fff; }
}
</style>
