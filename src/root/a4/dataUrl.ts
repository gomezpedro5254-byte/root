/** Decodes a base64 JPEG/PNG data: URL. Returns null for anything else. */
export function dataUrlBytes(src: string): { type: 'jpeg' | 'png'; bytes: Uint8Array } | null {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(src)
  if (!m) return null
  const bin = atob(m[2]!)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return { type: m[1] as 'jpeg' | 'png', bytes }
}
