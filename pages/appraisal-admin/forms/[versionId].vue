<template>
  <div>
    <NuxtLink to="/appraisal-admin/forms" class="back">‹ Back</NuxtLink>
    <p v-if="loading" class="state">Loading…</p>
    <p v-else-if="!saved" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>

    <form v-else class="body" novalidate @submit.prevent="save">
      <div class="page-head">
        <div>
          <h1>{{ saved.templateName }}</h1>
          <p>Version {{ saved.versionNo }} <span class="badge" :class="`badge-${FORM_STATUS[saved.status].tone}`">{{ FORM_STATUS[saved.status].label }}</span></p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-ghost" :disabled="busy" @click="copy">Copy to new version</button>
          <button type="button" class="btn btn-ghost" :disabled="busy || !dirty" @click="save">Save</button>
          <button v-if="saved.status === 'draft'" type="button" class="btn btn-primary" :disabled="busy" :aria-busy="busy" @click="publish">Publish</button>
        </div>
      </div>
      <p v-if="saved.status === 'published'" class="info">This form is published. You can fix wording here. Once people have rated on it, anything that changes scores goes into a new version.</p>
      <div v-if="problems.length" class="problems" role="alert">
        <b>{{ problemTitle }}</b>
        <ul><li v-for="p in problems" :key="p">{{ p }}</li></ul>
      </div>

      <section v-for="(s, si) in d.sections" :key="s.key" class="card sec">
        <div class="sec-top">
          <button type="button" class="fold" :aria-expanded="!closed.has(s.key)" @click="closed.has(s.key) ? closed.delete(s.key) : closed.add(s.key)">
            <AppIcon name="chevron" :size="16" :class="{ down: !closed.has(s.key) }" />
            <b>{{ s.title || 'New section' }}</b>
            <span class="m">{{ s.isScored ? `${s.weight || 0}%` : 'Not scored' }}, {{ s.items.length }} {{ s.items.length === 1 ? 'question' : 'questions' }}</span>
          </button>
          <div class="move">
            <button type="button" :disabled="!si" :aria-label="`Move ${s.title} up`" @click="move(d.sections, si, -1)">↑</button>
            <button type="button" :disabled="si === d.sections.length - 1" :aria-label="`Move ${s.title} down`" @click="move(d.sections, si, 1)">↓</button>
            <button type="button" class="rm" @click="d.sections.splice(si, 1)">Remove</button>
          </div>
        </div>

        <template v-if="!closed.has(s.key)">
          <div class="row">
            <div class="field grow"><label :for="`s-t${s.key}`">Section title</label><input :id="`s-t${s.key}`" v-model="s.title" class="input" maxlength="255" required></div>
            <div v-if="s.isScored" class="field tiny"><label :for="`s-w${s.key}`">Weight %</label><input :id="`s-w${s.key}`" v-model="s.weight" class="input" type="number" min="0" max="100" step="any"></div>
          </div>
          <div class="field"><label :for="`s-d${s.key}`">Description</label><input :id="`s-d${s.key}`" v-model="s.description" class="input"></div>
          <div class="checks">
            <label><input v-model="s.isScored" type="checkbox"> Counts in the score</label>
            <label><input v-model="s.objective" type="checkbox"> One figure from HR's records, not split by rater</label>
            <label><input v-model="s.allowsCustomItems" type="checkbox"> Heads add KPI/KRA rows for each employee</label>
          </div>
          <div v-if="s.allowsCustomItems && !s.items.some(q => q.itemType === 'rating')" class="row">
            <div class="field grow"><label :for="`s-sc${s.key}`">Rating scale for those rows</label><AppSelect :id="`s-sc${s.key}`" v-model="s.defaultScaleId" :options="scaleOptions" full /></div>
            <div class="field"><span class="lbl">Rated by</span><div class="checks"><label v-for="r in ROLES" :key="r"><input v-model="s.defaultRatedBy" type="checkbox" :value="r"> {{ RATER_LABELS[r] }}</label></div></div>
          </div>

          <div v-for="(q, qi) in s.items" :key="q.key" class="item">
            <div class="row">
              <div class="field grow"><label :for="`q-l${q.key}`">Question {{ qi + 1 }}</label><textarea :id="`q-l${q.key}`" v-model="q.label" class="input" rows="2" maxlength="500" /></div>
              <div class="move">
                <button type="button" :disabled="!qi" :aria-label="`Move question ${qi + 1} up`" @click="move(s.items, qi, -1)">↑</button>
                <button type="button" :disabled="qi === s.items.length - 1" :aria-label="`Move question ${qi + 1} down`" @click="move(s.items, qi, 1)">↓</button>
                <button type="button" class="rm" :aria-label="`Remove question ${qi + 1}`" @click="s.items.splice(qi, 1)">Remove</button>
              </div>
            </div>
            <div class="row">
              <div class="field"><label :for="`q-t${q.key}`">Answer</label><AppSelect :id="`q-t${q.key}`" v-model="q.itemType" :options="TYPES" full /></div>
              <div v-if="q.itemType === 'rating'" class="field grow"><label :for="`q-s${q.key}`">Rating scale</label><AppSelect :id="`q-s${q.key}`" v-model="q.scaleId" :options="scaleOptions" full /></div>
              <div class="field"><span class="lbl">Answered by</span><div class="checks"><label v-for="r in ROLES" :key="r"><input v-model="q.ratedBy" type="checkbox" :value="r"> {{ RATER_LABELS[r] }}</label></div></div>
            </div>
            <details>
              <summary>More settings</summary>
              <div class="row">
                <div class="field grow"><label :for="`q-h${q.key}`">Heading above the question</label><input :id="`q-h${q.key}`" v-model="q.helpText" class="input" placeholder="PARTNERSHIP"></div>
                <div class="field"><label :for="`q-c${q.key}`">Code</label><input :id="`q-c${q.key}`" v-model="q.code" class="input" maxlength="255"></div>
              </div>
              <div v-if="q.itemType === 'rating'" class="row">
                <div class="field tiny"><label :for="`q-w${q.key}`">Weight</label><input :id="`q-w${q.key}`" v-model="q.weight" class="input" type="number" min="0" step="any"></div>
                <div class="field"><label :for="`q-a${q.key}`">Reason needed from this mark up</label><input :id="`q-a${q.key}`" v-model="q.requiresCommentAbove" class="input" type="number" min="0" step="any"></div>
                <div class="field"><label :for="`q-b${q.key}`">Reason needed from this mark down</label><input :id="`q-b${q.key}`" v-model="q.requiresCommentBelow" class="input" type="number" min="0" step="any"></div>
              </div>
              <div class="checks">
                <label><input v-model="q.isRequired" type="checkbox"> Required</label>
                <label v-if="q.itemType === 'rating'"><input v-model="q.isScored" type="checkbox"> Counts in the score</label>
              </div>
              <p class="m hint">Weight is relative to the other questions in this section. The code links this question to the same one in other versions, so answers can carry over.</p>
            </details>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" @click="addItem(s)"><AppIcon name="plus" :size="14" /> Add question</button>
        </template>
      </section>
      <div class="add-sec">
        <button type="button" class="btn btn-ghost" @click="addSection"><AppIcon name="plus" :size="16" /> Add section</button>
        <span :class="weightTotal === 100 ? 'm' : 'warn'">Scored sections add up to {{ weightTotal }}%{{ weightTotal === 100 ? '' : ', not 100%' }}</span>
      </div>

      <section class="card sec">
        <h2>Grades</h2>
        <div class="row">
          <div class="field tiny"><label for="sc-min">Lowest score</label><input id="sc-min" v-model="d.scoreScale.min" class="input" type="number" step="any"></div>
          <div class="field tiny"><label for="sc-max">Highest score</label><input id="sc-max" v-model="d.scoreScale.max" class="input" type="number" step="any"></div>
        </div>
        <div v-for="(b, i) in d.bands" :key="b.key" class="row band">
          <div class="field grow"><label :for="`b-l${b.key}`">Grade</label><input :id="`b-l${b.key}`" v-model="b.label" class="input" maxlength="255"></div>
          <div class="field tiny"><label :for="`b-a${b.key}`">From</label><input :id="`b-a${b.key}`" v-model="b.minScore" class="input" type="number" step="any"></div>
          <div class="field tiny"><label :for="`b-z${b.key}`">To</label><input :id="`b-z${b.key}`" v-model="b.maxScore" class="input" type="number" step="any"></div>
          <div class="move"><button type="button" class="rm" :aria-label="`Remove grade ${b.label}`" @click="d.bands.splice(i, 1)">Remove</button></div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" @click="d.bands.push(withKey({ id: null, label: '', minScore: '', maxScore: '' }))"><AppIcon name="plus" :size="14" /> Add grade</button>
      </section>
    </form>
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
// The form editor. Works on a copy; Save sends the whole form and the server works out what changed.
const id = String(useRoute().params.versionId)
const api = useApi()
const { confirm } = useConfirm()
const ROLES = ['self', 'supervisor', 'hr']
const TYPES = [
  { value: 'rating', label: 'A mark' }, { value: 'text', label: 'Text' }, { value: 'number', label: 'A number' },
  { value: 'goal', label: 'A goal' }, { value: 'acknowledgement', label: 'A confirmation' }
]

