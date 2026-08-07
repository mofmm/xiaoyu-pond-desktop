import { Check, ListChecks, Plus } from 'lucide-react'
import { useState } from 'react'
import type { Todo, TodoPriority } from '../domain/types'
import { computeTodoGroup, isTodoOverdue, newId } from '../domain/logic'
import { Field } from '../components/Field'
import { InlineConfirm } from '../components/InlineConfirm'
import { Modal } from '../components/Modal'
import type { AppActions } from '../app/useAppData'

const groups: Array<[string, string]> = [['overdue', '逾期 / 需要优先处理'], ['today', '今天'], ['week', '本周'], ['later', '长期安排']]
const priorityLabel: Record<TodoPriority, string> = { high: '高', medium: '中', low: '低' }
const priorityHint = { high: '优先处理', medium: '一般', low: '可缓' }

export function TodoBoard({ todos, today, actions, hideCompleted, onToggleHideCompleted }: {
  todos: Todo[]
  today: string
  actions: AppActions
  hideCompleted: boolean
  onToggleHideCompleted: () => void
}) {
  const [draft, setDraft] = useState<Todo | 'new' | null>(null)
  const visible = hideCompleted ? todos.filter(todo => !todo.completed) : todos
  const completedCount = todos.filter(todo => todo.completed).length
  const overdueCount = todos.filter(todo => isTodoOverdue(todo, today)).length

  return (
    <section className="card board-card">
      <div className="card-heading">
        <div><p className="eyebrow">今日清单</p><h2><ListChecks size={20} /> 需要完成的事</h2></div>
        <div className="board-actions">
          <button className={`secondary-button ${hideCompleted ? 'active-toggle' : ''}`} onClick={onToggleHideCompleted} aria-pressed={hideCompleted}>
            {hideCompleted ? '显示已完成' : '隐藏已完成'}{completedCount > 0 && <small>（{completedCount}）</small>}
          </button>
          <button className="primary-button" onClick={() => setDraft('new')}><Plus size={16} /> 新增待办</button>
        </div>
      </div>
      {overdueCount > 0 && <p className="board-alert"><b>{overdueCount} 项待办已逾期</b>，请优先安排。</p>}
      {todos.length === 0
        ? <p className="empty-note">还没有待办，点击「新增待办」记下一件小事。</p>
        : visible.length === 0
          ? <p className="empty-note">所有待办都已完成。点击「显示已完成」可以回看并撤销。</p>
          : groups.map(([group, label]) => {
            const items = visible.filter(todo => computeTodoGroup(todo, today) === group)
            if (items.length === 0) return null
            return (
              <div className="todo-group" key={group}>
                <h3>{label}</h3>
                {items.map(todo => {
                  const overdue = isTodoOverdue(todo, today)
                  return (
                    <div className={`board-todo-row ${todo.completed ? 'complete' : ''} ${overdue ? 'overdue' : ''}`} key={todo.id}>
                      <label className="board-check">
                        <input type="checkbox" checked={todo.completed} onChange={() => actions.toggleTodo(todo.id)} aria-label={todo.title} />
                        <span className="custom-check">{todo.completed && <Check size={13} />}</span>
                      </label>
                      <div className="board-todo-main">
                        <span>{todo.title}</span>
                        {todo.note && <small>{todo.note}</small>}
                      </div>
                      <time>{todo.dueDate}</time>
                      <span className={`priority-chip ${todo.priority}`} title={priorityHint[todo.priority]}>{priorityLabel[todo.priority]}</span>
                      {overdue && <b className="overdue-tag">逾期</b>}
                      <div className="item-actions">
                        <button className="link-button" onClick={() => setDraft(todo)}>编辑</button>
                        <InlineConfirm label="删除" onConfirm={() => actions.removeTodo(todo.id)} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })}
      {draft && <TodoForm draft={draft} today={today} onClose={() => setDraft(null)} onSave={todo => { actions.saveTodo(todo); setDraft(null) }} />}
    </section>
  )
}

function TodoForm({ draft, today, onClose, onSave }: { draft: Todo | 'new'; today: string; onClose: () => void; onSave: (todo: Todo) => void }) {
  const editing = draft !== 'new'
  const [title, setTitle] = useState(editing ? draft.title : '')
  const [note, setNote] = useState(editing ? (draft.note ?? '') : '')
  const [dueDate, setDueDate] = useState(editing ? draft.dueDate : today)
  const [priority, setPriority] = useState<TodoPriority>(editing ? draft.priority : 'medium')
  const submit = () => {
    if (!title.trim()) return
    onSave({
      id: editing ? draft.id : newId(),
      title: title.trim(),
      note: note.trim() || undefined,
      dueDate,
      priority,
      completed: editing ? draft.completed : false,
      createdAt: editing ? draft.createdAt : new Date().toISOString(),
      completedAt: editing ? draft.completedAt : undefined,
    })
  }
  return (
    <Modal title={editing ? '编辑待办' : '新增待办'} onClose={onClose}
      footer={<><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" onClick={submit} disabled={!title.trim()}>保存待办</button></>}>
      <div className="form-grid">
        <Field label="标题"><input className="text-input" value={title} onChange={event => setTitle(event.target.value)} placeholder="要完成什么？" /></Field>
        <Field label="截止日期"><input className="text-input" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} /></Field>
        <Field label="优先级"><select className="text-input" value={priority} onChange={event => setPriority(event.target.value as TodoPriority)}><option value="high">高 · 优先处理</option><option value="medium">中 · 一般</option><option value="low">低 · 可缓</option></select></Field>
        <Field label="备注" hint="选填"><textarea className="text-input" rows={2} value={note} onChange={event => setNote(event.target.value)} placeholder="补充说明…" /></Field>
      </div>
    </Modal>
  )
}
