<template>
  <div>
    <section class="hero">
      <div class="hero-text">
        <span class="eyebrow">{{ today }}</span>
        <h1>{{ greeting }}, {{ firstName }} 👋</h1>
        <p>{{ [me.role, me.company].filter(Boolean).join(' · ') }}</p>
        <div class="hero-actions">
          <NuxtLink to="/requests/leave-of-absence?new=1" class="btn btn-light"><AppIcon name="plus" /> File leave</NuxtLink>
          <NuxtLink to="/timesheet" class="btn btn-outline-light"><AppIcon name="table" /> My timesheet</NuxtLink>
        </div>
      </div>
      <NuxtLink v-if="canApprove" to="/approvals" class="hero-card">
        <span class="hc-label">Approvals required</span>
        <strong>{{ pendingCount }}</strong>
        <span class="hc-sub">Requests from your team waiting on you</span>
        <span class="hc-go">Review now <AppIcon name="chevron" :size="14" /></span>
      </NuxtLink>
    </section>

    <h3 class="section-title">Leave credits</h3>
    <div class="grid credits">
      <NuxtLink v-for="(c, i) in credits" :key="c.label" to="/leave-hours" class="plain">
        <StatCard :label="c.label" :value="c.value" :unit="c.unit" :icon="icons[i]" />
      </NuxtLink>
    </div>

    <div class="two">
      <div>
        <div class="sec-row">
          <h3 class="section-title">Who's out today</h3>
          <NuxtLink to="/whos-out" class="view-all">View calendar <AppIcon name="chevron" :size="13" /></NuxtLink>
        </div>
        <!-- One panel: today's date + LOA / CA counts, then who's out (same data as Who's Out). -->
        <div class="wo">
          <div class="wo-head">
            <div class="wo-date"><span class="wo-day">{{ now.getDate() }}</span><span class="wo-mon">{{ now.toLocaleDateString('en-US', { month: 'short' }) }}</span></div>
            <div class="wo-sum">
              <b>{{ !outLoaded ? 'Checking…' : outToday.length ? `${outToday.length} ${outToday.length === 1 ? 'person' : 'people'} out` : 'Full attendance' }}</b>
              <small>{{ now.toLocaleDateString('en-US', { weekday: 'long' }) }}</small>
            </div>
            <div class="wo-counts">
              <span class="pill loa"><i />{{ outCount.loa }} LOA</span>
              <span class="pill ca"><i />{{ outCount.ca }} CA</span>
            </div>
          </div>
          <ul v-if="outToday.length" class="wo-list">
            <li v-for="(p, i) in outToday.slice(0, 2)" :key="p.name + p.type + i">
              <NuxtLink to="/whos-out" class="wo-row">
                <span class="wo-av" :class="p.type === 'CA' ? 'ca' : 'loa'">{{ initialsOf(p.name) }}</span>
                <span class="wo-name">{{ p.name }}</span>
                <span class="wo-tag" :class="p.type === 'CA' ? 'ca' : 'loa'">{{ p.type === 'CA' ? 'Call Approval' : 'On Leave' }}</span>
              </NuxtLink>
            </li>
          </ul>
          <div v-else-if="outLoaded" class="wo-empty">
            <span class="wo-empty-ic"><AppIcon name="check" :size="20" /></span>
            <div><b>Everyone is in today</b><small>No leaves or call approvals filed for today.</small></div>
          </div>
          <div v-else class="wo-empty"><small>Loading…</small></div>
          <NuxtLink v-if="outToday.length > 2" to="/whos-out" class="wo-more">+{{ outToday.length - 2 }} more</NuxtLink>
        </div>
      </div>
      <div>
        <div class="sec-row">
          <h3 class="section-title">Recent activity</h3>
          <NuxtLink to="/requests" class="view-all">View all <AppIcon name="chevron" :size="13" /></NuxtLink>
        </div>
        <!-- Same as the mobile Home: my 3 latest filings across all request types. -->
        <div class="recent">
          <NuxtLink v-for="r in recent" :key="r.app + r.no" :to="r.to" class="rc">
            <span class="abbr">{{ r.app }}</span>
            <div class="rc-body">
              <div class="rc-top"><b>{{ r.no }}</b><span class="badge" :class="'badge-' + badge(r.status)">{{ r.status }}</span></div>
              <small><span class="m">{{ r.detail }}</span><template v-if="r.date"><span class="sep"> • </span><span class="faint">{{ r.date }}</span></template></small>
            </div>
          </NuxtLink>
          <div v-if="!recent.length" class="rc empty-rc">
            <span class="abbr gray"><AppIcon name="requests" :size="18" /></span>
            <b class="m">No recent filings yet</b>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { badge } from '~/utils/format'
// Live: /auth/me + /auth/profile (session), /auth/leaves/hours, /auth/approvals/access,
// and GET /auth/requests/:type per type for Recent activity (BACKEND.md §6).
const api = useApi()
const me = useMe()
const { user } = useSession()
const firstName = computed(() => {
  const n = me.value.name || ''
  // "Dela Cruz, Juan" -> Juan; "Juan Dela Cruz" -> Juan
  return (n.includes(',') ? n.split(',')[1] : n).trim().split(/\s+/)[0] || ''
})

// Recent activity — same as hris_mobile (dashboard_screen.dart _loadRecent): my own filings from
// every request list, newest first, top 3. LOA sorts by date filed, CA/MAD/OT by request date.
const RECENT = [
  { key: 'leave-of-absence', app: 'LOA', sortBy: 'dateFiled', detail: r => r.type || 'Leave of Absence' },
  { key: 'call-approval', app: 'CA', sortBy: 'date', detail: () => 'Call Approval' },
  { key: 'manual-arrival-departure', app: 'MAD', sortBy: 'date', detail: () => 'Manual Arrival/Departure' },
  { key: 'overtime', app: 'OT', sortBy: 'date', detail: r => (r.hours ? `${r.hours} hrs` : 'Overtime') },
  { key: 'other-requests', app: 'REQ', sortBy: 'dateFiled', detail: r => r.reason || 'Other Request' }
]
const { data: lists } = await useAsyncData('home-recent', async () => {
  const res = await Promise.all(RECENT.map(t =>
    api(`/auth/requests/${requestTypes[t.key].apiType}`).then(r => [t.key, (r.data || []).map(toRequestRow)]).catch(() => [t.key, []])))
  return Object.fromEntries(res)
}, { default: () => ({}), server: false })
const recent = computed(() => {
  const rows = RECENT.flatMap(t =>
    (lists.value[t.key] || []).map(r => ({
      app: t.app, no: r.no, status: r.status, detail: t.detail(r),
      date: r.date || r.dateFiled, sort: r[t.sortBy] || r.dateFiled,
      // Opens that type's list on the record's page with its details dialog open (?view=<id>).
      to: { path: `/requests/${t.key}`, query: r.id != null ? { view: r.id } : { q: r.no } }
    })))
  return newestFirst(rows, r => r.sort, r => r.no).slice(0, 3)
})
const { canApprove, pendingCount } = useApprovals()

// Home shows only VL Paid and SL Paid; the full list is on Leave Hours.
// Same VL Paid / SL Paid hours as the Leave Hours page (GET /auth/leaves/hours, shared cache).
const { data: hours } = await useAsyncData('leave-hours', () => api('/auth/leaves/hours'), { default: () => ({}), server: false })
const credits = computed(() => [
  { label: 'VL Paid', key: 'vl_paid' },
  { label: 'SL Paid', key: 'sl_paid' }
].map(c => {
  const v = hours.value?.[c.key]
  return { label: c.label, value: v || '— —', unit: v ? 'hrs' : '' }
}))
const icons = ['calendar', 'shield']
const h = new Date().getHours()
const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
// Who's out today — GET /hris/whosout for this month (same as the Who's Out page), kept to
// people whose LOA / CA range covers today.
const initialsOf = (n) => String(n || '').replace(',', ' ').split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase()
const now = new Date()
const todayKey = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
const { data: whos, status: whosStatus } = await useAsyncData('home-whosout',
  () => api(`/hris/whosout?month=${now.getMonth() + 1}&year=${now.getFullYear()}`).catch(() => ({ data: [] })),
  { default: () => ({ data: [] }), server: false })
const outCount = computed(() => ({ loa: outToday.value.filter(p => p.type === 'LOA').length, ca: outToday.value.filter(p => p.type === 'CA').length }))
const outLoaded = computed(() => whosStatus.value === 'success' || whosStatus.value === 'error')
const outToday = computed(() => {
  const seen = new Set()
  return (whos.value?.data || []).filter(p => {
    const f = new Date(p.date_from); const t = new Date(p.date_to || p.date_from)
    const from = Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate())
    const to = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())
    return from <= todayKey && todayKey <= to
  }).map(p => ({ name: p.name, type: p.type === 'ca' ? 'CA' : 'LOA' }))
    .filter(p => { const k = p.name + p.type; if (seen.has(k)) return false; seen.add(k); return true })
})
</script>

