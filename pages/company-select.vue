<template>
  <AuthCard slim>
    <div class="head">
      <div>
        <AuthSteps :current="1" />
        <h2>Select your company</h2>
        <p class="sub">Choose the company you work for, then sign in.</p>
      </div>
    </div>

    <input v-model="q" class="input search" type="search" aria-label="Search companies" placeholder="Search companies…">

    <!-- Tapping a row only selects it; Continue does the switch (avoids accidental switches). -->
    <div class="grid-co" role="radiogroup" aria-label="Companies">
      <button
        v-for="c in list" :key="c.id" type="button" role="radio" class="co"
        :class="{ on: c.id === chosen?.id }" :aria-checked="c.id === chosen?.id"
        @click="chosen = c" @dblclick="chosen = c; go()"
      >
        <span class="co-logo"><ArdentLogo :company="c" /></span>
        <span class="co-name">{{ c.name }}<small v-if="chosenBefore && c.id === company?.id" class="cur">Last used</small></span>
        <span class="tick" aria-hidden="true"><AppIcon v-if="c.id === chosen?.id" name="check" :size="14" /></span>
      </button>
      <p v-if="loading" class="empty">Loading companies…</p>
      <p v-else-if="error" class="empty">{{ error }} <a href="#" @click.prevent="retry">Try again</a></p>
      <p v-else-if="!list.length" class="empty">No company matches "{{ q }}".</p>
    </div>

    <div class="footer-bar">
      <button type="button" class="btn btn-primary continue" :disabled="!chosen" @click="go">
        Continue to sign in
        <AppIcon name="chevron" :size="16" />
      </button>
    </div>
  </AuthCard>
</template>

<script setup>
definePageMeta({ layout: 'auth' })
// Sign-in step 1: pick the company (tenant), then /login. Also where "Switch company"
// lands after signing out.
const { companies, company, loading, error, load, choose, fetchCompanies } = useCompany()
const chosen = ref(null)
const chosenBefore = ref(false)
const retry = () => fetchCompanies()
onMounted(async () => {
  chosenBefore.value = await load()
  if (chosenBefore.value) chosen.value = company.value
  // Bring the remembered company into view if it sits below the fold of the list.
  nextTick(() => document.querySelector('.grid-co .co.on')?.scrollIntoView({ block: 'nearest' }))
})
// Recolor the page to the highlighted company right away (plugins/brand.client.js).
const preview = useState('company-preview', () => null)
watch(chosen, (c) => { preview.value = c || null })
onBeforeUnmount(() => { preview.value = null })
const go = () => { if (!chosen.value) return; choose(chosen.value); navigateTo('/login') }
const q = ref('')
const list = computed(() => companies.value.filter(c => c.name.toLowerCase().includes(q.value.trim().toLowerCase())))
</script>

<style scoped>
.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.head :deep(.sub), .head .sub { margin-bottom: .8rem !important; }
.back-link { font-size: .82rem; font-weight: 600; white-space: nowrap; padding-top: .45rem; }
.search { width: 100%; margin-bottom: .6rem; padding-left: 2.6rem; background: #fbfbfc url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2364788a' stroke-width='2' stroke-linecap='round' viewBox='0 0 24 24'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M21 21l-4.3-4.3'/%3E%3C/svg%3E") no-repeat 1rem center; }
.empty { padding: 1.5rem 0; }
/* Roomy rows; the list scrolls inside its own box so the page never scrolls. */
.grid-co {
  display: flex; flex-direction: column; gap: .55rem;
  max-height: min(468px, calc(100vh - 360px)); min-height: 200px; overflow-y: auto; overscroll-behavior: contain;
  padding: 4px 6px 4px 4px; margin: 0 -6px 0 -4px; /* room for the focus ring */
  scrollbar-width: thin; scrollbar-color: #d5dae0 transparent;
}
.grid-co::-webkit-scrollbar { width: 6px; }
.grid-co::-webkit-scrollbar-thumb { background: #d5dae0; border-radius: 6px; }
.co {
  display: flex; align-items: center; gap: .85rem; flex-shrink: 0; height: 62px; padding: 0 1rem 0 .5rem;
  background: #fff; border: 1px solid var(--border); border-radius: 14px;
  cursor: pointer; font: inherit; color: var(--text); text-align: left; transition: border-color .15s, box-shadow .15s;
}
.co:hover { border-color: var(--ardent-red); }
.co:focus-visible { outline: none; box-shadow: var(--ring); border-color: var(--ardent-red); }
.co.on { border-color: var(--ardent-red); background: #fff7f8; box-shadow: var(--ring); }
.co-logo { width: 104px; flex-shrink: 0; display: flex; justify-content: center; height: 34px; }
.co-logo :deep(.chip) { height: 34px; }
.co-logo :deep(.chip img) { max-width: 100px; }
.co-logo :deep(.mono) { width: 34px; height: 34px; font-size: .85rem; border-radius: 10px; }
.co-name { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; font-size: .95rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cur { font-size: .66rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--ardent-red); }
.tick { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--ardent-gray); display: grid; place-items: center; color: #fff; transition: all .15s; }
.co.on .tick { background: var(--ardent-red); border-color: var(--ardent-red); }
.footer-bar { position: sticky; bottom: 0; padding: .7rem 0 0; margin-top: .2rem; background: linear-gradient(transparent, #fff 35%); }
.continue { width: 100%; padding: .8rem; font-size: .95rem; }
.continue :deep(svg) { margin-left: .1rem; }
@media (max-width: 860px) { .back-link { padding-top: .3rem; } .co { height: auto; min-height: 56px; } .grid-co { max-height: none; overflow: visible; } }
@media (max-width: 480px) {
  .co { gap: .6rem; padding-right: .8rem; }
  .co-logo { width: 76px; }
  .co-logo :deep(.chip img) { max-width: 58px; }
  .co-name { white-space: normal; font-size: .9rem; }
}
</style>
