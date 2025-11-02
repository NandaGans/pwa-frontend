<template>
  <q-page class="q-pa-md">
    <q-card flat bordered>
      <!-- Header -->
      <q-toolbar class="q-px-md q-py-sm">
        <q-toolbar-title class="text-weight-medium">Kejadian Lapangan</q-toolbar-title>

        <!-- Tambah (mobile) -->
        <q-btn
          v-if="$q.screen.xs"
          color="primary"
          icon="add"
          round
          dense
          size="sm"
          @click="openCreate"
          aria-label="Tambah kejadian"
        />
        <q-btn flat round dense icon="refresh" class="q-ml-xs" @click="reloadNow" />
      </q-toolbar>

      <!-- Banner offline / sinkron -->
      <div v-if="!isOnline || syncingOutbox" class="q-px-md q-pb-sm">
        <q-banner
          v-if="!isOnline"
          dense
          class="bg-orange-2 text-orange-10 rounded-borders shadow-1 q-mt-sm"
        >
          <template #avatar><q-icon name="cloud_off" color="orange-10" /></template>
          Anda sedang offline. Data disimpan sementara & dikirim otomatis saat online kembali.
          <template #action>
            <q-chip
              v-if="queuedCount > 0"
              dense
              color="orange-9"
              text-color="white"
              class="q-ml-sm"
            >
              {{ queuedCount }} antrean
            </q-chip>
          </template>
        </q-banner>
        <q-banner v-else dense class="bg-grey-2 text-grey-8 rounded-borders shadow-1 q-mt-sm">
          <template #avatar><q-spinner-dots color="primary" size="16px" /></template>
          Sinkronisasi data offline...
        </q-banner>
      </div>

      <!-- Filter -->
      <q-expansion-item
        v-model="filterOpen"
        dense
        expand-icon="tune"
        label="Filter"
        header-class="bg-grey-1 text-grey-8"
        class="q-mx-md q-mb-sm rounded-borders"
      >
        <div class="row q-col-gutter-sm q-pa-md">
          <div class="col-12 col-sm-3">
            <q-select
              v-model="filters.status"
              :options="statusOptions"
              dense
              filled
              clearable
              label="Status"
            />
          </div>
          <div class="col-12 col-sm-3">
            <q-input
              v-model="filters.date_from"
              dense
              filled
              clearable
              mask="####-##-##"
              label="Dari Tanggal Dibuka (YYYY-MM-DD)"
            />
          </div>
          <div class="col-12 col-sm-3">
            <q-input
              v-model="filters.date_to"
              dense
              filled
              clearable
              mask="####-##-##"
              label="Sampai Tanggal Dibuka (YYYY-MM-DD)"
            />
          </div>
          <div class="col-12 col-sm-3">
            <q-input
              v-model="filters.q"
              dense
              filled
              clearable
              debounce="0"
              label="Cari judul / deskripsi / lokasi"
            >
              <template #prepend><q-icon name="search" /></template>
            </q-input>
          </div>

          <div v-if="isAdmin" class="col-12 col-sm-3">
            <q-input
              v-model="filters.id_desa"
              dense
              filled
              clearable
              label="Filter ID Desa (Admin)"
            />
          </div>

          <div class="col-12 col-sm-3 flex items-center q-mt-sm">
            <q-btn
              class="full-width"
              color="primary"
              icon="add"
              label="Tambah"
              dense
              @click="openCreate"
            />
          </div>
        </div>
      </q-expansion-item>

      <q-separator />

      <!-- Tabel / Grid -->
      <q-card-section class="section--heavy">
        <q-table
          :grid="$q.screen.lt.md"
          :columns="columns"
          :rows="rows"
          row-key="id"
          flat
          :loading="loading"
          no-data-label="Belum ada kejadian"
          :rows-per-page-options="[10, 25, 50, 100]"
          :pagination="tablePagination"
          @update:pagination="onTablePaginate"
          virtual-scroll
          :virtual-scroll-item-size="$q.screen.lt.md ? 230 : 52"
        >
          <!-- Loading -->
          <template #loading>
            <div class="row q-col-gutter-sm q-pa-md" v-if="$q.screen.lt.md">
              <div v-for="n in 4" :key="n" class="col-12">
                <q-skeleton type="rect" class="rounded-borders" height="96px" />
              </div>
            </div>
            <div v-else class="row items-center justify-center q-pa-md">
              <q-spinner-dots />
              <div class="q-ml-sm">Memuat data...</div>
            </div>
          </template>

          <!-- GRID (mobile) -->
          <template #item="props">
            <div class="q-pa-xs col-12" :key="props.row.id">
              <q-card
                bordered
                class="rounded-borders shadow-1 card--item"
                v-intersection="getIntersectHandler(props.row.id)"
              >
                <q-item>
                  <q-item-section>
                    <div class="text-subtitle2">{{ props.row.judul || '(Tanpa judul)' }}</div>
                    <div class="text-caption text-grey-7">
                      {{ formatDate(props.row.tanggal_dibuka) }}
                      <span v-if="props.row.periode_name || props.row.id_periode">
                        • {{ props.row.periode_name || props.row.id_periode }}
                      </span>
                      <span v-if="props.row.desa_name || props.row.id_desa">
                        • {{ props.row.desa_name || props.row.id_desa }}
                      </span>
                    </div>
                    <div
                      v-if="props.row.komoditas_name || props.row.id_komoditas"
                      class="text-caption text-grey-7"
                    >
                      Komoditas: {{ props.row.komoditas_name || props.row.id_komoditas }}
                    </div>
                  </q-item-section>
                  <q-item-section side top>
                    <q-badge
                      :color="statusColor(props.row.status)"
                      class="text-capitalize"
                      :label="capitalize(props.row.status || 'baru')"
                    />
                  </q-item-section>
                </q-item>

                <q-separator spaced />

                <div class="q-pa-sm">
                  <div class="text-caption text-grey-7">Deskripsi</div>
                  <div class="text-body2">{{ truncate(props.row.deskripsi, 140) }}</div>
                </div>

                <div
                  class="q-pa-sm"
                  v-if="
                    props.row.lokasi_detail || (props.row.koordinat_lat && props.row.koordinat_lng)
                  "
                >
                  <div class="text-caption text-grey-7">Lokasi</div>
                  <div class="text-body2">
                    {{ props.row.lokasi_detail || '-' }}
                    <span v-if="props.row.koordinat_lat && props.row.koordinat_lng">
                      • ({{ props.row.koordinat_lat }}, {{ props.row.koordinat_lng }})
                    </span>
                  </div>
                </div>

                <!-- Dokumentasi (lazy via intersection) -->
                <div
                  class="q-pa-sm"
                  v-if="props.row.dokumentasi_urls?.length && isCardVisible(props.row.id)"
                >
                  <div class="text-caption text-grey-7 q-mb-xs">Dokumentasi</div>
                  <q-carousel
                    v-if="props.row.dokumentasi_urls.length > 1"
                    :model-value="getCarouselIdx(props.row.id)"
                    @update:model-value="setCarouselIdx(props.row.id)"
                    swipeable
                    animated
                    height="200px"
                    control-color="white"
                    arrows
                    infinite
                  >
                    <q-carousel-slide
                      v-for="(u, i) in props.row.dokumentasi_urls"
                      :key="i"
                      :name="i"
                      :img-src="u"
                    />
                  </q-carousel>
                  <q-img
                    v-else
                    :src="props.row.dokumentasi_urls[0]"
                    :ratio="16 / 9"
                    style="border-radius: 8px"
                    spinner-color="grey"
                    :img-attrs="{ loading: 'lazy', decoding: 'async', fetchpriority: 'low' }"
                    @click="openPhoto(props.row.dokumentasi_urls[0])"
                  />
                </div>

                <div class="q-pa-sm" v-if="props.row.catatan">
                  <q-banner dense rounded class="bg-grey-2">
                    <div class="text-caption"><b>Catatan:</b> {{ props.row.catatan }}</div>
                  </q-banner>
                </div>

                <q-separator />
                <div class="row items-center justify-between q-pa-sm">
                  <div class="row items-center">
                    <q-btn flat dense round icon="visibility" @click="openView(props.row)" />
                    <q-btn
                      v-if="canEdit(props.row)"
                      dense
                      flat
                      round
                      icon="edit"
                      class="q-ml-xs"
                      @click="openEdit(props.row)"
                    />
                    <q-btn
                      v-if="canDelete(props.row)"
                      dense
                      flat
                      round
                      icon="delete"
                      color="negative"
                      class="q-ml-xs"
                      :disable="processing.has(props.row.id)"
                      @click="remove(props.row)"
                    />
                  </div>

                  <div class="row items-center">
                    <q-btn
                      v-if="canSubmit(props.row)"
                      dense
                      color="primary"
                      label="Ajukan"
                      :disable="processing.has(props.row.id)"
                      @click="submitDraft(props.row)"
                    />
                    <q-btn
                      v-if="canClose(props.row)"
                      dense
                      color="positive"
                      class="q-ml-xs"
                      label="Tandai Selesai"
                      :disable="processing.has(props.row.id)"
                      @click="closeRow(props.row)"
                    />
                    <q-btn
                      v-if="isAdmin"
                      flat
                      dense
                      round
                      icon="how_to_reg"
                      class="q-ml-xs"
                      @click="openAdminStatus(props.row)"
                      :title="'Ubah status / catatan (Admin)'"
                    />
                  </div>
                </div>
              </q-card>
            </div>
          </template>

          <!-- TABLE cells -->
          <template #body-cell-id_periode="p">
            <q-td :props="p">{{ p.row.periode_name || p.row.id_periode || '-' }}</q-td>
          </template>
          <template #body-cell-judul="p">
            <q-td :props="p">{{ p.row.judul || '—' }}</q-td>
          </template>
          <template #body-cell-tanggal_dibuka="p">
            <q-td :props="p">{{ formatDate(p.row.tanggal_dibuka) }}</q-td>
          </template>
          <template #body-cell-deskripsi="p">
            <q-td :props="p">{{ truncate(p.row.deskripsi, 80) }}</q-td>
          </template>
          <template #body-cell-status="p">
            <q-td :props="p">
              <q-badge :color="statusColor(p.row.status)" class="text-capitalize">
                {{ capitalize(p.row.status || 'baru') }}
              </q-badge>
            </q-td>
          </template>
          <template #body-cell-actions="p">
            <q-td :props="p">
              <div class="row items-center no-wrap">
                <q-btn dense flat round icon="visibility" size="sm" @click="openView(p.row)" />
                <q-btn
                  v-if="canEdit(p.row)"
                  dense
                  flat
                  round
                  icon="edit"
                  size="sm"
                  class="q-ml-xs"
                  @click="openEdit(p.row)"
                />
                <q-btn
                  v-if="canDelete(p.row)"
                  dense
                  flat
                  round
                  icon="delete"
                  color="negative"
                  size="sm"
                  class="q-ml-xs"
                  :disable="processing.has(p.row.id)"
                  @click="remove(p.row)"
                />
                <q-btn
                  v-if="canSubmit(p.row)"
                  dense
                  flat
                  size="sm"
                  class="q-ml-xs"
                  color="primary"
                  label="Ajukan"
                  :disable="processing.has(p.row.id)"
                  @click="submitDraft(p.row)"
                />
                <q-btn
                  v-if="canClose(p.row)"
                  dense
                  flat
                  size="sm"
                  class="q-ml-xs"
                  color="positive"
                  label="Tandai Selesai"
                  :disable="processing.has(p.row.id)"
                  @click="closeRow(p.row)"
                />
                <q-btn
                  v-if="isAdmin"
                  dense
                  flat
                  round
                  size="sm"
                  class="q-ml-xs"
                  icon="how_to_reg"
                  :title="'Ubah status / catatan (Admin)'"
                  @click="openAdminStatus(p.row)"
                />
              </div>
            </q-td>
          </template>
        </q-table>

        <!-- Pagination -->
        <div class="row items-center justify-end q-mt-md">
          <q-btn
            dense
            flat
            round
            icon="chevron_left"
            :disabled="page <= 1"
            @click="goPage(page - 1)"
          />
          <div class="q-pa-sm">{{ page }} / {{ lastPage }}</div>
          <q-btn
            dense
            flat
            round
            icon="chevron_right"
            :disabled="page >= lastPage"
            @click="goPage(page + 1)"
          />
        </div>
      </q-card-section>
    </q-card>

    <!-- Dialog Create/Edit -->
    <q-dialog v-model="formDialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="form-card section--heavy">
        <q-toolbar class="q-pa-sm form-toolbar">
          <q-btn flat round dense icon="close" v-close-popup aria-label="Tutup" class="q-mr-xs" />
          <q-toolbar-title class="text-weight-medium">
            {{ form.id ? 'Edit Kejadian' : 'Tambah Kejadian' }}
          </q-toolbar-title>
        </q-toolbar>

        <q-separator />

        <q-card-section class="q-pa-sm form-scroll">
          <q-form @submit.prevent="submitForm" class="q-gutter-sm">
            <q-select
              v-model="form.id_periode"
              :options="periodeOptions"
              label="Periode *"
              dense
              filled
              emit-value
              map-options
              option-label="label"
              option-value="value"
              :rules="[(v) => !!v || 'Periode harus dipilih']"
            />

            <q-input class="q-mb-md" v-model="form.judul" label="Judul (opsional)" dense filled />

            <q-select
              v-model="form.id_komoditas"
              :options="komoditasOptions"
              label="Komoditas (opsional)"
              dense
              filled
              emit-value
              map-options
              clearable
              class="q-mb-md"
              option-label="label"
              option-value="value"
            />

            <div class="row">
              <div class="col-12">
                <q-input
                  v-model="form.tanggal_kejadian"
                  label="Tanggal Kejadian *"
                  type="date"
                  dense
                  filled
                  class="q-mb-md"
                  :rules="[(v) => !!v || 'Tanggal harus diisi']"
                />
              </div>
            </div>

            <q-input
              v-model="form.deskripsi"
              label="Deskripsi *"
              type="textarea"
              autogrow
              dense
              filled
              :rules="[
                (v) => !!v || 'Deskripsi harus diisi',
                (v) => (v?.length ?? 0) <= 255 || 'Maksimal 255 karakter',
              ]"
              counter
              maxlength="255"
            />

            <q-input v-model="form.lokasi_detail" label="Lokasi (opsional)" dense filled />

            <div class="row items-end">
              <div class="col-6">
                <q-input
                  v-model.number="form.koordinat_lat"
                  label="Latitude"
                  dense
                  filled
                  readonly
                />
              </div>
              <div class="col-6">
                <q-input
                  v-model.number="form.koordinat_lng"
                  label="Longitude"
                  dense
                  filled
                  readonly
                />
              </div>
              <div class="col-12">
                <q-btn
                  outline
                  color="primary"
                  class="full-width q-mt-md"
                  icon="map"
                  label="Pilih titik di Peta"
                  @click="openMap"
                  size="md"
                />
              </div>
            </div>

            <!-- Foto lama (edit) -->
            <div v-if="form.id && existingPhotosPreview.length" class="q-mt-sm">
              <div class="text-caption q-mb-xs">Foto lama (tap untuk Hapus/Undo)</div>
              <div class="row q-col-gutter-sm">
                <div v-for="(u, i) in existingPhotosPreview" :key="i" class="col-4">
                  <q-img
                    :src="u"
                    ratio="1"
                    class="rounded-borders cursor-pointer"
                    :img-attrs="{ loading: 'lazy', decoding: 'async', fetchpriority: 'low' }"
                    @click="toggleKeep(i)"
                  >
                    <div
                      class="absolute-bottom text-center text-white text-caption q-pa-xs"
                      :class="keepIndex.has(i) ? 'bg-positive' : 'bg-negative'"
                    >
                      {{ keepIndex.has(i) ? 'Dipertahankan' : 'Hapus' }}
                    </div>
                  </q-img>
                </div>
              </div>
            </div>

            <!-- Uploader -->
            <div class="q-mt-sm">
              <div class="text-caption q-mb-xs">
                Tambah Dokumentasi (maks {{ MAX_FILES }} foto; total lama+baru ≤ {{ MAX_FILES }})
              </div>
              <q-uploader
                ref="uploader"
                :auto-upload="false"
                accept="image/*"
                :max-files="MAX_FILES"
                multiple
                flat
                bordered
                :files="uploaderFiles"
                hide-upload-btn
                :list="true"
                :style="{ '--q-uploader-padding': '6px' }"
                @added="onFilesAdded"
                @removed="onFilesRemoved"
                @rejected="onRejected"
              />
            </div>

            <div style="height: 64px"></div>
          </q-form>
        </q-card-section>

        <div class="form-actions q-pa-sm">
          <q-btn label="Batal" flat class="q-mr-sm" v-close-popup />
          <q-btn label="Simpan" color="primary" :loading="formSubmitting" @click="submitForm" />
        </div>
      </q-card>
    </q-dialog>

    <!-- Dialog View Detail -->
    <q-dialog v-model="viewDialog">
      <q-card style="min-width: 360px; max-width: 95vw" class="section--heavy">
        <q-card-section><div class="text-h6">Detail Kejadian</div></q-card-section>
        <q-separator />
        <q-card-section>
          <div class="row q-col-gutter-md">
            <div class="col-12 col-sm-6">
              <div>
                <strong>Periode:</strong> {{ viewRow.periode_name || viewRow.id_periode || '—' }}
              </div>
              <div><strong>Desa:</strong> {{ viewRow.desa_name || viewRow.id_desa || '—' }}</div>
              <div>
                <strong>Komoditas:</strong>
                {{ viewRow.komoditas_name || viewRow.id_komoditas || '—' }}
              </div>
            </div>
            <div class="col-12 col-sm-6">
              <div><strong>Judul:</strong> {{ viewRow.judul || '—' }}</div>
              <div><strong>Status:</strong> {{ capitalize(viewRow.status || 'baru') }}</div>
              <div><strong>Catatan:</strong> {{ viewRow.catatan || '—' }}</div>
            </div>
          </div>

          <q-separator spaced />

          <!-- Tanggal -->
          <div class="row q-col-gutter-md">
            <div class="col-12 col-sm-4">
              <div><strong>Tanggal Kejadian:</strong> {{ formatDate(viewRow.tanggal_dibuka) }}</div>
            </div>
            <div class="col-12 col-sm-4">
              <div><strong>Ditutup:</strong> {{ formatDate(viewRow.tanggal_ditutup) || '—' }}</div>
            </div>
          </div>

          <q-separator spaced />

          <!-- Lokasi -->
          <div class="q-mb-sm">
            <div><strong>Lokasi (keterangan):</strong> {{ viewRow.lokasi_detail || '—' }}</div>
            <div v-if="viewRow.koordinat_lat && viewRow.koordinat_lng" class="q-mt-xs">
              <strong>Koordinat:</strong>
              ({{ viewRow.koordinat_lat ?? '-' }}, {{ viewRow.koordinat_lng ?? '-' }})
              <q-btn
                flat
                dense
                no-caps
                class="q-ml-xs"
                icon="open_in_new"
                label="Buka Maps"
                @click="openMaps(viewRow.koordinat_lat, viewRow.koordinat_lng)"
              />
            </div>
          </div>

          <div class="q-mt-sm">
            <strong>Deskripsi:</strong><br />
            {{ viewRow.deskripsi || '—' }}
          </div>

          <!-- Dokumentasi -->
          <div v-if="viewRow.dokumentasi_urls?.length" class="q-mt-md">
            <div class="text-subtitle2 q-mb-sm">Dokumentasi</div>
            <q-carousel
              v-if="viewRow.dokumentasi_urls.length > 1"
              v-model="detailSlide"
              swipeable
              animated
              height="360px"
              control-color="white"
              arrows
              infinite
            >
              <q-carousel-slide
                v-for="(u, i) in viewRow.dokumentasi_urls"
                :key="i"
                :name="i"
                :img-src="u"
              />
            </q-carousel>
            <q-img
              v-else
              :src="viewRow.dokumentasi_urls[0]"
              style="width: 100%; max-width: 520px"
              :ratio="16 / 9"
              :img-attrs="{ loading: 'lazy', decoding: 'async', fetchpriority: 'low' }"
            />
          </div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Tutup" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Dialog Map -->
    <q-dialog v-model="mapDialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="map-card section--heavy">
        <q-toolbar class="q-pa-sm map-toolbar">
          <q-btn flat round dense icon="close" v-close-popup aria-label="Tutup" />
          <q-toolbar-title class="text-weight-medium">Pilih Koordinat</q-toolbar-title>
        </q-toolbar>
        <q-separator />

        <q-card-section class="q-pa-sm map-scroll">
          <!-- SEARCH BAR -->
          <div class="map-search">
            <q-input
              v-model="mapSearchQ"
              dense
              filled
              clearable
              debounce="0"
              placeholder="Cari alamat / tempat (contoh: Alun-alun Wonosobo)"
              @update:model-value="onMapSearchInput"
              @keyup.enter="triggerMapSearch"
            >
              <template #prepend><q-icon name="search" /></template>
              <template #append>
                <q-btn flat dense round icon="my_location" @click="locateMe" :loading="locating" />
              </template>
            </q-input>

            <!-- Suggestions -->
            <q-card v-if="mapSearchOpen && (mapSearching || mapResults.length)" class="map-suggest">
              <q-linear-progress indeterminate color="primary" v-if="mapSearching" />
              <q-list v-else separator dense>
                <q-item v-if="!mapResults.length" dense>
                  <q-item-section>Tak ada hasil</q-item-section>
                </q-item>
                <q-item
                  v-for="(r, i) in mapResults"
                  :key="i"
                  clickable
                  @click="selectSearchResult(r)"
                >
                  <q-item-section avatar><q-icon name="place" color="grey-8" /></q-item-section>
                  <q-item-section>
                    <q-item-label>{{ r.display_name }}</q-item-label>
                    <q-item-label caption>
                      {{ Number(r.lat).toFixed(6) }}, {{ Number(r.lon).toFixed(6) }}
                    </q-item-label>
                  </q-item-section>
                </q-item>
              </q-list>
            </q-card>
          </div>

          <!-- MAP -->
          <div ref="mapEl" class="map-box" :style="{ height: mapHeight }"></div>

          <div class="text-caption q-mt-sm">
            Klik peta untuk menaruh pin. Posisi awal mengikuti .env ({{ defaultLat }},
            {{ defaultLng }}).
          </div>
          <div style="height: 8px"></div>
        </q-card-section>

        <div class="map-actions q-pa-sm">
          <q-btn flat label="Tutup" v-close-popup />
          <q-btn color="primary" label="Gunakan Titik Ini" @click="applyPickedLatLng" />
        </div>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick, watch, onUnmounted } from 'vue'
