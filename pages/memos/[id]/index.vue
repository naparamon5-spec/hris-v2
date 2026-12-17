<template>
  <div>
    <NuxtLink to="/memos" class="back">‹ Back</NuxtLink>
    <p v-if="!memo" class="state" :class="{ bad: error }">{{ error || 'Loading…' }} <a v-if="error" href="#" @click.prevent="load">Try again</a></p>
    <div v-else>
      <div class="page-head">
        <div>
          <h1>{{ memo.memoNo || 'Draft memo' }} <span class="badge" :class="`badge-${MEMO_STATUS[memo.status].tone}`">{{ MEMO_STATUS[memo.status].label }}</span></h1>
          <p>{{ [memo.employee.name, memo.type?.name].filter(Boolean).join(' · ') }}</p>
        </div>
        <div class="head-actions">
          <template v-if="memo.status === 'draft'">
            <button class="btn btn-danger" :disabled="busy" @click="remove">Delete</button>
            <NuxtLink :to="`/memos/${id}/edit`" class="btn btn-ghost">Edit</NuxtLink>
            <button class="btn btn-primary" :disabled="busy" :aria-busy="busy" @click="issue">Issue</button>
          </template>
          <template v-else>
            <button v-if="memo.status === 'issued'" class="btn btn-danger" :disabled="busy" @click="ask('cancel')">Cancel memo</button>
            <NuxtLink v-if="memo.status === 'issued'" :to="{ path: '/memos/new', query: { follows: id } }" class="btn btn-ghost">Follow up</NuxtLink>
            <NuxtLink :to="`/memos/${id}/print`" class="btn btn-primary"><AppIcon name="download" :size="16" /> Print / PDF</NuxtLink>
          </template>
        </div>
      </div>

      <div v-if="problems.length" class="problems" role="alert">
        <b>Finish these before issuing</b>
        <ul><li v-for="p in problems" :key="p">{{ p }}</li></ul>
        <NuxtLink :to="`/memos/${id}/edit`">Edit the draft</NuxtLink>
      </div>
      <p v-if="memo.status === 'cancelled'" class="problems">
        <b>Cancelled by {{ memo.cancelledBy?.name }} on {{ appraisalDate(memo.cancelledAt) }}.</b> {{ memo.cancelReason }}
      </p>

      <div class="cols">
        <div class="card"><MemoSheet :memo="memo" /></div>
        <div class="side">
          <div v-if="memo.remarks" class="card"><h2>HR remarks</h2><p class="m small">Internal, never printed</p><p class="pre">{{ memo.remarks }}</p></div>
          <div v-if="linked.length" class="card">
            <h2>Same incident</h2>
            <ul class="links">
              <li v-for="m in linked" :key="m.id">
                <NuxtLink :to="`/memos/${m.id}`">{{ m.memoNo || 'Draft' }}</NuxtLink>
                <span>{{ m.type?.name }}</span>
                <small class="m">{{ [memoDay(m.memoDate), MEMO_STATUS[m.status].label].filter(Boolean).join(' · ') }}</small>
              </li>
            </ul>
          </div>
          <div class="card">
            <h2>History</h2>
            <p v-if="!events" class="m small">{{ eventsError || 'Loading…' }}</p>
            <ul v-else class="links">
              <li v-for="e in events" :key="e.id">
                <b>{{ EVENTS[e.eventType] || e.eventType }}</b>
                <small class="m">{{ e.actor.name }}, {{ appraisalDate(e.createdAt, true) }}</small>
                <small v-for="w in e.payload?.warnings || []" :key="w">{{ w }}</small>
                <small v-if="e.payload?.reason">Reason: {{ e.payload.reason }}</small>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>

    <AppDialog v-if="dialog === 'warn'" title="Check this first" confirm-text="Issue anyway" :busy="busy" :error="dialogError" @close="dialog = ''" @submit="send('issue')">
      <ul class="warnings"><li v-for="w in warnings" :key="w">{{ w }}</li></ul>
      <div class="field"><label for="mw-reason">Reason for continuing</label><textarea id="mw-reason" v-model="reason" class="input" rows="3" maxlength="1000" required /></div>
    </AppDialog>
    <AppDialog v-if="dialog === 'cancel'" title="Cancel this memo" confirm-text="Cancel memo" danger :busy="busy" :error="dialogError" @close="dialog = ''" @submit="send('cancel')">
      <p class="m">{{ memo.memoNo }} stays on record, marked as cancelled, and no longer counts as an offense. This can't be undone.</p>
      <div class="field"><label for="mc-reason">Reason</label><textarea id="mc-reason" v-model="reason" class="input" rows="3" maxlength="1000" required /></div>
    </AppDialog>
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
const EVENTS = { created: 'Draft created', updated: 'Draft changed', issued: 'Issued', cancelled: 'Cancelled', opened: 'Opened', printed: 'Printed' }
const id = String(useRoute().params.id)
const api = useApi()
const { confirm } = useConfirm()
const memo = ref(null)
const error = ref('')
const events = ref(null)
const eventsError = ref('')
const loadEvents = async () => {
  try { events.value = await api(`/memos/${id}/events`) } catch (e) { eventsError.value = apiError(e, 'Unable to load the history.') }
}
const load = async () => {
  error.value = ''
  try {
    memo.value = await api(`/memos/${id}`)
    loadEvents()
  } catch (e) {
    error.value = apiError(e, 'Unable to open this memo.')
  }
}
onMounted(load)
const linked = computed(() => [...memo.value.follows].reverse().concat(memo.value.followUps))

