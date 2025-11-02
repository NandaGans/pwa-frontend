<template>
  <q-drawer v-model="drawerProxy" side="right" bordered :width="360">
    <!-- Header -->
    <q-toolbar class="q-pa-sm">
      <div class="text-subtitle2">Notifikasi</div>
      <q-space />
      <q-btn flat dense round icon="refresh" :loading="loading" @click="reload" />
      <q-btn flat dense round icon="done_all" :disable="unreadCount === 0" @click="markAll" />
      <q-btn flat dense round icon="close" @click="drawerProxy = false" />
    </q-toolbar>
    <q-separator />

    <!-- List -->
    <q-list separator>
      <!-- skeleton saat awal buka -->
      <template v-if="loading && items.length === 0">
        <div class="q-pa-sm">
          <div class="row q-col-gutter-sm">
            <div v-for="i in 4" :key="i" class="col-12">
              <q-skeleton type="rect" class="rounded-borders" height="60px" />
            </div>
          </div>
        </div>
      </template>

      <!-- items -->
      <q-item
        v-for="n in items"
        :key="n.id"
        clickable
        :class="{ 'bg-grey-1': !n.read_at }"
        @click="openItem(n)"
      >
        <q-item-section avatar>
          <q-avatar size="32px" :color="!n.read_at ? 'primary' : 'grey-5'" text-color="white">
            <q-icon :name="iconByType(n.type)" />
          </q-avatar>
        </q-item-section>

        <q-item-section>
          <q-item-label class="text-body2">{{ n.title || fallbackTitle(n) }}</q-item-label>
          <q-item-label caption lines="2">{{ n.body || n.message }}</q-item-label>
          <q-item-label caption class="text-grey-7">{{ fromNow(n.created_at) }}</q-item-label>
        </q-item-section>

        <q-item-section side v-if="!n.read_at">
          <q-badge color="red" label="Baru" />
        </q-item-section>
      </q-item>

      <div v-if="!loading && items.length === 0" class="q-pa-md text-grey-7">
        Tidak ada notifikasi
      </div>
    </q-list>

    <q-separator />

    <!-- Footer -->
    <div class="row items-center q-pa-sm">
      <q-btn
        outline
        label="Muat lagi"
        :disable="loading || !hasMore"
        :loading="loading"
        @click="loadMore"
      />
      <q-space />
      <q-btn flat label="Lihat semua" @click="goAll" />
    </div>
  </q-drawer>
</template>

<script setup>
import { computed, watch } from 'vue'
import { date, Notify } from 'quasar'
import { storeToRefs } from 'pinia'
import { useNotifStore } from '@/stores/notifStore'
import { useRouter } from 'vue-router' // ⬅️ tambahkan

const router = useRouter() // ⬅️ inisialisasi router

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])

const drawerProxy = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const store = useNotifStore()
const { items, loading, unreadCount } = storeToRefs(store)
const hasMore = computed(() => store.hasMore)

watch(
  () => drawerProxy.value,
  (open) => {
    if (open) {
      store
        .fetch({ reset: true })
        .catch(() => Notify.create({ type: 'negative', message: 'Gagal memuat notifikasi' }))
    }
  },
)

function reload() {
  store
    .fetch({ reset: true })
    .catch(() => Notify.create({ type: 'negative', message: 'Gagal memuat ulang' }))
}
function loadMore() {
  store.fetch().catch(() => {})
}
function markAll() {
  store
    .markAllRead()
    .catch(() => Notify.create({ type: 'negative', message: 'Gagal tandai semua dibaca' }))
}

function openItem(n) {
  const mark = n.read_at ? Promise.resolve() : store.markRead(n.id)
  mark.finally(() => {
    const to = n?.data?.route || n?.data?.deeplink // fallback kalau backend pakai 'deeplink'
    if (to) {
      drawerProxy.value = false
      // dukung string path maupun object route
      if (typeof to === 'string') router.push(to)
      else router.push({ ...to })
    }
  })
}

// ✅ tambahkan ini
function goAll() {
  drawerProxy.value = false
  // ganti sesuai rute kamu: path atau name
  // router.push('/notifikasi')
  router.push({ name: 'notif.index' })
}

// helpers...
function iconByType(t) {
  switch (t) {
    case 'periodik.submit':
      return 'upload'
    case 'periodik.approved':
      return 'check_circle'
    case 'periodik.rejected':
      return 'cancel'
    case 'kejadian.submit':
      return 'report'
    case 'kejadian.approved':
      return 'task_alt'
    case 'kejadian.rejected':
      return 'highlight_off'
    default:
      return 'notifications'
  }
}
function fallbackTitle(n) {
  return n.type?.replace('.', ' ') || 'Notifikasi'
}
function fromNow(d) {
  try {
    return date.formatDate(d, 'DD MMM YYYY HH:mm')
  } catch {
    return d || ''
  }
}
</script>

<style scoped>
.rounded-borders {
  border-radius: 10px;
}
</style>
