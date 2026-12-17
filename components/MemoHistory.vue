<template>
  <!-- The employee's earlier memos, beside the memo form. -->
  <div class="hist">
    <p v-if="!memos.length && !oldMemos.length" class="m">No earlier memos.</p>
    <ul v-if="memos.length">
      <li v-for="m in memos" :key="m.id" :class="{ off: m.status === 'cancelled' }">
        <NuxtLink :to="`/memos/${m.id}`" target="_blank">{{ m.memoNo || 'Draft' }}</NuxtLink>
        <span>{{ [m.type?.name, m.violation?.name, offenseLabel(m.offenseNo)].filter(Boolean).join(', ') }}</span>
        <small class="m">{{ [memoDay(m.memoDate), m.status === 'cancelled' && 'Cancelled'].filter(Boolean).join(' · ') }}</small>
      </li>
    </ul>
    <template v-if="oldMemos.length">
      <h4>From the old website</h4>
      <ul>
        <li v-for="(m, i) in oldMemos" :key="i">
          <b>{{ m.memoNo }}</b>
          <span>{{ m.violation || 'No violation written' }}</span>
          <small v-if="m.remarks" class="m">{{ m.remarks }}</small>
          <small class="m">{{ [memoDay(m.memoDate), has(m.nte) && `NTE: ${m.nte}`, has(m.da) && `DA: ${m.da}`].filter(Boolean).join(' · ') }}</small>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
defineProps({ memos: { type: Array, default: () => [] }, oldMemos: { type: Array, default: () => [] } })
const has = (v) => v !== null && v !== undefined && v !== ''
</script>

<style scoped>
.hist { font-size: .85rem; }
.hist p { margin: 0; }
h4 { margin: 1.1rem 0 .5rem; font-size: .8rem; color: var(--muted); }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .7rem; }
li { display: flex; flex-direction: column; overflow-wrap: anywhere; }
li a, li b { font-weight: 700; }
li small { font-size: .76rem; }
.off { opacity: .6; }
</style>
