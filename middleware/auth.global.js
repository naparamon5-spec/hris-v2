// Sign-in guard (docs/BACKEND.md §1.6).
// Sign-in pages, plus the two public info pages (open to anyone, like the mobile app's URLs).
const PUBLIC = ['/company-select', '/login', '/forgot-password', '/reset-password', '/examination']
const OPEN = ['/support', '/privacy-policy'] // public AND reachable while signed in

export default defineNuxtRouteMiddleware(async (to) => {
  if (OPEN.includes(to.path)) return
  const { access, refresh } = useTokens()
  const { user, load, resume, access: approver, appraisalAccess, memoAccess, reloadAccess } = useSession()
  // Only a refresh token left (the access cookie is gone): the browser gets a new access
  // token from it (useApi). The server render leaves that to the browser.
  if (!access.value && refresh.value && !PUBLIC.includes(to.path)) {
    if (import.meta.server) return
    if (!(await resume())) return navigateTo('/login')
  }
  if (!access.value) return PUBLIC.includes(to.path) ? undefined : navigateTo('/login')
  if (to.path === '/login' || to.path === '/company-select') return navigateTo('/')
  if (PUBLIC.includes(to.path)) return
  if (!user.value) {
    try { await load() } catch { /* useApi already sent an expired session to /login */ }
  }
  // The server render could not check the session (an expired access token is only
  // refreshed in the browser): the browser runs this again and decides.
  if (import.meta.server && !user.value) return
  // Appraisals only exist for the companies HR switched on.
  if (to.path.startsWith('/appraisals') && !appraisalAccess.value?.enabled) return navigateTo('/', { replace: true })
  if (to.path.startsWith('/appraisal-admin') && !appraisalAccess.value?.canManage) return navigateTo('/', { replace: true })
  // Memos are for HR only.
  if (to.path.startsWith('/memos') && !memoAccess.value?.canManage) return navigateTo('/', { replace: true })
  // Approvals is for department approvers / MAD witnesses only. The menu hides it, and
  // this stops a typed URL or old link from opening it. (The server checks every
  // approval call too; this just keeps the page from flashing up empty.)
  if (to.path.startsWith('/approvals')) {
    if (!approver.value) await reloadAccess()
    const a = approver.value || {}
    if (!a.isApprover && !a.isWitness) return navigateTo('/', { replace: true })
  }
})
