<template>
  <!-- The memo as it reads on paper: on the memo page and on the print page. HR's remarks
       are internal and must never appear here. -->
  <article class="sheet">
    <p v-if="memo.status !== 'issued'" class="mark">{{ memo.status === 'draft' ? 'DRAFT, NOT ISSUED' : 'CANCELLED' }}</p>
    <header>
      <b>{{ company }}</b>
      <h1>MEMORANDUM</h1>
      <span>{{ memo.type?.name }}</span>
    </header>
    <dl>
      <dt>Memo no.</dt><dd>{{ memo.memoNo || 'Given when issued' }}</dd>
      <dt>Date</dt><dd>{{ memoDay(memo.memoDate) || '—' }}</dd>
      <dt>To</dt><dd>{{ memo.employee.name }}<br><small>{{ [memo.employee.position, memo.employee.department].filter(Boolean).join(', ') }}</small></dd>
      <dt>From</dt><dd>Human Resources</dd>
      <dt>Subject</dt><dd><b>{{ memo.subject || '—' }}</b></dd>
      <template v-if="memo.violation"><dt>{{ memo.type?.hasReplyDeadline ? 'Alleged violation' : 'Violation' }}</dt><dd>{{ memo.violation.name }}{{ memo.offenseNo ? `, ${offenseLabel(memo.offenseNo)}` : '' }}</dd></template>
      <template v-if="memo.incidentDate"><dt>Incident date</dt><dd>{{ memoDay(memo.incidentDate) }}</dd></template>
      <template v-if="notice"><dt>Reference</dt><dd>{{ notice.memoNo }}, {{ notice.type?.name }}, {{ memoDay(notice.memoDate) }}</dd></template>
      <template v-if="memo.suspensionFrom"><dt>Suspension</dt><dd>{{ memoDay(memo.suspensionFrom) }}{{ memo.suspensionTo && memo.suspensionTo !== memo.suspensionFrom ? ` to ${memoDay(memo.suspensionTo)}` : '' }}</dd></template>
    </dl>
    <div class="text">{{ memo.body || 'Nothing written yet.' }}</div>
    <p v-if="memo.replyDue" class="reply">Please submit your written explanation on or before <b>{{ memoDay(memo.replyDue) }}</b>.</p>
    <footer>
      <div><i />{{ memo.issuedBy?.name || 'Printed name and signature' }}<small>Issued by, Human Resources</small></div>
      <div><i />{{ memo.employee.name }}<small>Received by, signature and date</small></div>
    </footer>
  </article>
</template>

<script setup>
const props = defineProps({ memo: { type: Object, required: true } })
const me = useMe()
const company = computed(() => me.value.company)
const notice = computed(() => props.memo.follows?.find(m => m.status === 'issued'))
</script>

<style scoped>
.sheet { position: relative; background: #fff; color: #000; font: 11pt/1.5 'Times New Roman', Georgia, serif; overflow-wrap: anywhere; }
.mark { margin: 0 0 1rem; padding: .25rem; border: 2px solid #b00; color: #b00; font-weight: 700; text-align: center; letter-spacing: .08em; }
header { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 1.2rem; }
h1 { font-size: 15pt; letter-spacing: .06em; }
dl { display: grid; grid-template-columns: 9.5em minmax(0, 1fr); gap: .25rem .75rem; margin: 0; padding-bottom: .9rem; border-bottom: 1.5px solid #000; }
dt { font-weight: 700; }
dt::after { content: ':'; }
dd { margin: 0; }
small { font-size: 9.5pt; }
.text { margin: 1.1rem 0; white-space: pre-wrap; }
.reply { margin: 1.1rem 0; }
footer { display: grid; grid-template-columns: 1fr 1fr; gap: 2.5rem; margin-top: 2.5rem; break-inside: avoid; }
footer div { display: flex; flex-direction: column; }
footer i { height: 2.6rem; border-bottom: 1px solid #000; margin-bottom: .25rem; }
</style>
