// One open appraisal: the form, my answers, autosave and submit. State lives with the page,
// so nothing stays in memory for the next person who signs in on this computer.
const SAVE_DELAY = 1500
const blank = (v) => !String(v ?? '').trim()

export const useAppraisalForm = (id) => {
  const api = useApi()
  const data = ref(null)
  const loading = ref(true)
  const error = ref('')

  const appraisal = computed(() => data.value?.appraisal || null)
  const form = computed(() => data.value?.form || null)
  const cycle = computed(() => data.value?.cycle || null)
  const myRater = computed(() => data.value?.myRater || null)
  const role = computed(() => myRater.value?.role || null)
  const editable = computed(() => !!myRater.value && !myRater.value.blockedReason)
  const visibility = computed(() => appraisal.value?.visibility || {})

  // ── My answers, by question ───────────────────────────────────────────────
  const answers = reactive({})
  const overallComment = ref('')
  // question id -> edit number. A save only clears what did not change while it ran.
  const unsaved = reactive(new Map())
  const OVERALL = 'overall'
  let edits = 0
  let timer = null
  let running = null
  const saving = ref(false)
  const saveError = ref('')
  const savedOnce = ref(false)
  const hasUnsaved = computed(() => unsaved.size > 0)

  const load = async () => {
    error.value = ''
    try {
      const r = await api(`/appraisals/${id}/form`)
      data.value = r
      // Anything typed while this was loading is newer than what came back.
      if (!editable.value) unsaved.clear()
      for (const k of Object.keys(answers)) if (!unsaved.has(k)) delete answers[k]
      for (const a of r.appraisal.responses) {
        if (a.raterId !== r.myRater?.id || unsaved.has(a.questionId)) continue
        answers[a.questionId] = {
          optionId: a.optionId, numericValue: a.numericValue, textValue: a.textValue, comment: a.comment,
          isNa: a.isNa, needsReview: a.needsReview
        }
      }
      if (!unsaved.has(OVERALL)) overallComment.value = r.appraisal.raters.find(x => x.id === r.myRater?.id)?.overallComment || ''
    } catch (e) {
      error.value = apiError(e, 'Unable to open this appraisal.')
    } finally {
      loading.value = false
    }
  }

  const touch = (key) => {
    unsaved.set(key, ++edits)
    clearTimeout(timer)
    timer = setTimeout(save, SAVE_DELAY)
  }
  const setAnswer = (questionId, patch) => {
    if (!editable.value) return
    answers[questionId] = { ...(answers[questionId] || {}), ...patch, needsReview: false }
    touch(questionId)
  }
  const setOverall = (v) => {
    overallComment.value = v
    if (editable.value) touch(OVERALL)
  }

  const saveBatch = async () => {
    const batch = new Map(unsaved)
    const responses = [...batch.keys()].filter(k => k !== OVERALL).map(questionId => {
      const { optionId, numericValue, textValue, comment, isNa } = answers[questionId]
      return { questionId, optionId, numericValue, textValue, comment, isNa }
    })
    await api(`/appraisals/${id}/responses`, {
      method: 'PUT',
      body: { role: role.value, responses, ...(batch.has(OVERALL) ? { overallComment: overallComment.value } : {}) }
    })
    for (const [k, n] of batch) if (unsaved.get(k) === n) unsaved.delete(k)
  }

  // Saves everything waiting. Resolves to false when it could not.
  const save = () => {
    clearTimeout(timer)
    if (running) return running
    if (!unsaved.size) return Promise.resolve(true)
    running = (async () => {
      saving.value = true
      try {
        while (unsaved.size) await saveBatch()
        saveError.value = ''
        savedOnce.value = true
        return true
      } catch (e) {
        saveError.value = apiError(e, 'Unable to save your answers.')
        return false
      } finally {
        saving.value = false
      }
    })().finally(() => { running = null })
    return running
  }

  // ── What is left to do ────────────────────────────────────────────────────
  const isMine = (q) => !!role.value && (q.ratedBy || []).includes(role.value)
  const questions = computed(() => (form.value?.sections || []).flatMap(s => s.items).filter(isMine))
  const isAnswered = (q) => {
    const a = answers[q.id]
    if (!a) return false
    if (a.isNa) return true
    if (q.itemType === 'rating') return !!a.optionId
    if (q.itemType === 'number') return a.numericValue !== null && a.numericValue !== undefined && a.numericValue !== ''
    return !blank(a.textValue)
  }
  // 'top' / 'low' when the chosen mark needs a written reason that isn't there yet.
  const needsReason = (q) => {
    const a = answers[q.id]
    if (q.itemType !== 'rating' || !a?.optionId || a.isNa || !blank(a.comment)) return ''
    const value = q.scale?.options.find(o => o.id === a.optionId)?.value
    if (q.requiresCommentAbove !== null && value >= q.requiresCommentAbove) return 'top'
    if (q.requiresCommentBelow !== null && value <= q.requiresCommentBelow) return 'low'
    return ''
  }
  const progress = computed(() => {
    const required = questions.value.filter(q => q.isRequired)
    const done = required.filter(isAnswered).length
    return { done, total: required.length, pct: required.length ? Math.round((done / required.length) * 100) : 100 }
  })
  // Same checks as the server, so Submit explains itself before it is pressed.
  const blockers = computed(() => {
    if (!editable.value) return []
    const list = []
    for (const s of form.value?.sections || []) {
      if (s.allowsCustomItems && s.isScored && !s.items.length) {
        list.push({ id: `section-${s.id}`, text: role.value === 'supervisor' ? `${s.title}: add at least one indicator` : `${s.title}: your immediate head still has to add the indicators` })
      }
    }
    for (const q of questions.value) {
      const label = q.label.replace(/[.\s]+$/, '')
      if (q.isRequired && !isAnswered(q)) list.push({ id: `q-${q.id}`, text: `${label}: not answered` })
      else if (needsReason(q)) list.push({ id: `q-${q.id}`, text: `${label}: ${needsReason(q) === 'top' ? 'say what earned the top mark' : 'explain the low score'}` })
    }
    const self = appraisal.value.raters.find(r => r.role === 'self')
    if (role.value === 'supervisor' && cycle.value.requireSelfBeforeSupervisor && self && !['submitted', 'skipped'].includes(self.status)) {
      list.push({ id: '', text: `${appraisal.value.employee.name} has not submitted their self-assessment yet` })
    }
    return list
  })

  // ── Actions. Each returns an error message, or '' ─────────────────────────
  const run = async (fn, fallback) => {
    try {
      await fn()
      await load()
      return ''
    } catch (e) {
      return apiError(e, fallback)
    }
  }
  const submit = async () => {
    if (!(await save())) return saveError.value
    return run(() => api(`/appraisals/${id}/submit`, { method: 'POST', body: { role: role.value, overallComment: overallComment.value } }), 'Unable to submit.')
  }
  const acknowledge = (comment) =>
    run(() => api(`/appraisals/${id}/acknowledge`, { method: 'POST', body: { comment } }), 'Unable to acknowledge.')
  // Both reload the form, so waiting answers are saved first.
  const addIndicator = async (sectionId, label) => {
    if (!(await save())) return saveError.value
    return run(() => api(`/appraisals/${id}/items`, { method: 'POST', body: { sectionId, label } }), 'Unable to add the indicator.')
  }
  const removeIndicator = async (itemId) => {
    unsaved.delete(itemId)
    if (!(await save())) return saveError.value
    return run(() => api(`/appraisals/${id}/items/${itemId}/remove`, { method: 'POST' }), 'Unable to remove the indicator.')
  }

  // The immediate head (or HR) writes the KPI / KRA rows until someone has submitted.
  const canEditIndicators = computed(() => {
    const a = appraisal.value
    if (!a || a.releasedAt || !['draft', 'active'].includes(cycle.value?.status)) return false
    if (a.raters.some(r => ['self', 'supervisor'].includes(r.role) && r.status === 'submitted')) return false
    return !!visibility.value.canManage || (visibility.value.myRoles || []).includes('supervisor')
  })

  // ── Leaving the page ──────────────────────────────────────────────────────
  const { confirm } = useConfirm()
  const warn = (e) => { if (hasUnsaved.value) { save(); e.preventDefault() } }
  onMounted(() => { load(); window.addEventListener('beforeunload', warn) })
  onBeforeUnmount(() => { clearTimeout(timer); window.removeEventListener('beforeunload', warn) })
  onBeforeRouteLeave(async () => {
    if (!hasUnsaved.value || (await save())) return true
    return confirm({
      title: 'Leave without saving?', message: `Your latest answers are not saved. ${saveError.value}`,
      confirmText: 'Leave', cancelText: 'Stay', tone: 'danger', icon: 'doc'
    })
  })

  return {
    loading, error, load, appraisal, form, cycle, myRater, role, editable, visibility,
    answers, overallComment, setAnswer, setOverall, save, saving, saveError, savedOnce, hasUnsaved,
    isMine, isAnswered, needsReason, progress, blockers, canEditIndicators,
    submit, acknowledge, addIndicator, removeIndicator
  }
}
