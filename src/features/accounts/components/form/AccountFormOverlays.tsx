/** The sheets the account form opens over itself: the page's delete modal, card style, QR crop and currency. Part of ./AccountFormSheet.tsx. */

import BankPickerSheet from '@/features/accounts/components/BankPickerSheet'
import { CardStyleSheet } from '@/features/accounts/components/CardStyleSheet'
import { QrCropSheet } from '@/features/accounts/components/QrSheets'
import { bankOf } from '@/features/accounts/lib/accountBank'
import CurrencyPickerSheet from '@/shared/components/CurrencyPickerSheet'
import { IconTrash } from '@/shared/components/Icons'
import Sheet from '@/shared/ui/Sheet'

import type { CardStyleDraft } from '@/features/accounts/components/CardStyleSheet'
import type { AccountFormState } from '@/features/accounts/hooks/useAccountFormState'
import type { ReactNode } from 'react'

export interface AccountFormOverlaysProps {
  f: AccountFormState
  isPage: boolean
  draft: CardStyleDraft
  /** The delete confirmation, shown in the page's delete modal. */
  deleteBody: ReactNode
}

export default function AccountFormOverlays({ f, isPage, draft, deleteBody }: AccountFormOverlaysProps) {
  const { mode, setMode, saving } = f
  return (
    <>
      {/* Over the page, with the form still behind it.

        A bottom sheet rather than a centred dialog, for two reasons that
        both check out in this repo. Every other confirmation here is one -
        DupWarningSheet and OverdrawWarningSheet are the same shape, a
        warning with two ways out - and a centred box would have been the
        only dialog of its kind in the app. And `html.web .sheet-panel` in
        index.css already re-positions any sheet as a centred modal on
        desktop, so this IS centred there, for free; a hand-rolled centred
        box would have stayed a phone-sized card in the middle of a 1440px
        screen.

        Which is exactly what <Sheet> is, so it is one now - and it gains the
        exit animation, Escape and the focus trap it never had as a static
        panel. `open` rather than a && , so the exit has something to play
        on; Sheet renders nothing when it is closed. */}
      <Sheet
        open={isPage && mode === 'confirm-delete'}
        onClose={() => setMode('form')}
        z={150}
        dismissible={!saving}
        ariaLabel="Delete account"
      >
        {/* flex rather than text-center because Preflight sets
          `svg { display: block }`, so the icon was a block box inside a
          text-align container and sat against the left padding. */}
        <div className="flex flex-col items-center">
          <span className="text-red-500 dark:text-red-400">
            <IconTrash size={24} />
          </span>
          <h3 className="text-base font-semibold text-slate-800 dark:text-white mt-2">Delete account?</h3>
        </div>
        <div className="pt-4">{deleteBody}</div>
      </Sheet>

      <CardStyleSheet open={f.styleOpen} onClose={() => f.setStyleOpen(false)} draft={draft} set={f.setDraft} />

      <QrCropSheet
        open={f.qrCropOpen}
        initialSrc={f.qrSrc}
        onClose={() => {
          f.setQrCropOpen(false)
          f.setQrSrc(null)
        }}
        onConfirm={base64 => f.setQrImage(base64)}
      />

      <BankPickerSheet
        open={f.bankOpen}
        onClose={() => f.setBankOpen(false)}
        selected={draft.bank}
        canClear={!bankOf({ name: f.name, type: f.type })}
        onSelect={(bank, preset) => {
          f.setBank(bank)
          // Its house colour too, unless the colour was somebody's own choice.
          if (preset && !f.customColor) f.setColor(preset.color)
        }}
      />

      <CurrencyPickerSheet
        open={f.currencyOpen}
        onClose={() => f.setCurrencyOpen(false)}
        selected={f.currency}
        onSelect={f.setCurrency}
      />
    </>
  )
}
