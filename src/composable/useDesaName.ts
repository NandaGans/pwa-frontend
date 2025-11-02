// src/composable/useDesaName.ts
export type AnyObj = Record<string, any> | null | undefined

/** Ambil nama desa dari profil user (me) sesuai referensi:
 * me.desa_name || (me.desa string non-numeric) || '-'
 */
export function deriveDesaNameFromMe(me: AnyObj): string {
  const maybeName = me?.desa
  return (
    me?.desa_name ||
    (typeof maybeName === 'string' && !/^\d+$/.test(maybeName) ? maybeName : null) ||
    '-'
  )
}

/** Ambil nama desa dari baris data heterogen:
 * r.desa_name || (r.desa string non-numeric) || r.desa.nama/name/label/title || r.id_desa || '-'
 */
export function deriveDesaNameFromRow(r: AnyObj): string {
  if (!r) return '-'
  if (typeof r?.desa_name === 'string' && r.desa_name.trim()) return r.desa_name
  if (typeof r?.desa === 'string' && !/^\d+$/.test(r.desa)) return r.desa
  if (r?.desa && typeof r.desa === 'object') {
    return r.desa.nama || r.desa.name || r.desa.label || r.desa.title || '-'
  }
  return r?.id_desa || '-'
}