const saved = ref(null)
const scales = ref([])
const d = reactive({ sections: [], bands: [], scoreScale: { min: 1, max: 4 } })
const loading = ref(true)
const error = ref('')
let keys = 0
const withKey = (x) => ({ ...x, key: ++keys })

// The form as the API takes it. Also how unsaved changes are noticed.
const payloadOf = (form) => ({
  scoreScale: { min: form.scoreScale.min, max: form.scoreScale.max },
  sections: form.sections.map(s => ({
    ...(s.id ? { id: s.id } : {}), title: s.title, description: s.description || '', weight: s.weight, isScored: s.isScored,
    objective: s.objective, allowsCustomItems: s.allowsCustomItems, defaultScaleId: s.defaultScaleId || null,
    defaultRatedBy: s.defaultRatedBy?.length ? s.defaultRatedBy : null,
    items: s.items.map(q => ({
      ...(q.id ? { id: q.id } : {}), label: q.label, helpText: q.helpText || '', code: q.code || '', itemType: q.itemType,
      scaleId: q.itemType === 'rating' ? q.scaleId || null : null, weight: q.weight, isScored: q.itemType === 'rating' && q.isScored, isRequired: q.isRequired,
      requiresCommentAbove: blank(q.requiresCommentAbove), requiresCommentBelow: blank(q.requiresCommentBelow), ratedBy: q.ratedBy
    }))
  })),
  bands: form.bands.map(b => ({ ...(b.id ? { id: b.id } : {}), label: b.label, minScore: b.minScore, maxScore: b.maxScore }))
})
const blank = (v) => (v === '' || v === undefined ? null : v)
const clean = ref('')
const dirty = computed(() => !!saved.value && JSON.stringify(payloadOf(d)) !== clean.value)

