import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { api, ok, server } from '@/test/msw'
import { onStepUpRequest } from '@/services/session'
import { ManageVendorButton } from './manage-vendor-button'

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => {
  server.resetHandlers()
  onStepUpRequest(null)
  vi.restoreAllMocks()
})
afterAll(() => server.close())

const URL = 'https://vendor.example/rm#code=abc'
const handoff = () => ok({ url: URL, expiresAt: new Date(Date.now() + 60_000).toISOString() })

describe('ManageVendorButton', () => {
  it('opens the vendor dashboard straight from the click, with the next path', async () => {
    let body: unknown
    server.use(http.post(api('platform/my-vendors/t1/session'), async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(handoff())
    }))
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<ManageVendorButton tenantId="t1" vendorName="Acme Cars" next="/booking?x=1" />)
    await userEvent.click(screen.getByRole('button', { name: /manage as vendor/i }))
    await vi.waitFor(() => expect(open).toHaveBeenCalledWith(URL, '_blank', 'noopener,noreferrer'))
    expect(body).toEqual({ next: '/booking?x=1' })
  })

  it('after an authenticator code, waits for a second click before opening', async () => {
    let calls = 0
    server.use(http.post(api('platform/my-vendors/t1/session'), () => {
      calls++
      if (calls === 1) return HttpResponse.json({ message: 'Confirm it is you', code: 'STEP_UP_REQUIRED' }, { status: 403 })
      return HttpResponse.json(handoff())
    }))
    onStepUpRequest((resolve) => resolve(true))
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<ManageVendorButton tenantId="t1" vendorName="Acme Cars" />)
    await userEvent.click(screen.getByRole('button', { name: /manage as vendor/i }))
    const second = await screen.findByRole('button', { name: /open acme cars dashboard/i })
    expect(open).not.toHaveBeenCalled()
    await userEvent.click(second)
    expect(open).toHaveBeenCalledWith(URL, '_blank', 'noopener,noreferrer')
    expect(calls).toBe(2)
  })
})
