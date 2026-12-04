import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, Lock, Search, Unlock } from 'lucide-react'
import { Empty, Filters, KV, PageHeader, Panel, Rows, usePager } from '@/components/common/page'
import { Pill, StatusPill } from '@/components/common/status'
import { StatCards } from '@/components/common/stat-cards'
import { ReasonDialog } from '@/components/common/reason-dialog'
import { VendorWalletView } from '@/components/money/vendor-wallet-view'
import { WalletTransactions } from '@/components/money/wallet-transactions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useVendorWallets, useWallet, useWalletFreeze } from '@/services/money/money.api'
import { useUsers } from '@/services/people/people.api'
import { useCan } from '@/hooks/use-can'
import { dateTime, naira, titleCase } from '@/lib/format'

type Tab = 'users' | 'vendors'
type VendorView = 'all' | 'with_money' | 'frozen'

interface WalletSearch { tab?: Tab; user?: string; vendor?: string; view?: VendorView }

export const Route = createFileRoute('/_app/money/wallets')({
  validateSearch: (s: Record<string, unknown>): WalletSearch => ({
    tab: s.tab === 'vendors' || typeof s.vendor === 'string' ? 'vendors' : undefined,
    user: typeof s.user === 'string' ? s.user : undefined,
    vendor: typeof s.vendor === 'string' ? s.vendor : undefined,
    view: s.view === 'with_money' || s.view === 'frozen' ? s.view : undefined,
  }),
  component: Wallets,
})

function Wallets() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const tab = search.tab ?? 'users'
  return (
    <>
      <PageHeader
        eyebrow="Money"
        title="Wallets"
        description="Every AutoVogue wallet. Users top up and pay from theirs; vendors receive trip earnings in theirs and withdraw to their bank. Freeze a wallet during a fraud check."
      />
      <Tabs value={tab} onValueChange={(v) => navigate({ search: { tab: v as Tab } })} className="mb-4">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === 'users' ? <UserWallets userId={search.user} /> : search.vendor ? <OneVendor tenantId={search.vendor} /> : <VendorWallets view={search.view ?? 'all'} />}
    </>
  )
}

// ---------------------------------------------------------------- users

