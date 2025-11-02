<template>
  <q-page class="q-pa-md bg-grey-2">
    <div class="row q-col-gutter-md">
      <!-- Kartu kiri: Avatar & ringkasan -->
      <div class="col-12 col-md-4">
        <q-card class="profile-card" bordered>
          <q-toolbar class="q-pa-sm">
            <q-toolbar-title tag="h1" class="text-weight-medium">Profil</q-toolbar-title>
          </q-toolbar>

          <div class="profile-hero">
            <q-linear-progress
              v-if="loading"
              indeterminate
              color="white"
              class="absolute-top"
              style="opacity: 0.6"
              aria-label="Memuat profil"
            />
            <div class="avatar-wrap" aria-label="Foto profil">
              <q-avatar size="120px" class="shadow-3">
                <q-img
                  :key="avatarSrcWithVer"
                  :src="avatarSrcWithVer"
                  ratio="1"
                  spinner-color="white"
                  :img-attrs="{
                    loading: 'lazy',
                    decoding: 'async',
                    fetchpriority: 'low',
                    alt: 'Foto profil pengguna',
                    width: 120,
                    height: 120,
                  }"
                />
              </q-avatar>
              <q-btn
                round
                dense
                flat
                icon="photo_camera"
                class="avatar-edit-btn"
                @click="pickFile"
                :disable="saving.profile"
                aria-label="Ganti foto profil"
              />
              <input
                ref="fileInput"
                type="file"
                accept="image/*"
                class="hidden"
                @change="onFileChange"
                aria-label="Pilih file gambar"
              />
            </div>
          </div>

          <q-card-section class="text-center q-pt-md q-mt-xl">
            <div class="text-h6 text-weight-bold" aria-live="polite">
              <q-skeleton v-if="loading" type="text" width="140px" class="q-mx-auto" />
              <template v-else>{{ formProfile.nama || '-' }}</template>
            </div>
            <div class="text-caption text-grey-7 q-mt-xs">
              <q-skeleton v-if="loading" type="text" width="100px" class="q-mx-auto" />
              <template v-else>{{ desaLabel }}</template>
            </div>

            <div class="q-mt-md">
              <q-chip
                dense
                square
                :color="formProfile.role === 'admin' ? 'deep-purple' : 'teal'"
                text-color="white"
                icon="verified_user"
                aria-label="Peran pengguna"
              >
                {{ roleLabel }}
              </q-chip>
              <q-chip
                dense
                square
                :color="formProfile.status === 'aktif' ? 'positive' : 'grey-7'"
                text-color="white"
                :icon="formProfile.status === 'aktif' ? 'check_circle' : 'block'"
                class="q-ml-xs"
                aria-label="Status pengguna"
              >
                {{ (formProfile.status || '').toUpperCase() || 'STATUS' }}
              </q-chip>
            </div>
          </q-card-section>

          <q-separator />

          <q-card-section class="q-gutter-xs">
            <div class="row items-center">
              <q-icon name="mail" class="q-mr-sm text-grey-7" aria-hidden="true" />
              <div class="ellipsis" :title="formProfile.email || '-'">
                <q-skeleton v-if="loading" type="text" width="160px" />
                <template v-else>{{ formProfile.email || '-' }}</template>
              </div>
            </div>
            <div class="row items-center">
              <q-icon name="call" class="q-mr-sm text-grey-7" aria-hidden="true" />
              <div class="ellipsis" :title="formProfile.no_hp || '-'">
                <q-skeleton v-if="loading" type="text" width="120px" />
                <template v-else>{{ formProfile.no_hp || '-' }}</template>
              </div>
            </div>
          </q-card-section>

          <q-card-actions align="center" class="q-pb-md">
            <q-btn
              color="primary"
              icon="save"
              label="Simpan Perubahan"
              :loading="saving.profile"
              @click="submitProfile"
              :disable="loading || saving.profile"
              aria-label="Simpan perubahan profil"
            />
          </q-card-actions>
        </q-card>
      </div>

      <!-- Kartu kanan: Tabs -->
      <div class="col-12 col-md-8">
        <q-card class="q-pa-sm" bordered>
          <q-tabs
            v-model="activeTab"
            class="bg-white text-primary"
            narrow-indicator
            aria-label="Menu pengaturan profil"
          >
            <q-tab name="profil" icon="person" label="Profil" />
            <q-tab name="password" icon="password" label="Password" />
          </q-tabs>
          <q-separator />

          <q-tab-panels
            v-model="activeTab"
            animated
            transition-prev="slide-right"
            transition-next="slide-left"
            :keep-alive="false"
          >
            <!-- Tab Profil -->
            <q-tab-panel name="profil">
              <q-form
                ref="formRef"
                @submit.prevent="submitProfile"
                class="q-gutter-md q-pa-md"
                aria-label="Formulir profil"
              >
                <div class="row q-col-gutter-md">
                  <div class="col-12 col-md-6">
                    <q-input
                      v-model.trim="formProfile.nama"
                      label="Nama Lengkap"
                      dense
                      filled
                      clearable
                      :disable="saving.profile || loading"
                      :rules="nameRules"
                      autocomplete="name"
                      inputmode="text"
                      aria-required="true"
                    >
                      <template #prepend><q-icon name="badge" /></template>
                    </q-input>
                  </div>
                  <div class="col-12 col-md-6">
                    <q-input
                      v-model.trim="formProfile.email"
                      type="email"
                      label="Email"
                      dense
                      filled
                      clearable
                      :disable="saving.profile || loading"
                      :rules="emailRules"
                      autocomplete="email"
                      inputmode="email"
                      aria-required="true"
                    >
                      <template #prepend><q-icon name="mail" /></template>
                    </q-input>
                  </div>
                  <div class="col-12 col-md-6">
                    <q-input
                      v-model.trim="formProfile.no_hp"
                      label="No. HP"
                      dense
                      filled
                      clearable
                      :disable="saving.profile || loading"
                      autocomplete="tel"
                      inputmode="tel"
                    >
                      <template #prepend><q-icon name="call" /></template>
                    </q-input>
                  </div>
                  <div class="col-12 col-md-6">
                    <q-input
                      v-model="formProfile.desa_name"
                      label="Desa"
                      dense
                      filled
                      readonly
                      aria-readonly="true"
                    >
                      <template #prepend><q-icon name="location_city" /></template>
                    </q-input>
                  </div>
                </div>

                <div class="row q-gutter-sm">
                  <q-btn
                    type="submit"
                    color="primary"
                    icon="save"
                    label="Simpan"
                    :loading="saving.profile"
                    :disable="loading || saving.profile"
                    aria-label="Simpan profil"
                  />
                  <q-btn
                    flat
                    icon="refresh"
                    label="Reset"
                    :disable="saving.profile || loading"
                    @click="resetProfileForm"
                    aria-label="Reset formulir"
                  />
                </div>
              </q-form>
            </q-tab-panel>

            <!-- Tab Password: hanya dirender saat aktif -->
            <q-tab-panel v-if="activeTab === 'password'" name="password">
              <q-form
                ref="passRef"
                @submit.prevent="submitPassword"
                class="q-gutter-md q-pa-md"
                aria-label="Formulir password"
              >
                <q-input
                  v-model="formPassword.current_password"
                  :type="show.cur ? 'text' : 'password'"
                  label="Password Saat Ini"
                  dense
                  filled
                  :disable="saving.password"
                  :rules="requiredRules"
                  autocomplete="current-password"
                  aria-required="true"
                >
                  <template #prepend><q-icon name="lock" /></template>
                  <template #append>
                    <q-icon
                      :name="show.cur ? 'visibility_off' : 'visibility'"
                      class="cursor-pointer"
                      @click="show.cur = !show.cur"
                      aria-label="Toggle lihat password"
                      role="button"
                    />
                  </template>
                </q-input>

                <q-input
                  v-model="formPassword.password"
                  :type="show.new ? 'text' : 'password'"
                  label="Password Baru"
                  dense
                  filled
                  :disable="saving.password"
                  :rules="newPassRules"
                  autocomplete="new-password"
                  aria-required="true"
                >
                  <template #prepend><q-icon name="vpn_key" /></template>
                  <template #append>
                    <q-icon
                      :name="show.new ? 'visibility_off' : 'visibility'"
                      class="cursor-pointer"
                      @click="show.new = !show.new"
                      aria-label="Toggle lihat password"
                      role="button"
                    />
                  </template>
                </q-input>

                <q-input
                  v-model="formPassword.password_confirmation"
                  :type="show.conf ? 'text' : 'password'"
                  label="Ulangi Password Baru"
                  dense
                  filled
                  :disable="saving.password"
                  :rules="confirmRules"
                  autocomplete="new-password"
                  aria-required="true"
                >
                  <template #prepend><q-icon name="repeat" /></template>
                  <template #append>
                    <q-icon
                      :name="show.conf ? 'visibility_off' : 'visibility'"
                      class="cursor-pointer"
                      @click="show.conf = !show.conf"
                      aria-label="Toggle lihat password"
                      role="button"
                    />
                  </template>
                </q-input>

                <div class="row q-gutter-sm">
                  <q-btn
                    type="submit"
                    color="primary"
                    icon="save"
                    label="Perbarui"
                    :loading="saving.password"
                    :disable="saving.password"
                    aria-label="Perbarui password"
                  />
                  <q-btn
                    icon="refresh"
                    label="Reset"
                    :disable="saving.password"
                    @click="resetPasswordForm"
                    aria-label="Reset formulir password"
                  />
                </div>
              </q-form>
            </q-tab-panel>
          </q-tab-panels>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { Notify } from 'quasar'
