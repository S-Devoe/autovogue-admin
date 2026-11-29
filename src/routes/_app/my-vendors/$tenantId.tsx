import { createFileRoute } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { Empty, KV, PageHeader, Panel, Rows } from '@/components/common/page'
import { Pill } from '@/components/common/status'
import { ManageVendorButton } from '@/components/relationship/manage-vendor-button'
import { useMyVendors } from '@/services/relationship/relationship.api'
import { safeNext } from '@/lib/safe-next'
import { dateOnly, titleCase } from '@/lib/format'

/**
 * One of my vendors. Booking emails sent to the relationship manager link
 * here with ?next=<path in the vendor dashboard>, so one click lands on
 * that booking.
 */
export const Route = createFileRoute('/_app/my-vendors/$tenantId')({
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({ next: safeNext(s.next) }),
  component: MyVendor,
})

function MyVendor() {
  const { tenantId } = Route.useParams()
  const { next } = Route.useSearch()
  const q = useMyVendors()
  const v = q.data?.find((x) => x.tenantId === tenantId)

  if (q.isLoading) return <Rows n={4} />
  if (!v) {
    return (
      <>
        <PageHeader crumbs={[{ label: 'My vendors', to: '/my-vendors' }]} title="Vendor dashboard" />
        <Panel>
          <Empty icon={<ShieldAlert className="size-5" />} title="You aren't this vendor's relationship manager." hint="Ask Operations to assign you if you should be." />
        </Panel>
      </>
    )
  }

  const name = v.name || 'vendor'
  return (
    <>
      <PageHeader
        crumbs={[{ label: 'My vendors', to: '/my-vendors' }]}
        title={<span className="flex flex-wrap items-center gap-3">{v.name || 'Unnamed vendor'} {v.isVerified ? <Pill tone="success">Verified</Pill> : <Pill tone="warning">Not verified</Pill>}</span>}
        description={<>{titleCase(v.tenantType)} · yours since {dateOnly(v.assignedAt)}</>}
      />
      <Panel
        title={next ? 'Open the page from your email' : 'Open their dashboard'}
        description="Opens in a new tab, signed in as you (not as the vendor) for up to 4 hours. You may be asked for an authenticator code first. Everything you do there is in the audit log."
      >
        <KV cols={4} items={[
          ['Awaiting approval', <span className={v.awaitingApproval > 0 ? 'font-semibold text-warning' : undefined}>{v.awaitingApproval}</span>],
          ['Starting in 24h', v.startingSoon],
          ['Active trips', v.activeTrips],
          ['Cars', v.cars],
        ]} />
        <ManageVendorButton tenantId={v.tenantId} vendorName={name} next={next} label={`Open ${name} dashboard`} variant="default" size="lg" className="mt-5" />
      </Panel>
    </>
  )
}