import { useQuasar, Notify } from 'quasar'
import { storeToRefs } from 'pinia'
import { useKejadianStore } from '@/stores/KejadianStore'
import { useOnlineStatus } from '@/composable/useOnline'
import { restoreSession, setupResponseInterceptor, getCurrentUser } from '@/services/authService'
import { useMasterStore } from '@/stores/masterStore'
// ⚠️ Hapus import berat dari bundle awal:
// import imageCompression from 'browser-image-compression'
// import L from 'leaflet'
// import 'leaflet/dist/leaflet.css'
import { toAssetUrl } from '@/utils/url'

const MAX_FILES = 4
const $q = useQuasar()

// ===== Stores & online =====
const kejadian = useKejadianStore()
const { rows: storeRows, loading, total, page, per_page, filters, outbox } = storeToRefs(kejadian)
const { online: isOnline } = useOnlineStatus()
const syncingOutbox = ref(false)
const queuedCount = computed(() => outbox.value.length)
const master = useMasterStore()

// ===== Debounce sinkronisasi (komponen) =====
let _flushTimer = null
function scheduleFlush(delay = 1000) {
  clearTimeout(_flushTimer)
  _flushTimer = setTimeout(() => flushOutboxIfNeeded(), delay)
}

// ===== UI locals =====
const filterOpen = ref(false)
const viewRow = reactive({})
const formDialog = ref(false)
const viewDialog = ref(false)
const formSubmitting = ref(false)
const uploaderFiles = ref([])
const detailSlide = ref(0)