import { useProfileStore } from '@/stores/profileStore'
import { storeToRefs } from 'pinia'
import profileService from '@/services/profileService'

/* ---------- Store ---------- */
const profile = useProfileStore()
const { user, avatarUrl, isAdmin } = storeToRefs(profile)

/* ---------- State ---------- */
const loading = ref(true)
const activeTab = ref('profil')
const formRef = ref(null)
const passRef = ref(null)
const fileInput = ref(null)

/* ---------- Form models ---------- */
const formProfile = reactive({
  id: null,
  nama: '',
  email: '',
  no_hp: '',
  role: '',
  status: '',
  id_desa: null,
  desa_name: '',
  foto: '',
  foto_url: '',
  desa: null,
})
const formPassword = reactive({
  current_password: '',
  password: '',
  password_confirmation: '',
})
const formPref = reactive({ tema: 'system', bahasa: 'id' })

/* ---------- UI helpers ---------- */
const show = reactive({ cur: false, new: false, conf: false })
const saving = reactive({ profile: false, password: false, pref: false })

/* ---------- File preview (avatar) ---------- */
const selectedFile = ref(null)
const previewUrl = ref('')

/* Stabilkan versi avatar agar tidak gonta-ganti tiap render */
const avatarVer = ref('')
function bumpAvatarVersion() {
  avatarVer.value = String(Date.now())
}