const show = (v) => {
  const copied = JSON.parse(JSON.stringify(v))
  saved.value = v
  d.scoreScale = copied.scoreScale
  d.sections = copied.sections.map(s => withKey({ ...s, defaultRatedBy: s.defaultRatedBy || [], items: s.items.map(withKey) }))
  d.bands = copied.bands.map(withKey)
  clean.value = JSON.stringify(payloadOf(d))
}
const load = async () => {
  error.value = ''
  try {
    const [v, s] = await Promise.all([api(`/appraisals/admin/versions/${id}`), api('/appraisals/admin/scales')])
    scales.value = s
    show(v)
    // Long forms open folded, so the outline is visible first.
    d.sections.forEach(x => { if (x.items.length) closed.add(x.key) })
  } catch (e) {
    error.value = apiError(e, 'Unable to open this form.')
  } finally {
    loading.value = false
  }
}
onMounted(load)

// ── Editing ─────────────────────────────────────────────────────────────────
const closed = reactive(new Set())
const used = computed(() => new Set(d.sections.flatMap(s => [s.defaultScaleId, ...s.items.map(q => q.scaleId)])))
const scaleOptions = computed(() => scales.value.filter(s => s.isActive || used.value.has(s.id)).map(s => ({ value: s.id, label: s.name })))
const weightTotal = computed(() => Math.round(d.sections.filter(s => s.isScored).reduce((n, s) => n + (Number(s.weight) || 0), 0) * 100) / 100)
const move = (list, i, by) => { const [x] = list.splice(i, 1); list.splice(i + by, 0, x) }
const addSection = () => d.sections.push(withKey({ id: null, title: '', description: '', weight: 0, isScored: true, objective: false, allowsCustomItems: false, defaultScaleId: null, defaultRatedBy: ['self', 'supervisor'], items: [] }))
// A new question starts like the one above it.
const addItem = (s) => {
  const last = s.items.at(-1)
  s.items.push(withKey({
    id: null, label: '', helpText: last?.helpText || '', code: '', itemType: last?.itemType || 'rating', scaleId: last?.scaleId || null, weight: 1,
    isScored: last ? last.isScored : s.isScored, isRequired: true, requiresCommentAbove: last?.requiresCommentAbove ?? null,
    requiresCommentBelow: last?.requiresCommentBelow ?? null, ratedBy: [...(last?.ratedBy || ['self', 'supervisor'])]
  }))
}