// handler index carousel menggunakan Map untuk hemat memori
const carouselIdxMap = new Map()
function getCarouselIdx(id) {
  return carouselIdxMap.get(id) ?? 0
}
function setCarouselIdx(id) {
  return (v) => carouselIdxMap.set(id, v)
}

// Lazy render kartu (dok. & carousel) via intersection (cache handler → tidak bikin fungsi baru tiap render)
const visibleCards = reactive(new Set())
const intersectHandlers = new Map()
function getIntersectHandler(id) {
  if (intersectHandlers.has(id)) return intersectHandlers.get(id)
  const fn = (e) => {
    if (e.isIntersecting) visibleCards.add(id)
  }
  intersectHandlers.set(id, fn)
  return fn
}
function isCardVisible(id) {
  return visibleCards.has(id)
}

// foto lama (edit)
const existingPhotosRaw = ref([])
const existingPhotosPreview = ref([])
const keepIndex = ref(new Set())

// role
const isAdmin = ref(false)

// masters
const periodeOptions = computed(() => master.periodeOptions)

// ===== columns (dibekukan agar stabil) =====
const columns = Object.freeze([
  { name: 'id_periode', label: 'Periode', field: 'id_periode' },
  { name: 'judul', label: 'Judul', field: 'judul' },
  { name: 'tanggal_dibuka', label: 'Tanggal Kejadian', field: 'tanggal_dibuka', sortable: true },
  { name: 'deskripsi', label: 'Deskripsi', field: 'deskripsi' },
  { name: 'status', label: 'Status', field: 'status' },
  { name: 'actions', label: 'Aksi', field: 'actions', align: 'center' },
])