const avatarSrc = computed(() => previewUrl.value || avatarUrl.value || '/default-profile.jpg')
const avatarSrcWithVer = computed(() =>
  avatarVer.value ? `${avatarSrc.value}?v=${avatarVer.value}` : avatarSrc.value,
)

/* ---------- Label kecil ---------- */
const desaLabel = computed(() => formProfile?.desa?.nama || formProfile?.desa_name || '-')
const roleLabel = computed(() => (isAdmin.value ? 'Admin' : 'Operator'))

/* ---------- Validators (dibekukan) ---------- */
const emailRules = Object.freeze([
  (v) => !!v || 'Email wajib diisi',
  (v) => /^\S+@\S+\.\S+$/.test(v) || 'Format email tidak valid',
])
const nameRules = Object.freeze([(v) => !!v || 'Nama wajib diisi'])
const requiredRules = Object.freeze([(v) => !!v || 'Wajib diisi'])
const newPassRules = Object.freeze([
  (v) => !!v || 'Wajib diisi',
  (v) => (v && v.length >= 6) || 'Min. 6 karakter',
])
const confirmRules = Object.freeze([(v) => v === formPassword.password || 'Konfirmasi tidak sama'])

/* ---------- Helpers sinkron form <-> store ---------- */
function fillFormFromStore(u) {
  if (!u) return
  formProfile.id = u.id ?? null
  formProfile.nama = u.nama ?? u.name ?? ''
  formProfile.email = u.email ?? ''
  formProfile.no_hp = u.no_hp ?? ''
  formProfile.role = u.peran ?? u.role ?? ''
  formProfile.status = u.status ?? ''
  formProfile.id_desa = u.id_desa ?? null
  formProfile.desa = u.desa ?? null
  formProfile.desa_name = u.desa_name ?? ''
  formProfile.foto = u.foto ?? ''
  formProfile.foto_url = u.foto_url ?? ''
  if (u.preferensi) {
    formPref.tema = u.preferensi?.tema ?? formPref.tema
    formPref.bahasa = u.preferensi?.bahasa ?? formPref.bahasa
  }
  if (u.updated_at) bumpAvatarVersion()
}

