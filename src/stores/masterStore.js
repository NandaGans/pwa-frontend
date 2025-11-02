import { defineStore } from 'pinia'
import periodeService from '@/services/PeriodeService'
import komoditasService from '@/services/komoditasService'
import { getStaleWhileRevalidate } from '@/utils/offlineCache'

export const useMasterStore = defineStore('master', {
  state: () => ({
    periode: [],
    komoditas: [],
    loading: false,
    lastLoadAt: null,
  }),
  actions: {
    //eslint-disable-next-line
    async loadAll({ force = false } = {}) {
      if (this.loading) {
        return
      }
      this.loading = true
      try {
        // --- PERIODE ---
        const periodeRes = await getStaleWhileRevalidate(
          'master/periode',
          { no_paginate: 1 },
          async () => {
            const res = await periodeService.getPeriode({ no_paginate: 1 })
            const data = res?.data?.data ?? res?.data ?? []
            return { payload: data, meta: {} }
          },
        )
        this.periode = Array.isArray(periodeRes.data) ? periodeRes.data : []

        // --- KOMODITAS ---
        const komoditasRes = await getStaleWhileRevalidate(
          'master/komoditas',
          { no_paginate: 1 },
          async () => {
            const res = await (komoditasService.getKomoditas
              ? komoditasService.getKomoditas({ no_paginate: 1 })
              : komoditasService.list({ no_paginate: 1 }))
            const data = res?.data?.data ?? res?.data ?? []
            return { payload: data, meta: {} }
          },
        )
        this.komoditas = Array.isArray(komoditasRes.data) ? komoditasRes.data : []

        this.lastLoadAt = Date.now()
      } finally {
        this.loading = false
      }
    },
  },
  getters: {
    periodeOptions: (s) =>
      (s.periode || []).map((p) => ({
        label: p.nama ?? p.name ?? `Periode ${p.id}`,
        value: String(p.id),
      })),
    komoditasOptions: (s) =>
      (s.komoditas || []).map((k) => ({
        label: k.satuan ? `${k.nama} (${k.satuan})` : (k.nama ?? `Komoditas ${k.id}`),
        value: String(k.id),
      })),
  },
})
