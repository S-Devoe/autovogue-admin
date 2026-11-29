import { useEffect, useRef, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { openVendorTab, requestVendorSession } from '@/services/relationship/relationship.api'

/** Use a held link only if it has this long left (the code lives 60 s). */
const MARGIN_MS = 5_000

/**
 * "Manage as vendor": gets a one-time code from the API and opens the
 * vendor dashboard in a new tab. The tab is only opened from a click:
 * when the API first asked for an authenticator code, the original click
 * is gone (browsers block the tab), so a second "Open {vendor} dashboard"
 * button appears instead. The link is held in memory only until it is
 * used or expires; it is never logged, cached or stored.
 */
export function ManageVendorButton({
  tenantId,
  vendorName,
  next,
  label = 'Manage as vendor',
  size = 'sm',
  variant = 'outline',
  className,
}: {
  tenantId: string
  vendorName: string
  next?: string
  label?: string
  size?: 'sm' | 'default' | 'lg'
  variant?: 'default' | 'outline'
  className?: string
}) {
  const held = useRef<{ url: string; expiresAt: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)

  const forget = () => {
    held.current = null
    clearTimeout(timer.current)
    setReady(false)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  const start = async () => {
    setBusy(true)
    try {
      const h = await requestVendorSession(tenantId, next)
      if (!h.steppedUp) {
        openVendorTab(h.url)
        return
      }
      const expiresAt = new Date(h.expiresAt).getTime()
      held.current = { url: h.url, expiresAt }
      clearTimeout(timer.current)
      timer.current = setTimeout(forget, Math.max(0, expiresAt - Date.now() - MARGIN_MS))
      setReady(true)
    } catch {
      // The API client already showed the error (or the code prompt was closed).
    } finally {
      setBusy(false)
    }
  }

  const open = () => {
    const h = held.current
    forget()
    if (h && h.expiresAt - Date.now() > MARGIN_MS) openVendorTab(h.url)
    else void start()
  }

  if (ready) {
    return (
      <Button size={size} className={className} onClick={open}>
        <ExternalLink /> Open {vendorName} dashboard
      </Button>
    )
  }
  return (
    <Button size={size} variant={variant} className={className} disabled={busy} onClick={start}>
      <ExternalLink /> {busy ? 'Opening...' : label}
    </Button>
  )
}
