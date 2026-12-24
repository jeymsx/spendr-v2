import { Link } from 'react-router-dom'

import { AccountCard, EmptyPill, IconEye, IconEyeOff } from '@/features/home/components/Tiles'
import { railAccounts } from '@/features/home/lib/homeAccounts'
import Rail from '@/shared/ui/Rail'

import type { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import type { Account } from '@/types'

export interface AccountsRailProps {
  accounts: Account[]
  layout: 'phone' | 'desktop'
  accountsHidden: boolean
  onToggleHidden: () => void
  parentCombinedBal: Record<string, number>
  creditStmtMap: Record<string, ReturnType<typeof getCreditStatus>>
  onOpenAccount: (id: Account['id']) => void
}

/** Home's account cards: a rail on the phone, a grid of five on the desktop. */
export default function AccountsRail({
  accounts,
  layout,
  accountsHidden,
  onToggleHidden,
  parentCombinedBal,
  creditStmtMap,
  onOpenAccount,
}: AccountsRailProps) {
  return (
    <>
      {/* ── Account Cards ────────────────────────────────────────────────────── */}
      <section className="mt-6">
        <div className="flex items-center justify-between px-5">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-800 dark:text-white">Accounts</h2>
            <button
              onClick={onToggleHidden}
              className="relative hit-slop text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 press press-chip"
              aria-label={accountsHidden ? 'Show account balances' : 'Hide account balances'}
            >
              {accountsHidden ? <IconEyeOff size={15} /> : <IconEye size={15} />}
            </button>
          </div>
          <Link
            to="/accounts"
            className="press press-fade relative hit-slop [--hit-x:-8px] text-xs font-medium text-primary dark:text-primary active:opacity-70"
          >
            See all
          </Link>
        </div>
        <Rail className="home-accounts-rail gap-3 mt-3 px-5 pt-1 -mt-1 pb-4 -mb-4">
          {(accounts || []).length === 0 && <EmptyPill label="No accounts yet" />}
          {(() => {
            const { parentNames, shown, more } = railAccounts(accounts || [], layout)
            return [
              ...shown.map(acct => {
                const isParent = parentNames.has(acct.name)
                const displayAcct = isParent ? { ...acct, balance: parentCombinedBal[acct.name] ?? acct.balance } : acct
                return (
                  <AccountCard
                    key={acct.id}
                    acct={displayAcct}
                    hidden={accountsHidden}
                    onClick={() => onOpenAccount(acct.id)}
                    stmt={creditStmtMap[acct.name]}
                  />
                )
              }),
              more > 0 && (
                <Link key="more" to="/accounts" className="home-accounts-more">
                  <span className="text-13 font-semibold">View all accounts</span>
                  <span className="text-11">{more} more</span>
                </Link>
              ),
            ]
          })()}
          {/* spacer so last card doesn't clip under scroll fade */}
          <div className="shrink-0 w-1" />
        </Rail>
      </section>
    </>
  )
}
