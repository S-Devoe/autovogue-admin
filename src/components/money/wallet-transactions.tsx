import { Link } from '@tanstack/react-router'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Empty, Mono } from '@/components/common/page'
import { Pill, type Tone } from '@/components/common/status'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { WalletTx } from '@/services/money/money.api'
import { bookingRef, dateTime, naira, titleCase } from '@/lib/format'
import { cn } from '@/lib/utils'

/** What each kind of movement means, in words staff use. */
export const TX_KIND: Record<string, string> = {
  funding: 'Top-up',
  withdrawal: 'Withdrawal to bank',
  withdrawal_reversal: 'Withdrawal returned',
  booking_payment: 'Paid for a booking',
  refund: 'Refund',
  booking_earning: 'Trip earnings',
}

const TX_STATUS: Record<string, { label: string; tone: Tone }> = {
  success: { label: 'Completed', tone: 'success' },
  pending: { label: 'In progress', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
}

export function txStatus(t: Pick<WalletTx, 'status' | 'kind'>) {
  if (t.status === 'pending' && t.kind === 'withdrawal') return { label: 'On its way', tone: 'warning' as Tone }
  return TX_STATUS[t.status] ?? { label: titleCase(t.status), tone: 'neutral' as Tone }
}

/** The booking link already shows the ref, so drop ", booking #ABC123" from the text. */
const withoutRef = (s?: string | null) => (s ?? '').replace(/,?\s*booking #[A-Z0-9]+/i, '').trim()

/** Every movement in and out of a wallet, newest first. */
export function WalletTransactions({ transactions, emptyHint }: { transactions: WalletTx[]; emptyHint?: string }) {
  if (transactions.length === 0) return <Empty title="No money has moved yet" hint={emptyHint} />
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          <TableHead>What happened</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Details</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="text-right">Balance after</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((t) => {
          const credit = t.direction === 'credit'
          const s = txStatus(t)
          const counted = t.status !== 'failed'
          return (
            <TableRow key={t.id}>
              <TableCell className="whitespace-nowrap text-xs">{dateTime(t.createdAt)}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2 font-medium">
                  <span className={cn('grid size-6 shrink-0 place-items-center rounded-full', credit ? 'bg-success-soft text-success' : 'bg-muted text-muted-foreground')}>
                    {credit ? <ArrowDownLeft className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                  </span>
                  {TX_KIND[t.kind] ?? titleCase(t.kind)}
                </span>
              </TableCell>
              <TableCell><Pill tone={s.tone}>{s.label}</Pill></TableCell>
              <TableCell className="max-w-72 text-xs text-muted-foreground">
                <span className="line-clamp-2">
                  {t.bookingId && (
                    <Link to="/bookings/$id" params={{ id: t.bookingId }} className="mr-1.5 hover:underline"><Mono>{bookingRef(t.bookingId)}</Mono></Link>
                  )}
                  {(t.bookingId ? withoutRef(t.description) : t.description) || t.counterpartyName || (!t.bookingId && '-')}
                </span>
                {t.failureReason && <span className="block text-danger">{t.failureReason}</span>}
              </TableCell>
              <TableCell className={cn('whitespace-nowrap text-right font-medium tabular', !counted && 'text-muted-foreground line-through', counted && credit && 'text-success')}>
                {credit ? '+' : '-'}{naira(t.amountKobo)}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right tabular text-muted-foreground">{naira(t.balanceAfterKobo)}</TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
