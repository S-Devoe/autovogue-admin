import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Lock, Unlock } from 'lucide-react'
import { Empty, KV, LoadMore, Mono, Panel, Rows } from '@/components/common/page'
import { Pill, StatusPill } from '@/components/common/status'
import { ReasonDialog } from '@/components/common/reason-dialog'
import { WalletTransactions } from '@/components/money/wallet-transactions'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useVendorWallet, useVendorWalletFreeze } from '@/services/money/money.api'
import { useCan } from '@/hooks/use-can'
import { bookingRef, dateOnly, dateTime, naira } from '@/lib/format'

function Figure({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: 'warning' | 'danger' }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-1 font-display text-lg font-semibold tabular ${tone === 'warning' ? 'text-warning' : tone === 'danger' ? 'text-danger' : ''}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/**
 * A vendor's money: what is in their wallet, what is still held for their
 * trips, lifetime totals and every movement in and out.
 */
export function VendorWalletView({ tenantId, vendorName, showProfileLink }: { tenantId: string; vendorName: string; showProfileLink?: boolean }) {
  const { can } = useCan()
  const q = useVendorWallet(tenantId)
  const freeze = useVendorWalletFreeze()
  const [open, setOpen] = useState(false)
  if (q.isLoading) return <Panel><Rows /></Panel>
  const first = q.data?.pages[0]
  if (!first) return <Panel><Empty title="Couldn't load this wallet" hint="Refresh the page to try again." /></Panel>
  const { wallet: w, held, heldBookings, totals, payoutAccount: acct } = first
  const transactions = q.data!.pages.flatMap((p) => p.transactions)
  const frozen = w?.status === 'frozen'

  return (
    <div className="grid content-start gap-5">
      <Panel
        title={
          <span className="flex flex-wrap items-center gap-2">
            {vendorName}'s wallet
            {w ? <StatusPill value={frozen ? 'suspended' : 'active'} label={frozen ? 'Frozen' : 'Active'} /> : <Pill>No wallet yet</Pill>}
          </span>
        }
        description="Their share of each trip lands here once the user confirms they have the car. They withdraw it to their verified bank account."
        actions={w && can('wallets.freeze') && (
          <Button variant="outline" size="sm" className={frozen ? '' : 'text-danger'} onClick={() => setOpen(true)}>
            {frozen ? <><Unlock /> Unfreeze</> : <><Lock /> Freeze</>}
          </Button>
        )}
      >
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Available to withdraw</p>
        <p className="font-display text-3xl font-semibold tabular">{naira(w?.balanceKobo ?? 0)}</p>
        {!w && <p className="mt-1 text-sm text-muted-foreground">The wallet opens with their first trip earnings.</p>}
        {frozen && (
          <p className="mt-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
            Frozen {dateTime(w?.frozenAt)}{w?.freezeReason && `: ${w.freezeReason}`}. They can't withdraw until it is unfrozen. Trip earnings still land.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Figure label="Held for trips" value={naira(held.heldKobo)} hint={held.heldCount ? `${held.heldCount} paid trip${held.heldCount === 1 ? '' : 's'} waiting for handover` : 'Nothing waiting'} />
          <Figure label="In dispute" value={naira(held.disputedKobo)} tone={held.disputedKobo ? 'danger' : undefined} hint={held.disputedCount ? `${held.disputedCount} trip${held.disputedCount === 1 ? '' : 's'} on hold until resolved` : 'No open disputes'} />
          <Figure label="Withdrawals on the way" value={naira(totals.withdrawingKobo)} tone={totals.withdrawingKobo ? 'warning' : undefined} hint={totals.withdrawingCount ? `${totals.withdrawingCount} waiting for the bank` : 'None right now'} />
          <Figure label="Failed withdrawals" value={totals.failedWithdrawals} tone={totals.failedWithdrawals ? 'danger' : undefined} hint="Money from these went back to the wallet" />
        </div>

        <div className="mt-4 border-t pt-4">
          <KV cols={3} items={[
            ['Earned all time', naira(totals.earnedKobo)],
            ['Withdrawn all time', naira(totals.withdrawnKobo)],
            ['Wallet opened', w ? dateOnly(w.createdAt) : '-'],
            ['Withdraws to', acct.bankName ? <span>{acct.bankName} <Mono>{acct.accountNumber}</Mono></span> : <span className="text-muted-foreground">No bank account yet</span>],
            ['Account name', acct.accountName || '-'],
            ['Withdrawal PIN', !w ? '-' : w.pinLocked ? <Pill tone="warning">Locked after wrong tries</Pill> : w.pinSet ? 'Set' : <span className="text-muted-foreground">Not set yet</span>],
          ]} />
          {showProfileLink && (
            <Link to="/people/vendors/$id" params={{ id: tenantId }} className="mt-3 inline-block text-sm font-medium hover:underline">Open vendor profile</Link>
          )}
        </div>
      </Panel>

      <Panel title="Held for trips" description="Users have paid for these trips. AutoVogue keeps the vendor's share until the user confirms they have the car (or the confirmation deadline passes), then it moves to the wallet." flush>
        {heldBookings.length === 0 ? <Empty title="Nothing held right now" /> : (
          <Table>
            <TableHeader><TableRow><TableHead>Booking</TableHead><TableHead>Car</TableHead><TableHead>Trip</TableHead><TableHead>State</TableHead><TableHead className="text-right">Vendor share</TableHead></TableRow></TableHeader>
            <TableBody>
              {heldBookings.map((b) => (
                <TableRow key={b.id}>
                  <TableCell><Link to="/bookings/$id" params={{ id: b.id }} className="hover:underline"><Mono>{bookingRef(b.id)}</Mono></Link></TableCell>
                  <TableCell>{b.make} {b.model}</TableCell>
                  <TableCell className="text-xs">{dateTime(b.startTime)} to {dateTime(b.endTime)}</TableCell>
                  <TableCell>{b.fundState === 'HELD_DISPUTED' ? <Pill tone="danger">In dispute</Pill> : <Pill tone="brand">Held</Pill>}</TableCell>
                  <TableCell className="text-right font-medium tabular">{naira(b.vendorPayoutKobo)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Panel title="Money in and out" description="Every movement in this wallet, newest first. Failed ones are struck through and did not change the balance." flush>
        <WalletTransactions transactions={transactions} emptyHint="Trip earnings and withdrawals show here." />
        <LoadMore q={q} />
      </Panel>

      <ReasonDialog
        open={open}
        onOpenChange={setOpen}
        title={frozen ? `Unfreeze ${vendorName}'s wallet` : `Freeze ${vendorName}'s wallet`}
        destructive={!frozen}
        confirmLabel={frozen ? 'Unfreeze' : 'Freeze wallet'}
        pending={freeze.isPending}
        consequence={frozen
          ? 'They can withdraw again straight away.'
          : 'They cannot withdraw until you unfreeze it. Their balance is kept and trip earnings still land.'}
        onConfirm={(reason) => freeze.mutateAsync({ tenantId, freeze: !frozen, reason }).then(() => setOpen(false))}
      />
    </div>
  )
}