// ── Saving ──────────────────────────────────────────────────────────────────
const busy = ref(false)
const problems = ref([])
const problemTitle = ref('')
const toast = ref('')
const flash = (m) => { toast.value = ''; nextTick(() => { toast.value = m }) }
const fail = (e, fallback) => {
  const list = (e?.data || e?.response?._data)?.errors
  problemTitle.value = apiError(e, fallback)
  problems.value = Array.isArray(list) ? list : []
  if (problems.value.length) window.scrollTo({ top: 0 })
  else flash(problemTitle.value.startsWith('Unable') ? problemTitle.value : `Unable to save. ${problemTitle.value}`)
}
const working = async (fn, fallback) => {
  if (busy.value) return false
  busy.value = true
  problems.value = []
  try { return await fn() } catch (e) { fail(e, fallback); return false } finally { busy.value = false }
}
const structure = `/appraisals/admin/versions/${id}/structure`

// true once saved.
const store = async () => {
  const body = payloadOf(d)
  if (saved.value.status !== 'draft') {
    const report = await api(`${structure}/preview`, { method: 'POST', body })
    if (report.requiresNewVersion) {
      const reasons = [...new Set(report.changes.filter(c => c.impact === 'breaking').map(c => `${c.label}: ${c.reasons[0]}`))]
      const ok = await confirm({
        title: 'This needs a new version', confirmText: 'Copy with my changes', icon: 'doc',
        message: `People already have ratings on this form, so scores can't change under them. ${reasons.slice(0, 2).join(' ')}${reasons.length > 2 ? ` And ${reasons.length - 2} more.` : ''}`
      })
      if (ok) await copyTo(body)
      return false
    }
    if (report.impact !== 'cosmetic' && !(await confirm({ title: 'Save to the published form?', message: 'Nobody has rated on it yet. Anyone added to it from now on gets the changed form.', confirmText: 'Save' }))) return false
  }
  const r = await api(structure, { method: 'PUT', body })
  const open = d.sections.map(s => !closed.has(s.key))
  show(r.version)
  closed.clear()
  d.sections.forEach((s, i) => { if (!open[i]) closed.add(s.key) })
  return true
}
const save = () => working(async () => { if (await store()) flash('Form saved') }, 'Unable to save the form.')

// A copy has the same sections, questions and grades in the same order, under new ids.
const copyTo = async (body) => {
  const copyOf = await api(`/appraisals/admin/versions/${id}/clone`, { method: 'POST' })
  if (body) {
    const ids = new Map()
    const pair = (from, to) => from.forEach((x, i) => ids.set(x.id, to[i].id))
    pair(saved.value.sections, copyOf.sections)
    saved.value.sections.forEach((s, i) => pair(s.items, copyOf.sections[i].items))
    pair(saved.value.bands, copyOf.bands)
    const moved = (x) => (x.id ? { ...x, id: ids.get(x.id) } : x)
    await api(`/appraisals/admin/versions/${copyOf.id}/structure`, {
      method: 'PUT', body: { ...body, sections: body.sections.map(s => ({ ...moved(s), items: s.items.map(moved) })), bands: body.bands.map(moved) }
    })
  }
  clean.value = JSON.stringify(payloadOf(d))
  await navigateTo(`/appraisal-admin/forms/${copyOf.id}`)
}
const copy = async () => {
  const ok = await confirm({ title: 'Copy to a new version?', message: `You get an editable draft${dirty.value ? ' with your unsaved changes' : ''}. This version stays as it is, and so do the people on it.`, confirmText: 'Copy', icon: 'doc' })
  if (ok) await working(() => copyTo(dirty.value ? payloadOf(d) : null), 'Unable to copy the form.')
}
const publish = async () => {
  const ok = await confirm({ title: 'Publish this form?', message: 'Cycles can use it after this. Once people rate on it, its scoring can only change in a new version.', confirmText: 'Publish' })
  if (!ok) return
  await working(async () => {
    if (dirty.value && !(await store())) return
    show(await api(`/appraisals/admin/versions/${id}/publish`, { method: 'POST' }))
    d.sections.forEach(s => closed.add(s.key))
    flash('Form published and ready')
  }, 'Unable to publish the form.')
}

