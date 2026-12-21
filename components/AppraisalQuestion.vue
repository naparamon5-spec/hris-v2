<template>
  <!-- One question on an appraisal form: the mark (or text / number), the comment, and what
       the other raters answered once this viewer may see it. -->
  <div :id="`q-${q.id}`" class="q" :class="{ review: answer?.needsReview, rate: q.itemType === 'rating' }">
    <div class="top">
      <div class="label" :id="`l-${q.id}`">
        <small v-if="q.helpText" class="m help">{{ q.helpText }}</small>
        {{ q.label }}<i v-if="q.isRequired && !readonly" class="req" title="Required">*</i>
      </div>
      <button v-if="removable" type="button" class="rm" :aria-label="`Remove ${q.label}`" @click="$emit('remove')">Remove</button>
    </div>
    <p v-if="answer?.needsReview" class="note">HR moved this to another form. Please check that your answer still fits.</p>

    <div v-if="q.itemType === 'rating'" class="ans">
      <div v-if="!readonly || answer" class="marks" role="radiogroup" :aria-labelledby="`l-${q.id}`">
        <label v-for="o in marks" :key="o.id" class="mark" :class="{ on: answer?.optionId === o.id && !answer?.isNa, ro: readonly }" :title="o.description">
          <input type="radio" :name="`m-${q.id}`" :value="o.id" :checked="answer?.optionId === o.id && !answer?.isNa" :disabled="readonly" @change="pick(o)">
          {{ o.label }}
        </label>
        <label v-if="allowNa" class="mark na" :class="{ on: answer?.isNa, ro: readonly }">
          <input type="radio" :name="`m-${q.id}`" :checked="!!answer?.isNa" :disabled="readonly" @change="$emit('change', { isNa: true, optionId: naOption?.id || null })">
          N/A
        </label>
      </div>
      <template v-if="!readonly">
        <textarea
          v-if="answer?.optionId || answer?.comment" class="input cm" rows="1" :value="answer?.comment || ''"
          :aria-label="`Comment on ${q.label}`" :aria-invalid="!!reason || undefined"
          :placeholder="reason === 'top' ? 'What earned this top mark?' : reason ? 'Explain this score' : 'Comment (optional)'"
          @input="$emit('change', { comment: $event.target.value })"
        />
        <span v-if="reason" class="field-err">{{ reason === 'top' ? 'A top mark needs a reason.' : 'A low score needs a reason.' }}</span>
      </template>
      <p v-else-if="answer?.comment" class="said">“{{ answer.comment }}”</p>
      <p v-if="chosen?.description" class="m desc">{{ chosen.description }}</p>
    </div>

    <template v-else-if="readonly">
      <p v-if="shownText(answer)" class="said text">{{ shownText(answer) }}</p>
    </template>
    <input
      v-else-if="q.itemType === 'number'" class="input num" type="number" min="0" max="9999" :value="answer?.numericValue ?? ''"
      :aria-labelledby="`l-${q.id}`" @input="$emit('change', { numericValue: $event.target.value === '' ? null : Number($event.target.value) })"
    >
    <label v-else-if="q.itemType === 'acknowledgement'" class="ack">
      <input type="checkbox" :checked="!!answer?.textValue" @change="$emit('change', { textValue: $event.target.checked ? 'Confirmed' : '' })"> I confirm
    </label>
    <textarea
      v-else class="input" rows="3" :value="answer?.textValue || ''" :aria-labelledby="`l-${q.id}`" placeholder="Type your answer"
      @input="$emit('change', { textValue: $event.target.value })"
    />

    <div v-if="others.length" class="others">
      <div v-for="x in others" :key="x.role">
        <small>{{ RATER_LABELS[x.role] }}</small>
        <b v-if="q.itemType === 'rating'">{{ x.isNa ? 'N/A' : optionOf(x)?.label || '—' }}</b>
        <span v-if="shownText(x)">{{ shownText(x) }}</span>
        <em v-if="x.comment">“{{ x.comment }}”</em>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  q: { type: Object, required: true },
  answer: { type: Object, default: null },
  readonly: Boolean,
  removable: Boolean,
  // '' | 'top' | 'low' — the chosen mark still needs a written reason.
  reason: { type: String, default: '' },
  // Other raters' answers, each with its `role`.
  others: { type: Array, default: () => [] }
})
const emit = defineEmits(['change', 'remove'])

