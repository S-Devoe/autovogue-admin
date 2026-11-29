import { useQuery } from '@tanstack/react-query'
import { API_ENDPOINTS } from '../api-endpoints'
import { QUERY_KEYS } from '../query.keys'
import { get, send, useAdminMutation } from '../request'
import { stepUpCount } from '../session'

/** A vendor's relationship manager (RM). */
export interface VendorManager {
  staffId: string
  name: string
  email: string
  assignedAt: string
}

/** Staff who hold vendors.manage and can be assigned as an RM. */
export interface RmCandidate {
  staffId: string
  name: string
  email: string
  vendorCount: number
}

/** One row of "My vendors". */
export interface ManagedVendor {
  tenantId: string
  name: string
  tenantType: 'fleet_partner' | 'independent_host'
  status: 'active' | 'suspended' | 'deactivated'
  isVerified: boolean
  assignedAt: string
  awaitingApproval: number
  startingSoon: number
  activeTrips: number
  cars: number
}

export const useVendorManager = (tenantId: string, enabled = true) =>
  useQuery({
    queryKey: [QUERY_KEYS.VENDOR_MANAGER, tenantId],
    queryFn: () => get<VendorManager | null>(API_ENDPOINTS.vendorManager(tenantId)),
    enabled,
  })

export const useRmCandidates = (enabled = true) =>
  useQuery({ queryKey: [QUERY_KEYS.RM_CANDIDATES], queryFn: () => get<RmCandidate[]>(API_ENDPOINTS.RELATIONSHIP_MANAGERS), enabled })

export const useMyVendors = (enabled = true) =>
  useQuery({
    queryKey: [QUERY_KEYS.MY_VENDORS],
    queryFn: () => get<ManagedVendor[]>(API_ENDPOINTS.MY_VENDORS),
    enabled,
    refetchInterval: 120_000,
    refetchIntervalInBackground: false,
  })

const rmKeys = [[QUERY_KEYS.VENDOR_MANAGER], [QUERY_KEYS.RM_CANDIDATES], [QUERY_KEYS.MY_VENDORS]]

export const useAssignManager = () =>
  useAdminMutation((v: { tenantId: string; staffId: string }) => send<VendorManager>('put', API_ENDPOINTS.vendorManager(v.tenantId), { staffId: v.staffId }), {
    invalidate: rmKeys,
    success: (r) => `${r.data?.name ?? 'They'} is now this vendor's relationship manager`,
  })

export const useRemoveManager = () =>
  useAdminMutation((tenantId: string) => send<null>('delete', API_ENDPOINTS.vendorManager(tenantId)), {
    invalidate: rmKeys,
    success: 'Relationship manager removed',
  })

/** Sum of a numeric field over the RM's vendors. */
export const totalOf = (rows: ManagedVendor[] | undefined, k: 'awaitingApproval' | 'startingSoon' | 'activeTrips' | 'cars') =>
  (rows ?? []).reduce((n, r) => n + (r[k] ?? 0), 0)

export interface VendorHandoff {
  url: string
  expiresAt: string
  /** The user had to enter an authenticator code first, so the click that started this is gone. */
  steppedUp: boolean
}

/**
 * Asks for a one-time code to open a vendor's dashboard. Deliberately not a
 * React Query mutation: the URL carries a code, so it must not sit in any
 * cache, log or toast. The caller opens it straight away and forgets it.
 */
export async function requestVendorSession(tenantId: string, next?: string): Promise<VendorHandoff> {
  const before = stepUpCount()
  const { data } = await send<{ url: string; expiresAt: string }>('post', API_ENDPOINTS.myVendorSession(tenantId), next ? { next } : {})
  return { url: data.url, expiresAt: data.expiresAt, steppedUp: stepUpCount() !== before }
}

/** Opens the vendor dashboard in a new tab, with no link back to this one. */
export function openVendorTab(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}
