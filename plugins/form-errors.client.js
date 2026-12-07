// Required / invalid fields in every form: on submit, each one gets a red border and a message
// below it (instead of the browser's single pop-up bubble), and the first one is focused.
// It clears as soon as the field is fixed. Styles: main.css "Form errors".
// Messages name the field, from its label: "Reason is required.", "Please select a leave type."
// data-error="…" on an input replaces the "required" message.
const nameOf = (el) => {
  const id = el.dataset.select !== undefined ? el.closest('.as')?.querySelector('.as-btn')?.id : el.id
  const label = id && document.querySelector(`label[for="${CSS.escape(id)}"]`)
  const text = el.getAttribute('aria-label') || label?.textContent || ''
  return text.replace(/\(.*?\)/g, '').trim() || 'This field'
}
const message = (el) => {
  const v = el.validity
  const name = nameOf(el)
  if (v.valueMissing) {
    if (el.dataset.error) return el.dataset.error
    if (el.dataset.select === undefined) return `${name} is required.`
    const low = name.toLowerCase()
    return low.startsWith('choose ') ? `Please ${low}.` : `Please select a ${low}.`
  }
  if (v.typeMismatch && el.type === 'email') return 'Enter a valid email address, e.g. name@company.com.'
  if (v.tooShort) return `${name} must be at least ${el.minLength} characters.`
  if (v.rangeUnderflow) return el.type === 'date' ? 'To date cannot be before the From date.' : `${name} must be at least ${el.min}.`
  if (v.rangeOverflow) return `${name} must be at most ${el.max}.`
  if (v.badInput) return `Enter a valid ${name.toLowerCase()}.`
  return el.title || el.validationMessage
}
const render = (field) => {
  const bad = field.querySelector('[data-invalid]')
  let note = field.querySelector(':scope > .field-err')
  if (!bad) { note?.remove(); return }
  if (!note) {
    note = document.createElement('small')
    note.className = 'field-err'
    note.setAttribute('role', 'alert')
    field.append(note)
  }
  note.textContent = message(bad)
}
const mark = (el, on) => {
  if (on) { el.dataset.invalid = ''; el.setAttribute('aria-invalid', 'true') } else { delete el.dataset.invalid; el.removeAttribute('aria-invalid') }
}

export default defineNuxtPlugin(() => {
  let first = null
  document.addEventListener('invalid', (e) => {
    const el = e.target
    const field = el.closest?.('.field')
    if (!field) return // no .field around it: keep the browser's bubble
    e.preventDefault()
    mark(el, true)
    render(field)
    if (!first) {
      first = el
      setTimeout(() => { first?.focus(); first = null })
    }
  }, true)
  // Re-check the marked fields after any edit (one field can fix another, e.g. From moves To).
  const recheck = (e) => {
    const form = e.target.closest?.('form')
    if (!form) return
    setTimeout(() => form.querySelectorAll('[data-invalid]').forEach(el => {
      if (el.validity.valid) mark(el, false)
      const field = el.closest('.field')
      if (field) render(field)
    }))
  }
  for (const type of ['input', 'change', 'recheck']) document.addEventListener(type, recheck, true)
})
