import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import type { AppPage, CalendarEvent } from '../domain/types'

const labels = ['日', '一', '二', '三', '四', '五', '六']
const kindLabel = { todo: '待办', followUp: '复诊', journal: '日记' }
const kindPage: Record<keyof typeof kindLabel, AppPage> = { todo: 'today', followUp: 'health', journal: 'journal' }

function keyOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function Calendar({ events, month, selectedDate, today, onMonthChange, onSelectDate, onNavigate }: {
  events: CalendarEvent[]
  month: Date
  selectedDate: string
  today: string
  onMonthChange: (offset: number) => void
  onSelectDate: (date: string) => void
  onNavigate: (page: AppPage, refId?: string) => void
}) {
  const start = new Date(month.getFullYear(), month.getMonth(), 1)
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const cells = Array.from({ length: start.getDay() + last.getDate() }, (_, i) => (i < start.getDay() ? undefined : new Date(month.getFullYear(), month.getMonth(), i - start.getDay() + 1)))
  const selectedEvents = events.filter(event => event.date === selectedDate)

  return (
    <section className="card calendar-card" aria-label="月历">
      <div className="card-heading">
        <div><p className="eyebrow">时间安排</p><h2>{month.getFullYear()} 年 {month.getMonth() + 1} 月</h2></div>
        <div className="calendar-controls">
          <button onClick={() => onMonthChange(-1)} aria-label="上个月"><ChevronLeft size={18} /></button>
          <button onClick={() => onMonthChange(1)} aria-label="下个月"><ChevronRight size={18} /></button>
          <button className="text-button" onClick={() => { onMonthChange(0); onSelectDate(today) }}><RotateCcw size={14} />今天</button>
        </div>
      </div>
      <div className="calendar-weekdays">{labels.map(label => <span key={label}>{label}</span>)}</div>
      <div className="calendar-grid">
        {cells.map((date, index) => {
          if (!date) return <span key={`blank-${index}`} />
          const dateKey = keyOf(date)
          const dayEvents = events.filter(event => event.date === dateKey)
          return (
            <button key={dateKey} onClick={() => onSelectDate(dateKey)} className={`calendar-day ${dateKey === today ? 'today' : ''} ${dateKey === selectedDate ? 'selected' : ''} ${dayEvents.length ? 'has-events' : ''}`} aria-label={`选择 ${dateKey}`}>
              <span className="calendar-date-number">{date.getDate()}</span>
              <i className="calendar-event-markers" aria-hidden="true">{dayEvents.slice(0, 3).map(event => <b className={`calendar-${event.kind}`} key={event.id} />)}</i>
            </button>
          )
        })}
      </div>
      <div className="calendar-detail" aria-live="polite">
        <div className="calendar-detail-head"><strong>{selectedDate === today ? '今天' : selectedDate} · {selectedEvents.length ? '当天事项' : '暂无安排'}</strong>{selectedEvents.length > 0 && <span>{selectedEvents.length} 项</span>}</div>
        {selectedEvents.length === 0 && <span>选择其它日期，或新增待办 / 复诊 / 日记。</span>}
        {selectedEvents.length > 0 && <div className="calendar-detail-list">{selectedEvents.map(event => (
          <button key={event.id} className="calendar-event" onClick={() => onNavigate(kindPage[event.kind], event.refId)}>
            <i className={`dot calendar-${event.kind}`} /><span className="calendar-event-kind">{kindLabel[event.kind]}</span><span>{event.title}</span>
          </button>
        ))}</div>}
      </div>
    </section>
  )
}
