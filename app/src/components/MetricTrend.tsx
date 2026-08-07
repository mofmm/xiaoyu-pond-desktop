import type { HealthMetric, HealthRecord, HealthStatus, HealthThreshold } from '../domain/types'
import { formatRecordValue, metricRecordStatus, sortedRecords } from '../domain/logic'

const statusLabel: Record<HealthStatus, string> = { unrecorded: '未记录', normal: '正常范围', attention: '需要关注' }

export function MetricTrend({ metric, records, threshold, compact = false, onOpen }: {
  metric: HealthMetric
  records: HealthRecord[]
  threshold: HealthThreshold
  compact?: boolean
  onOpen?: () => void
}) {
  const sorted = sortedRecords(records, metric.id)
  const latest = sorted[0]
  const status = metricRecordStatus(records, metric.id, threshold)
  const ascending = [...sorted].reverse().slice(0, 30)
  const values = ascending.map(record => record.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const points = values.length > 1
    ? values.map((value, i) => `${(i / (values.length - 1)) * 100},${100 - ((value - min) / range) * 72 - 12}`).join(' ')
    : ''

  const inner = (
    <>
      <div className="metric-title"><span>{metric.label}</span><b className={`status ${status}`}>{statusLabel[status]}</b></div>
      <div className="metric-value">{latest ? formatRecordValue(latest) : '—'}<small>{metric.unit}</small></div>
      <p>参考范围：{metric.reference}</p>
      {values.length > 1
        ? <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={`${metric.label}近 30 条趋势`} role="img"><polyline points={points} /></svg>
        : values.length === 1
          ? <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img"><circle cx="50" cy="50" r="5" fill="var(--primary)" /></svg>
          : null}
      {onOpen && <span className="metric-open-hint">查看详情</span>}
    </>
  )

  if (onOpen) {
    return <button type="button" className={`metric-card metric-card-button ${compact ? 'compact' : ''}`} onClick={onOpen} aria-label={`查看${metric.label}详情`}>{inner}</button>
  }
  return <article className={`metric-card ${compact ? 'compact' : ''}`}>{inner}</article>
}