const toast = ref('')
const flash = (m) => { toast.value = ''; nextTick(() => { toast.value = m }) }
const busy = ref(false)
const dialog = ref('')
const dialogError = ref('')
const reason = ref('')
const problems = ref([])
const warnings = ref([])
const ask = (name) => { reason.value = ''; dialogError.value = ''; dialog.value = name }

const send = async (action, body = { reason: reason.value }) => {
  if (busy.value) return
  busy.value = true
  dialogError.value = ''
  problems.value = []
  try {
    memo.value = await api(`/memos/${id}/${action}`, { method: 'POST', body })
    dialog.value = ''
    flash(action === 'issue' ? `${memo.value.memoNo} is issued and ready to print` : 'Memo cancelled')
    loadEvents()
  } catch (e) {
    const d = e?.data || {}
    if (d.warnings) { warnings.value = d.warnings; if (dialog.value !== 'warn') ask('warn') }
    else if (d.errors) { problems.value = d.errors; dialog.value = '' }
    else if (dialog.value) dialogError.value = apiError(e, 'Unable to save.')
    else flash(`Unable to continue. ${apiError(e, '')}`)
  } finally {
    busy.value = false
  }
}
const issue = async () => {
  if (await confirm({ title: 'Issue this memo?', message: 'It gets its number and can’t be changed after this. The employee is not notified: print it and hand it over.', confirmText: 'Issue' })) await send('issue', {})
}
const remove = async () => {
  if (!(await confirm({ title: 'Delete this draft?', message: 'This can’t be undone.', confirmText: 'Delete', tone: 'danger', icon: 'doc' }))) return
  busy.value = true
  try {
    await api(`/memos/${id}/remove`, { method: 'POST' })
    await navigateTo('/memos')
  } catch (e) {
    flash(apiError(e, 'Unable to delete the draft.'))
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
h1 .badge { vertical-align: middle; letter-spacing: 0; }
h2 { font-size: 1rem; }
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 1rem; align-items: start; }
.cols > .card { padding: 2rem; }
.side { display: grid; gap: 1rem; }
.small { font-size: .78rem; margin: .2rem 0 0; }
.pre { white-space: pre-wrap; overflow-wrap: anywhere; font-size: .86rem; margin: .6rem 0 0; }
.links { list-style: none; margin: .7rem 0 0; padding: 0; display: grid; gap: .7rem; font-size: .85rem; max-height: 340px; overflow-y: auto; }
.links li { display: flex; flex-direction: column; overflow-wrap: anywhere; }
.links a { font-weight: 700; }
.links small { font-size: .76rem; }
.problems { margin: 0 0 1rem; padding: .8rem 1rem; border-radius: 12px; background: #fff6f6; border: 1px solid #f6c6c7; font-size: .86rem; overflow-wrap: anywhere; }
.problems ul { margin: .4rem 0; padding-left: 1.2rem; }
.warnings { margin: 0 0 1rem; padding-left: 1.2rem; font-size: .9rem; }
.input { width: 100%; }
@media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) { .cols > .card { padding: 1.1rem; } }
</style>