<style scoped>
.plain { color: inherit; display: block; }
.credits { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.hero {
  position: relative; overflow: hidden; display: flex; flex-wrap: wrap; gap: 1.5rem; align-items: stretch; justify-content: space-between;
  background: var(--grad-navy); color: #fff; border-radius: 22px; padding: 1.9rem 2rem; box-shadow: var(--shadow-lg);
}
.hero::before { content: ''; position: absolute; width: 420px; height: 420px; right: -120px; top: -200px; border-radius: 50%; background: radial-gradient(circle, rgba(var(--brand2-rgb),.45), transparent 65%); }
.hero::after { content: ''; position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.07) 1px, transparent 1px); background-size: 18px 18px; mask-image: linear-gradient(90deg, transparent 40%, #000); pointer-events: none; }
.hero-text { position: relative; z-index: 1; display: flex; flex-direction: column; justify-content: center; }
.eyebrow { font-size: .72rem; letter-spacing: .14em; text-transform: uppercase; color: var(--ardent-coral); font-weight: 700; }
.hero h1 { font-size: clamp(1.5rem, 3vw, 2rem); margin: .35rem 0 .2rem; }
.hero p { margin: 0; color: rgba(255,255,255,.7); font-size: .9rem; }
.hero-actions { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 1.2rem; }
.btn-light { background: #fff; color: var(--ardent-navy); }
.btn-light:hover { box-shadow: 0 8px 20px -6px rgba(0,0,0,.4); }
.btn-outline-light { color: #fff; border-color: rgba(255,255,255,.3); }
.btn-outline-light:hover { background: rgba(255,255,255,.08); }
.hero-card {
  position: relative; z-index: 1; min-width: 240px; display: flex; flex-direction: column; gap: .2rem; color: #fff;
  padding: 1.2rem 1.3rem; border-radius: 16px; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.14);
  backdrop-filter: blur(8px); transition: background .15s;
}
.hero-card:hover { background: rgba(255,255,255,.13); }
.hc-label { font-size: .72rem; letter-spacing: .1em; text-transform: uppercase; color: rgba(255,255,255,.7); font-weight: 700; }
.hero-card strong { font-size: 2.6rem; font-weight: 800; line-height: 1.1; background: linear-gradient(135deg, #fff, #ffb3bb); -webkit-background-clip: text; background-clip: text; color: transparent; }
.hc-sub { font-size: .8rem; color: rgba(255,255,255,.65); }
.hc-go { margin-top: .6rem; display: inline-flex; align-items: center; gap: .2rem; font-size: .8rem; font-weight: 700; color: var(--ardent-coral); }

.two { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1.25rem; align-items: stretch; }
/* Both columns end at the same line: the Who's out panel and the Recent activity cards fill their column. */
.two > div { display: flex; flex-direction: column; min-height: 0; }
.two > div > .wo, .two > div > .recent { flex: 1; }
.recent > .rc { flex: 1; }
@media (max-width: 960px) { .two { grid-template-columns: minmax(0, 1fr); } }
/* Who's out today — a single panel */
.wo { display: flex; flex-direction: column; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); overflow: hidden; }
.wo-head { display: flex; align-items: center; gap: .9rem; padding: 1rem 1.1rem; background: linear-gradient(135deg, #fff, #fdf1f3); border-bottom: 1px solid var(--border); }
.wo-date { width: 50px; height: 54px; flex-shrink: 0; border-radius: 12px; background: var(--ardent-navy); color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; }
.wo-day { font-size: 1.3rem; font-weight: 800; }
.wo-mon { font-size: .62rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--ardent-coral); margin-top: .2rem; }
.wo-sum { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .15rem; }
.wo-sum b { font-size: .98rem; font-weight: 800; }
.wo-sum small { font-size: .76rem; color: var(--muted); font-weight: 600; }
.wo-counts { display: flex; gap: .4rem; flex-wrap: wrap; justify-content: flex-end; }
.pill { display: inline-flex; align-items: center; gap: .35rem; padding: .3rem .6rem; border-radius: 999px; font-size: .72rem; font-weight: 800; background: #fff; border: 1px solid var(--border); white-space: nowrap; }
.pill i { width: 7px; height: 7px; border-radius: 50%; }
.pill.loa i { background: var(--ardent-coral); }
.pill.ca i { background: #2e9d6a; }
.wo-list { flex: 1; list-style: none; margin: 0; padding: .35rem 0; display: flex; flex-direction: column; justify-content: center; }
.wo-row { display: flex; align-items: center; gap: .75rem; padding: .6rem 1.1rem; color: inherit; transition: background .15s; }
.wo-row:hover { background: #fafafa; }
.wo-av { width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; font-size: .72rem; font-weight: 800; border: 2px solid #fff; }
.wo-av.loa { background: #fbe8eb; color: var(--ardent-red); }
.wo-av.ca { background: #e3f4ec; color: #2e9d6a; }
.wo-name { flex: 1; min-width: 0; font-size: .88rem; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wo-tag { flex-shrink: 0; font-size: .7rem; font-weight: 700; padding: .2rem .55rem; border-radius: 999px; }
.wo-tag.loa { background: #fbe8eb; color: var(--ardent-red); }
.wo-tag.ca { background: #e3f4ec; color: #2e9d6a; }
.wo-empty { flex: 1; display: flex; align-items: center; gap: .8rem; padding: 1.1rem; }
.wo-empty-ic { width: 40px; height: 40px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; background: #e3f4ec; color: #2e9d6a; }
.wo-empty div { display: flex; flex-direction: column; gap: .15rem; }
.wo-empty b { font-size: .9rem; }
.wo-empty small { font-size: .78rem; color: var(--muted); }
.wo-more { display: flex; align-items: center; gap: .55rem; padding: .7rem 1.1rem; border-top: 1px solid var(--border); font-size: .8rem; font-weight: 700; }
.wo-more:hover { background: #fafafa; }
@media (max-width: 480px) { .wo-head { flex-wrap: wrap; } .wo-counts { width: 100%; justify-content: flex-start; } .wo-name { white-space: normal; } }
/* Recent activity — one card per filing, like the mobile app */
.sec-row { display: flex; align-items: baseline; justify-content: space-between; gap: .75rem; }
.view-all { display: inline-flex; align-items: center; gap: .15rem; font-size: .8rem; font-weight: 700; }
.recent { display: flex; flex-direction: column; gap: .65rem; }
.rc {
  display: flex; align-items: center; gap: .85rem; padding: .85rem 1rem; color: inherit;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow);
  transition: transform .15s, box-shadow .15s;
}
a.rc:hover { transform: translateY(-2px); box-shadow: var(--shadow-lg); }
.abbr { width: 46px; height: 42px; flex-shrink: 0; display: grid; place-items: center; border-radius: 10px; background: #fbe8eb; color: var(--ardent-red); font-size: .74rem; font-weight: 900; letter-spacing: .02em; }
.abbr.gray { background: #f1f2f4; color: var(--muted); }
.rc-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .2rem; }
.rc-top { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.rc-top b { font-size: .92rem; font-weight: 800; }
.rc-top .badge { flex-shrink: 0; }
.rc-body small { font-size: .78rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 480px) { .rc-body small { white-space: normal; overflow-wrap: anywhere; } }
.sep, .faint { color: #9aa7b3; font-weight: 500; }
@media (max-width: 600px) { .hero { padding: 1.4rem 1.2rem; } .hero-card { min-width: 0; width: 100%; } }
@media (max-width: 480px) { .hero-actions { flex-wrap: nowrap; gap: .5rem; } .hero-actions .btn { flex: 1 1 auto; padding-left: .6rem; padding-right: .6rem; font-size: .82rem; white-space: nowrap; } }
@media (max-width: 360px) { .hero-actions .btn { padding-left: .45rem; padding-right: .45rem; gap: .35rem; font-size: .78rem; } }
</style>
