<template>
  <div class="q-pa-md">
    <q-layout view="hHh Lpr fFf" container style="height: 100vh" class="shadow-2 rounded-borders">
      <!-- HEADER -->
      <q-header elevated :class="$q.dark.isActive ? 'bg-secondary' : 'bg-black'">
        <q-toolbar>
          <q-btn flat @click="drawer = !drawer" round dense icon="menu" />
          <q-toolbar-title>{{ pageTitle }}</q-toolbar-title>

          <q-btn flat dense round icon="notifications" to="/notifikasi" />
          <q-btn flat dense round icon="account_circle" to="/pengaturan" />
        </q-toolbar>
      </q-header>

      <!-- DRAWER / SIDEBAR -->
      <q-drawer
        v-model="drawer"
        show-if-above
        :mini="miniState"
        @click.capture="drawerClick"
        :width="220"
        :breakpoint="1024"
        bordered
        :class="$q.dark.isActive ? 'bg-grey-9' : 'bg-grey-3'"
      >
        <template #mini>
          <q-scroll-area class="fit mini-slot cursor-pointer">
            <div class="q-py-lg">
              <div class="column items-start">
                <q-icon v-for="m in menuItems" :key="m.to" :name="m.icon" class="mini-icon" />
              </div>
            </div>
          </q-scroll-area>
        </template>

        <q-scroll-area class="fit">
          <q-list padding>
            <q-item
              v-for="m in menuItems"
              :key="m.to"
              clickable
              v-ripple
              :to="m.to"
              :exact="m.exact !== false"
              :active="isActive(m.to)"
            >
              <q-item-section avatar><q-icon :name="m.icon" /></q-item-section>
              <q-item-section>{{ m.label }}</q-item-section>
              <q-item-section side v-if="m.badge">
                <q-badge :label="m.badge" />
              </q-item-section>
            </q-item>
          </q-list>
        </q-scroll-area>

        <div class="q-mini-drawer-hide absolute" style="top: 15px; right: -17px">
          <q-btn
            dense
            round
            unelevated
            color="accent"
            icon="chevron_left"
            @click="miniState = true"
          />
        </div>
      </q-drawer>

      <!-- KONTEN HALAMAN -->
      <q-page-container>
        <q-page class="q-px-lg q-py-md">
          <router-view />
        </q-page>
      </q-page-container>

      <!-- Bottom Tabs khusus Operator (role 'user') + layar kecil -->
      <q-footer bordered v-if="showBottomTabs" class="bg-white">
        <q-tabs dense switch-indicator active-color="primary" inline-label>
          <q-route-tab
            v-for="b in operatorTabs"
            :key="b.to"
            :to="b.to"
            :icon="b.icon"
            :label="b.label"
          />
        </q-tabs>
      </q-footer>
    </q-layout>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ADMIN_MENU, OPERATOR_MENU, OPERATOR_TABS } from '@/router/menu-config'
import { useAuthStore } from '@/stores/authStore'

const route = useRoute()
const auth = useAuthStore()

const drawer = ref(true)
const miniState = ref(false)

const pageTitle = computed(() => (route.meta && route.meta.title) || 'PWA-2')

const menuItems = computed(() => (auth.role === 'admin' ? ADMIN_MENU : OPERATOR_MENU))

const isActive = (to) => route.path.startsWith(to)

const drawerClick = () => {
  if (miniState.value) miniState.value = false
}

const isXs = ref(false)
const updateIsXs = () => (isXs.value = window.innerWidth < 768)
onMounted(() => {
  updateIsXs()
  window.addEventListener('resize', updateIsXs)
})
onBeforeUnmount(() => window.removeEventListener('resize', updateIsXs))

const showBottomTabs = computed(() => auth.role === 'user' && isXs.value)
const operatorTabs = OPERATOR_TABS
</script>
