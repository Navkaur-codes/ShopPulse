import { useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { api, useData } from '../../ports'
import { parseImport } from '../../lib/logic'
import { readXlsx } from '../../lib/xlsx'
import { errorText, useApp } from '../../components/state'
import { Btn, Label, Loading, Pill, Sheet, cx } from '../../components/ui'
import { IMPORT_COLUMNS, csvRecords, downloadTemplate } from './importFile'

interface Loaded { file: string; records: Record<string, string>[] }

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const cats = useData(() => api.catalog.categories())
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const pick = async (f: File | undefined) => {
    setErr('')
    if (!f) return
    const xlsx = /\.xlsx$/i.test(f.name)
    if (!xlsx && !/\.csv$/i.test(f.name)) { setErr('Pick an Excel (.xlsx) or .csv file.'); return }
    let records: Record<string, string>[]
    try { records = xlsx ? readXlsx(new Uint8Array(await f.arrayBuffer())) : csvRecords(await f.text()) } catch (e) { setErr(errorText(e)); return }
    if (!records.length) { setErr('That file has no rows under the header.'); return }
    setLoaded({ file: f.name, records })
  }

  if (!cats.data) return <Sheet onClose={onClose} title="Import from Excel"><Loading error={cats.error} /></Sheet>
  const result = loaded && parseImport(loaded.records, cats.data)
  const problemAt = new Map(result?.problems.map((p) => [p.line, p.reason]))

  const doImport = async () => {
    if (!result) return
    setBusy(true)
    try {
      const { imported } = await api.stock.importItems(result.ok)
      toast(`Imported ${imported} rows · ${result.problems.length} skipped`)
      onClose()
    } catch (e) { setErr(errorText(e)) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={onClose} title="Import from Excel" wide
      footer={result && <Btn variant="primary" block onClick={doImport} disabled={busy || !result.ok.length}>Import {result.ok.length} good rows</Btn>}>
      {!loaded ? (
        <div className="space-y-3">
          <p className="text-muted">Pick an .xlsx or .csv with columns: {IMPORT_COLUMNS.join(', ')} (blank code = simple item).</p>
          <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 font-medium text-onaccent">
            <FileSpreadsheet size={18} />Pick file
            <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" aria-label="Pick file" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <Btn block variant="ghost" onClick={downloadTemplate}><Download size={18} />Download template</Btn>
          {err && <div className="text-[13px] text-bad">{err}</div>}
        </div>
      ) : (
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Pill tone="ok">{result!.ok.length} ready</Pill>
            {result!.problems.length > 0 && <Pill tone="bad">{result!.problems.length} needs fixing</Pill>}
            <Label>{loaded.file}</Label>
          </div>
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-page text-left text-[13px] text-muted">
                <tr>{IMPORT_COLUMNS.map((h) => <th key={h} className="px-2.5 py-2 font-medium capitalize">{h}</th>)}</tr>
              </thead>
              <tbody>
                {loaded.records.map((r, i) => {
                  const problem = problemAt.get(i + 2)
                  return (
                    <tr key={i} className={cx('border-t border-line', problem && 'bg-badsoft')}>
                      {IMPORT_COLUMNS.map((k) => (
                        <td key={k} className={cx('px-2.5 py-2', k !== 'name' && k !== 'category' && k !== 'fits' && k !== 'location' && 'num')}>
                          {r[k] || (k === 'code' ? '—' : '')}
                          {k === 'name' && problem && <div className="text-xs font-medium text-bad">Line {i + 2}: {problem}</div>}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {result!.problems.length > 0 && <p className="mt-2 text-[13px] text-muted">Red rows are skipped. Fix them in the sheet and import again.</p>}
          {err && <div className="mt-2 text-[13px] text-bad">{err}</div>}
          <Btn block variant="ghost" className="mt-2" onClick={() => setLoaded(null)}>Pick another file</Btn>
        </div>
      )}
    </Sheet>
  )
}
