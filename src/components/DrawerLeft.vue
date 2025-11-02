<template>
  <q-drawer v-model="drawerProxy" side="left" bordered>
    <q-list>
      <!-- User header -->
      <q-item>
        <q-item-section avatar>
          <q-avatar>
            <img :src="avatarSrc" :error-src="defaultAvatar" />
          </q-avatar>
        </q-item-section>

        <q-item-section>
          <q-item-label>{{ user.nama || '-' }}</q-item-label>
          <q-item-label v-if="desaLabel" caption>Desa: {{ desaLabel }}</q-item-label>
        </q-item-section>
      </q-item>

      <q-separator />

      <!-- Menu -->
      <q-item
        clickable
        :to="{ name: 'user.profile' }"
        exact
        active-class="bg-primary text-white"
        @click="drawerProxy = false"
      >
        <q-item-section avatar><q-icon name="account_circle" /></q-item-section>
        <q-item-section>Profile</q-item-section>
      </q-item>

      <q-item clickable @click="handleLogout">
        <q-item-section avatar><q-icon name="logout" /></q-item-section>
        <q-item-section>Logout</q-item-section>
      </q-item>
    </q-list>
  </q-drawer>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { Notify } from 'quasar'
import {
  restoreSession,
  setupResponseInterceptor,
  getCurrentUser,
  setCurrentUser,
  logout as doLogout,
} from '@/services/authService'
import userService from '@/services/userService'
import { toAssetUrl } from '@/utils/url'

/* ===== Konstanta harus di atas sebelum dipakai ===== */
const defaultAvatar = 'https://cdn.quasar.dev/img/avatar.png'

/* ===== v-model proxy (untuk QDrawer) ===== */
const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const drawerProxy = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

const router = useRouter()
const user = ref({
  id: null,
  nama: '',
  foto: '', // path relatif dari backend atau URL absolut
  role: '',
  id_desa: null,
  desa: null, // { id, nama } jika relasi diload
  desa_name: null,
})

/* ===== Computed ===== */
const desaLabel = computed(() => user.value?.desa?.nama || user.value?.desa_name || '')

// Pastikan jadi URL absolut + fallback ke defaultAvatar
const avatarSrc = computed(() => (user.value?.foto ? toAssetUrl(user.value.foto) : defaultAvatar))

/* ===== Actions ===== */
function goProfile() {
  router.push({ name: 'user.profile' })
  drawerProxy.value = false
}
async function handleLogout() {
  try {
    await doLogout()
  } finally {
    // (opsional) kosongkan cache user lokal jika ada
    setCurrentUser(null)
    Notify.create({ type: 'positive', message: 'Anda telah logout' })
    router.push({ name: 'login' })
  }
}

/* ===== Helpers ===== */
function applyUser(raw) {
  const u = raw?.data ?? raw ?? {}
  user.value = {
    id: u.id ?? null,
    nama: u.nama ?? '',
    foto: u.foto ?? '', // bisa '/storage/profiles/xxx.jpg' atau URL penuh
    role: u.role ?? '',
    id_desa: u.id_desa ?? null,
    desa: u.desa ?? null,
    desa_name: u.desa_name ?? null,
  }
}

/* ===== Boot ===== */
async function boot() {
  setupResponseInterceptor()
  try {
    const { user: validated } = await restoreSession({ validate: true, validateEndpoint: '/user' })
    if (!validated) throw new Error('Unauthenticated')

    // Ambil ulang user fresh dari backend (kalau gagal, pakai cache)
    try {
      const { data } = await userService.getMe()
      setCurrentUser(data)
    } catch (e) {
      console.warn('Gagal memuat /user. Pakai cache dari storage.', e)
    }

    applyUser(getCurrentUser())
  } catch (e) {
    Notify.create({ type: 'warning', message: 'Sesi berakhir. Silakan login lagi.' })
    router.push({ name: 'login' })
  }
}

/* ===== Auto logout listener ===== */
function onAutoLogout() {
  router.push({ name: 'login' })
}

onMounted(() => {
  window.addEventListener('auth:logout', onAutoLogout)
  boot()
})
onBeforeUnmount(() => {
  window.removeEventListener('auth:logout', onAutoLogout)
})
</script>
