import { useState, useRef, useCallback } from 'react'

import { parseCSV } from '@/features/import/lib/csv'
import { IconUpload } from '@/shared/components/Icons'
import Card from '@/shared/ui/Card'
import SectionLabel from '@/shared/ui/SectionLabel'

import { IconWarning, SPENDR_REQUIRED_COLS } from './Shared'

import type { CsvFormat, ImportRow } from '@/features/import/lib/csv'

// ── Step 1: File picker ────────────────────────────────────────────────────────

export interface StepFilePickerProps {
  onParsed: (rows: ImportRow[], format: CsvFormat, name: string, size: number) => void
}

export function StepFilePicker({ onParsed }: StepFilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const processFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return
      // Case-insensitive: Windows and some banks name the file STATEMENT.CSV.
      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError('Invalid file type. Only .csv files are accepted.')
        return
      }
      setError(null)
      setLoading(true)
      const reader = new FileReader()
      reader.onload = e => {
        try {
          // readAsText, below: the result is the file's text.
          const { rows, format } = parseCSV(e.target!.result as string)
          if (rows.length === 0) {
            setError('The CSV file is empty. No data rows were found.')
            setLoading(false)
            return
          }
          onParsed(rows, format, file.name, file.size)
        } catch (err) {
          setError((err as Error).message)
          setLoading(false)
        }
      }
      reader.onerror = () => {
        setError('Failed to read file.')
        setLoading(false)
      }
      reader.readAsText(file)
    },
    [onParsed],
  )

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      setDragging(false)
      processFile(e.dataTransfer.files[0])
    },
    [processFile],
  )

  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(true)
  }, [])

  const onDragLeave = useCallback(() => setDragging(false), [])

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      processFile(e.target.files![0])
      e.target.value = ''
    },
    [processFile],
  )

  return (
    <div className="px-5 pt-4 pb-6">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">Import data</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Import transactions from a Spendr CSV export.</p>

      {/* Drop zone */}
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => !loading && inputRef.current?.click()}
        className={[
          'relative flex flex-col items-center justify-center gap-3',
          'min-h-[220px] rounded-3xl border-2 border-dashed cursor-pointer',
          // The shared press carries the drag-over lift and the tint too: it
          // transitions scale, colours and borders on the same settle.
          'press select-none',
          dragging
            ? 'border-primary bg-primary/[0.06] scale-[1.01]'
            : 'border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.03]',
        ].join(' ')}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm text-slate-500 dark:text-slate-400">Parsing…</p>
          </div>
        ) : (
          <>
            <div
              className={`${dragging ? 'text-primary' : 'text-slate-300 dark:text-slate-600'} transition-colors duration-base`}
            >
              <IconUpload size={32} strokeWidth="1.5" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {dragging ? 'Drop it here' : 'Drag & drop your CSV'}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">or tap to browse</p>
            </div>
            <span
              className="text-11 font-medium px-3 py-1 rounded-full
              bg-slate-100 dark:bg-white/[0.06] text-slate-400 dark:text-slate-500"
            >
              .csv only
            </span>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          onChange={onFileChange}
          className="absolute inset-0 opacity-0 pointer-events-none"
          tabIndex={-1}
        />
      </div>

      {/* Error */}
      {error && (
        <div
          className="mt-4 flex items-start gap-3 px-4 py-3.5 rounded-2xl
          bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20"
        >
          <span className="text-red-500 dark:text-red-400 shrink-0 mt-0.5">
            <IconWarning />
          </span>
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      {/* Format reference */}
      <Card padding="md" className="mt-5">
        <SectionLabel>Expected columns</SectionLabel>
        <p className="text-11 text-slate-500 dark:text-slate-400 font-mono leading-relaxed break-all">
          {SPENDR_REQUIRED_COLS.join(', ')}
        </p>
        <p className="text-11 text-slate-400 dark:text-slate-500 mt-2">
          That is how Spendr exports Transactions as CSV. A file with tx_id, transaction_date, from_account and
          to_account columns is read too.
        </p>
      </Card>
    </div>
  )
}
