import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  // BASE_URL respeita VITE_BASE (útil em subpasta no Apache)
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guest: true },
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          redirect: { name: 'dashboard' },
        },
        {
          path: 'dashboard',
          name: 'dashboard',
          component: () => import('@/views/DashboardView.vue'),
          meta: { title: 'Dashboard' },
        },
        {
          path: 'cdr',
          name: 'cdr',
          component: () => import('@/views/CdrView.vue'),
          meta: { title: 'Consulta CDR' },
        },
        {
          path: 'ranking',
          name: 'ranking',
          component: () => import('@/views/RankingView.vue'),
          meta: { title: 'Ranking' },
        },
        {
          path: 'gestao',
          name: 'gestao',
          component: () => import('@/views/GestaoView.vue'),
          meta: { title: 'Gestão — Indicadores' },
        },
        {
          path: 'todos',
          name: 'todos',
          component: () => import('@/views/TodoListView.vue'),
          meta: { title: 'Lembretes' },
        },
        {
          path: 'gravacoes',
          name: 'recordings',
          component: () => import('@/views/RecordingsView.vue'),
          meta: { title: 'Armazenamento de Gravações' },
        },
        {
          path: 'registros',
          name: 'records',
          component: () => import('@/views/RecordsView.vue'),
          meta: { title: 'Monitoria' },
        },
        {
          path: 'documentos',
          name: 'docs',
          component: () => import('@/views/DocsView.vue'),
          meta: { title: 'Documentos' },
        },
        {
          path: 'perfil',
          name: 'profile',
          component: () => import('@/views/ProfileView.vue'),
          meta: { title: 'Meu perfil' },
        },
        {
          path: 'configuracoes/usuarios',
          name: 'settings-users',
          component: () => import('@/views/SettingsUsersView.vue'),
          meta: { title: 'Configurações — Usuários', requiresAdmin: true },
        },
        {
          path: 'configuracoes/armazenamento',
          name: 'settings-storage',
          component: () => import('@/views/SettingsStorageView.vue'),
          meta: { title: 'Configurações — Armazenamento S3', requiresAdmin: true },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/dashboard',
    },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  const needsAuth = to.matched.some((record) => record.meta.requiresAuth)
  const needsAdmin = to.matched.some((record) => record.meta.requiresAdmin)
  const isGuest = to.matched.some((record) => record.meta.guest)

  if (needsAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (isGuest && auth.isAuthenticated) {
    return { name: 'dashboard' }
  }

  // Configurações (usuários, S3, etc.) — exclusivo admin
  if (needsAdmin && !auth.isAdmin) {
    return { name: 'dashboard' }
  }

  return true
})

export default router
