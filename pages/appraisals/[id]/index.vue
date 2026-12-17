<template>
  <div>
    <NuxtLink :to="fromHr && cycle ? `/appraisal-admin/${cycle.id}` : '/appraisals'" class="back">‹ Back</NuxtLink>
    <p v-if="loading" class="state">Loading…</p>
    <p v-else-if="!appraisal" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>

    <div v-else class="sheet">
      <!-- Who and what, progress, and where each rating stands -->
      <div class="card head">
        <div class="who">
          <div>
            <h1>{{ visibility.isSubject ? cycle.name : appraisal.employee.name }}</h1>
            <p class="m">{{ subtitle }}</p>
          </div>
          <NuxtLink v-if="visibility.released" :to="`/appraisals/${id}/print`" class="btn btn-ghost btn-sm"><AppIcon name="download" :size="15" /> Print / PDF</NuxtLink>
        </div>
        <ul class="raters">
          <li v-for="r in appraisal.raters" :key="r.id">
            <small>{{ RATER_LABELS[r.role] }}</small>
            <b>{{ r.employee.name }}</b>
            <span class="badge" :class="`badge-${RATER_STATUS[r.status].tone}`">{{ RATER_STATUS[r.status].label }}</span>
          </li>
        </ul>
        <p v-if="notice" class="notice">{{ notice }}</p>
      </div>

      <AppraisalHrPanel
        v-if="visibility.canManage" :appraisal="appraisal" :cycle="cycle"
        @changed="async (m) => { await load(); flash(m) }" @failed="flash" @removed="navigateTo(`/appraisal-admin/${cycle.id}`)"
      />

      <!-- Result, once released -->
      <div v-if="visibility.released && appraisal.displayScore !== null" class="card result">
        <div class="final">
          <small class="m">{{ visibility.isSubject ? 'Your result' : 'Result' }}</small>
          <strong>{{ appraisalScore(appraisal.displayScore) }}</strong>
          <span>{{ appraisal.finalBand?.label }}</span>
          <small class="m">out of {{ appraisalScore(appraisal.scoreScale.max) }}</small>
        </div>
        <div class="sign">
          <p v-if="appraisal.isOverridden"><b>Adjusted by HR:</b> {{ appraisal.overrideReason }}</p>
          <template v-if="visibility.isSubject && !appraisal.acknowledgedAt">
            <p>Please confirm that you have seen this result. This does not mean you agree: add a comment if you don't.</p>
            <textarea v-model="ackComment" class="input" rows="2" maxlength="10000" aria-label="Comment on your result" placeholder="Comment (optional)" />
            <button class="btn btn-primary" :disabled="busy" :aria-busy="busy" @click="doAcknowledge">Acknowledge</button>
          </template>
          <p v-else-if="appraisal.acknowledgedAt">
            Acknowledged by {{ appraisal.employee.name }} on {{ appraisalDate(appraisal.acknowledgedAt) }}.
            <em v-if="appraisal.acknowledgementComment">“{{ appraisal.acknowledgementComment }}”</em>
          </p>
          <p v-else class="m">Waiting for {{ appraisal.employee.name }} to acknowledge.</p>
        </div>
      </div>

      <!-- The form -->
      <section v-for="s in form.sections" :id="`section-${s.id}`" :key="s.id" class="card sec">
        <div class="sec-head">
          <h2>{{ s.title }}</h2>
          <span class="m">{{ s.isScored ? `${s.weight}% of the score` : 'Not scored' }}</span>
        </div>
        <p v-if="s.description" class="m sec-desc">{{ s.description }}</p>
        <details v-if="guideOf(s)" class="guide">
          <summary>What each mark means</summary>
          <dl><template v-for="o in guideOf(s)" :key="o.id"><dt>{{ o.label }}</dt><dd>{{ o.description }}</dd></template></dl>
        </details>

        <AppraisalQuestion
          v-for="q in s.items" :key="q.id" :q="q" :answer="isMine(q) ? answers[q.id] : null" :readonly="!editable || !isMine(q)"
          :reason="editable && isMine(q) ? needsReason(q) : ''" :others="othersOf(q)" :removable="q.isCustom && canEditIndicators"
          @change="setAnswer(q.id, $event)" @remove="doRemove(q)"
        />
        <p v-if="!s.items.length" class="m none">
          {{ canEditIndicators ? 'No indicators yet. Add what this employee is rated on.' : 'No indicators yet. The immediate head adds them for each employee.' }}
        </p>
        <form v-if="s.allowsCustomItems && canEditIndicators" class="add" @submit.prevent="doAdd(s)">
          <input v-model="drafts[s.id]" class="input" maxlength="500" :aria-label="`New indicator for ${s.title}`" placeholder="Close month-end within 3 working days">
          <button class="btn btn-ghost" :disabled="busy || !drafts[s.id]?.trim()"><AppIcon name="plus" :size="15" /> Add indicator</button>
        </form>
      </section>

      <!-- Overall comments -->
      <div v-if="editable || comments.length" class="card sec">
        <h2>Overall comment</h2>
        <textarea v-if="editable" class="input" rows="3" maxlength="10000" :value="overallComment" aria-label="Overall comment" placeholder="Anything to add for the record (optional)" @input="setOverall($event.target.value)" />
        <p v-for="r in comments" :key="r.id" class="comment"><small class="m">{{ RATER_LABELS[r.role] }}</small>{{ r.overallComment }}</p>
      </div>

      <!-- Submit -->
      <div v-if="editable" class="card finish">
        <div class="prog">
          <div class="track" role="progressbar" aria-label="Required questions answered" :aria-valuenow="progress.done" aria-valuemin="0" :aria-valuemax="progress.total"><i :style="{ width: progress.pct + '%' }" /></div>
          <span>{{ progress.done }} of {{ progress.total }} required answered</span>
          <span class="saved" :class="{ bad: saveError }" role="status">
            {{ saveLabel }} <a v-if="saveError" href="#" @click.prevent="save">Try again</a>
          </span>
        </div>
        <div v-if="blockers.length" class="left">
          <b>Left to do before you can submit</b>
          <ul>
            <li v-for="b in blockers.slice(0, showAll ? undefined : 4)" :key="b.id + b.text">
              <a v-if="b.id" :href="`#${b.id}`" @click.prevent="goTo(b.id)">{{ b.text }}</a><template v-else>{{ b.text }}</template>
            </li>
          </ul>
          <a v-if="blockers.length > 4 && !showAll" href="#" @click.prevent="showAll = true">Show {{ blockers.length - 4 }} more</a>
        </div>
        <button class="btn btn-primary" :disabled="busy || !!blockers.length" :aria-busy="busy" @click="doSubmit">Submit</button>
      </div>
    </div>
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
// One appraisal, as this viewer may see it: the server already left out everything else.
const route = useRoute()
const id = String(route.params.id)
// HR came from the cycle's list, so Back returns there.
const fromHr = route.query.from === 'hr'
const {
  loading, error, load, appraisal, form, cycle, myRater, role, editable, visibility,
  answers, overallComment, setAnswer, setOverall, save, saving, saveError, savedOnce, hasUnsaved,
  isMine, needsReason, progress, blockers, canEditIndicators,
  submit, acknowledge, addIndicator, removeIndicator
} = useAppraisalForm(id)
const { confirm } = useConfirm()

