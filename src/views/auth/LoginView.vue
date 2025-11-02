<template>
  <q-layout view="lHh Lpr fFf">
    <q-page-container>
      <q-page class="flex flex-center bg-grey-2">
        <q-card class="q-pa-lg" style="width: 420px; max-width: 92vw">
          <div class="text-h5 text-weight-bold q-mb-xs">Masuk</div>
          <div class="text-grey-7 q-mb-md">Gunakan email &amp; kata sandi Anda</div>

          <q-form @submit.prevent="onSubmit" class="q-gutter-md">
            <q-input
              v-model.trim="form.email"
              type="email"
              label="Email"
              :error="!!errors.email"
              :error-message="errors.email"
              filled
              dense
              autocomplete="username"
              :disable="loading"
              clearable
              autofocus
              @update:model-value="errors.email = ''"
            >
              <template #append><q-icon name="mail" /></template>
            </q-input>

            <q-input
              v-model.trim="form.password"
              :type="showPass ? 'text' : 'password'"
              label="Password"
              :error="!!errors.password"
              :error-message="errors.password"
              filled
              dense
              autocomplete="current-password"
              :disable="loading"
              @keyup.enter="onSubmit"
              @update:model-value="errors.password = ''"
            >
              <template #append>
                <q-icon
                  :name="showPass ? 'visibility_off' : 'visibility'"
                  class="cursor-pointer"
                  @click="showPass = !showPass"
                />
              </template>
            </q-input>

            <div class="row items-center justify-between q-mt-sm">
              <q-checkbox v-model="form.remember" label="Ingat saya" :disable="loading" />
            </div>

            <q-btn
              type="submit"
              color="primary"
              class="full-width q-mt-sm"
              :loading="loading"
              :disable="loading"
              label="Masuk"
              unelevated
            />
          </q-form>

          <div class="text-caption text-grey-7 q-mt-md">
            Hanya untuk <b>Operator Desa</b>. Hubungi admin jika mengalami kendala.
          </div>
        </q-card>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import { useAuthStore } from '@/stores/authStore'

const $q = useQuasar()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const form = reactive({ email: '', password: '', remember: true })
const errors = reactive({ email: '', password: '' })
const loading = ref(false)
const showPass = ref(false)

function validate() {
  errors.email = form.email
    ? /^\S+@\S+\.\S+$/.test(form.email)
      ? ''
      : 'Format email tidak valid'
    : 'Wajib diisi'
  errors.password = form.password ? '' : 'Wajib diisi'
  return !errors.email && !errors.password
}

async function onSubmit() {
  if (loading.value) return
  if (!validate()) return
  loading.value = true

  try {
    // Kirim remember ke authStore -> diteruskan ke authService.login (mengatur storage & header)
    const user = await auth.doLogin({
      email: form.email,
      password: form.password,
      remember: form.remember,
    })

    $q.notify({ type: 'positive', message: 'Berhasil masuk' })

    // Redirect prioritas: query ?redirect
    const redirect = route.query.redirect
    if (redirect) {
      router.replace(String(redirect))
      return
    }

    // Arahkan sesuai role (fallback ke getter store)
    const role = user?.role ?? auth.role
    if (role === 'user') {
      router.replace({ name: 'user.home' })
    } else {
      // Jika selain operator tidak diizinkan, arahkan kembali ke login/halaman lain
      router.replace({ name: 'login' })
    }
  } catch (err) {
    const msg = err?.message || 'Login gagal. Coba lagi.'
    $q.notify({ type: 'negative', message: msg })
  } finally {
    loading.value = false
  }
}
</script>
