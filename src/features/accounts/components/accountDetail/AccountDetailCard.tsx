import BrandMark from '@/features/accounts/components/BrandMark'
import BrandWatermark from '@/features/accounts/components/BrandWatermark'
import SchemeMark from '@/features/accounts/components/SchemeMark'
import { accountLabel } from '@/features/accounts/lib/accountBank'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'

import type { AccountBrand } from '@/features/accounts/lib/accountBrands'
import type { Account } from '@/types'

const CARD_RATIO = 1.586

/** An account's card, laid back. Part of ../AccountDetail.tsx. */
export interface AccountDetailCardProps {
  isInvestment: boolean
  isLoan: boolean
  brand: AccountBrand
  account: Account
  cardSubtitle: string | null
}

export default function AccountDetailCard({
  isInvestment,
  isLoan,
  brand,
  account,
  cardSubtitle,
}: AccountDetailCardProps) {
  return (
    <>
      {/* ── The card, laid back so it costs less height ──
          Not for an investment or a loan: neither is something you pay with,
          so neither is drawn as a card (accounts/HoldingTile). Their brand
          square sits over the figure instead. */}
      {!isInvestment && !isLoan && (
        <section className="px-5 card-tilt">
          <div
            className="acct-card mx-auto w-full max-w-[300px] rounded-2xl px-5 pt-4 pb-4
            flex flex-col text-left text-white"
            style={
              {
                '--card-from': brand.from,
                '--card-to': brand.to,
                aspectRatio: String(CARD_RATIO),
              } as React.CSSProperties
            }
            data-brand={brand.key}
            data-design={normalizeDesign(account.design)}
          >
            <BrandWatermark brand={brand} />

            <div className="flex items-center gap-2.5">
              <BrandMark mark={brand.mark} size={22} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-13 font-semibold leading-tight truncate">{accountLabel(account)}</p>
                {cardSubtitle && <p className="text-10 text-white/65 truncate">{cardSubtitle}</p>}
              </div>
            </div>

            {/* The face carries identity only. The balance used to be here too,
              directly above the same figure set three times larger - the card
              is what the account IS, the number below is what it currently
              holds, and printing state on a card face is not what a card does
              anyway. Currency in its place, matching the Accounts list. */}
            <div className="mt-auto flex items-end justify-between gap-3">
              <span className="text-10 font-semibold text-white/50">{account.currency ?? 'PHP'}</span>
              <SchemeMark scheme={account.scheme} className="h-[30px]" />
            </div>
          </div>
        </section>
      )}
    </>
  )
}
