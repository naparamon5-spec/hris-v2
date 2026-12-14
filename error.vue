<template>
  <!-- App-wide error page (404s, thrown createError()s, crashes). Kept simple:
       the code, one line of explanation and a single button. -->
  <div class="err-page">
    <main class="err">
      <HrisLogo :size="34" class="logo" />
      <p class="code">{{ offline ? 'Offline' : code }}</p>
      <h1>{{ kind.title }}</h1>
      <p class="text">{{ kind.text }}</p>
      <button type="button" class="btn btn-primary" @click="kind.action">{{ kind.label }}</button>
    </main>
  </div>
</template>

<script setup>
const props = defineProps({ error: { type: Object, required: true } })
const code = computed(() => Number(props.error?.statusCode) || 500)

const online = ref(true)
const offline = computed(() => !online.value)
const onNet = () => { online.value = navigator.onLine }
onMounted(() => { onNet(); window.addEventListener('online', onNet); window.addEventListener('offline', onNet) })
onBeforeUnmount(() => { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet) })

const home = () => clearError({ redirect: '/' })
const signIn = () => clearError({ redirect: '/login' })
const reload = () => window.location.reload()

const kind = computed(() => {
  if (offline.value) return { title: "You're offline", text: 'Check your internet connection and try again.', label: 'Try again', action: reload }
  if (code.value === 404) return { title: 'Page not found', text: "The page you're looking for doesn't exist or was moved.", label: 'Back to Home', action: home }
  if (code.value === 401) return { title: 'Session expired', text: 'Please sign in again to continue.', label: 'Sign in', action: signIn }
  if (code.value === 403) return { title: 'No access', text: "You don't have permission to view this page.", label: 'Back to Home', action: home }
  if (code.value >= 500) return { title: 'Something went wrong', text: 'Please try again in a moment.', label: 'Try again', action: reload }
  return { title: 'Something went wrong', text: "We couldn't open this page.", label: 'Back to Home', action: home }
})

useHead({ title: computed(() => `${kind.value.title} · HRIS`) })
</script>

<style scoped>
.err-page { min-height: 100dvh; display: grid; place-items: center; padding: 1.5rem; background: var(--bg); color: var(--text); }
.err { display: flex; flex-direction: column; align-items: center; text-align: center; max-width: 420px; }
.logo { margin-bottom: 2rem; text-align: left; }
.code {
  margin: 0; font-size: 4.5rem; font-weight: 800; line-height: 1; letter-spacing: -.03em;
  background: var(--grad-brand); -webkit-background-clip: text; background-clip: text; color: transparent;
}
h1 { margin: .75rem 0 .4rem; font-size: 1.4rem; color: var(--text); }
.text { margin: 0 0 1.5rem; color: var(--muted); line-height: 1.6; }
@media (max-width: 480px) { .code { font-size: 3.5rem; } }
</style>
