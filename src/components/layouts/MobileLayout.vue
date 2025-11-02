<template>
  <div class="app">
    <header class="app-header">
      <button v-if="canBack" class="icon-btn" @click="goBack">←</button>
      <h1 class="title">{{ pageTitle }}</h1>
      <span class="status" :class="online ? 'on' : 'off'">{{ online ? 'Online' : 'Offline' }}</span>
    </header>

    <main class="app-main">
      <router-view />
    </main>

    <nav class="tabbar">
      <RouterLink
        :to="{ name: 'operator.dashboard' }"
        class="tab"
        :class="{ active: is('operator.dashboard') }"
      >
        <span>🏠</span><small>Beranda</small>
      </RouterLink>
      <RouterLink
        :to="{ name: 'operator.periodik' }"
        class="tab"
        :class="{ active: is('operator.periodik') }"
      >
        <span>🧾</span><small>Periodik</small>
      </RouterLink>
      <RouterLink
        :to="{ name: 'operator.kejadian' }"
        class="tab"
        :class="{ active: is('operator.kejadian') }"
      >
        <span>📣</span><small>Kejadian</small>
      </RouterLink>
      <RouterLink
        :to="{ name: 'operator.kalender' }"
        class="tab"
        :class="{ active: is('operator.kalender') }"
      >
        <span>📅</span><small>Kalender</small>
      </RouterLink>
      <RouterLink
        :to="{ name: 'operator.profil' }"
        class="tab"
        :class="{ active: is('operator.profil') }"
      >
        <span>👤</span><small>Profil</small>
      </RouterLink>
    </nav>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const online = ref(navigator.onLine)

const pageTitle = computed(() => route.meta?.title || 'Sitani')
const canBack = computed(() => window.history.length > 1)

function goBack() {
  router.back()
}
function is(name) {
  return route.name === name
}

function setOnline() {
  online.value = true
}
function setOffline() {
  online.value = false
}

onMounted(() => {
  window.addEventListener('online', setOnline)
  window.addEventListener('offline', setOffline)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', setOnline)
  window.removeEventListener('offline', setOffline)
})
</script>

<style scoped>
/* Safe-area untuk notch */
.app {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}

/* Header */
.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  background: #fff;
  border-bottom: 1px solid #eee;
}
.title {
  flex: 1;
  font-size: 1.05rem;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
.icon-btn {
  border: none;
  background: transparent;
  font-size: 1.25rem;
  padding: 0.25rem 0.5rem;
}
.status {
  font-size: 0.75rem;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  border: 1px solid transparent;
}
.status.on {
  color: #065f46;
  background: #ecfdf5;
  border-color: #a7f3d0;
}
.status.off {
  color: #7f1d1d;
  background: #fef2f2;
  border-color: #fecaca;
}

/* Konten */
.app-main {
  flex: 1;
  padding: 12px;
  background: #fafafa;
}

/* Tab bar bawah */
.tabbar {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: space-around;
  align-items: center;
  background: #fff;
  border-top: 1px solid #eee;
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
}
.tab {
  flex: 1;
  text-align: center;
  padding: 6px 2px;
  color: #6b7280;
  text-decoration: none;
}
.tab span {
  display: block;
  font-size: 1.25rem;
  line-height: 1.25rem;
}
.tab small {
  display: block;
  font-size: 0.7rem;
  margin-top: 2px;
}
.tab.active {
  color: #16a34a;
  font-weight: 600;
}
</style>
