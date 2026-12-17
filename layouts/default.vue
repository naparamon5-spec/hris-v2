<template>
  <div class="shell">
    <aside :class="{ open }" :aria-hidden="isPhone && !open ? 'true' : undefined" :inert="isPhone && !open ? true : undefined">
      <div class="brand-row">
        <HrisLogo light class="brand" />
        <!-- Phones: close the drawer (it also closes on the dim backdrop, Esc, or a link). -->
        <button type="button" class="close-nav" aria-label="Close menu" @click="open = false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <nav aria-label="Main">
        <template v-for="g in navGroups" :key="g.title">
          <span class="nav-label">{{ g.title }}</span>
          <NuxtLink
            v-for="n in g.items"
            :key="n.to"
            :to="n.to"
            :external="n.external"
            :target="n.external ? '_blank' : undefined"
            :rel="n.external ? 'noopener' : undefined"
            :class="{ active: !n.external && isActive(n.to) }"
            @click="open = false"
          >
            <span class="ico"><AppIcon :name="n.icon" /></span>{{ n.label }}
            <template v-if="n.external"><AppIcon name="external" :size="13" class="ext" /><span class="sr-only">(opens in a new tab)</span></template>
          </NuxtLink>
        </template>
      </nav>
      <div class="foot">
        <NuxtLink
          v-for="n in footNav"
          :key="n.to"
          :to="n.to"
          class="flink"
          :class="{ active: isActive(n.to) }"
          @click="open = false"
        >
          <AppIcon :name="n.icon" :size="16" />{{ n.label }}
        </NuxtLink>
        <small class="tag">Powering Innovation</small>
      </div>
    </aside>
    <div v-if="open" class="scrim" @click="open = false" />
    <div class="main">
      <header :class="{ hidden: hideHeader }">
        <button class="menu" aria-label="Open menu" :aria-expanded="open" @click="open = !open">☰</button>
        <HeaderSearch />
        <!-- Display only: the company comes from the sign-in (switch = sign out, pick another). -->
        <div class="company" :title="me.company"
          ><ArdentLogo icon class="co-logo" /><span class="co-name">{{ me.company }}</span
        ></div>
        <NuxtLink to="/notifications" class="bell" :aria-label="unread ? `Notifications, ${unread} unread` : 'Notifications'"
          ><AppIcon name="bell" :size="20" /><i v-if="unread" aria-hidden="true">{{
            unread > 99 ? '99+' : unread
          }}</i></NuxtLink
        >
        <div class="acct" @focusout="onBlur">
          <button
            class="user"
            aria-label="Account menu"
            :aria-expanded="menu"
            @click="menu = !menu"
          >
            <span class="avatar"><img v-if="photo" :src="photo" alt="">{{ photo ? '' : me.initials }}</span>
          </button>
          <Transition name="pop">
            <div v-if="menu" class="menu-pop" role="menu">
              <div class="who">
                <b>{{ me.name }}</b
                ><small>{{ me.role }} · {{ me.id }}</small>
              </div>
              <NuxtLink to="/profile" role="menuitem" @click="menu = false"
                ><AppIcon name="user" :size="16" /> My profile</NuxtLink
              >
              <button type="button" role="menuitem" class="danger" @click="signOut">
                <AppIcon name="logout" :size="16" /> Sign out
              </button>
            </div>
          </Transition>
        </div>
      </header>
      <main>
        <div class="wrap"><slot /></div>
      </main>
    </div>
  </div>
</template>

<script setup>
const open = ref(false)

// Phone drawer: lock the page behind it, close on Esc / page change, and hide it from
// keyboard + screen readers while it's off-screen.
const isPhone = ref(false)
let mq
const onMq = () => { isPhone.value = mq.matches; if (!mq.matches) open.value = false }
const onEsc = (e) => { if (e.key === 'Escape' && open.value) open.value = false }
onMounted(() => {
  mq = window.matchMedia('(max-width: 860px)')
  onMq()
  mq.addEventListener('change', onMq)
  document.addEventListener('keydown', onEsc)
})
onBeforeUnmount(() => {
  mq?.removeEventListener('change', onMq)
  document.removeEventListener('keydown', onEsc)
  document.documentElement.classList.remove('nav-locked')
})
watch(open, (v) => { if (import.meta.client) document.documentElement.classList.toggle('nav-locked', v) })
const navRoute = useRoute()
watch(() => navRoute.fullPath, () => { open.value = false })

