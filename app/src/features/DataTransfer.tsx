import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { AppData } from '../domain/types'
import { SCHEMA_VERSION, summarize, validateImport, type ImportResult, type ImportSummary } from '../domain/logic'
import { Modal } from '../components/Modal'

const MAX_IMPORT_BYTES = 5 * 1024 * 1024

const METRIC_LABELS: Record<keyof ImportSummary['healthByMetric'], string> = { pressure: '血压', glucose: '血糖', sleep: '睡眠', heartRate: '心率', oxygen: '血氧', weight: '体重' }

function HealthMetricSummary({ summary }: { summary: ImportSummary }) {
  const parts = Object.entries(METRIC_LABELS).map(([key, label]) => `${label} ${summary.healthByMetric[key as keyof ImportSummary['healthByMetric']]}`)
  return <p className="health-metric-summary">健康记录：{parts.join(' · ')}</p>
}

export function DataTransfer({ data, onExport, onReplace }: { data: AppData; onExport: () => void; onReplace: (data: AppData) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Extract<ImportResult, { ok: true }> & { fileName: string } | null>(null)
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)
  const current = summarize(data)

  const handleFile = async (file: File | undefined) => {
    setMessage(null)
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage({ kind: 'error', text: '文件过大（超过 5MB），请检查是否为正确的备份文件。' })
      return
    }
    let text: string
    try {
      text = await file.text()
    } catch {
      setMessage({ kind: 'error', text: '无法读取该文件。' })
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      setMessage({ kind: 'error', text: '文件不是有效的 JSON，无法导入。' })
      return
    }
    const result = validateImport(parsed)
    if (!result.ok) {
      setMessage({ kind: 'error', text: result.errors.join(' ') })
      return
    }
    setPending({ fileName: file.name, ...result })
  }

  const confirmImport = () => {
    if (!pending) return
    onExport() // 自动备份当前数据后再替换
    onReplace(pending.data)
    setMessage({ kind: 'success', text: `已导入「${pending.fileName}」。当前数据已替换为新备份内容。` })
    setPending(null)
  }

  return (
    <section className="card settings-card">
      <div className="setting-title"><Download size={19} /><h2>数据导入 / 导出</h2></div>
      <p>全部数据只保存在当前浏览器。导出 JSON 备份可跨设备恢复；导入会替换当前全部数据，导入前会自动下载一次当前备份。</p>
      <dl className="data-stats">
        <div><dt>数据格式</dt><dd>schema v{SCHEMA_VERSION}</dd></div>
        <div><dt>药物</dt><dd>{current.medications}</dd></div>
        <div><dt>服药计划</dt><dd>{current.schedules}</dd></div>
        <div><dt>待办</dt><dd>{current.todos}</dd></div>
        <div><dt>复诊</dt><dd>{current.followUps}</dd></div>
        <div><dt>日记</dt><dd>{current.journals}</dd></div>
        <div><dt>健康记录</dt><dd>{current.healthRecords}</dd></div>
      </dl>
      <HealthMetricSummary summary={current} />
      <div className="settings-actions">
        <button className="primary-button" onClick={onExport}><Download size={16} /> 导出 JSON 备份</button>
        <button className="secondary-button" onClick={() => inputRef.current?.click()}><Upload size={16} /> 导入备份</button>
        <input ref={inputRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={event => { void handleFile(event.target.files?.[0]); event.target.value = '' }} aria-label="选择备份文件" />
      </div>
      {message && <p className={`import-message ${message.kind}`} role="status">{message.text}</p>}

      {pending && (
        <Modal title="导入预览与确认" onClose={() => setPending(null)}
          footer={<><button className="secondary-button" onClick={() => setPending(null)}>取消</button><button className="primary-button" onClick={confirmImport}>确认导入并替换</button></>}>
          <p className="import-preview">文件「{pending.fileName}」校验通过，将<strong>替换当前全部数据</strong>。替换后原数据只能通过刚才自动下载的备份恢复。</p>
          <dl className="data-stats">
            <div><dt>药物</dt><dd>{pending.summary.medications}</dd></div>
            <div><dt>服药计划</dt><dd>{pending.summary.schedules}</dd></div>
            <div><dt>待办</dt><dd>{pending.summary.todos}</dd></div>
            <div><dt>复诊</dt><dd>{pending.summary.followUps}</dd></div>
            <div><dt>日记</dt><dd>{pending.summary.journals}</dd></div>
            <div><dt>健康记录</dt><dd>{pending.summary.healthRecords}</dd></div>
          </dl>
          <HealthMetricSummary summary={pending.summary} />
        </Modal>
      )}
    </section>
  )
}
