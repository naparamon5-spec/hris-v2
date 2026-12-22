<template>
  <div>
    <NuxtLink to="/appraisal-admin" class="back">‹ Back</NuxtLink>
    <div class="body">
      <div class="page-head">
        <div><h1>Appraisal forms</h1><p>The forms people are rated on, and the marks they use.</p></div>
        <button v-if="tab === 'forms'" class="btn btn-primary" @click="openNew"><AppIcon name="plus" :size="16" /> New form</button>
        <button v-else class="btn btn-primary" @click="scale = null; dialog = 'scale'"><AppIcon name="plus" :size="16" /> New scale</button>
      </div>
      <div class="tabs">
        <button :class="{ on: tab === 'forms' }" @click="tab = 'forms'">Forms</button>
        <button :class="{ on: tab === 'scales' }" @click="tab = 'scales'">Rating scales</button>
      </div>

      <p v-if="loading" class="state">Loading…</p>
      <p v-else-if="error" class="state bad">{{ error }} <a href="#" @click.prevent="load">Try again</a></p>
      <div v-else-if="tab === 'forms'" class="list">
        <!-- The whole card opens the newest version (listed first); each version row opens its own. -->
        <div v-for="t in templates" :key="t.id" class="card" :class="{ form: t.versions.length }">
          <NuxtLink v-if="t.versions.length" :to="`/appraisal-admin/forms/${t.versions[0].id}`" class="name">{{ t.name }}</NuxtLink>
          <b v-else>{{ t.name }}</b>
          <p v-if="t.description" class="m">{{ t.description }}</p>
          <ul>
            <li v-for="v in t.versions" :key="v.id">
              <NuxtLink :to="`/appraisal-admin/forms/${v.id}`" class="ver">
                <b>Version {{ v.versionNo }}</b>
                <span class="badge" :class="`badge-${FORM_STATUS[v.status].tone}`">{{ FORM_STATUS[v.status].label }}</span>
                <small v-if="v.publishedAt" class="m">{{ appraisalDate(v.publishedAt) }}</small>
                <AppIcon name="chevron" :size="16" class="go" />
              </NuxtLink>
            </li>
          </ul>
        </div>
        <div v-if="!templates.length" class="card empty">No forms yet. Create one, or ask IT to import the PARS forms.</div>
      </div>
      <div v-else class="list">
        <button v-for="s in scales" :key="s.id" type="button" class="card scale" @click="scale = s; dialog = 'scale'">
          <b>{{ s.name }}</b>
          <span class="m">{{ s.options.map(o => o.label).join(', ') }}{{ s.allowNa ? ', N/A' : '' }}</span>
        </button>
        <div v-if="!scales.length" class="card empty">No rating scales yet.</div>
      </div>
    </div>

    <AppDialog v-if="dialog === 'form'" title="New form" confirm-text="Create" :busy="busy" :error="dialogError" @close="dialog = ''" @submit="create">
      <div class="field"><label for="nf-name">Name</label><input id="nf-name" v-model="name" class="input" maxlength="255" required placeholder="PARS Annual — Managers"></div>
      <p class="m small">It starts empty. To change an existing form instead, open it and copy it to a new version.</p>
    </AppDialog>
    <AppraisalScaleForm v-if="dialog === 'scale'" :scale="scale" @close="dialog = ''" @saved="onScale" />
    <Toast :msg="toast" />
  </div>
</template>

<script setup>
const api = useApi()
const tab = ref('forms')
const templates = ref([])
const scales = ref([])
const loading = ref(true)
const error = ref('')
const load = async () => {
  error.value = ''
  try {
    [templates.value, scales.value] = await Promise.all([api('/appraisals/admin/templates'), api('/appraisals/admin/scales')])
  } catch (e) {
    error.value = apiError(e, 'Unable to load the forms.')
  } finally {
    loading.value = false
  }
}
onMounted(load)

const toast = ref('')
const dialog = ref('')
const scale = ref(null)
const name = ref('')
const busy = ref(false)
const dialogError = ref('')
const openNew = () => { name.value = ''; dialogError.value = ''; dialog.value = 'form' }
const create = async () => {
  busy.value = true
  dialogError.value = ''
  try {
    const r = await api('/appraisals/admin/templates', { method: 'POST', body: { name: name.value } })
    await navigateTo(`/appraisal-admin/forms/${r.versionId}`)
  } catch (e) {
    dialogError.value = apiError(e, 'Unable to create the form.')
  } finally {
    busy.value = false
  }
}
const onScale = async () => {
  dialog.value = ''
  toast.value = ''
  await load()
  toast.value = 'Rating scale saved'
}
</script>

<style scoped>
.list { display: grid; gap: .7rem; }
.list p { margin: .2rem 0 0; font-size: .84rem; }
.list ul { list-style: none; margin: .7rem 0 0; padding: 0; display: grid; gap: .2rem; font-size: .88rem; }
.form { position: relative; }
.form:hover, .form:focus-within { border-color: var(--ardent-gray); box-shadow: var(--shadow-lg); }
.name { font-weight: 700; color: inherit; text-decoration: none; }
.name::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.ver { position: relative; z-index: 1; display: flex; align-items: center; flex-wrap: wrap; gap: .3rem .8rem; margin: 0 -.6rem; padding: .5rem .6rem; border-radius: 10px; color: inherit; text-decoration: none; }
.ver:hover, .ver:focus-visible { background: #f1f2f4; }
.ver:hover b { color: var(--ardent-red); }
.go { margin-left: auto; color: var(--muted); }
.scale { display: flex; flex-direction: column; gap: .2rem; text-align: left; font: inherit; color: inherit; cursor: pointer; }
.scale:hover, .scale:focus-visible { border-color: var(--ardent-gray); box-shadow: var(--shadow-lg); }
.scale span { font-size: .84rem; }
.input { width: 100%; }
.small { font-size: .8rem; margin: 0; }
</style>
