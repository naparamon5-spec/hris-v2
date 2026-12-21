<template>
  <div>
    <NuxtLink :to="follows ? `/memos/${follows}` : '/memos'" class="back">‹ Back</NuxtLink>
    <div class="full">
      <div class="page-head"><div><h1>New memo</h1><p>It is saved as a draft until you issue it.</p></div></div>
      <MemoForm :follows="follows" />
    </div>
  </div>
</template>

<script setup>
// ?follows=<memo id>: a follow-up to that memo.
const follows = String(useRoute().query.follows || '')
</script>

<style scoped>
/* Lines up with Back instead of the usual indent (main.css .back ~ *). */
.full { margin-left: 0; margin-right: 0; }
</style>
