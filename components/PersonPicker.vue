<template>
  <!-- Search for one employee and pick them. v-model is the employee id.
       `wide`: a page-wide grid of people instead of the short list used in dialogs. -->
  <div class="field" :class="{ wide }">
    <label :for="uid">{{ label }}</label>
    <input :id="uid" v-model="q" class="input" type="search" placeholder="Search by name or department" autocomplete="off">
    <div class="list" role="radiogroup" :aria-label="label">
      <label v-for="p in shown" :key="p.id" class="p" :class="{ on: p.id === modelValue }">
        <input type="radio" :name="uid" :value="p.id" :checked="p.id === modelValue" @change="$emit('update:modelValue', p.id)">
        <i v-if="wide" class="av" aria-hidden="true">{{ initials(p.name) }}</i>
        <span><b>{{ p.name }}</b><small>{{ [p.position, p.department].filter(Boolean).join(' · ') }}</small></span>
      </label>
      <p v-if="!shown.length" class="m none">{{ people.length ? 'Nobody matches' : empty }}</p>
      <p v-else-if="matches.length > shown.length" class="m none">{{ matches.length - shown.length }} more. Type to narrow it down.</p>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: String, default: '' },
  people: { type: Array, required: true },
  label: { type: String, required: true },
  empty: { type: String, default: 'Nobody to choose from' },
  wide: Boolean
})
defineEmits(['update:modelValue'])
const uid = useId()
const q = ref('')
const matches = computed(() => {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean)
  return props.people.filter(p => words.every(w => `${p.name} ${p.department} ${p.position}`.toLowerCase().includes(w)))
})
const shown = computed(() => matches.value.slice(0, props.wide ? 60 : 30))
const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
</script>

<style scoped>
.list { max-height: 240px; overflow-y: auto; border: 1px solid var(--border); border-radius: 12px; }
.p { display: flex; align-items: center; gap: .7rem; padding: .55rem .85rem; cursor: pointer; color: var(--text); font-size: .86rem; }
.field .p { font-weight: 500; font-size: .86rem; color: var(--text); }
.p + .p { border-top: 1px solid var(--border); }
.p:hover { background: #fafbfc; }
.p.on { background: #f1f5f7; }
.p span { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.p small { color: var(--muted); font-size: .75rem; }
.none { margin: 0; padding: .7rem .85rem; font-size: .8rem; }
/* Page-wide grid: as many columns as fit, down to the bottom of the screen. */
.wide { margin-bottom: 0; }
.wide .list {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: .6rem;
  max-height: max(240px, calc(100dvh - 400px)); padding: 3px; margin: .5rem -3px 0; border: 0; border-radius: 0; scrollbar-width: thin;
}
.wide .p { position: relative; padding: .7rem .85rem; border: 1px solid var(--border); border-radius: 12px; transition: border-color .15s, background .15s; }
.wide .p:hover { border-color: var(--ardent-gray); }
.wide .p:has(:focus-visible) { border-color: var(--ardent-red); box-shadow: var(--ring); }
.wide .p input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
.av { flex: none; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; background: var(--brand-soft); color: var(--ardent-red); font-size: .76rem; font-weight: 800; font-style: normal; }
.wide .none { grid-column: 1 / -1; }
</style>
