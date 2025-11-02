<template>
  <q-layout view="lHh Lpr lFf">
    <!-- HEADER -->
    <q-header elevated>
      <q-toolbar>
        <q-btn flat round dense icon="menu" @click="toggleLeftDrawer" />
        <q-toolbar-title> PWA APP </q-toolbar-title>
        <q-btn flat round dense icon="notifications" @click="toggleRightDrawer" />
      </q-toolbar>

      <q-tabs v-model="activeTab" class="bg-primary text-white" narrow-indicator>
        <q-tab
          v-for="tab in tabs"
          :key="tab.name"
          :name="tab.name"
          :icon="tab.icon"
          :ripple="false"
          stack-label
          class="no-caps"
          @click="onTabClick(tab)"
          :style="{
            flex: '1 1 0',
            maxWidth: 100 / tabs.length + '%',
            minWidth: 0,
          }"
        />
      </q-tabs>
    </q-header>

    <!-- DRAWERS -->
    <DrawerLeft v-model="leftDrawerOpen" />
    <DrawerRight v-model="rightDrawerOpen" />

    <!-- PAGE CONTENT -->
    <q-page-container>
      <router-view />
    </q-page-container>

    <!-- FOOTER -->
    <AppFooter @toggleRightDrawer="toggleRightDrawer" />
  </q-layout>
</template>

<script setup>
import { ref, watch } from 'vue'
import DrawerLeft from '@/components/DrawerLeft.vue'
import DrawerRight from '@/components/DrawerRight.vue'
import AppFooter from '@/components/AppFooter.vue'
import { useRoute, useRouter } from 'vue-router'

const router = useRouter()
const route = useRoute()

const leftDrawerOpen = ref(false)
const rightDrawerOpen = ref(false)

//eslint disableconst router = useRouter()

const activeTab = ref(route.name ?? null)

function onTabClick(tab) {
  // jika sudah di route yang sama, abaikan
  if (String(route.name) === String(tab.name)) return

  router.push(tab.to).catch((err) => {
    // abaikan navigation duplicate atau tangani error lain
    console.warn(err)
  })
}

// definisikan tabs: gunakan `name` (harus cocok dengan route.name) dan `to`
const tabs = [
  {
    name: 'user.home',
    icon: 'home',
    label: 'Home',
    to: { name: 'user.home' },
  },
  {
    name: 'user.periodik',
    icon: 'bar_chart',
    label: 'Periodik',
    to: { name: 'user.periodik' },
  },
  {
    name: 'user.kejadian',
    icon: 'warning',
    label: 'Kejadian',
    to: { name: 'user.kejadian' },
  },
]

watch(
  () => route.name,
  (newName) => {
    if (!newName) {
      activeTab.value = null
      return
    }

    const tabExists = tabs.some((tab) => tab.name === String(newName))
    if (tabExists) {
      activeTab.value = String(newName)
    } else {
      activeTab.value = null
    }
  },
  { immediate: true },
)

function toggleLeftDrawer() {
  leftDrawerOpen.value = !leftDrawerOpen.value
  if (rightDrawerOpen.value) rightDrawerOpen.value = false
}

function toggleRightDrawer() {
  rightDrawerOpen.value = !rightDrawerOpen.value
  if (leftDrawerOpen.value) leftDrawerOpen.value = false
}
</script>