const toast = ref('')
const flash = (m) => { toast.value = ''; nextTick(() => { toast.value = m }) }
const busy = ref(false)
const act = async (fn, done) => {
  if (busy.value) return
  busy.value = true
  const problem = await fn()
  busy.value = false
  flash(problem ? (problem.startsWith('Unable') ? problem : `Unable to continue. ${problem}`) : done)
  return !problem
}

const subtitle = computed(() => {
  const e = appraisal.value.employee
  return (visibility.value.isSubject ? [appraisalPeriod(cycle.value)] : [e.position, e.department, cycle.value.name]).filter(Boolean).join(' · ')
})
const notice = computed(() => {
  if (visibility.value.released) return ''
  if (myRater.value?.status === 'submitted') return `You submitted your rating. ${APPRAISAL_STATUS[appraisal.value.status].label}.`
  if (myRater.value?.blockedReason) return myRater.value.blockedReason
  if (visibility.value.selfHiddenUntilSubmitted) return `${appraisal.value.employee.name}'s own rating stays hidden until they submit it.`
  return ''
})
const saveLabel = computed(() => {
  if (saving.value) return 'Saving…'
  if (saveError.value) return `Not saved. ${saveError.value}`
  if (hasUnsaved.value) return 'Not saved yet'
  return savedOnce.value ? 'All answers saved' : 'Answers save as you go'
})

// The section's marks, spelled out once instead of under every question.
const guideOf = (s) => {
  const scale = s.items.find(q => q.itemType === 'rating')?.scale
  const list = (scale?.options || []).filter(o => !o.isNa && o.description)
  return list.length ? list : null
}
const raterRole = computed(() => Object.fromEntries(appraisal.value.raters.map(r => [r.id, r.role])))
const byQuestion = computed(() => {
  const map = {}
  for (const r of appraisal.value.responses) {
    if (r.raterId === myRater.value?.id) continue
    (map[r.questionId] ||= []).push({ ...r, role: raterRole.value[r.raterId] })
  }
  return map
})
const othersOf = (q) => byQuestion.value[q.id] || []
const comments = computed(() => appraisal.value.raters.filter(r => r.overallComment && !(editable.value && r.id === myRater.value.id)))

