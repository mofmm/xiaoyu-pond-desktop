import { Clock3 } from 'lucide-react'
import { SectionHeader } from '../components/SectionHeader'
import { TodoBoard } from './TodoBoard'
import type { AppData } from '../domain/types'
import type { AppActions } from '../app/useAppData'
import { activeSchedulesOn, logForSchedule } from '../domain/logic'

const periodNames = { morning: '早晨', noon: '中午', evening: '晚间', custom: '自定义' }

export function TodayPage({ data, today, actions, hideCompleted }: { data: AppData; today: string; actions: AppActions; hideCompleted: boolean }) {
  const stream: Array<{ time: string; text: string; done?: boolean }> = []
  for (const schedule of activeSchedulesOn(data.schedules, today, data.medications)) {
    const log = logForSchedule(data.medicationLogs, schedule.id, today)
    if (log?.status === 'taken') {
      const period = schedule.period === 'custom' ? (schedule.customLabel || '自定义') : periodNames[schedule.period]
      stream.push({ time: log.completedAt ?? '', text: `${period}服药已完成`, done: true })
    }
  }
  for (const todo of data.todos.filter(item => item.dueDate === today)) {
    stream.push({ time: '', text: `待办：${todo.title}`, done: todo.completed })
  }
  for (const journal of data.journals.filter(item => item.createdAt.slice(0, 10) === today)) {
    stream.push({ time: journal.createdAt.slice(11, 16), text: '微光日记已记录', done: true })
  }
  stream.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'))

  return (
    <>
      <SectionHeader eyebrow="把今天过得从容一些" title="今日看板" description="待办按逾期、今天、本周和长期自动分组；时间边界使用本地日期。" action={<span className="quiet-badge"><Clock3 size={17} /> 今日流 · 实时汇总</span>} />
      <div className="today-layout">
        <TodoBoard todos={data.todos} today={today} actions={actions} hideCompleted={hideCompleted} onToggleHideCompleted={actions.toggleHideCompleted} />
        <aside className="card stream-card">
          <p className="eyebrow">今日流</p>
          <h2>今天发生了什么</h2>
          {stream.length === 0
            ? <p className="empty-note">今天还没有服药、待办或日记记录。</p>
            : <ol>{stream.map((item, index) => <li key={`${item.time}-${index}`} className={item.done ? 'done' : ''}><time>{item.time || '—'}</time><span>{item.text}</span></li>)}</ol>}
          <p className="stream-note">纵向时光流由当日真实数据汇总而成，不替代手账首页。</p>
        </aside>
      </div>
    </>
  )
}
