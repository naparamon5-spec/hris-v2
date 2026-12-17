<template>
  <!-- Search for one employee and pick them. v-model is the employee id. -->
  <div class="field">
    <label :for="uid">{{ label }}</label>
    <input :id="uid" v-model="q" class="input" type="search" placeholder="Search by name or department" autocomplete="off">
    <div class="list" role="radiogroup" :aria-label="label">
      <label v-for="p in shown" :key="p.id" class="p" :class="{ on: p.id === modelValue }">
        <input type="radio" :name="uid" :value="p.id" :checked="p.id === modelValue" @change="$emit('update:modelValue', p.id)">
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
  empty: { type: String, default: 'Nobody to choose from' }
})
defineEmits(['update:modelValue'])
const uid = useId()
const q = ref('')
const matches = computed(() => {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean)
  return props.people.filter(p => words.every(w => `${p.name} ${p.department} ${p.position}`.toLowerCase().includes(w)))
})
const shown = computed(() => matches.value.slice(0, 30))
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
</style>