const warn = (e) => { if (dirty.value) e.preventDefault() }
onMounted(() => window.addEventListener('beforeunload', warn))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warn))
onBeforeRouteLeave(() => !dirty.value || confirm({ title: 'Leave without saving?', message: 'Your changes to this form will be lost.', confirmText: 'Leave', cancelText: 'Stay', tone: 'danger', icon: 'doc' }))
</script>

<style scoped>
.page-head { position: sticky; top: 0; z-index: 8; padding: .6rem 0; background: var(--bg); }
.page-head .badge { margin-left: .4rem; }
h2 { font-size: 1.05rem; margin-bottom: .9rem; }
.info { margin: 0 0 1rem; padding: .7rem .9rem; border-radius: 12px; background: #f1f5f7; font-size: .86rem; }
.problems { margin-bottom: 1rem; padding: .8rem 1rem; border-radius: 12px; background: #fff6f6; border: 1px solid #f6c6c7; font-size: .86rem; overflow-wrap: anywhere; }
.problems ul { margin: .4rem 0 0; padding-left: 1.2rem; }
.sec { margin-bottom: .8rem; }
.sec-top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
.fold { display: flex; align-items: center; flex-wrap: wrap; gap: .2rem .6rem; flex: 1; min-width: 0; padding: .2rem 0; border: 0; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; overflow-wrap: anywhere; }
.fold span { font-size: .82rem; }
.fold svg { flex: none; transition: transform .15s; }
.fold svg.down { transform: rotate(90deg); }
.sec-top + .row { margin-top: 1rem; }
.row { display: flex; flex-wrap: wrap; gap: 0 .9rem; }
.row > .field { flex: 0 1 220px; min-width: 0; }
.row > .field.grow { flex: 1 1 260px; }
.row > .field.tiny { flex: 0 0 110px; }
.input { width: 100%; }
textarea.input { min-height: 60px; }
.lbl { font-size: .78rem; font-weight: 600; color: var(--muted); }
.checks { display: flex; flex-wrap: wrap; gap: .4rem 1.1rem; font-size: .85rem; margin-bottom: 1rem; }
.field .checks { margin: 0; padding: .5rem 0; }
.checks label, .field .checks label { display: inline-flex; align-items: center; gap: .45rem; font-size: .85rem; font-weight: 500; color: var(--text); cursor: pointer; }
.item { border-top: 1px solid var(--border); padding: 1rem 0 .9rem; }
.item summary { cursor: pointer; width: fit-content; font-size: .82rem; font-weight: 600; color: var(--muted); }
.item details > .row { margin-top: .8rem; }
.hint { margin: 0; font-size: .78rem; }
.move { display: flex; align-items: center; gap: .25rem; flex: none; }
.row > .move { align-self: flex-start; margin-top: 1.6rem; }
.move button { min-width: 32px; height: 32px; padding: 0 .5rem; border: 0; border-radius: 8px; background: none; color: var(--muted); font: 600 .78rem 'Montserrat', sans-serif; cursor: pointer; }
.move button:hover:not(:disabled) { background: #f1f2f4; color: var(--text); }
.move button:disabled { opacity: .35; cursor: default; }
.move .rm:hover { color: var(--ardent-alert); }
.add-sec { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; margin: 0 0 1.2rem; font-size: .85rem; }
.warn { color: var(--ardent-alert); font-weight: 600; }
@media (max-width: 640px) {
  .page-head { position: static; }
  .sec-top { flex-direction: column; align-items: stretch; gap: .4rem; }
  .sec-top .move { justify-content: flex-end; }
  .fold b { flex: 1; }
  .fold span { flex: 1 0 100%; padding-left: 1.6rem; }
  .row > .move { margin: 0 0 .6rem; }
}
</style>
