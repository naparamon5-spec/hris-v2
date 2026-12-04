// Sign-in guard (docs/BACKEND.md §1.6).
// Sign-in pages, plus the two public info pages (open to anyone, like the mobile app's URLs).
const PUBLIC = ['/company-select', '/login', '/forgot-password', '/reset-password', '/examination']
const OPEN = ['/support', '/privacy-policy'] // public AND reachable while signed in

export default defineNuxtRouteMiddleware(async (to) => {
  if (OPEN.includes(to.path)) return
  const { access } = useTokens()
  if (!access.value) return PUBLIC.includes(to.path) ? undefined : navigateTo('/login')
  if (to.path === '/login' || to.path === '/company-select') return navigateTo('/')
  if (PUBLIC.includes(to.path)) return
  const { user, load, access: approver, reloadAccess } = useSession()
  if (!user.value) {
    try { await load() } catch { /* useApi already sent an expired session to /login */ }
  }
  // Approvals is for department approvers / MAD witnesses only. The menu hides it, and
  // this stops a typed URL or old link from opening it. (The server checks every
  // approval call too; this just keeps the page from flashing up empty.)
  if (to.path.startsWith('/approvals')) {
    if (!approver.value) await reloadAccess()
    const a = approver.value || {}
    if (!a.isApprover && !a.isWitness) return navigateTo('/', { replace: true })
  }
})
