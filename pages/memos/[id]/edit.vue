<template>
  <div>
    <NuxtLink :to="`/memos/${id}`" class="back">‹ Back</NuxtLink>
    <div class="full">
      <div class="page-head"><div><h1>Edit draft</h1><p>It stays a draft until you issue it.</p></div></div>
      <MemoForm :id="id" />
    </div>
  </div>
</template>

<script setup>
const id = String(useRoute().params.id)
</script>

<style scoped>
/* Lines up with Back instead of the usual indent (main.css .back ~ *). */
.full { margin-left: 0; margin-right: 0; }
</style>