const tablePagination = computed(() => ({
  page: page.value,
  rowsPerPage: per_page.value,
  rowsNumber: total.value,
}))
function onTablePaginate(p) {
  if (p.rowsPerPage !== per_page.value) {
    per_page.value = p.rowsPerPage
    page.value = 1
  } else {
    page.value = p.page
  }
  fetchList()
}
const lastPage = computed(() => Math.max(1, Math.ceil((total.value || 0) / per_page.value)))

// auth
const currentUserId = ref(null)
const currentUserDesa = ref(null)
const currentUserDesaName = ref(null)

// periode map
const periodeMap = computed(
  () => new Map(periodeOptions.value.map((o) => [String(o.value), o.label])),
)

// Map defaults
const defaultLat = parseFloat(import.meta.env.VITE_MAP_DEFAULT_LAT)
const defaultLng = parseFloat(import.meta.env.VITE_MAP_DEFAULT_LNG)

const komoditasOptions = computed(() => kejadian.komoditasOptions)

/* ---------- Formatter tanggal hemat ---------- */
const fmtID = new Intl.DateTimeFormat('id-ID', { year: 'numeric', month: 'short', day: '2-digit' })
function formatDate(d) {
  if (!d) return '-'
  const dt = new Date(d)
  return Number.isNaN(+dt) ? d : fmtID.format(dt)
}
function truncate(t, n = 80) {
  if (!t) return '-'
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}
function statusColor(s) {
  switch (s) {
    case 'baru':
      return 'grey'
    case 'diajukan':
      return 'deep-purple'
    case 'diproses':
      return 'blue'
    case 'ditolak':
      return 'negative'
    case 'selesai':
      return 'positive'
    default:
      return 'grey'
  }
}
function openPhoto(p) {
  const url = toAssetUrlCached(p)
  if (url) window.open(url, '_blank')
}
function toYMD(v) {
  if (!v) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const d = new Date(v)
  return Number.isNaN(+d) ? '' : d.toISOString().slice(0, 10)
}
const capitalize = (v) => (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : v)