const showAll = ref(false)
const goTo = (anchor) => {
  const el = document.getElementById(anchor)
  el?.scrollIntoView({ block: 'start' })
  el?.querySelector('input:not(:disabled), textarea')?.focus({ preventScroll: true })
}

const drafts = reactive({})
const doAdd = (s) => act(() => addIndicator(s.id, drafts[s.id]), 'Indicator saved').then((ok) => { if (ok) drafts[s.id] = '' })
const doRemove = async (q) => {
  if (!(await confirm({ title: 'Remove this indicator?', message: `“${q.label}” and any answers to it will be removed.`, confirmText: 'Remove', tone: 'danger', icon: 'doc' }))) return
  await act(() => removeIndicator(q.id), 'Indicator removed')
}
const doSubmit = async () => {
  const ok = await confirm({
    title: 'Submit your rating?',
    message: role.value === 'self' ? 'You can’t change it afterwards unless HR reopens it.' : `Your rating of ${appraisal.value.employee.name} can’t be changed afterwards unless HR reopens it.`,
    confirmText: 'Submit'
  })
  if (ok && await act(submit, 'Your rating was sent')) window.scrollTo({ top: 0 })
}
const ackComment = ref('')
const doAcknowledge = () => act(() => acknowledge(ackComment.value), 'Result acknowledged and saved')
</script>

<style scoped>
.sheet { max-width: 900px; display: grid; gap: 1rem; }
.sheet > * { min-width: 0; }
h2 { font-size: 1.05rem; }
.who { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.who > div { min-width: 0; overflow-wrap: anywhere; }
.who h1 { font-size: 1.45rem; line-height: 1.25; }
.who p { margin: .25rem 0 0; font-size: .88rem; }
.who .btn { flex: none; }
.raters { list-style: none; margin: 1.1rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: .9rem; }
.raters li { display: flex; flex-direction: column; align-items: flex-start; gap: .15rem; min-width: 0; font-size: .86rem; overflow-wrap: anywhere; }
.raters small { color: var(--muted); font-size: .74rem; font-weight: 600; }
.raters .badge { margin-top: .2rem; }
.notice { margin: 1.1rem 0 0; padding: .7rem .9rem; border-radius: 12px; background: #f1f5f7; font-size: .86rem; font-weight: 500; }
.result { display: flex; gap: 1.75rem; align-items: center; }
.final { flex: none; display: flex; flex-direction: column; min-width: 130px; }
.final strong { font-size: 2.6rem; font-weight: 800; line-height: 1.1; letter-spacing: -.03em; }
.final span { font-weight: 700; font-size: .9rem; }
.sign { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: .6rem; font-size: .88rem; }
.sign p { margin: 0; overflow-wrap: anywhere; }
.sign .input { width: 100%; min-height: 64px; }
.sec { scroll-margin-top: 90px; }
.sec-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: .25rem 1rem; }
.sec-head span { font-size: .82rem; font-weight: 600; }
.sec-desc { margin: .25rem 0 0; font-size: .85rem; }
.guide { margin: .7rem 0 .9rem; font-size: .84rem; }
.guide summary { cursor: pointer; font-weight: 600; color: var(--ardent-red); width: fit-content; }
.guide dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .35rem .9rem; margin: .6rem 0 0; }
.guide dt { font-weight: 800; }
.guide dd { margin: 0; color: var(--muted); }
.none { margin: .9rem 0 0; font-size: .86rem; }
.add { display: flex; gap: .6rem; padding-top: 1rem; border-top: 1px solid var(--border); margin-top: .9rem; }
.add .input { flex: 1; }
.add .btn { flex: none; }
.sec > .input { width: 100%; margin-top: .8rem; }
.comment { margin: .8rem 0 0; font-size: .88rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.comment small { display: block; font-weight: 700; }
.finish { display: flex; flex-direction: column; align-items: flex-start; gap: 1rem; }
.prog { width: 100%; display: flex; flex-wrap: wrap; justify-content: space-between; gap: .4rem 1rem; font-size: .84rem; font-weight: 600; }
.track { flex: 1 0 100%; height: 8px; border-radius: 99px; background: #eef0f2; overflow: hidden; }
.track i { display: block; height: 100%; border-radius: 99px; background: var(--ardent-navy); transition: width .2s; }
.saved { color: var(--muted); font-weight: 500; }
.saved.bad { color: var(--ardent-alert); font-weight: 600; }
.left { font-size: .86rem; }
.left ul { margin: .4rem 0; padding-left: 1.1rem; }
.left li { margin: .2rem 0; overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .result { flex-direction: column; align-items: stretch; gap: 1rem; }
  .add { flex-direction: column; }
  .finish > .btn, .sign .btn { width: 100%; }
}
</style>
