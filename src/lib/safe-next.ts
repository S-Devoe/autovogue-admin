/**
 * Where to land in the vendor dashboard after "Manage as vendor". Only a
 * same-site path is kept ("/booking?..."), never "//host", "/\host", a
 * full URL or anything with control characters; anything else is dropped
 * (the API checks the same rules again).
 */
export function safeNext(next: unknown): string | undefined {
  if (typeof next !== 'string') return undefined
  const v = next.trim()
  if (!v || v.length > 500) return undefined
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\')) return undefined
  if (/[\u0000-\u001f\u007f]/.test(v)) return undefined
  return v
}
