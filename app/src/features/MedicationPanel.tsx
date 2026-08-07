import { Check, Clock3, Pill } from 'lucide-react'
import type { Medication, MedicationLog, MedicationSchedule } from '../domain/types'
import { activeSchedulesOn, logForSchedule, takenCount } from '../domain/logic'

const periodNames = { morning: '早晨服药', noon: '中午服药', evening: '晚间服药', custom: '自定义时段' }

export function MedicationPanel({ schedules, medications, logs, today, onToggle, compact = false }: {
  schedules: MedicationSchedule[]
  medications: Medication[]
  logs: MedicationLog[]
  today: string
  onToggle: (scheduleId: string) => void
  compact?: boolean
}) {
  const active = activeSchedulesOn(schedules, today, medications)
  const completed = takenCount(logs, schedules, today, medications)
  const periodLabel = (schedule: MedicationSchedule) => schedule.period === 'custom' ? (schedule.customLabel || '自定义') : periodNames[schedule.period]

  return (
    <section className={`card medication-panel ${compact ? 'compact-panel' : ''}`}>
      <div className="card-heading">
        <div><p className="eyebrow">今日照护</p><h2>今日服药时段打卡</h2></div>
        <strong className="progress-label">{completed}/{active.length} 已完成</strong>
      </div>
      {active.length === 0
        ? <p className="empty-note">今天没有生效的服药计划。可以到「药物与计划管理」新增一条计划。</p>
        : <div className={compact ? 'schedule-list' : 'schedule-grid'}>
            {active.map(schedule => {
              const log = logForSchedule(logs, schedule.id, today)
              const done = log?.status === 'taken'
              return (
                <article className={`schedule ${done ? 'done' : ''}`} key={schedule.id}>
                  <div className="schedule-head">
                    <div>
                      <span className="schedule-period"><Clock3 size={15} />{periodLabel(schedule)} <b>{schedule.time}</b></span>
                      <p>{schedule.instruction}</p>
                    </div>
                    <button className={done ? 'check-button checked' : 'check-button'} onClick={() => onToggle(schedule.id)} aria-label={`${done ? '取消' : '完成'}${periodLabel(schedule)}打卡`}>
                      {done ? <Check size={17} /> : <Pill size={16} />}{done ? `已服 ${log?.completedAt ?? ''}` : '完成打卡'}
                    </button>
                  </div>
                  {!compact && <ul>{schedule.medicationIds.map(id => { const medicine = medications.find(item => item.id === id); return medicine ? <li key={id}>{medicine.name} <b>{medicine.dosage}{medicine.unit}</b></li> : null })}</ul>}
                </article>
              )
            })}
          </div>}
    </section>
  )
}
