import { useState } from 'react'
import { SectionHeader } from '../components/SectionHeader'
import { FollowUpManager } from './FollowUpManager'
import { HealthMetricGrid, MetricDetailModal } from './HealthMetrics'
import type { AppData, HealthMetricId } from '../domain/types'
import type { AppActions } from '../app/useAppData'
import { effectiveThreshold } from '../domain/logic'

export function HealthPage({ data, today, actions }: { data: AppData; today: string; actions: AppActions }) {
  const [activeMetricId, setActiveMetricId] = useState<HealthMetricId | null>(null)
  const [autoOpenForm, setAutoOpenForm] = useState(false)
  const activeMetric = data.healthMetrics.find(metric => metric.id === activeMetricId) ?? null

  const openMetric = (metricId: HealthMetricId, form = false) => { setAutoOpenForm(form); setActiveMetricId(metricId) }

  return (
    <>
      <SectionHeader eyebrow="长期档案 · 慢性病照护" title="健康档案与复诊提醒" description="复诊与指标只作个人日程与记录，不提供医疗建议；阈值可自行设置。" />
      <FollowUpManager followUps={data.followUps} today={today} actions={actions} />
      <section className="metric-block">
        <div className="card-heading metric-block-heading">
          <div><p className="eyebrow">身体观察</p><h2>六类核心指标</h2></div>
          <p className="manager-hint">点击指标卡查看详情、历史与趋势；最新一条真实记录会自动显示在卡片上。</p>
        </div>
        <HealthMetricGrid metrics={data.healthMetrics} records={data.healthRecords} thresholds={data.healthThresholds} onOpen={metricId => openMetric(metricId)} />
      </section>
      {activeMetric && (
        <MetricDetailModal
          metric={activeMetric}
          records={data.healthRecords}
          threshold={effectiveThreshold(data.healthThresholds, activeMetric.id)}
          autoOpenForm={autoOpenForm}
          onClose={() => setActiveMetricId(null)}
          onSaveRecord={actions.saveHealthRecord}
          onRemoveRecord={actions.removeHealthRecord}
          onSaveThreshold={actions.saveThreshold}
          onResetThreshold={actions.resetThreshold}
        />
      )}
    </>
  )
}
