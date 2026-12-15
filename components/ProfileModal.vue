<template>
  <!-- A colleague's profile ("Visit Profile" in My Community), like the old HRIS:
       photo, name (nickname), position, Current Employment and Personal Information.
       GET /auth/directory/:id (BACKEND.md §12). -->
  <Teleport to="body">
    <Transition name="pf" appear>
      <div class="pf-overlay" @click.self="$emit('close')">
        <div class="pf-card" role="dialog" aria-modal="true" :aria-label="`Profile of ${title}`">
          <DialogClose @click="$emit('close')" />
          <!-- Only this part scrolls, so the X always stays in reach on small screens. -->
          <div class="pf-scroll" tabindex="-1">
          <SkylineBanner :height="104" />
          <div class="pf-top">
            <span class="pf-av"><img v-if="photo" :src="photo" alt="" @error="badPhoto = true"><template v-else>{{ initial }}</template></span>
            <h2>{{ title }}<span v-if="p.nickname" class="nick"> ({{ cap(p.nickname) }})</span></h2>
            <p class="pos">{{ p.role || '—' }}</p>
            <span v-if="p.status === 'Active'" class="verified"><AppIcon name="check" :size="13" /> Verified Employee</span>
          </div>

          <p v-if="pending" class="empty">Loading…</p>
          <p v-else-if="error" class="empty">{{ apiError(error, 'Unable to load this profile.') }}</p>
          <template v-else>
            <section class="pf-sec">
              <h3>Current Employment</h3>
              <dl><div><dt>Department</dt><dd>{{ p.department || '—' }}</dd></div></dl>
            </section>
            <section class="pf-sec">
              <h3>Personal Information</h3>
              <dl>
                <div><dt>Nickname</dt><dd>{{ cap(p.nickname) || '—' }}</dd></div>
                <div><dt>Full Name</dt><dd>{{ cap(p.full_name || p.name) || '—' }}</dd></div>
                <div><dt>Mobile</dt><dd><a v-if="p.mobile" :href="`tel:${p.mobile}`">{{ p.mobile }}</a><template v-else>—</template></dd></div>
                <div><dt>Telephone</dt><dd><a v-if="p.telephone" :href="`tel:${p.telephone}`">{{ p.telephone }}</a><template v-else>—</template></dd></div>
                <div><dt>E-mail</dt><dd><a v-if="p.email" :href="`mailto:${p.email}`"><EmailText :value="p.email.toLowerCase()" /></a><template v-else>—</template></dd></div>
              </dl>
            </section>
            <FeaturedImages class="pf-sec" :images="p.featured || []" />
          </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { apiError } from '~/composables/useApi'
// `person` is the directory row that was clicked: it shows straight away while the
// full profile (nickname, mobile, telephone, e-mail) loads.
const props = defineProps({ person: { type: Object, required: true } })
const emit = defineEmits(['close'])
const api = useApi()

const cap = (s) => String(s || '').toLowerCase().replace(/(^|[\s\-'(./])([a-zñ])/g, (m, a, b) => a + b.toUpperCase())
const full = ref(null)
const pending = ref(true)
const error = ref(null)
const p = computed(() => ({ ...props.person, ...(full.value || {}) }))
const title = computed(() => cap(p.value.full_name || p.value.name))
const initial = computed(() => (title.value || '?').charAt(0))
const badPhoto = ref(false)
const photo = computed(() => (badPhoto.value ? '' : p.value.photo || ''))

onMounted(async () => {
  try {
    full.value = (await api(`/auth/directory/${encodeURIComponent(props.person.id)}`)).data || null
  } catch (e) { error.value = e } finally { pending.value = false }
})
const onKey = (e) => { if (e.key === 'Escape') emit('close') }
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<style scoped>
.pf-overlay { position: fixed; inset: 0; z-index: 150; background: rgba(19,51,65,.45); display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; padding: 1rem; overflow-y: auto; overscroll-behavior: contain; }
.pf-card { position: relative; width: 100%; max-width: 560px; display: flex; flex-direction: column; max-height: calc(100vh - 2rem); max-height: calc(100dvh - 2rem); background: #fff; border-radius: 18px; overflow: hidden; box-shadow: var(--shadow-lg, 0 20px 50px rgba(19,51,65,.25)); }
.pf-scroll { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-bottom: 1.25rem; outline: none; }
.pf-card > :deep(.dialog-x) { background: rgba(255,255,255,.85); }
.pf-top { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; text-align: center; margin-top: -48px; padding: 0 1.5rem; }
.pf-av { width: 96px; height: 96px; border-radius: 50%; border: 4px solid #fff; overflow: hidden; display: grid; place-items: center; background: linear-gradient(135deg, var(--ardent-red), var(--ardent-coral)); color: #fff; font-size: 2.2rem; font-weight: 800; box-shadow: 0 6px 18px rgba(19,51,65,.18); }
.pf-av img { width: 100%; height: 100%; object-fit: cover; }
.pf-top h2 { margin: .7rem 0 0; font-size: 1.2rem; }
.nick { font-weight: 600; color: var(--muted); }
.pos { margin: .15rem 0 0; font-size: .78rem; letter-spacing: .03em; color: var(--muted); text-transform: uppercase; }
.verified { display: inline-flex; align-items: center; gap: .3rem; margin-top: .6rem; padding: .25rem .65rem; border-radius: 999px; background: #eef7f1; color: #1d7a46; font-size: .75rem; font-weight: 700; }
.pf-sec { margin: 1.1rem 1.5rem 0; }
.pf-sec h3 { margin: 0 0 .35rem; font-size: .72rem; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
.pf-sec dl { margin: 0; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
.pf-sec dl > div { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: .75rem; padding: .6rem .85rem; font-size: .88rem; }
.pf-sec dl > div + div { border-top: 1px solid var(--border); }
.pf-sec dt { font-weight: 700; }
.pf-sec dd { margin: 0; overflow-wrap: anywhere; }
.pf-sec a { color: inherit; }
.pf-sec a:hover { color: var(--ardent-red); }
.empty { margin: 1.25rem 1.5rem 0; }
.pf-enter-active, .pf-leave-active { transition: opacity .15s; }
.pf-enter-from, .pf-leave-to { opacity: 0; }
@media (max-width: 480px) {
  .pf-overlay { padding: .75rem; }
  .pf-card { max-height: calc(100vh - 1.5rem); max-height: calc(100dvh - 1.5rem); }
  .pf-top { padding: 0 1rem; }
  .pf-sec { margin: 1rem 1rem 0; }
  .pf-sec dl > div { grid-template-columns: minmax(0, 1fr); gap: .05rem; padding: .5rem .8rem; }
  .pf-sec dt { font-size: .76rem; color: var(--muted); }
}
</style>