const options = computed(() => props.q.scale?.options || [])
const marks = computed(() => options.value.filter(o => !o.isNa))
const naOption = computed(() => options.value.find(o => o.isNa))
const allowNa = computed(() => !!props.q.scale?.allowNa || !!naOption.value)
const optionOf = (a) => options.value.find(o => o.id === a?.optionId)
const chosen = computed(() => (props.answer?.isNa ? null : optionOf(props.answer)))
const pick = (o) => emit('change', { optionId: o.id, isNa: false })
const shownText = (a) => (props.q.itemType === 'number' ? a?.numericValue ?? '' : props.q.itemType === 'rating' ? '' : a?.textValue || '')
</script>

<style scoped>
.q { padding: 1rem 0; border-top: 1px solid var(--border); scroll-margin-top: 90px; display: flex; flex-direction: column; gap: .55rem; }
/* A rating is one compact row when there is room: question left, marks + comment right. */
.ans { display: flex; flex-wrap: wrap; align-items: flex-start; gap: .5rem .75rem; min-width: 0; }
.ans .marks { flex: none; max-width: 100%; }
.ans .cm { flex: 1 1 240px; }
.ans .said { flex: 1 1 200px; align-self: center; }
.ans .desc { flex-basis: 100%; }
@media (min-width: 1280px) {
  .q.rate { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: .55rem 2rem; }
  .q.rate .top { grid-column: 1; padding-top: .55rem; }
  .q.rate .note { grid-column: 1; }
  .q.rate .ans { grid-column: 2; grid-row: 1 / span 2; }
  .q.rate .others { grid-column: 1 / -1; }
}
.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.label { font-size: .9rem; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.help { display: block; font-size: .68rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.req { color: var(--ardent-alert); font-style: normal; margin-left: .2rem; }
.rm { flex: none; border: 0; background: none; color: var(--muted); font: 600 .76rem 'Montserrat', sans-serif; cursor: pointer; padding: .2rem .3rem; border-radius: 8px; }
.rm:hover, .rm:focus-visible { color: var(--ardent-alert); }
.note { margin: 0; font-size: .8rem; font-weight: 600; color: #a35a0b; }
.marks { display: flex; flex-wrap: wrap; gap: .4rem; }
.mark {
  position: relative; min-width: 46px; min-height: 40px; padding: .4rem .9rem; display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--border); border-radius: 12px; background: #fff; font-size: .9rem; font-weight: 700; cursor: pointer;
  transition: border-color .15s, background .15s, color .15s;
}
.mark input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: inherit; }
.mark:hover:not(.ro) { border-color: var(--ardent-gray); }
.mark:has(:focus-visible) { box-shadow: var(--ring); border-color: var(--ardent-red); }
.mark.on { background: var(--ardent-navy); border-color: var(--ardent-navy); color: #fff; }
.mark.na { font-size: .78rem; }
.mark.ro { cursor: default; }
.mark.ro:not(.on) { opacity: .45; }
.desc { margin: 0; font-size: .8rem; }
.cm { min-height: 42px; font-size: .86rem; padding: .6rem .85rem; resize: vertical; }
/* Grows with the text instead of needing the drag handle. */
@supports (field-sizing: content) { .cm { field-sizing: content; resize: none; } }
.num { max-width: 160px; }
.ack { display: flex; align-items: center; gap: .5rem; font-size: .88rem; }
.said { margin: 0; font-size: .86rem; overflow-wrap: anywhere; }
.said.text { white-space: pre-wrap; }
.others { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: .5rem 1.25rem; padding: .7rem .9rem; border-radius: 12px; background: #f8f9fa; font-size: .84rem; }
.others > div { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.others small { color: var(--muted); font-size: .72rem; font-weight: 700; }
.others span { white-space: pre-wrap; }
.others em { color: var(--muted); }
</style>