// toAssetUrl cache untuk mencegah recompute berat
const assetUrlCache = new Map()
function toAssetUrlCached(p) {
  if (!p) return p
  if (assetUrlCache.has(p)) return assetUrlCache.get(p)
  const u = toAssetUrl(p)
  assetUrlCache.set(p, u)
  return u
}

// ===== Sinkronisasi (komponen) =====
async function flushOutboxIfNeeded() {
  if (!isOnline.value || !outbox.value.length || syncingOutbox.value) return
  syncingOutbox.value = true
  try {
    await kejadian.pushPending()
  } catch (e) {
    console.error('[Outbox] gagal', e)
  } finally {
    syncingOutbox.value = false
  }
}

function openMaps(lat, lng) {
  if (lat == null || lng == null) return
  const url = `https://www.google.com/maps?q=${encodeURIComponent(lat)},${encodeURIComponent(lng)}`
  window.open(url, '_blank')
}

// ===== lifecycle =====
onMounted(async () => {
  try {
    setupResponseInterceptor()
    await restoreSession({ validate: navigator.onLine, validateEndpoint: '/user' })
    const raw = getCurrentUser()
    const user = raw?.data ? raw.data : raw

    isAdmin.value = user?.role === 'admin' || user?.peran === 'admin'
    currentUserId.value = user?.id ?? null
    currentUserDesa.value = user?.id_desa ?? null
    currentUserDesaName.value = user?.desa ?? null

    form.id_desa = currentUserDesa.value
    form.desa_name = currentUserDesaName.value

    await Promise.all([
      master.loadAll(),
      kejadian.loadKomoditasOptions({ periode_id: form.id_periode }),
    ])

    if (isAdmin.value && !('id_desa' in filters.value)) {
      filters.value.id_desa = ''
    }

    await fetchList()
    scheduleFlush(300)
  } catch (e) {
    console.error(e)
    Notify.create({ type: 'negative', message: 'Gagal memuat sesi pengguna' })
  }
})

// online → auto flush (debounced)
watch(isOnline, (st) => {
  if (st) scheduleFlush(300)
})
watch(
  () => outbox.value.length,
  (len) => {
    if (len > 0 && isOnline.value) scheduleFlush(1200)
  },
)

