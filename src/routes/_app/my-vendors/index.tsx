import { createFileRoute, Link } from '@tanstack/react-router'
import { Handshake } from 'lucide-react'
import { Empty, PageHeader, Panel, Rows } from '@/components/common/page'
import { Pill, StatusPill } from '@/components/common/status'
import { StatCards } from '@/components/common/stat-cards'
import { ManageVendorButton } from '@/components/relationship/manage-vendor-button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { totalOf, useMyVendors } from '@/services/relationship/relationship.api'
import { dateOnly, titleCase } from '@/lib/format'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/_app/my-vendors/')({ component: MyVendors })

function MyVendors() {
  const q = useMyVendors()
  const rows = q.data ?? []
  return (
    <>
      <PageHeader
        title="My vendors"
        description="Vendors you run as their relationship manager. Manage as vendor opens their dashboard in a new tab, signed in as you for up to 4 hours. Everything you do there is in the audit log."
      />
      <StatCards
        loading={q.isLoading}
        items={[
          { key: 'vendors', label: 'Vendors', value: rows.length },
          { key: 'awaiting', label: 'Awaiting approval', value: totalOf(rows, 'awaitingApproval'), tone: 'warning', sub: 'Bookings the vendor must approve' },
          { key: 'soon', label: 'Starting in 24h', value: totalOf(rows, 'startingSoon') },
          { key: 'active', label: 'Active trips', value: totalOf(rows, 'activeTrips') },
        ]}
      />
      <Panel flush>
        {q.isLoading ? <Rows /> : rows.length === 0 ? (
          <Empty icon={<Handshake className="size-5" />} title="No vendors are assigned to you yet." hint="Operations assigns vendors to you from the vendor's page." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Cars</TableHead>
                <TableHead className="text-right">Awaiting approval</TableHead>
                <TableHead className="text-right">Starting in 24h</TableHead>
                <TableHead className="text-right">Active trips</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((v) => (
                <TableRow key={v.tenantId}>
                  <TableCell>
                    <Link to="/my-vendors/$tenantId" params={{ tenantId: v.tenantId }} className="font-medium hover:underline">{v.name || 'Unnamed vendor'}</Link>
                    <p className="text-xs text-muted-foreground">{titleCase(v.tenantType)} · yours since {dateOnly(v.assignedAt)}</p>
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      {v.isVerified ? <Pill tone="success">Verified</Pill> : <Pill tone="warning">Not verified</Pill>}
                      {v.status !== 'active' && <StatusPill value={v.status} />}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular">{v.cars}</TableCell>
                  <TableCell className="text-right">
                    <span className={cn('tabular', v.awaitingApproval > 0 && 'rounded-full bg-warning-soft px-2 py-0.5 font-semibold text-warning')}>{v.awaitingApproval}</span>
                  </TableCell>
                  <TableCell className="text-right tabular">{v.startingSoon}</TableCell>
                  <TableCell className="text-right tabular">{v.activeTrips}</TableCell>
                  <TableCell className="text-right">
                    <ManageVendorButton tenantId={v.tenantId} vendorName={v.name || 'vendor'} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </>
  )
}
