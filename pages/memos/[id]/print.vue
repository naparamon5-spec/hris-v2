<template>
  <!-- The browser's own print dialog makes the PDF, so what you see here is what comes out. -->
  <div class="paper">
    <div class="bar">
      <NuxtLink :to="`/memos/${id}`" class="btn btn-ghost btn-sm">‹ Back</NuxtLink>
      <button class="btn btn-primary btn-sm" :disabled="!memo" @click="print">Print / Save as PDF</button>
    </div>
    <p v-if="error" class="state bad">{{ error }}</p>
    <p v-else-if="!memo" class="state">Loading…</p>
    <div v-else class="page"><MemoSheet :memo="memo" /></div>
  </div>
</template>

<script setup>
definePageMeta({ layout: false })
const id = String(useRoute().params.id)
const api = useApi()
const memo = ref(null)
const error = ref('')
onMounted(async () => {
  try { memo.value = await api(`/memos/${id}`) } catch (e) { error.value = apiError(e, 'Unable to open this memo.') }
})
const print = () => {
  // For the memo's history. Printing goes ahead even if this fails.
  api(`/memos/${id}/printed`, { method: 'POST' }).catch(() => {})
  window.print()
}
</script>

<style scoped>
.paper { min-height: 100vh; padding: 1rem; background: #eef0f2; }
.bar { max-width: 210mm; margin: 0 auto 1rem; display: flex; justify-content: space-between; gap: .75rem; }
.page { max-width: 210mm; margin: 0 auto; padding: 18mm; background: #fff; box-shadow: var(--shadow); }
@media (max-width: 640px) { .page { padding: 1.25rem 1rem; } }
@media print {
  .bar { display: none; }
  .paper { padding: 0; background: #fff; }
  .page { max-width: none; padding: 0; box-shadow: none; }
}
</style>

<style>
@page { size: A4 portrait; margin: 18mm; }
</style>
