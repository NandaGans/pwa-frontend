export async function compressImage(file, maxW = 1280, q = 0.8) {
  const img = document.createElement('img')
  img.src = URL.createObjectURL(file)
  await new Promise((res) => (img.onload = res))
  const scale = Math.min(1, maxW / img.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * scale)
  canvas.height = Math.round(img.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', q))
}
