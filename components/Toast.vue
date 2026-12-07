<template>
  <!-- Pop-up notification, upper right below the header. On <body> so it also shows over dialogs. -->
  <Teleport to="body">
    <div class="toast-area" role="status" aria-live="polite">
      <Transition name="t">
        <div v-if="shown" :key="count" class="toast" :class="tone">
          <span class="ic" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path :d="tone === 'ok' ? 'M20 6L9 17l-5-5' : 'M12 6v7M12 18h.01'" /></svg>
          </span>
          <div class="txt"><b>{{ tone === 'ok' ? 'Success' : tone === 'bad' ? 'Error' : 'Notice' }}</b><span>{{ shown }}</span></div>
          <button type="button" class="x" aria-label="Dismiss" @click="shown = ''">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<script setup>
// <Toast :msg="toast" /> — the page sets msg. It stays up 4 seconds (6 for problems) whenever
// the page clears msg, or until dismissed.
const props = defineProps({ msg: String })
const shown = ref('')
const count = ref(0)
// Green only for a finished action; red when something failed; navy for anything else.
const tone = computed(() => {
  const m = shown.value
  if (/unable|not sent|[1-9]\d* failed|cannot|went wrong|invalid|error|too large|please choose|not found|insufficient|duplicate|incorrect/i.test(m)) return 'bad'
  return /\b(created|updated|saved|sent|resent|cancelled|reversed|approved|disapproved|enabled|disabled|removed|ready)\b/i.test(m) ? 'ok' : 'info'
})
let timer
watch(() => props.msg, (m) => {
  if (!m) return
  clearTimeout(timer)
  shown.value = m
  count.value++
  timer = setTimeout(() => { shown.value = '' }, tone.value === 'bad' ? 6000 : 4000)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.toast-area { position: fixed; top: 84px; right: 1.25rem; z-index: 200; width: min(360px, calc(100vw - 2rem)); pointer-events: none; }
.toast {
  --c: var(--ardent-navy); pointer-events: auto; display: flex; align-items: flex-start; gap: .75rem;
  padding: .85rem .8rem .85rem .9rem; background: #fff; color: var(--text); border: 1px solid var(--border);
  border-left: 4px solid var(--c); border-radius: 14px; box-shadow: 0 14px 36px -8px rgba(19,51,65,.3);
}
.toast.ok { --c: #2e9d6a; }
.toast.bad { --c: var(--ardent-alert); }
.ic { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--c); color: #fff; }
.txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .1rem; font-size: .83rem; line-height: 1.4; overflow-wrap: anywhere; }
.txt b { font-size: .88rem; font-weight: 800; }
.txt span { color: var(--muted); font-weight: 500; }
.x { flex: none; width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 50%; background: none; color: var(--muted); cursor: pointer; }
.x:hover { background: #f1f2f4; color: var(--text); }
.t-enter-active, .t-leave-active { transition: opacity .25s, transform .25s; }
.t-leave-active { position: absolute; width: 100%; }
.t-enter-from, .t-leave-to { opacity: 0; transform: translateX(24px); }
@media (max-width: 600px) { .toast-area { right: 1rem; top: 76px; } }
@media (prefers-reduced-motion: reduce) { .t-enter-active, .t-leave-active { transition: none; } }
</style>
