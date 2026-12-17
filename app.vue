<template>
  <NuxtLayout><NuxtPage /></NuxtLayout>
  <ConfirmDialog />
</template>

<script setup>
// Browser tab title: "HRIS | <page>"
const route = useRoute()
const PAGES = {
  '/': 'Home',
  '/login': 'Sign in',
  '/forgot-password': 'Forgot Password',
  '/reset-password': 'Reset Password',
  '/change-password': 'Change Password',
  '/examination': 'For Examination',
  '/company-select': 'Select Company',
  '/requests': 'Requests',
  '/whos-out': "Who's Out",
  '/approvals': 'Approvals',
  '/payroll': 'Payslips',
  '/my-community': 'My Community',
  '/phone-directory': 'Directory',
  '/notifications': 'Notifications',
  '/profile': 'Profile',
  '/leave-hours': 'Leave Hours',
  '/timesheet': 'Timesheet',
  '/appraisals': 'Appraisals',
  '/appraisal-admin': 'Manage Appraisals',
  '/appraisal-admin/forms': 'Appraisal Forms',
  '/memos': 'Memos',
  '/memos/new': 'New Memo',
  '/memos/setup': 'Memo Setup',
  '/support': 'Support',
  '/privacy-policy': 'Privacy Policy'
}
const page = computed(() => {
  const p = route.path.replace(/\/+$/, '') || '/'
  if (p === '/approvals') return { records: 'Approved Records', requests: 'Approved Requests' }[route.query.tab] || 'Approvals'
  if (PAGES[p]) return PAGES[p]
  if (p.startsWith('/payroll/')) return 'Payslip'
  if (p.startsWith('/appraisals/')) return 'Appraisal'
  if (p.startsWith('/appraisal-admin/forms/')) return 'Appraisal Form'
  if (p.startsWith('/appraisal-admin/')) return 'Appraisal Cycle'
  if (p.startsWith('/memos/')) return 'Memo'
  if (p.startsWith('/requests/')) return requestTypes[route.params.type]?.title || 'Requests'
  return ''
})
useHead({ title: () => (page.value ? `HRIS | ${page.value}` : 'HRIS') })
</script>