// Hide the top bar while scrolling down; show it again on any scroll up (or near the top).
const hideHeader = ref(false)
let lastY = 0
let ticking = false
const onScroll = () => {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    const y = window.scrollY
    if (y < 80) hideHeader.value = false
    else if (y > lastY + 6) hideHeader.value = !menu.value // keep it while the avatar menu is open
    else if (y < lastY - 6) hideHeader.value = false
    lastY = y
    ticking = false
  })
}
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
const menu = ref(false)
const onBlur = (e) => { if (!e.currentTarget.contains(e.relatedTarget)) menu.value = false }
const { confirm } = useConfirm()
const signOut = async () => {
  menu.value = false
  const ok = await confirm({ title: 'Sign out?', message: 'You will need to sign in again to use HRIS.', confirmText: 'Sign out', tone: 'danger', icon: 'logout' })
  if (ok) { await session.signOut(); navigateTo('/login') }
}
const session = useSession()
// Signed-in employee: /auth/me + /auth/profile (loaded by middleware/auth.global.js).
const me = useMe()
// Profile photo chosen on the Profile page (no server endpoint yet — kept in app state).
const { photo } = useProfilePhoto()
// Restores the remembered company (for its logo) — GET /public/tenants.
onMounted(() => { useCompany().load() })
// Bell count: GET /auth/notifications → unread, polled every 60 s (no web push).
const { unread, refresh: refreshNotifications } = useNotifications()
let poll
onMounted(() => { refreshNotifications(); poll = setInterval(refreshNotifications, 60000) })
onBeforeUnmount(() => clearInterval(poll))
// Approvals (Pending / Approved Records / Approved Requests) only shows for approvers.
const { canApprove } = useApprovals()
// Appraisals only shows for companies that have it switched on.
const { enabled: hasAppraisals, canManage: managesAppraisals } = useAppraisals()
const { canManage: managesMemos } = useMemos()
// Sidebar sections (like v1's MENU / RECORD-REQUEST / APPS headings).
const navGroups = computed(() => [
  {
    title: 'My records',
    items: [
      { to: '/', label: 'Home', icon: 'home' },
      { to: '/requests', label: 'Requests', icon: 'requests' },
      { to: '/leave-hours', label: 'Leave Hours', icon: 'hourglass' },
      { to: '/payroll', label: 'Payslip', icon: 'wallet', also: ['/timesheet'] },
      hasAppraisals.value && { to: '/appraisals', label: 'Appraisals', icon: 'award' }
    ].filter(Boolean)
  },
  {
    title: 'Team',
    items: [
      { to: '/whos-out', label: "Who's Out", icon: 'calendar' },
      { to: '/my-community', label: 'My Community', icon: 'people' }
    ]
  },
  canApprove.value && { title: 'Approver', items: [{ to: '/approvals', label: 'Approvals', icon: 'check' }] },
  (managesAppraisals.value || managesMemos.value) && { title: 'HR', items: [
    managesAppraisals.value && { to: '/appraisal-admin', label: 'Manage Appraisals', icon: 'table' },
    managesMemos.value && { to: '/memos', label: 'Memos', icon: 'doc' }
  ].filter(Boolean) },
  // Apps: Ticket (another Ardent app, new tab) and the office phone Directory.
  { title: 'Apps', items: [
    { to: 'https://ticket.ardentnetworks.com.ph/login', label: 'Ticket', icon: 'ticket', external: true }
    // Hidden until the server can read the old HRIS "directory" MySQL DB (DB_HOST_DIR, BACKEND.md G13):
    // { to: '/phone-directory', label: 'Directory', icon: 'phone' }
  ] }
].filter(Boolean))
const nav = computed(() => navGroups.value.flatMap(g => g.items))
const footNav = [
  { to: '/support', label: 'Support', icon: 'bell' },
  { to: '/privacy-policy', label: 'Privacy Policy', icon: 'shield' }
]
const route = useRoute()
const isActive = (to) => to === '/' ? route.path === '/' : [to, ...(nav.value.find(n => n.to === to)?.also || [])].some(p => route.path.startsWith(p))
</script>

