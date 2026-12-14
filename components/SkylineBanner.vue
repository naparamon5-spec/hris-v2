<template>
  <!-- City skyline banner like the hris_mobile profile header (_CitySkylinePainter): a soft
       slate gradient with one building silhouette along the bottom. The silhouette is a
       fixed 1600-wide drawing anchored to the bottom and cropped to the width (never
       stretched or tiled), so it stays clean from phone to wide desktop. -->
  <div class="skyline" :style="{ height: height + 'px' }" aria-hidden="true">
    <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="xMidYMax slice">
      <path :d="PATH" />
    </svg>
  </div>
</template>

<script setup>
defineProps({ height: { type: Number, default: 120 } })

const W = 1600
const H = 120
// Same building rhythm as the mobile painter (x %, top y % of height), repeated across the
// wide canvas with small, fixed variations so it doesn't look like a copy-paste pattern.
const BASE = [
  [0, 55], [8, 35], [16, 48], [22, 25], [28, 60], [38, 30], [44, 50],
  [56, 28], [64, 45], [72, 20], [80, 52], [90, 38]
]
const VARY = [0, 6, -5, 4, -3, 7, -6, 2, 5, -4, 3, -2]
const PATH = (() => {
  const seg = W / 4 // four copies of the mobile skyline across 1600
  let d = `M0 ${H}`
  for (let c = 0; c < 4; c++) {
    BASE.forEach(([x, y], i) => {
      const nextX = i + 1 < BASE.length ? BASE[i + 1][0] : 100
      const top = Math.max(14, Math.min(66, y + VARY[(i + c * 5) % VARY.length])) // keep heights in range
      const x0 = c * seg + (x / 100) * seg
      const x1 = c * seg + (nextX / 100) * seg
      const ty = (top / 100) * H
      d += ` L${x0.toFixed(1)} ${ty.toFixed(1)} L${x1.toFixed(1)} ${ty.toFixed(1)}`
    })
  }
  return `${d} L${W} ${H} Z`
})()
</script>

<style scoped>
.skyline { position: relative; width: 100%; overflow: hidden; background: linear-gradient(180deg, #e2e8f0 0%, #cbd5e1 100%); }
.skyline svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.skyline path { fill: rgba(100, 116, 139, .25); }
</style>
