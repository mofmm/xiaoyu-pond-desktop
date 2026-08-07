import { Pencil, Plus, RotateCcw, Settings2, X } from 'lucide-react'
import { useState } from 'react'
import type { HealthMetric, HealthMetricId, HealthRecord, HealthThreshold } from '../domain/types'
import { effectiveThreshold, formatRecordValue, HISTORY_LIMIT, latestRecord, limitedRecords, metricRecordStatus, newId, recordInAttention, sortedRecords, validateHealthRecordInput, validateThreshold } from '../domain/logic'
import { InlineConfirm } from '../components/InlineConfirm'
import { MetricTrend } from '../components/MetricTrend'
import { Modal } from '../components/Modal'

const statusLabel = { unrecorded: '未记录', normal: '正常范围', attention: '需要关注' } as const
const metricLabel = { pressure: '收缩压', glucose: '血糖', sleep: '睡眠', heartRate: '心率', oxygen: '血氧', weight: '体重' } as const

function pad(n: number) { return String(n).padStart(2, '0') }
export function nowLocalDateTime(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
export function formatDateTime(dateTime: string): string {
  return `${dateTime.slice(0, 10)} ${dateTime.slice(11, 16)}`
}

function HealthTrendChart({ records }: { records: HealthRecord[] }) {
  if (records.length === 0) return <p className="empty-note">还没有可绘制的趋势数据。</p>
  const isPressure = records[0].metricId === 'pressure'
  const single = records.length === 1
  const series: Array<{ points: string; key: string }> = []
  if (isPressure) {
    const values = records.map(record => record.value)
    const values2 = records.map(record => record.value2 ?? record.value)
    const all = [...values, ...values2]
    const min = Math.min(...all)
    const max = Math.max(...all)
    const range = max - min || 1
    const toPoints = (arr: number[]) => (arr.length === 1 ? '50,50' : arr.map((value, i) => `${(i / (arr.length - 1)) * 100},${100 - ((value - min) / range) * 80 - 10}`).join(' '))
    series.push({ points: toPoints(values), key: 'systolic' })
    series.push({ points: toPoints(values2), key: 'diastolic' })
  } else {
    const values = records.map(record => record.value)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = max - min || 1
    series.push({ points: values.length === 1 ? '50,50' : values.map((value, i) => `${(i / (values.length - 1)) * 100},${100 - ((value - min) / range) * 80 - 10}`).join(' '), key: 'single' })
  }
  return (
    <svg className="health-trend" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${records[0].metricId}趋势`}>
      {series.map(line => <polyline key={line.key} className={`trend-line ${line.key}`} points={line.points} />)}
      {single && <circle cx="50" cy="50" r="5" className="trend-dot" />}
    </svg>
  )
}

function thresholdText(metricId: HealthMetricId, threshold: HealthThreshold): string {
  if (metricId === 'pressure') {
    const parts: string[] = []
    if (threshold.systolicHigh !== undefined) parts.push(`收缩压 ≥ ${threshold.systolicHigh}`)
    if (threshold.diastolicHigh !== undefined) parts.push(`舒张压 ≥ ${threshold.diastolicHigh}`)
    if (threshold.systolicLow !== undefined) parts.push(`收缩压 ≤ ${threshold.systolicLow}`)
    if (threshold.diastolicLow !== undefined) parts.push(`舒张压 ≤ ${threshold.diastolicLow}`)
    return parts.length ? parts.join('，') : '未设关注阈值'
  }
  const parts: string[] = []
  if (threshold.high !== undefined) parts.push(`≥ ${threshold.high}`)
  if (threshold.low !== undefined) parts.push(`≤ ${threshold.low}`)
  return parts.length ? `${parts.join(' 或 ')} 时需关注` : '未设关注阈值'
}

export function HealthMetricGrid({ metrics, records, thresholds, onOpen }: {
  metrics: HealthMetric[]
  records: HealthRecord[]
  thresholds: HealthThreshold[]
  onOpen: (metricId: HealthMetricId) => void
}) {
  return <section className="metric-grid">{metrics.map(metric => <MetricTrend key={metric.id} metric={metric} records={records} threshold={effectiveThreshold(thresholds, metric.id)} onOpen={() => onOpen(metric.id)} />)}</section>
}

export function MetricDetailModal({ metric, records, threshold, onClose, onSaveRecord, onRemoveRecord, onSaveThreshold, onResetThreshold, autoOpenForm = false }: {
  metric: HealthMetric
  records: HealthRecord[]
  threshold: HealthThreshold
  onClose: () => void
  onSaveRecord: (record: HealthRecord) => void
  onRemoveRecord: (id: string) => void
  onSaveThreshold: (threshold: HealthThreshold) => void
  onResetThreshold: (metricId: HealthMetricId) => void
  autoOpenForm?: boolean
}) {
  const [formKey, setFormKey] = useState(0)
  const [formOpen, setFormOpen] = useState(autoOpenForm)
  const [editing, setEditing] = useState<HealthRecord | null>(null)
  const [thresholdOpen, setThresholdOpen] = useState(false)
  const sorted = sortedRecords(records, metric.id)
  const latest = latestRecord(records, metric.id)
  const status = metricRecordStatus(records, metric.id, threshold)
  const visible = limitedRecords(sorted)

  const openAdd = () => { setEditing(null); setFormOpen(true); setFormKey(key => key + 1) }
  const openEdit = (record: HealthRecord) => { setEditing(record); setFormOpen(true); setFormKey(key => key + 1) }
  const closeForm = () => { setFormOpen(false); setEditing(null) }

  return (
    <Modal title={`${metric.label} · 详情`} onClose={onClose} className="metric-detail-modal">
      <div className="metric-detail-head">
        <div>
          <div className="metric-value">{latest ? formatRecordValue(latest) : '—'}<small>{metric.unit}</small></div>
          <p>{latest ? `最新记录：${formatDateTime(latest.date)}` : '还没有记录，添加第一条。'}</p>
        </div>
        <div className="metric-detail-side">
          <span className={`status ${status}`}>{statusLabel[status]}</span>
          <button className="secondary-button" onClick={() => setThresholdOpen(open => !open)}><Settings2 size={15} /> 关注阈值</button>
          <button className="primary-button" onClick={openAdd}><Plus size={15} /> 添加记录</button>
        </div>
      </div>
      <p className="metric-disclaimer">参考范围与阈值仅作个人记录与提醒，不构成医疗建议。</p>
      <p className="threshold-summary">当前关注阈值：{thresholdText(metric.id, threshold)}</p>

      {thresholdOpen && (
        <ThresholdForm metricId={metric.id} initial={threshold} onSave={onSaveThreshold} onReset={() => onResetThreshold(metric.id)} onClose={() => setThresholdOpen(false)} />
      )}

      {formOpen && (
        <div className="metric-record-form">
          <div className="card-heading"><div><p className="eyebrow">{editing ? '编辑记录' : '添加记录'}</p><h2>{editing ? formatDateTime(editing.date) : nowLocalDateTime()}</h2></div></div>
          <HealthRecordForm key={formKey} metric={metric} draft={editing} onCancel={closeForm} onSubmit={record => { onSaveRecord(record); closeForm() }} />
        </div>
      )}

      <HealthTrendChart records={sorted.slice().reverse().slice(0, HISTORY_LIMIT)} />

      <div className="card-heading metric-history-heading"><div><p className="eyebrow">历史记录</p><h2>最近 {Math.min(visible.length, HISTORY_LIMIT)} 条</h2></div></div>
      {visible.length === 0
        ? <p className="empty-note">还没有记录，点击「添加记录」记下第一笔。</p>
        : <ul className="metric-history-list">
            {visible.map(record => {
              const attention = recordInAttention(record, threshold)
              return (
                <li className={`metric-history-row ${attention ? 'attention' : ''}`} key={record.id}>
                  <time>{formatDateTime(record.date)}</time>
                  <strong>{formatRecordValue(record)}<small>{metric.unit}</small></strong>
                  <span>{record.note || ''}</span>
                  <div className="item-actions">
                    <button className="link-button" onClick={() => openEdit(record)}><Pencil size={13} /> 编辑</button>
                    <InlineConfirm label="删除" onConfirm={() => onRemoveRecord(record.id)} />
                  </div>
                </li>
              )
            })}
          </ul>}
      {sorted.length > HISTORY_LIMIT && <p className="empty-note">共 {sorted.length} 条记录，仅显示最近 {HISTORY_LIMIT} 条。</p>}
    </Modal>
  )
}

function HealthRecordForm({ metric, draft, onCancel, onSubmit }: {
  metric: HealthMetric
  draft: HealthRecord | null
  onCancel: () => void
  onSubmit: (record: HealthRecord) => void
}) {
  const editing = draft !== null
  const [date, setDate] = useState(editing ? draft.date : nowLocalDateTime())
  const [value, setValue] = useState(editing ? String(draft.value) : '')
  const [value2, setValue2] = useState(editing ? (draft.value2 !== undefined ? String(draft.value2) : '') : '')
  const [note, setNote] = useState(editing ? (draft.note ?? '') : '')
  const [errors, setErrors] = useState<string[]>([])

  const submit = () => {
    const numeric = Number(value)
    const numeric2 = metric.id === 'pressure' ? Number(value2) : undefined
    const validationErrors = validateHealthRecordInput(metric.id, numeric, numeric2)
    if (!date || validationErrors.length) {
      setErrors([...validationErrors, ...(date ? [] : ['请选择日期与时间。'])])
      return
    }
    const now = new Date().toISOString()
    onSubmit({
      id: editing ? draft.id : newId(),
      metricId: metric.id,
      date,
      value: numeric,
      value2: metric.id === 'pressure' ? numeric2 : undefined,
      note: note.trim() || undefined,
      createdAt: editing ? draft.createdAt : now,
      updatedAt: now,
    })
  }

  return (
    <div className="form-grid">
      <label className="form-field"><span className="form-label">日期与时间</span><input className="text-input" type="datetime-local" value={date} onChange={event => setDate(event.target.value)} /></label>
      {metric.id === 'pressure'
        ? <>
            <label className="form-field"><span className="form-label">收缩压<em>mmHg</em></span><input className="text-input" inputMode="decimal" value={value} onChange={event => setValue(event.target.value)} placeholder="如：138" /></label>
            <label className="form-field"><span className="form-label">舒张压<em>mmHg</em></span><input className="text-input" inputMode="decimal" value={value2} onChange={event => setValue2(event.target.value)} placeholder="如：86" /></label>
          </>
        : <label className="form-field"><span className="form-label">{metricLabel[metric.id]}<em>{metric.unit}</em></span><input className="text-input" inputMode="decimal" value={value} onChange={event => setValue(event.target.value)} placeholder={`如：${metric.id === 'glucose' ? '5.2' : metric.id === 'sleep' ? '7.5' : metric.id === 'oxygen' ? '98' : metric.id === 'weight' ? '52.5' : '70'}`} /></label>}
      <label className="form-field"><span className="form-label">备注<em>选填</em></span><input className="text-input" value={note} onChange={event => setNote(event.target.value)} placeholder="如：晨起空腹测量" /></label>
      {errors.length > 0 && <p className="form-errors" role="alert">{errors.join(' ')}</p>}
      <div className="form-actions">
        <button className="secondary-button" type="button" onClick={onCancel}><X size={15} /> 取消</button>
        <button className="primary-button" type="button" onClick={submit}>{editing ? '保存修改' : '保存记录'}</button>
      </div>
    </div>
  )
}

function ThresholdForm({ metricId, initial, onSave, onReset, onClose }: {
  metricId: HealthMetricId
  initial: HealthThreshold
  onSave: (threshold: HealthThreshold) => void
  onReset: () => void
  onClose: () => void
}) {
  const [low, setLow] = useState(initial.low !== undefined ? String(initial.low) : '')
  const [high, setHigh] = useState(initial.high !== undefined ? String(initial.high) : '')
  const [systolicLow, setSystolicLow] = useState(initial.systolicLow !== undefined ? String(initial.systolicLow) : '')
  const [systolicHigh, setSystolicHigh] = useState(initial.systolicHigh !== undefined ? String(initial.systolicHigh) : '')
  const [diastolicLow, setDiastolicLow] = useState(initial.diastolicLow !== undefined ? String(initial.diastolicLow) : '')
  const [diastolicHigh, setDiastolicHigh] = useState(initial.diastolicHigh !== undefined ? String(initial.diastolicHigh) : '')
  const [errors, setErrors] = useState<string[]>([])

  const num = (text: string) => (text.trim() === '' ? undefined : Number(text))
  const submit = () => {
    const threshold: HealthThreshold = metricId === 'pressure'
      ? { metricId, systolicLow: num(systolicLow), systolicHigh: num(systolicHigh), diastolicLow: num(diastolicLow), diastolicHigh: num(diastolicHigh) }
      : { metricId, low: num(low), high: num(high) }
    const validationErrors = validateThreshold(metricId, threshold)
    if (validationErrors.length) { setErrors(validationErrors); return }
    onSave(threshold)
    onClose()
  }

  return (
    <div className="threshold-form">
      <div className="card-heading"><div><p className="eyebrow">个人关注阈值</p><h2>超过时标为「需要关注」</h2></div></div>
      <p className="manager-hint">默认值为一般参考示例范围，仅用于界面关注提示，不做诊断。</p>
      <div className="form-grid">
        {metricId === 'pressure'
          ? <>
              <label className="form-field"><span className="form-label">收缩压下限<em>选填</em></span><input className="text-input" inputMode="decimal" value={systolicLow} onChange={event => setSystolicLow(event.target.value)} placeholder="留空则不设下限" /></label>
              <label className="form-field"><span className="form-label">收缩压上限<em>选填</em></span><input className="text-input" inputMode="decimal" value={systolicHigh} onChange={event => setSystolicHigh(event.target.value)} placeholder="如：140" /></label>
              <label className="form-field"><span className="form-label">舒张压下限<em>选填</em></span><input className="text-input" inputMode="decimal" value={diastolicLow} onChange={event => setDiastolicLow(event.target.value)} placeholder="留空则不设下限" /></label>
              <label className="form-field"><span className="form-label">舒张压上限<em>选填</em></span><input className="text-input" inputMode="decimal" value={diastolicHigh} onChange={event => setDiastolicHigh(event.target.value)} placeholder="如：90" /></label>
            </>
          : <>
              <label className="form-field"><span className="form-label">关注下限<em>选填</em></span><input className="text-input" inputMode="decimal" value={low} onChange={event => setLow(event.target.value)} placeholder="低于此值需关注" /></label>
              <label className="form-field"><span className="form-label">关注上限<em>选填</em></span><input className="text-input" inputMode="decimal" value={high} onChange={event => setHigh(event.target.value)} placeholder="高于此值需关注" /></label>
            </>}
      </div>
      {errors.length > 0 && <p className="form-errors" role="alert">{errors.join(' ')}</p>}
      <div className="form-actions">
        <button className="secondary-button" type="button" onClick={() => { onReset(); onClose() }}><RotateCcw size={15} /> 恢复默认</button>
        <button className="secondary-button" type="button" onClick={onClose}>取消</button>
        <button className="primary-button" type="button" onClick={submit}>保存阈值</button>
      </div>
    </div>
  )
}
