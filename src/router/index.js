import { useAuthStore } from '@/stores/authStore'
import HomePage from '@/views/user/home/HomePage.vue'
import KejadianPage from '@/views/user/kejadian/KejadianPage.vue'
import PeriodikPage from '@/views/user/periodik/PeriodikPage.vue'
import ProfilePage from '@/views/user/profile/profilePage.vue'
import SettingPage from '@/views/user/setting/settingPage.vue'
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/login',
  },

  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/LoginView.vue'),
  },

  //Verifikasi User
  {
    path: '/user',
    component: () => import('@/components/layouts/MainLayout.vue'),
    meta: { requiresAuth: true, role: 'user' },
    children: [
      {
        path: 'home',
        name: 'user.home',
        component: HomePage,
      },
      {
        path: 'kejadian',
        name: 'user.kejadian',
        component: KejadianPage,
      },
      {
        path: 'periodik',
        name: 'user.periodik',
        component: PeriodikPage,
      },
      {
        path: 'profile',
        name: 'user.profile',
        component: ProfilePage,
      },
      {
        path: 'setting',
        name: 'user.setting',
        component: SettingPage,
      },
    ],
  },
  /*
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/NotFound.vue'),
  },
  */
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

/* 🚦 Middleware Global: Cek Login */
router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  const isAuth = !!authStore.user
  const hasRole = !!authStore.role

  if (to.meta.requiresAuth && (!isAuth || !hasRole)) {
    next('/login')
  } else {
    next()
  }
})

export default router
