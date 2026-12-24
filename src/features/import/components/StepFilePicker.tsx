import { useState, useRef, useCallback } from 'react'

import { parseCSV } from '@/features/import/lib/csv'
import { IconUpload, IconWarning } from '@/shared/components/Icons'
import Card from '@/shared/ui/Card'
import { cx } from '@/shared/ui/cx'
import SectionLabel from '@/shared/ui/SectionLabel'
import Spinner from '@/shared/ui/Spinner'

import { SPENDR_REQUIRED_COLS } from './Shared'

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
        setError('Choose a .csv file.')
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
            setError('This file has no rows.')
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
        setError('Could not read that file. Choose it again.')
        setLoading(false)
      }
      reader.readAsText(file)
    },
    [onParsed],
  )

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLButtonElement>) => {
      e.preventDefault()
      setDragging(false)
      processFile(e.dataTransfer.files[0])
    },
    [processFile],
  )

  const onDragOver = useCallback((e: React.DragEvent<HTMLButtonElement>) => {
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
      {/* Drop zone */}
      <button
        type="button"
        disabled={loading}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={() => inputRef.current?.click()}
        className={[
          'w-full flex flex-col items-center justify-center gap-3',
          'min-h-[200px] rounded-3xl border-2 border-dashed',
          // The shared press carries the drag-over lift and the tint too: it
          // transitions scale, colours and borders on the same settle.
          'press select-none',
          dragging
            ? 'border-primary bg-primary/[0.06] scale-[1.01]'
            : 'border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.03]',
        ].join(' ')}
      >
        {loading ? (
          <>
            <Spinner size={32} />
            <span className="text-14 text-slate-500 dark:text-slate-400">Reading the file…</span>
          </>
        ) : (
          <>
            <span
              className={
                dragging
                  ? 'text-primary'
                  : error
                    ? 'text-red-500 dark:text-red-400'
                    : 'text-slate-400 dark:text-slate-500'
              }
            >
              {error && !dragging ? (
                <IconWarning size={28} strokeWidth="1.5" />
              ) : (
                <IconUpload size={28} strokeWidth="1.5" />
              )}
            </span>
            {/* What was wrong with the last file, said in the box it is chosen from. */}
            <span
              role={error && !dragging ? 'alert' : undefined}
              className={cx(
                'px-6 text-15 font-semibold text-balance',
                error && !dragging ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100',
              )}
            >
              {dragging ? 'Drop it here' : (error ?? 'Choose a CSV file')}
            </span>
            {/* Only a mouse can drag a file here. */}
            {!dragging && (
              <span className="hidden pointer-fine:block text-13 text-slate-500 dark:text-slate-400">
                or drag it onto this box
              </span>
            )}
          </>
        )}
      </button>
      <input ref={inputRef} type="file" accept=".csv" onChange={onFileChange} className="hidden" tabIndex={-1} />

      {/* The computer's page lists these beside the importer, with what each is for. */}
      <Card padding="md" className="mt-5 [.web-embed_&]:hidden">
        <SectionLabel>Columns it needs</SectionLabel>
        <ul className="flex flex-wrap gap-1.5">
          {SPENDR_REQUIRED_COLS.map(c => (
            <li
              key={c}
              className="px-2 py-1 rounded-lg text-12 bg-slate-100 text-slate-700 dark:bg-white/[0.07] dark:text-slate-200"
            >
              {c}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-12 text-slate-500 dark:text-slate-400">
          Transactions as CSV, in Reports and exports, makes a file with all of them.
        </p>
      </Card>
    </div>
  )
}