<style scoped>
.shell {
  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
}
aside {
  width: 252px;
  flex-shrink: 0;
  background: var(--grad-navy);
  color: #fff;
  display: flex;
  flex-direction: column;
  padding: 1.4rem 0.9rem 1.1rem;
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100dvh;
  /* Zoomed in or a short window: the menu scrolls instead of being cut off. */
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}
aside::-webkit-scrollbar { width: 6px; }
aside::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.18); border-radius: 6px; }
aside::after {
  content: "";
  position: absolute;
  width: 260px;
  height: 260px;
  right: -130px;
  bottom: 80px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(var(--brand2-rgb), 0.22),
    transparent 70%
  );
  pointer-events: none;
}
.brand-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}
.brand {
  padding: 0 0.6rem 1.6rem;
  min-width: 0;
}
.close-nav {
  display: none;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  place-items: center;
  cursor: pointer;
}
.close-nav:hover,
.close-nav:focus-visible {
  background: rgba(255, 255, 255, 0.16);
}
.nav-label {
  font-size: 0.65rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.38);
  padding: 0 0.8rem 0.5rem;
  font-weight: 700;
}
nav .nav-label {
  padding-bottom: 0.3rem;
}
nav .nav-label:not(:first-child) {
  margin-top: 0.9rem;
}
nav {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  flex: 1;
  position: relative;
  z-index: 1;
}
nav a {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: rgba(255, 255, 255, 0.68);
  padding: 0.68rem 0.85rem;
  border-radius: 12px;
  font-weight: 500;
  font-size: 0.88rem;
  transition:
    background 0.15s,
    color 0.15s;
}
nav a .ext {
  margin-left: auto;
  opacity: 0.5;
}
nav a:hover .ext {
  opacity: 0.9;
}
nav a:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
}
nav a.active {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-weight: 600;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
}
nav a.active .ico {
  background: var(--grad-brand);
  color: #fff;
  box-shadow: 0 6px 14px -4px rgba(var(--brand2-rgb), 0.6);
}
.ico {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.06);
  transition: background 0.15s;
}
.foot {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  position: relative;
  z-index: 1;
}
.foot {
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 0.8rem;
  gap: 0.15rem !important;
}
.flink {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.5rem 0.85rem;
  border-radius: 10px;
  color: rgba(255, 255, 255, 0.55);
  font-size: 0.8rem;
  font-weight: 500;
  transition: all 0.15s;
}
.flink:hover,
.flink.active {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
}
.tag {
  margin-top: 0.5rem;
  color: rgba(255, 255, 255, 0.32);
  font-size: 0.62rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  padding: 0 0.7rem;
}
.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
header.hidden {
  transform: translateY(-100%);
}
header:focus-within {
  transform: none;
}
header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 2rem;
  background: #fff;
  border-bottom: 1px solid var(--border);
  /* Pinned, but slides away while scrolling down and returns on scroll up. */
  position: sticky;
  top: 0;
  transition: transform 0.25s ease, box-shadow 0.2s;
  z-index: 10;
}
.company {
  margin-left: auto;
  border: 0;
  cursor: default;
  font-family: inherit;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.3rem 0.85rem 0.3rem 0.35rem;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--ardent-red);
  font-size: 0.78rem;
  font-weight: 700;
  max-width: 300px;
}
/* Company logo beside the name (on phones, the logo alone): its icon, or the full logo if it has none. */
.co-logo { flex: none; }
.co-logo :deep(.chip) { height: 28px; padding: 4px; border-radius: 999px; background: #fff; border: 0; cursor: inherit; }
.co-logo :deep(.chip img) { max-width: 60px; }
.co-logo :deep(.mono) { width: auto; height: auto; border-radius: 0; background: none; color: var(--ardent-red); font-size: 0.78rem; }
.company .co-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bell {
  position: relative;
  color: var(--text);
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #fff;
  border: 1px solid var(--border);
}
.bell:hover {
  box-shadow: var(--shadow);
}
/* Unread count: a small pill on the bell's top-right corner ("99+" when large). */
.bell i {
  position: absolute;
  top: -5px;
  left: calc(100% - 15px);
  box-sizing: border-box;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 999px;
  border: 2px solid #fff;
  background: var(--ardent-alert);
  color: #fff;
  font: 700 0.66rem/16px Montserrat, sans-serif;
  font-style: normal;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.01em;
  text-align: center;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(233, 4, 8, 0.3);
  pointer-events: none;
}
.acct {
  position: relative;
}
.user {
  display: grid;
  place-items: center;
  padding: 3px;
  border-radius: 50%;
  border: 2px solid transparent;
  background: none;
  cursor: pointer;
  transition: border-color 0.15s;
}
.user:hover,
.user[aria-expanded="true"] {
  border-color: rgba(var(--brand-rgb), 0.35);
}
.menu-pop {
  position: absolute;
  right: 0;
  top: calc(100% + 0.5rem);
  width: 230px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow-lg);
  padding: 0.4rem;
  z-index: 30;
}
.menu-pop .who {
  display: flex;
  flex-direction: column;
  padding: 0.6rem 0.7rem 0.7rem;
  border-bottom: 1px solid var(--border);
  margin-bottom: 0.3rem;
  font-size: 0.85rem;
}
.menu-pop .who small {
  color: var(--muted);
  font-size: 0.72rem;
}
.menu-pop a,
.menu-pop button {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  padding: 0.6rem 0.7rem;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--text);
  font: 500 0.85rem 'Montserrat', sans-serif;
  text-align: left;
  cursor: pointer;
}
.menu-pop a:hover,
.menu-pop button:hover {
  background: #f4f5f7;
}
.menu-pop .danger {
  color: var(--ardent-red);
}
.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.12s,
    transform 0.12s;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
.avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--grad-brand);
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 0.75rem;
  flex-shrink: 0;
}
.avatar { overflow: hidden; }
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.avatar.sm {
  width: 32px;
  height: 32px;
}
main {
  padding: 1.5rem 2rem 2rem;
  flex: 1;
  display: flex;
  flex-direction: column;
}
/* Content starts right after the sidebar and uses the full width (no centered gap).
   It also fills the screen height, so a Pager (margin-top: auto) sits at the bottom
   and does not move when a page has fewer rows or none. */
.wrap {
  width: 100%;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.wrap > :deep(*) {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.menu {
  display: none;
  background: none;
  border: 0;
  font-size: 1.4rem;
  color: var(--text);
  cursor: pointer;
}
.scrim {
  display: none;
}
/* Short windows (or browser zoom): tighter sidebar so more of it fits before scrolling. */
@media (max-height: 760px) {
  aside { padding-top: 1rem; }
  .brand { padding-bottom: 1rem; }
  nav a { padding: 0.5rem 0.85rem; }
  .ico { width: 26px; height: 26px; }
  nav .nav-label:not(:first-child) { margin-top: 0.6rem; }
  .flink { padding: 0.4rem 0.85rem; }
}
@media (max-width: 860px) {
  /* Drawer: pinned to the top AND bottom of the screen so it always fills the height
     (a fixed 100dvh could leave a gap under it on phones), narrower on small phones. */
  aside {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    height: auto;
    width: min(86vw, 300px);
    z-index: 60;
    padding-top: max(1rem, env(safe-area-inset-top));
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
    transform: translateX(-100%);
    visibility: hidden;
    transition: transform 0.24s ease, visibility 0s linear 0.24s;
    box-shadow: none;
  }
  aside.open {
    transform: none;
    visibility: visible;
    transition: transform 0.24s ease;
    box-shadow: 12px 0 40px rgba(11, 34, 48, 0.35);
  }
  .close-nav {
    display: grid;
  }
  .brand {
    padding-bottom: 1.1rem;
  }
  .scrim {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(19, 51, 65, 0.45);
    backdrop-filter: blur(2px);
    z-index: 55;
  }
  .menu {
    display: block;
  }
  header {
    padding: 0.6rem 0.75rem;
    gap: 0.5rem;
  }
  .company {
    padding: 0 5px;
    min-width: 38px;
    height: 38px;
    justify-content: center;
    flex-shrink: 0;
    background: #fff;
    border: 1px solid var(--border);
  }
  .co-logo :deep(.chip) { height: 26px; padding: 0; background: none; }
  .bell {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
  }
  .acct {
    flex-shrink: 0;
  }
  /* Pinned by its right edge, so "99+" doesn't cover the avatar. */
  .bell i {
    top: -7px;
    left: auto;
    right: -9px;
  }
  .menu {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    margin: 0 -0.35rem;
    padding: 0;
  }
  .company .co-name {
    display: none;
  }
  main {
    padding: 1rem 1rem 2rem;
  }
}
</style>
