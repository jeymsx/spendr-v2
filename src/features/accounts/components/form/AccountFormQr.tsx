import SectionLabel from '@/shared/ui/SectionLabel'

export interface AccountFormQrProps {
  isLoanType: boolean
  isInvestmentType: boolean
  qrImage: string | null
  pickQrFile: () => void
  setQrImage: (v: string | null) => void
  qrFileRef: React.RefObject<HTMLInputElement>
  onQrFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

/** The account form's payment QR: pick, crop, show and remove it. Part of ../AccountForm.tsx. */
export default function AccountFormQr({
  isLoanType,
  isInvestmentType,
  qrImage,
  pickQrFile,
  setQrImage,
  qrFileRef,
  onQrFileChange,
}: AccountFormQrProps) {
  return (
    <>
      {/* Payment QR.

          Adding one used to take two taps at a dashed box that said
          the same thing twice: this one opened a sheet whose empty
          state was another dashed box, and only THAT opened the
          picker. The picker opens from here now, and the sheet appears
          with the photo already in it, cropping.

          The preview is bigger and it is a button - tapping the QR you
          are looking at to replace it is the obvious move, and the two
          pills beside it were the only way to do anything. */}
      {/* Nobody pays you into a loan or an investment. */}
      {!isLoanType && !isInvestmentType && (
        <div>
          <SectionLabel>
            Payment QR <span className="font-normal text-slate-400 normal-case">(optional)</span>
          </SectionLabel>
          {qrImage ? (
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={pickQrFile}
                className="shrink-0 rounded-2xl overflow-hidden bg-white
                border border-slate-200/80 dark:border-white/10
                press press-chip"
                aria-label="Replace payment QR"
              >
                <img src={qrImage} alt="Payment QR" className="block object-cover" style={{ width: 96, height: 134 }} />
              </button>
              <div className="flex-1 min-w-0 pt-1">
                <p className="text-13 font-medium text-slate-600 dark:text-slate-300">
                  Shown on this account so you can be paid without opening the bank app.
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={pickQrFile}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold
                    text-primary bg-primary/[0.08] dark:bg-primary/[0.12]
                    active:bg-primary/[0.15] transition-colors"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrImage(null)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold
                    text-red-500 dark:text-red-400
                    active:bg-red-50 dark:active:bg-red-500/10 transition-colors"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={pickQrFile}
              className="w-full flex items-center justify-center gap-2.5 py-5 rounded-2xl
              border-2 border-dashed border-slate-200 dark:border-white/10
              text-slate-400 dark:text-slate-500
              active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M9 21V9" />
              </svg>
              <span className="text-sm font-medium">Choose a screenshot</span>
            </button>
          )}
          <input ref={qrFileRef} type="file" accept="image/*" className="hidden" onChange={onQrFileChange} />
        </div>
      )}
    </>
  )
}