/* ---------- Boot ---------- */
onMounted(async () => {
  try {
    profile.hydrateFromAuthCache()
    fillFormFromStore(user.value)
    loading.value = true
    await profile.fetchMe({ silent: true }).catch(() => {})
    fillFormFromStore(user.value)
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})

/* ---------- Upload avatar (dynamic import untuk kecilkan bundle) ---------- */
function pickFile() {
  fileInput.value?.click()
}

async function onFileChange(e) {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    const mod = await import('browser-image-compression')
    const imageCompression = mod.default || mod
    const compressed = await imageCompression(file, {
      maxSizeMB: 1.2,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      initialQuality: 0.85,
    })
    selectedFile.value = compressed
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = URL.createObjectURL(compressed)
    bumpAvatarVersion()
    activeTab.value = 'profil'
  } catch (err) {
    console.error(err)
    Notify.create({ type: 'negative', message: 'Gagal memproses gambar.' })
  } finally {
    if (fileInput.value) fileInput.value.value = ''
  }
}

/* ---------- Actions ---------- */
let _savingGuard = false
async function submitProfile() {
  if (_savingGuard) return
  _savingGuard = true
  try {
    const ok = await formRef.value?.validate?.()
    if (!ok) return
    saving.profile = true

    await profile.updateProfile({
      nama: formProfile.nama,
      email: formProfile.email,
      no_hp: formProfile.no_hp,
      foto: selectedFile.value || undefined,
    })

    // update form dari store (pastikan sinkron)
    fillFormFromStore(user.value)

    // bersihkan preview
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = ''
    }
    selectedFile.value = null

    Notify.create({ type: 'positive', message: 'Profil berhasil disimpan.' })
  } catch (e) {
    console.error(e)
    Notify.create({
      type: 'negative',
      message: e?.response?.data?.message || 'Gagal menyimpan profil.',
    })
  } finally {
    saving.profile = false
    _savingGuard = false
  }
}

async function submitPassword() {
  const ok = await passRef.value?.validate?.()
  if (!ok) return
  saving.password = true
  try {
    await profileService.updatePassword({ ...formPassword })
    resetPasswordForm()
    Notify.create({ type: 'positive', message: 'Password berhasil diperbarui.' })
  } catch (e) {
    console.error(e)
    Notify.create({
      type: 'negative',
      message: e?.response?.data?.message || 'Gagal mengganti password.',
    })
  } finally {
    saving.password = false
  }
}

/* ---------- Resetter ---------- */
async function resetProfileForm() {
  loading.value = true
  try {
    await profile.fetchMe({ silent: true })
    fillFormFromStore(user.value)
    if (previewUrl.value) {
      URL.revokeObjectURL(previewUrl.value)
      previewUrl.value = ''
    }
    selectedFile.value = null
  } finally {
    loading.value = false
  }
}

function resetPasswordForm() {
  formPassword.current_password = ''
  formPassword.password = ''
  formPassword.password_confirmation = ''
}
</script>

<style scoped>
/* Minim CLS: area hero tinggi tetap */
.profile-card {
  overflow: hidden;
  contain: content; /* isolasi layout agar lebih ringan */
}

.profile-hero {
  position: relative;
  height: 160px;
  background: linear-gradient(135deg, #3f51b5, #00bcd4);
  will-change: transform;
}

.avatar-wrap {
  position: absolute;
  left: 50%;
  bottom: -60px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-edit-btn {
  position: absolute;
  right: -6px;
  bottom: -6px;
  background: white;
  color: #3f51b5;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

.hidden {
  display: none;
}

/* Render hemat: subtree tab panel offscreen tidak dihitung layout/paint */
.q-tab-panel {
  content-visibility: auto;
  contain-intrinsic-size: 800px; /* kira-kira tinggi konten agar tidak lompat */
}

/* Kurangi gerak jika user prefer reduced motion */
@media (prefers-reduced-motion: reduce) {
  .q-tab-panels__content {
    transition: none !important;
  }
}
</style>
