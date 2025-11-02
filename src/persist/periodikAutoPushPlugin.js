export default (ctx) => {
  if (ctx.store.$id !== 'periodik') {
    return
  }
  // trigger sekali saat plugin terpasang
  queueMicrotask(async () => {
    try {
      if (navigator.onLine && typeof ctx.store.pushPending === 'function') {
        await ctx.store.pushPending()
      }
    } catch (e) {
      console.warn('[periodik.plugin] init pushPending', e)
    }
  })
  // saat kembali online di tab ini
  const onOnline = async () => {
    try {
      await ctx.store.pushPending()
    } catch (e) {
      console.log(e)
    }
  }
  window.addEventListener('online', onOnline)
  // optional: bersihkan listener saat store diunmount (jarang terjadi)
  ctx.store.$onAction(({ name, after }) => {
    if (name === '$dispose') {
      after(() => window.removeEventListener('online', onOnline))
    }
  })
}
