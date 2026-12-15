<template>
  <!-- An e-mail that breaks before the "@" when the line is too narrow, never in the middle of ".com.ph". -->
  <span class="em">{{ parts[0] }}<wbr>{{ parts[1] }}</span>
</template>

<script setup>
const props = defineProps({ value: { type: String, default: '' } })
const parts = computed(() => {
  const at = props.value.indexOf('@')
  return at < 1 ? [props.value, ''] : [props.value.slice(0, at), props.value.slice(at)]
})
</script>

<style scoped>
.em { overflow-wrap: anywhere; }
</style>
