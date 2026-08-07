import { History } from 'lucide-react'
import type { Medication, MedicationLog, MedicationSchedule } from '../domain/types'
import { activeSchedulesOn, logDisplayStatus, logForSchedule, recentLogDates } from '../domain/logic'

const periodNames = { morning: '早晨', noon: '中午', evening: '晚间', custom: '自定义' }
const statusLabel = { taken: '已服', missed: '漏服', pending: '待服' }

export function MedicationHistory({ schedules, medications, logs, today, onToggle }: {
  schedules: MedicationSchedule[]
  medications: Medication[]
  logs: MedicationLog[]
  today: string
  onToggle: (scheduleId: string) => void
}) {
  const dates = recentLogDates(logs, 7)
  return (
    <section className="card history-card">
      <div className="card-heading">
        <div><p className="eyebrow">服药留痕</p><h2><History size={18} /> 最近服药记录</h2></div>
        <span className="quiet-badge">最近 7 天</span>
      </div>
      {dates.length === 0
        ? <p className="empty-note">还没有服药打卡记录。完成一次今日打卡后，这里会留下留痕。</p>
        : <div className="history-groups">
            {dates.map(date => {
              const activeOnDate = activeSchedulesOn(schedules, date, medications)
              const loggedOnDate = logs.filter(log => log.date === date)
              const scheduleIds = [...new Set([...activeOnDate.map(schedule => schedule.id), ...loggedOnDate.map(log => log.scheduleId)])]
              const rows = scheduleIds.map(id => schedules.find(schedule => schedule.id === id)).filter((schedule): schedule is MedicationSchedule => Boolean(schedule))
              return (
                <div className="history-group" key={date}>
                  <h3>{date === today ? '今天' : date}</h3>
                  {rows.length === 0 && <p className="empty-note">当日暂无记录。</p>}
                  {rows.map(schedule => {
                    const log = logForSchedule(logs, schedule.id, date)
                    const status = log ? logDisplayStatus(log, today) : 'pending'
                    const period = schedule.period === 'custom' ? (schedule.customLabel || '自定义') : periodNames[schedule.period]
                    return (
                      <div className={`history-row ${status}`} key={schedule.id}>
                        <span className="history-period">{period} <b>{schedule.time}</b></span>
                        <span className="history-meds">{schedule.medicationIds.map(id => medications.find(m => m.id === id)?.name).filter(Boolean).join('、') || '—'}</span>
                        <span className={`status-chip ${status === 'taken' ? 'on' : status === 'missed' ? 'danger' : 'off'}`}>{statusLabel[status]}{status === 'taken' && log?.completedAt ? ` ${log.completedAt}` : ''}</span>
                        {date === today && status !== 'taken' && <button className="link-button" onClick={() => onToggle(schedule.id)}>补打卡</button>}
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>}
    </section>
  )
}
