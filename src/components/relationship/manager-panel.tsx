import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { UserMinus } from 'lucide-react'
import { Panel } from '@/components/common/page'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useCan } from '@/hooks/use-can'
import { dateOnly } from '@/lib/format'
import { useAssignManager, useRemoveManager, useRmCandidates, useVendorManager } from '@/services/relationship/relationship.api'

const vendorsLabel = (n: number) => `manages ${n} ${n === 1 ? 'vendor' : 'vendors'}`

/**
 * Vendor detail: who at AutoVogue runs this vendor's dashboard for them
 * (their relationship manager), and, with vendors.assign_rm, assign,
 * change or remove them.
 */
export function RelationshipManagerPanel({ tenantId, vendorName, deleted }: { tenantId: string; vendorName: string; deleted: boolean }) {
  const { can } = useCan()
  const canAssign = can('vendors.assign_rm') && !deleted
  const manager = useVendorManager(tenantId)
  const candidates = useRmCandidates(canAssign)
  const assign = useAssignManager()
  const remove = useRemoveManager()
  const [pick, setPick] = useState('')
  const [confirming, setConfirming] = useState(false)

  const current = manager.data ?? null
  const options = (candidates.data ?? []).filter((c) => c.staffId !== current?.staffId)

  return (
    <Panel
      title="Relationship manager"
      description="Runs this vendor's bookings, cars and chats in their dashboard. They can't move money out, change the payout bank account, submit verification or delete the account. The vendor is told when one is assigned."
    >
      {manager.isLoading ? (
        <Skeleton className="h-10 w-full" />
      ) : current ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">{current.name}</p>
            <p className="truncate text-xs text-muted-foreground">{current.email}</p>
            <p className="text-xs text-muted-foreground">Since {dateOnly(current.assignedAt)}</p>
          </div>
          {canAssign && (
            <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => setConfirming(true)}>
              <UserMinus /> Remove
            </Button>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No relationship manager</p>
      )}

      {canAssign && (
        <div className="mt-4 grid gap-2">
          {candidates.isLoading ? (
            <Skeleton className="h-8 w-full" />
          ) : (candidates.data ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Give a staff member the Relationship manager role in <Link to="/settings/staff" className="underline underline-offset-2">Staff</Link> first.
            </p>
          ) : options.length === 0 ? null : (
            <div className="flex gap-2">
              <NativeSelect aria-label="Choose a relationship manager" value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-0 flex-1">
                <NativeSelectOption value="">Choose a staff member...</NativeSelectOption>
                {options.map((c) => (
                  <NativeSelectOption key={c.staffId} value={c.staffId}>
                    {c.name} ({c.email}), {vendorsLabel(c.vendorCount)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <Button disabled={!pick || assign.isPending} onClick={() => assign.mutateAsync({ tenantId, staffId: pick }).then(() => setPick('')).catch(() => {})}>
                {current ? 'Change' : 'Assign'}
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">Remove {current?.name ?? 'the relationship manager'}?</DialogTitle>
            <DialogDescription>
              They stop managing {vendorName} straight away and any vendor dashboard session they have open for this vendor ends. {vendorName} keeps full access to their own dashboard.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutateAsync(tenantId).then(() => setConfirming(false)).catch(() => {})}>
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}
