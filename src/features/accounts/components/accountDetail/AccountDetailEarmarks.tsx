import { Link } from 'react-router-dom'

import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { AcctFmt } from '@/features/accounts/components/AccountDetail'
import type { AccountSplit } from '@/types'

export interface AccountDetailEarmarksProps {
  goalSplit: AccountSplit | null
  acctFmt: AcctFmt
}

/** What an account's balance is earmarked for. Part of ../AccountDetail.tsx. */
export default function AccountDetailEarmarks({ goalSplit, acctFmt }: AccountDetailEarmarksProps) {
  return (
    <>
      {/* ── What this balance is earmarked for ──────────────────────────────

          The other half of a goal. On the Goals page you pick the account that
          funds a goal; here you see what the money in front of you is already
          promised to - otherwise the link only points one way and a balance
          that looks spare on this screen is quietly someone's emergency fund.

          Credit accounts are skipped: a card holds debt, and debt cannot fund
          anything. ── */}
      {goalSplit && goalSplit.goals.length > 0 && (
        <section className="mt-7 px-5">
          <div className="flex items-baseline justify-between">
            <SectionLabel>
              Funding {goalSplit.goals.length} goal{goalSplit.goals.length === 1 ? '' : 's'}
            </SectionLabel>
            <Link to="/goals" className="press press-fade text-11 font-medium text-primary active:opacity-70">
              Manage
            </Link>
          </div>
          <Card clip>
            {goalSplit.goals.map((g, i) => (
              <div key={g.goalId}>
                <div className="flex items-baseline justify-between gap-3 px-4 py-3">
                  <span className="text-13 font-medium text-slate-700 dark:text-slate-200 truncate min-w-0">
                    {g.name}
                  </span>
                  <span className="text-13 font-bold tabular-nums text-slate-800 dark:text-slate-100 shrink-0">
                    {acctFmt(g.amount)}
                  </span>
                </div>
                {i < goalSplit.goals.length - 1 && <Divider inset="row" />}
              </div>
            ))}
            <Divider />
            <div
              className="flex items-baseline justify-between gap-3 px-4 py-3
              bg-slate-50/60 dark:bg-white/[0.02]"
            >
              <span className="text-12 font-semibold text-slate-500 dark:text-slate-400">Unassigned</span>
              <span className="text-13 font-bold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                {acctFmt(goalSplit.unassigned)}
              </span>
            </div>
          </Card>
        </section>
      )}
    </>
  )
}
