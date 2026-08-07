import { ArrowRight, CalendarClock, Check, HeartPulse, NotebookPen, Pill, TriangleAlert } from 'lucide-react'
import { Calendar } from '../components/Calendar'
import { MedicationPanel } from './MedicationPanel'
import { MetricTrend } from '../components/MetricTrend'
import type { AppData, AppPage } from '../domain/types'
import type { AppActions } from '../app/useAppData'
import { activeScheduleCount, deriveCalendarEvents, effectiveThreshold, followUpCountdownDays, isTodoOverdue, nextUpcomingFollowUp, takenCount } from '../domain/logic'

interface Props {
  data: AppData
  today: string
  calendarMonth: Date
  selectedDate: string
  onMonthChange: (offset: number) => void
  onSelectDate: (date: string) => void
  onNavigate: (page: AppPage) => void
  actions: AppActions
  hiddenModules: AppPage[]
  hideCompleted: boolean
}

export function HomePage({ data, today, calendarMonth, selectedDate, onMonthChange, onSelectDate, onNavigate, actions, hiddenModules, hideCompleted }: Props) {
  const hidden = (page: AppPage) => hiddenModules.includes(page)
  const showMedication = !hidden('medication')
  const showHealth = !hidden('health')
  const showJournal = !hidden('journal')
  const showTodo = !hidden('today')
  const overdueTodo = data.todos.find(todo => isTodoOverdue(todo, today))
  const overdueCount = data.todos.filter(todo => isTodoOverdue(todo, today)).length
  const completedTodos = data.todos.filter(todo => todo.completed).length
  const journal = data.journals[0]
  const followUp = nextUpcomingFollowUp(data.followUps, today)
  const totalSchedules = activeScheduleCount(data.schedules, today, data.medications)
  const takenSchedules = takenCount(data.medicationLogs, data.schedules, today, data.medications)
  const events = deriveCalendarEvents(data)
  const visibleTodos = (hideCompleted ? data.todos.filter(todo => !todo.completed) : data.todos).slice(0, 4)
  const [year, month, day] = today.split('-')

  return (
    <>
      <section className="home-greeting">
        <div>
          <p className="date-line">{year} 年 {Number(month)} 月 {Number(day)} 日 · 微晴 26°C</p>
          <h1>下午好，心境如清荷舒展</h1>
          <p>{showMedication
            ? <>今天服药进度 <b>{takenSchedules}/{totalSchedules}</b>{totalSchedules ? '，把重要的照护和小事一件件安稳完成。' : '，先安排一条服药计划，再把小事一件件安稳完成。'}</>
            : '把今天的小事一件件安稳完成，照顾好自己。'}</p>
        </div>
        <span className="lotus-seal" aria-hidden="true">荷</span>
      </section>
      {overdueTodo && <section className="overdue-alert"><TriangleAlert size={21} aria-hidden="true" /><p><b>有 {overdueCount} 项待办已逾期</b><span>“{overdueTodo.title}”已超过原定安排，请优先处理。</span></p><button onClick={() => onNavigate('today')}>查看待办</button></section>}
      <div className="home-grid">
        <div className="home-main">
          {showMedication && <MedicationPanel schedules={data.schedules} medications={data.medications} logs={data.medicationLogs} today={today} onToggle={actions.toggleMedication} compact />}
          {showHealth && (followUp ? <section className="followup-card">
            <div>
              <p className="eyebrow">近期门诊复诊</p>
              <h2>{followUp.hospital}{followUp.department ? ` · ${followUp.department}` : ''}</h2>
              <p>{followUp.doctor || '未填写医生'} · {followUp.date.slice(0, 16).replace('T', ' ')}</p>
              {followUp.prep && <small>备忘：{followUp.prep}</small>}
            </div>
            <div className="countdown"><b>{Math.max(followUpCountdownDays(followUp, today), 0)}</b><span>{followUpCountdownDays(followUp, today) > 0 ? '天后复诊' : '今天复诊'}</span></div>
            <button onClick={() => onNavigate('health')} aria-label="查看复诊提醒"><ArrowRight size={18} /></button>
          </section> : <section className="card followup-empty"><div><p className="eyebrow">近期门诊复诊</p><h2>暂无复诊安排</h2></div><button className="link-button" onClick={() => onNavigate('health')}>去新增复诊 <ArrowRight size={15} /></button></section>)}
          {showHealth && <section className="card health-summary">
            <div className="card-heading">
              <div><p className="eyebrow">身体观察</p><h2>今日核心健康指标</h2></div>
              <button className="link-button" onClick={() => onNavigate('health')}>完整档案 <ArrowRight size={15} /></button>
            </div>
            <div className="mini-metrics">{data.healthMetrics.slice(0, 3).map(metric => <MetricTrend key={metric.id} metric={metric} records={data.healthRecords} threshold={effectiveThreshold(data.healthThresholds, metric.id)} compact onOpen={() => onNavigate('health')} />)}</div>
          </section>}
        </div>
        <aside className="home-side">
          {showTodo && <section className="card todo-card">
            <div className="card-heading">
              <div><p className="eyebrow">今日安排</p><h2>今日待办事项</h2></div>
              <strong className="progress-label">已完成 {completedTodos}/{data.todos.length}</strong>
            </div>
            <div className="todo-list">
              {visibleTodos.map(todo => (
                <label key={todo.id} className={`${isTodoOverdue(todo, today) ? 'todo overdue' : 'todo'} ${todo.completed ? 'complete' : ''}`}>
                  <input type="checkbox" checked={todo.completed} onChange={() => actions.toggleTodo(todo.id)} />
                  <span className="custom-check">{todo.completed && <Check size={13} />}</span>
                  <span>{todo.title}</span>
                  {isTodoOverdue(todo, today) && <b>逾期</b>}
                </label>
              ))}
            </div>
            <button className="link-button bottom-link" onClick={() => onNavigate('today')}>进入今日看板 <ArrowRight size={15} /></button>
          </section>}
          <Calendar events={events} month={calendarMonth} selectedDate={selectedDate} today={today} onMonthChange={onMonthChange} onSelectDate={onSelectDate} onNavigate={onNavigate} />
          {showJournal && <section className="card journal-preview">
            <div className="card-heading">
              <div><p className="eyebrow">手账纸页</p><h2>最新微光日记</h2></div>
              <button className="icon-action" onClick={() => onNavigate('journal')} aria-label="打开微光日记"><NotebookPen size={17} /></button>
            </div>
            {journal ? <><p>{journal.content}</p><div>{journal.tags.map(tag => <span className="tag" key={tag}>#{tag}</span>)}</div></> : <p className="empty-note">还没有日记，写一段今天的微光。</p>}
          </section>}
        </aside>
      </div>
      <div className="module-shortcuts" aria-label="模块快捷入口">
        {showMedication && <button onClick={() => onNavigate('medication')}><Pill size={18} />安心服药</button>}
        {showTodo && <button onClick={() => onNavigate('today')}><CalendarClock size={18} />今日流</button>}
        {showHealth && <button onClick={() => onNavigate('health')}><HeartPulse size={18} />健康档案</button>}
      </div>
    </>
  )
}