function UserWallets({ userId }: { userId?: string }) {
  const navigate = Route.useNavigate()
  const [term, setTerm] = useState('')
  const [q, setQ] = useState('')
  const users = useUsers({ q: q || undefined })
  const found = users.data?.pages.flatMap((p) => p.items).slice(0, 8) ?? []
  return (
    <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
      <Panel title="Find a user" flush>
        <form className="relative p-3" onSubmit={(e) => { e.preventDefault(); setQ(term.trim()) }}>
          <Search className="pointer-events-none absolute left-5.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name, email or phone" className="pl-8" />
        </form>
        <ul className="divide-y border-t">
          {q && found.map((u) => (
            <li key={u.id}>
              <button onClick={() => navigate({ search: { tab: 'users', user: u.id } })} className={`w-full px-4 py-2.5 text-left text-sm hover:bg-muted ${userId === u.id ? 'bg-accent' : ''}`}>
                <p className="font-medium">{u.firstName} {u.lastName}</p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </button>
            </li>
          ))}
          {q && !users.isLoading && found.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">No users found</li>}
        </ul>
      </Panel>
      {userId ? <WalletView userId={userId} /> : <Panel><Empty title="Pick a user" hint="Search on the left to open their wallet." /></Panel>}
    </div>
  )
}

export function WalletView({ userId }: { userId: string }) {
  const { can } = useCan()
  const q = useWallet(userId)
  const freeze = useWalletFreeze()
  const [open, setOpen] = useState(false)
  if (q.isLoading) return <Panel><Rows /></Panel>
  if (!q.data) return <Panel><Empty title="No wallet yet" hint="A wallet opens once the user's identity check (KYC) is verified." /></Panel>
  const { wallet: w, transactions } = q.data
  const frozen = w.status === 'frozen'
  return (
    <div className="grid content-start gap-5">
      <Panel
        title={<span className="flex items-center gap-2">Wallet <StatusPill value={frozen ? 'suspended' : 'active'} label={frozen ? 'Frozen' : 'Active'} /></span>}
        actions={can('wallets.freeze') && (
          <Button variant="outline" size="sm" className={frozen ? '' : 'text-danger'} onClick={() => setOpen(true)}>{frozen ? <><Unlock /> Unfreeze</> : <><Lock /> Freeze</>}</Button>
        )}
      >
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Balance</p>
        <p className="font-display text-3xl font-semibold tabular">{naira(w.balanceKobo)}</p>
        {frozen && <p className="mt-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">Frozen {dateTime(w.frozenAt)}{w.freezeReason && `: ${w.freezeReason}`}. They can't withdraw or pay with the wallet until it is unfrozen.</p>}
        <div className="mt-4">
          <KV cols={3} items={[
            ['User', <Link to="/people/users/$id" params={{ id: userId }} className="hover:underline">Open profile</Link>],
            ['Bank transfer account', w.virtualAccountNumber ? `${w.virtualAccountBank ?? ''} ${w.virtualAccountNumber}` : 'Not opened yet'],
            ['Account status', titleCase(w.virtualAccountStatus)],
            ['Withdraws to', w.withdrawalBank ? `${w.withdrawalBank} ${w.withdrawalAccountNumber}` : 'Not set'],
            ['Account name', w.withdrawalAccountName ?? '-'],
            ['Wallet PIN', w.pinLocked ? <Pill tone="warning">Locked after wrong tries</Pill> : 'OK'],
          ]} />
        </div>
      </Panel>
      <Panel title="Money in and out" description="Every movement in this wallet, newest first. Failed ones are struck through and did not change the balance." flush>
        <WalletTransactions transactions={transactions} emptyHint="Top-ups, booking payments, refunds and withdrawals show here." />
      </Panel>
      <ReasonDialog open={open} onOpenChange={setOpen} title={frozen ? 'Unfreeze wallet' : 'Freeze wallet'} destructive={!frozen} confirmLabel={frozen ? 'Unfreeze' : 'Freeze wallet'} pending={freeze.isPending}
        consequence={frozen ? 'The user can withdraw and pay with the wallet again.' : 'The user cannot withdraw or pay with the wallet until it is unfrozen. Their balance is kept.'}
        onConfirm={(reason) => freeze.mutateAsync({ userId, freeze: !frozen, reason }).then(() => setOpen(false))} />
    </div>
  )
}

// ---------------------------------------------------------------- vendors

const VENDOR_VIEWS: Record<VendorView, string> = { all: 'All vendors', with_money: 'Has money', frozen: 'Frozen' }

function VendorWallets({ view }: { view: VendorView }) {
  const navigate = Route.useNavigate()
  const [term, setTerm] = useState('')
  const [q, setQ] = useState('')
  const list = useVendorWallets({ q: q || undefined, view: view === 'all' ? undefined : view })
  const { rows, pager } = usePager(list)
  const totals = list.data?.pages[0]?.totals
  const go = (v: VendorView) => navigate({ search: { tab: 'vendors', view: v === 'all' ? undefined : v } })

  return (
    <>
      <StatCards
        loading={list.isLoading}
        items={[
          { key: 'balance', label: 'In vendor wallets', value: totals?.balanceKobo, display: naira(totals?.balanceKobo), sub: totals ? `${totals.withMoney} vendor${totals.withMoney === 1 ? '' : 's'} with money` : undefined, active: view === 'with_money', onClick: () => go(view === 'with_money' ? 'all' : 'with_money') },
          { key: 'held', label: 'Held for trips', value: totals?.heldKobo, display: naira(totals?.heldKobo), sub: 'Paid trips not handed over yet, disputes included' },
          { key: 'withdrawing', label: 'Withdrawals on the way', value: totals?.withdrawingKobo, display: naira(totals?.withdrawingKobo), sub: 'Sent, waiting for the bank', tone: 'warning' },
          { key: 'frozen', label: 'Frozen wallets', value: totals?.frozen, sub: "Can't withdraw", tone: 'danger', active: view === 'frozen', onClick: () => go(view === 'frozen' ? 'all' : 'frozen') },
        ]}
      />
      <Panel flush>
        <Filters>
          <form className="relative min-w-64 flex-1" onSubmit={(e) => { e.preventDefault(); setQ(term.trim()) }}>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search a vendor by name" className="pl-8" />
          </form>
          <Tabs value={view} onValueChange={(v) => go(v as VendorView)}>
            <TabsList>{(Object.keys(VENDOR_VIEWS) as VendorView[]).map((k) => <TabsTrigger key={k} value={k}>{VENDOR_VIEWS[k]}</TabsTrigger>)}</TabsList>
          </Tabs>
        </Filters>
        {list.isLoading ? <Rows /> : rows.length === 0 ? (
          <Empty title={q ? 'No vendors match that search' : view === 'frozen' ? 'No frozen wallets' : view === 'with_money' ? 'No vendor has money in their wallet' : 'No vendors yet'} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vendor</TableHead>
                <TableHead>Wallet</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Held for trips</TableHead>
                <TableHead className="text-right">On the way to bank</TableHead>
                <TableHead>Last movement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.tenantId} className="cursor-pointer" onClick={() => navigate({ search: { tab: 'vendors', vendor: r.tenantId } })}>
                  <TableCell>
                    <span className="font-medium">{r.name || 'Unnamed vendor'}</span>
                    <p className="text-xs text-muted-foreground">{titleCase(r.tenantType)}{r.deletedAt && <Pill tone="danger" className="ml-2">Deleted</Pill>}</p>
                  </TableCell>
                  <TableCell>{r.walletStatus === 'none' ? <Pill>Not opened</Pill> : r.walletStatus === 'frozen' ? <Pill tone="danger">Frozen</Pill> : <Pill tone="success">Active</Pill>}</TableCell>
                  <TableCell className="text-right font-medium tabular">{naira(r.balanceKobo)}</TableCell>
                  <TableCell className="text-right tabular text-muted-foreground">{naira(r.heldKobo)}</TableCell>
                  <TableCell className={`text-right tabular ${r.withdrawingKobo ? 'text-warning' : 'text-muted-foreground'}`}>{naira(r.withdrawingKobo)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{r.lastMovementAt ? dateTime(r.lastMovementAt) : 'Nothing yet'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {pager}
      </Panel>
    </>
  )
}

function OneVendor({ tenantId }: { tenantId: string }) {
  const navigate = Route.useNavigate()
  const list = useVendorWallets({ q: tenantId })
  const name = list.data?.pages[0]?.items.find((r) => r.tenantId === tenantId)?.name || 'This vendor'
  return (
    <>
      <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate({ search: { tab: 'vendors' } })}><ArrowLeft /> All vendor wallets</Button>
      <VendorWalletView tenantId={tenantId} vendorName={name} showProfileLink />
    </>
  )
}