// ===== LIST (store) =====
const rows = computed(() =>
  storeRows.value.map((r) => {
    const raw = Array.isArray(r.dokumentasi)
      ? r.dokumentasi
      : Array.isArray(r.dokumentasi_raw)
        ? r.dokumentasi_raw
        : []
    const urls = raw.map(toAssetUrlCached)
    return {
      ...r,
      periode_name: r.periode_name || periodeMap.value.get(String(r.id_periode)) || r.id_periode,
      desa_name: r.desa?.name || r.desa?.nama || r.desa_name || null,
      komoditas_name: r.komoditas?.name || r.komoditas?.nama || r.komoditas_name || null,
      dokumentasi_raw: raw,
      dokumentasi_urls: r.dokumentasi_urls?.length ? r.dokumentasi_urls : urls,
    }
  }),
)

async function fetchList() {
  await kejadian.fetchList()
  for (const r of storeRows.value) {
    if (r?.id != null && !carouselIdxMap.has(r.id)) {
      carouselIdxMap.set(r.id, 0)
    }
  }
}
async function reload() {
  page.value = 1
  await fetchList()
}
function reloadNow() {
  fetchList()
}
function goPage(p) {
  if (p < 1) return
  page.value = p
  fetchList()
}

// ===== guards =====
function canEdit(row) {
  return row?.dibuat_oleh === currentUserId.value && row?.status === 'baru'
}
function canDelete(row) {
  return row?.dibuat_oleh === currentUserId.value && row?.status === 'baru'
}
function canSubmit(row) {
  return row?.dibuat_oleh === currentUserId.value && row?.status === 'baru'
}
function canClose(row) {
  return row?.dibuat_oleh === currentUserId.value && row?.status === 'diproses'
}

// ===== dialogs =====
function openCreate() {
  resetForm()
  existingPhotosRaw.value = []
  existingPhotosPreview.value = []
  keepIndex.value = new Set()
  formDialog.value = true
}
function openEdit(row) {
  resetForm()
  Object.assign(form, {
    id: row.id,
    id_periode: row.id_periode ?? null,
    id_desa: row.id_desa ?? currentUserDesa.value,
    desa_name: row.desa_name ?? currentUserDesaName.value,
    judul: row.judul ?? '',
    id_komoditas: row.id_komoditas ?? null,
    tanggal_kejadian: toYMD(row.tanggal_dibuka) || new Date().toISOString().slice(0, 10),
    tanggal_ditutup: toYMD(row.tanggal_ditutup) || '',
    deskripsi: row.deskripsi ?? '',
    lokasi_detail: row.lokasi_detail ?? '',
    koordinat_lat: row.koordinat_lat ?? defaultLat,
    koordinat_lng: row.koordinat_lng ?? defaultLng,
    status: row.status ?? 'baru',
  })
  const raw = Array.isArray(row.dokumentasi_raw)
    ? row.dokumentasi_raw
    : Array.isArray(row.dokumentasi)
      ? row.dokumentasi
      : []
  existingPhotosRaw.value = raw
  existingPhotosPreview.value = raw.map(toAssetUrlCached)
  keepIndex.value = new Set(raw.map((_, i) => i))
  uploaderFiles.value = []
  formDialog.value = true
}
function openView(row) {
  const urls = Array.isArray(row.dokumentasi_urls)
    ? row.dokumentasi_urls
    : Array.isArray(row.dokumentasi)
      ? row.dokumentasi.map(toAssetUrlCached)
      : []
  Object.assign(viewRow, { ...row, dokumentasi_urls: urls })
  detailSlide.value = 0
  viewDialog.value = true
}

function resetForm() {
  form.id = null
  form.id_periode = null
  form.id_desa = currentUserDesa.value
  form.desa_name = currentUserDesaName.value
  form.judul = ''
  form.id_komoditas = null
  form.tanggal_kejadian = new Date().toISOString().slice(0, 10)
  form.tanggal_ditutup = ''
  form.deskripsi = ''
  form.lokasi_detail = ''
  form.koordinat_lat = defaultLat
  form.koordinat_lng = defaultLng
  form.status = 'baru'
  uploaderFiles.value = []
}

// ===== keep/hapus foto lama =====
function toggleKeep(i) {
  const s = new Set(keepIndex.value)
  s.has(i) ? s.delete(i) : s.add(i)
  keepIndex.value = s
}

// ===== Uploader =====
function onFilesAdded(files) {
  const keptCount = keepIndex.value.size
  const allowed = Math.max(0, MAX_FILES - keptCount)
  const incoming = Array.isArray(files) ? files : [files]
  const merged = [...uploaderFiles.value, ...incoming].slice(0, allowed)
  if (incoming.length > allowed) {
    Notify.create({ type: 'warning', message: `Total foto (lama+baru) maksimal ${MAX_FILES}` })
  }
  uploaderFiles.value = merged
}
function onFilesRemoved(file) {
  uploaderFiles.value = uploaderFiles.value.filter((f) => f !== file)
}
function onRejected() {
  Notify.create({ type: 'negative', message: 'File ditolak (tipe/ukuran/batas jumlah)' })
}

// ===== Map (Leaflet) — lazy load =====
const mapDialog = ref(false)
const mapEl = ref(null)
let mapInstance = null,
  mapMarker = null,
  L // diset saat lazy import

async function loadLeaflet() {
  if (L) return L
  // import Leaflet & asset secara dinamis (CSS juga)
  const [{ default: Leaflet }, icon2x, icon, shadow] = await Promise.all([
    import('leaflet'),
    import('leaflet/dist/images/marker-icon-2x.png'),
    import('leaflet/dist/images/marker-icon.png'),
    import('leaflet/dist/images/marker-shadow.png'),
    import('leaflet/dist/leaflet.css'),
  ])
  Leaflet.Icon.Default.mergeOptions({
    iconRetinaUrl: icon2x.default || icon2x,
    iconUrl: icon.default || icon,
    shadowUrl: shadow.default || shadow,
  })
  L = Leaflet
  return L
}

