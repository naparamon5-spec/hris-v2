<template>
  <!-- A dialog with a form in it. The page decides when it shows (v-if) and does the work on
       @submit, which only fires once the required fields are filled in. -->
  <Teleport to="body">
    <div class="overlay">
      <form ref="box" class="card dlg" :class="{ wide, xwide }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1" @submit.prevent="busy || $emit('submit')" @keydown.esc.stop="$emit('close')">
        <DialogClose @click="$emit('close')" />
        <h2>{{ title }}</h2>
        <slot />
        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <div class="foot">
          <button type="button" class="btn btn-ghost" @click="$emit('close')">{{ confirmText ? 'Cancel' : 'Close' }}</button>
          <button v-if="confirmText" class="btn" :class="danger ? 'btn-danger' : 'btn-primary'" :disabled="busy || disabled" :aria-busy="busy">{{ confirmText }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  confirmText: { type: String, default: '' },
  error: { type: String, default: '' },
  busy: Boolean,
  disabled: Boolean,
  danger: Boolean,
  wide: Boolean,
  // For rows that hold long text.
  xwide: Boolean
})
defineEmits(['close', 'submit'])
const box = ref(null)
onMounted(() => { (box.value.querySelector('.input:not([readonly])') || box.value).focus() })
</script>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgba(19,51,65,.45); display: grid; grid-template-columns: minmax(0, 1fr); overflow-y: auto; overscroll-behavior: contain; place-items: center; z-index: 50; padding: 1rem; }
.dlg { position: relative; width: 100%; max-width: 480px; max-height: 92vh; overflow: auto; padding: 1.5rem; outline: none; }
.dlg.wide { max-width: 720px; }
.dlg.xwide { max-width: 1040px; }
.dlg h2 { padding-right: 2.25rem; font-size: 1.2rem; margin-bottom: 1.1rem; }
.foot { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
.err { margin: 1rem 0 0; overflow-wrap: anywhere; }
@media (max-width: 480px) {
  .dlg { padding: 1.25rem 1.1rem; max-height: calc(100dvh - 2rem); }
  .foot .btn { flex: 1; }
}
</style>
