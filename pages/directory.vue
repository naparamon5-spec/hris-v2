<script setup>
// Old address: My Community moved to /my-community. Keeps bookmarks and ?q= links working.
definePageMeta({ middleware: [to => navigateTo({ path: '/my-community', query: to.query }, { replace: true })] })
</script>

<template><div /></template>
