import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  { path: '/',               redirect: '/ds/main' },
  { path: '/ds/main',    component: () => import('@/views/ds/DsMain.vue') },
  { path: '/ds/cockpit', component: () => import('@/views/ds/DsCockpit.vue') },
  { path: '/ds/qcb',     component: () => import('@/views/ds/DsQcb.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/ds/main' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