async function openMap() {
  mapDialog.value = true
  await nextTick()
  const Lc = await loadLeaflet()

  if (!mapInstance) {
    mapInstance = Lc.map(mapEl.value).setView([form.koordinat_lat, form.koordinat_lng], 13)
    Lc.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(mapInstance)

    mapMarker = Lc.marker([form.koordinat_lat, form.koordinat_lng], { draggable: true }).addTo(
      mapInstance,
    )
    mapMarker.on('dragend', (e) => {
      const { lat, lng } = e.target.getLatLng()
      form.koordinat_lat = +lat.toFixed(6)
      form.koordinat_lng = +lng.toFixed(6)
    })
    mapInstance.on('click', (e) => {
      const { lat, lng } = e.latlng
      form.koordinat_lat = +lat.toFixed(6)
      form.koordinat_lng = +lng.toFixed(6)
      if (mapMarker) mapMarker.setLatLng([lat, lng])
      else mapMarker = Lc.marker([lat, lng], { draggable: true }).addTo(mapInstance)
    })
  } else {
    mapInstance.setView([form.koordinat_lat, form.koordinat_lng], 13)
    if (mapMarker) mapMarker.setLatLng([form.koordinat_lat, form.koordinat_lng])
  }

  requestAnimationFrame(() => setTimeout(() => mapInstance?.invalidateSize(true), 220))
}

// throttle + cleanup resize
let _resizeRaf = null
function onResize() {
  if (_resizeRaf) return
  _resizeRaf = requestAnimationFrame(() => {
    mapInstance?.invalidateSize(true)
    _resizeRaf = null
  })
}
window.addEventListener('resize', onResize)
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
})

function applyPickedLatLng() {
  mapDialog.value = false
}

// ===== Proteksi aksi ganda =====
const processing = reactive(new Set())

// ===== Kompresi foto: lazy import + concurrency + idle =====
async function compressFile(raw) {
  await new Promise((res) =>
    window.requestIdleCallback ? requestIdleCallback(res, { timeout: 500 }) : setTimeout(res, 0),
  )
  const mod = await import('browser-image-compression')
  const imageCompression = mod.default || mod
  return imageCompression(raw, {
    maxSizeMB: 0.8,
    maxWidthOrHeight: 1280,
    useWebWorker: true,
    initialQuality: 0.82,
    maxIteration: 8,
  })
}

// ===== CRUD =====
async function submitForm() {
  formSubmitting.value = true
  try {
    const fd = new FormData()
    fd.append('id_periode', String(form.id_periode || ''))
    fd.append('id_desa', String(form.id_desa || ''))
    if (form.judul) fd.append('judul', form.judul)
    if (form.id_komoditas) fd.append('id_komoditas', String(form.id_komoditas))
    if (form.id_komoditas && !kejadian.isKomoditasAllowed(form.id_komoditas)) {
      throw new Error(
        'Komoditas tidak valid untuk desa/periode ini (belum terverifikasi di Data Periodik).',
      )
    }

    fd.append('tanggal_kejadian', toYMD(form.tanggal_kejadian))
    if (form.tanggal_ditutup) fd.append('tanggal_ditutup', toYMD(form.tanggal_ditutup))

    fd.append('deskripsi', form.deskripsi || '')
    if (form.lokasi_detail) fd.append('lokasi_detail', form.lokasi_detail)
    if (form.koordinat_lat != null) fd.append('koordinat_lat', String(form.koordinat_lat))
    if (form.koordinat_lng != null) fd.append('koordinat_lng', String(form.koordinat_lng))

    if (form.id && existingPhotosRaw.value.length) {
      const kept = [...keepIndex.value].sort((a, b) => a - b).map((i) => existingPhotosRaw.value[i])
      for (const p of kept) fd.append('keep_photos[]', p)
    }

    // Kompresi paralel 2
    const raws = uploaderFiles.value.map((f) => f.__file || f.file || f).filter(Boolean)
    const CONCURRENCY = Math.min(2, raws.length)
    let idx = 0
    async function worker() {
      while (idx < raws.length) {
        const myIdx = idx++
        const out = await compressFile(raws[myIdx])
        const name = out.name || raws[myIdx].name || `foto_${Date.now()}_${myIdx}.jpg`
        fd.append('dokumentasi[]', out, name)
      }
    }
    await Promise.all([...Array(CONCURRENCY)].map(worker))

    if (form.id) {
      await kejadian.update(form.id, fd, { optimistic: !navigator.onLine })
      Notify.create({ type: 'positive', message: 'Kejadian diperbarui' })
    } else {
      await kejadian.create(fd, { optimistic: !navigator.onLine })
      Notify.create({ type: 'positive', message: 'Kejadian dibuat (baru)' })
    }

    formDialog.value = false
    resetForm()
    await fetchList()
    scheduleFlush(600)
  } catch (err) {
    const msg =
      err?.response?.data?.message ||
      (Array.isArray(err?.response?.data?.errors) ? err.response.data.errors[0] : null) ||
      'Gagal menyimpan data'
    console.error(err)
    Notify.create({ type: 'negative', message: msg })
  } finally {
    formSubmitting.value = false
  }
}

async function submitDraft(row) {
  try {
    if (processing.has(row.id)) return
    processing.add(row.id)
    await kejadian.submit(row.id, { optimistic: !navigator.onLine })
    Notify.create({ type: 'positive', message: 'Kejadian diajukan' })
    await fetchList()
    scheduleFlush(600)
  } catch (e) {
    console.error(e)
    Notify.create({ type: 'negative', message: e?.response?.data?.message || 'Gagal mengajukan' })
  } finally {
    processing.delete(row.id)
  }
}

async function closeRow(row) {
  try {
    if (processing.has(row.id)) return
    processing.add(row.id)
    await kejadian.close(row.id, { optimistic: !navigator.onLine })
    Notify.create({ type: 'positive', message: 'Kejadian ditandai selesai' })
    await fetchList()
    scheduleFlush(600)
  } catch (e) {
    console.error(e)
    Notify.create({
      type: 'negative',
      message: e?.response?.data?.message || 'Gagal menandai selesai',
    })
  } finally {
    processing.delete(row.id)
  }
}

