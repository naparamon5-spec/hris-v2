<template>
  <!-- Featured Images, like the old HRIS profile's "About Me" card. The files live on the
       old HRIS (uploaded/__profile_images/<id>.jpg and <id>-1.jpg); the server returns
       the ones that exist as `featured` on GET /auth/directory/:id. View only here:
       uploading still happens in the old HRIS. -->
  <section class="fi">
    <h3>Featured Images</h3>
    <div v-if="shown.length" class="fi-grid">
      <a v-for="src in shown" :key="src" :href="src" target="_blank" rel="noopener" class="fi-item" :title="'Open image'">
        <img :src="src" alt="Featured image" loading="lazy" @error="bad.add(src)">
      </a>
    </div>
    <p v-else class="fi-empty">{{ loading ? 'Loading…' : 'No featured images yet.' }}</p>
  </section>
</template>

<script setup>
const props = defineProps({ images: { type: Array, default: () => [] }, loading: Boolean })
const bad = reactive(new Set())
const shown = computed(() => (props.images || []).filter(s => s && !bad.has(s)))
</script>

<style scoped>
.fi h3 { margin: 0 0 .5rem; font-size: .72rem; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
.fi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: .5rem; }
.fi-item { display: block; aspect-ratio: 1; border-radius: 12px; overflow: hidden; border: 1px solid var(--border); background: #f4f6f8; }
.fi-item img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .2s; }
.fi-item:hover img, .fi-item:focus-visible img { transform: scale(1.05); }
.fi-empty { margin: 0; font-size: .85rem; color: var(--muted); }
</style>
