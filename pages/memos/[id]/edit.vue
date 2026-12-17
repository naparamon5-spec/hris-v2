<template>
  <div>
    <NuxtLink :to="`/memos/${id}`" class="back">‹ Back</NuxtLink>
    <div>
      <div class="page-head"><div><h1>Edit draft</h1><p>It stays a draft until you issue it.</p></div></div>
      <MemoForm :id="id" />
    </div>
  </div>
</template>

<script setup>
const id = String(useRoute().params.id)
</script>