async function remove(row) {
  if (!canDelete(row))
    return Notify.create({ type: 'warning', message: 'Tidak diizinkan menghapus' })
  if (!confirm('Hapus kejadian ini?')) return
  try {
    if (processing.has(row.id)) return
    processing.add(row.id)
    await kejadian.remove(row.id, { optimistic: !navigator.onLine })
    Notify.create({ type: 'positive', message: 'Data dihapus' })
    await fetchList()
    scheduleFlush(600)
  } catch (e) {
    console.error(e)
    Notify.create({ type: 'negative', message: 'Gagal menghapus data' })
  } finally {
    processing.delete(row.id)
  }
}

// ===== Admin: ubah status & catatan =====
const adminDialog = reactive({
  show: false,
  saving: false,
  row: null,
  form: { status: null, catatan: '' },
})
function openAdminStatus(row) {
  adminDialog.row = row
  adminDialog.form.status = row.status ?? 'diajukan'
  adminDialog.form.catatan = row.catatan ?? ''
  adminDialog.show = true
}

// === Tinggi peta: disesuaikan mobile (toolbar+search+actions) ===
const mapHeight = computed(() =>
  $q.screen.lt.sm ? 'calc(100vh - 192px)' : $q.screen.lt.md ? '480px' : '420px',
)

// ===== Debounce util =====
function debounce(fn, wait = 350) {
  let t
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), wait)
  }
}
const triggerReload = debounce(() => {
  reload()
}, 350)
watch(
  () => ({ ...filters.value }),
  () => triggerReload(),
  { deep: true },
)

// ===== Map Search (Nominatim OSM) =====
const mapSearchQ = ref('')
const mapResults = ref([])
const mapSearching = ref(false)
const mapSearchOpen = ref(false)
const locating = ref(false)

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'

async function doMapSearch(q) {
  if (!q || q.trim().length < 3) {
    mapResults.value = []
    mapSearching.value = false
    return
  }
  mapSearching.value = true
  try {
    const params = new URLSearchParams({
      q: q.trim(),
      format: 'json',
      addressdetails: '0',
      limit: '8',
    })
    const res = await fetch(`${NOMINATIM_URL}?${params.toString()}`, {
      headers: { 'Accept-Language': 'id,en' },
    })
    const json = await res.json()
    mapResults.value = Array.isArray(json) ? json : []
  } catch (e) {
    console.error('Nominatim search error', e)
    mapResults.value = []
  } finally {
    mapSearching.value = false
  }
}

const debouncedMapSearch = debounce(() => {
  doMapSearch(mapSearchQ.value)
}, 400)
function onMapSearchInput() {
  mapSearchOpen.value = true
  debouncedMapSearch()
}
function triggerMapSearch() {
  mapSearchOpen.value = true
  doMapSearch(mapSearchQ.value)
}

function selectSearchResult(r) {
  mapSearchOpen.value = false
  const lat = +Number(r.lat).toFixed(6)
  const lng = +Number(r.lon).toFixed(6)
  form.koordinat_lat = lat
  form.koordinat_lng = lng

  if (mapInstance && L) {
    const ll = [lat, lng]
    if (mapMarker) mapMarker.setLatLng(ll)
    else mapMarker = L.marker(ll, { draggable: true }).addTo(mapInstance)
    mapInstance.setView(ll, Math.max(mapInstance.getZoom(), 15), { animate: true })
  }
}

// Geolokasi perangkat
async function locateMe() {
  if (!navigator.geolocation) return
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords
      form.koordinat_lat = +latitude.toFixed(6)
      form.koordinat_lng = +longitude.toFixed(6)
      if (mapInstance && L) {
        const ll = [form.koordinat_lat, form.koordinat_lng]
        if (mapMarker) mapMarker.setLatLng(ll)
        else mapMarker = L.marker(ll, { draggable: true }).addTo(mapInstance)
        mapInstance.setView(ll, 16, { animate: true })
      }
      locating.value = false
    },
    (err) => {
      console.warn('Geolocation error', err)
      Notify.create({ type: 'warning', message: 'Tidak bisa ambil lokasi perangkat' })
      locating.value = false
    },
    { enableHighAccuracy: true, timeout: 8000 },
  )
}

/* ---------- form state ---------- */
const form = reactive({
  id: null,
  id_periode: null,
  id_desa: null,
  desa_name: '',
  judul: '',
  id_komoditas: null,
  tanggal_kejadian: new Date().toISOString().slice(0, 10),
  tanggal_ditutup: '',
  deskripsi: '',
  lokasi_detail: '',
  koordinat_lat: defaultLat,
  koordinat_lng: defaultLng,
  status: 'baru',
})
</script>

<style scoped>
.rounded-borders {
  border-radius: 8px;
}
.text-capitalize {
  text-transform: capitalize;
}

/* Panel berat (tabel, dialog) → biar browser skip layout/pain saat offscreen */
.section--heavy {
  content-visibility: auto;
  contain-intrinsic-size: 1200px;
}

/* kartu grid (mobile) */
.card--item {
  content-visibility: auto;
  contain-intrinsic-size: 230px;
}

.form-card {
  max-width: 720px;
  width: 95vw;
}
.form-toolbar {
  position: sticky;
  top: 0;
  z-index: 2;
  background: white;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}
.form-scroll {
  max-height: calc(100vh - 112px);
  overflow-y: auto;
}
.form-actions {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  justify-content: flex-end;
  background: white;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}

.map-card {
  max-width: 900px;
  width: 90vw;
}
.map-toolbar {
  position: sticky;
  top: 0;
  z-index: 2;
  background: white;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}
.map-scroll {
  overflow: hidden;
}
.map-actions {
  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  background: white;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}
.map-box {
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
}

/* container search di atas map */
.map-search {
  position: relative;
  z-index: 3;
  margin-bottom: 8px;
}

/* dropdown suggestion */
.map-suggest {
  position: absolute;
  top: 44px;
  left: 0;
  right: 0;
  max-height: 50vh;
  overflow: auto;
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
}

/* di layar kecil, rapatkan */
@media (max-width: 599px) {
  .map-search {
    margin-bottom: 6px;
  }
  .map-suggest {
    top: 40px;
  }
}
</style>
