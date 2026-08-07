import { CalendarHeart, Plus } from 'lucide-react'
import { useState } from 'react'
import type { FollowUpReminder } from '../domain/types'
import { followUpCountdownDays, followUpStatusLabel, isFollowUpOverdue, newId } from '../domain/logic'
import { Field } from '../components/Field'
import { InlineConfirm } from '../components/InlineConfirm'
import { Modal } from '../components/Modal'
import type { AppActions } from '../app/useAppData'

export function FollowUpManager({ followUps, today, actions }: { followUps: FollowUpReminder[]; today: string; actions: AppActions }) {
  const [draft, setDraft] = useState<FollowUpReminder | 'new' | null>(null)
  const sorted = [...followUps].sort((a, b) => a.date.localeCompare(b.date))

  return (
    <section className="card followup-manager">
      <div className="card-heading">
        <div><p className="eyebrow">复诊提醒</p><h2><CalendarHeart size={18} /> 门诊预约与倒计时</h2></div>
        <button className="primary-button" onClick={() => setDraft('new')}><Plus size={16} /> 新增复诊</button>
      </div>
      <p className="manager-hint">仅作个人日程记录，不提供医疗建议。逾期未完成的复诊会以红色标出。</p>
      {sorted.length === 0
        ? <p className="empty-note">还没有复诊提醒，点击「新增复诊」记下下一次门诊。</p>
        : <ul className="manager-list followup-list">
            {sorted.map(followUp => {
              const overdue = isFollowUpOverdue(followUp, today)
              const days = followUpCountdownDays(followUp, today)
              return (
                <li className={`manager-item ${followUp.completed ? 'inactive' : overdue ? 'overdue' : ''}`} key={followUp.id}>
                  <div className="item-main">
                    <strong>{followUp.hospital}{followUp.department ? ` · ${followUp.department}` : ''}</strong>
                    <span>{followUp.doctor || '未填写医生'}{followUp.note ? ` · ${followUp.note}` : ''}</span>
                    {followUp.prep && <small>准备：{followUp.prep}</small>}
                  </div>
                  <span className={`status-chip ${followUp.completed ? 'off' : overdue ? 'danger' : 'on'}`}>
                    {followUp.completed ? '已完成' : overdue ? `已逾期 ${-days} 天` : followUpStatusLabel(followUp, today)}
                  </span>
                  <div className="item-actions">
                    <button className="link-button" onClick={() => actions.toggleFollowUp(followUp.id)}>{followUp.completed ? '恢复' : '完成'}</button>
                    <button className="link-button" onClick={() => setDraft(followUp)}>编辑</button>
                    <InlineConfirm label="删除" onConfirm={() => actions.removeFollowUp(followUp.id)} />
                  </div>
                </li>
              )
            })}
          </ul>}
      {draft && <FollowUpForm draft={draft} onClose={() => setDraft(null)} onSave={followUp => { actions.saveFollowUp(followUp); setDraft(null) }} />}
    </section>
  )
}

function FollowUpForm({ draft, onClose, onSave }: { draft: FollowUpReminder | 'new'; onClose: () => void; onSave: (followUp: FollowUpReminder) => void }) {
  const editing = draft !== 'new'
  const [hospital, setHospital] = useState(editing ? draft.hospital : '')
  const [department, setDepartment] = useState(editing ? (draft.department ?? '') : '')
  const [doctor, setDoctor] = useState(editing ? (draft.doctor ?? '') : '')
  const [date, setDate] = useState(editing ? draft.date : '')
  const [prep, setPrep] = useState(editing ? (draft.prep ?? '') : '')
  const [note, setNote] = useState(editing ? (draft.note ?? '') : '')
  const submit = () => {
    if (!hospital.trim() || !date) return
    onSave({
      id: editing ? draft.id : newId(),
      hospital: hospital.trim(),
      department: department.trim() || undefined,
      doctor: doctor.trim() || undefined,
      date,
      prep: prep.trim() || undefined,
      note: note.trim() || undefined,
      completed: editing ? draft.completed : false,
      createdAt: editing ? draft.createdAt : new Date().toISOString(),
    })
  }
  return (
    <Modal title={editing ? '编辑复诊提醒' : '新增复诊提醒'} onClose={onClose}
      footer={<><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" onClick={submit} disabled={!hospital.trim() || !date}>保存提醒</button></>}>
      <div className="form-grid">
        <Field label="医院 / 机构"><input className="text-input" value={hospital} onChange={event => setHospital(event.target.value)} placeholder="如：华山医院" /></Field>
        <Field label="科室" hint="选填"><input className="text-input" value={department} onChange={event => setDepartment(event.target.value)} placeholder="如：心血管内科" /></Field>
        <Field label="医生" hint="选填"><input className="text-input" value={doctor} onChange={event => setDoctor(event.target.value)} placeholder="如：张教授（专家门诊）" /></Field>
        <Field label="预约时间"><input className="text-input" type="datetime-local" value={date} onChange={event => setDate(event.target.value)} /></Field>
        <Field label="就诊准备事项" hint="选填"><textarea className="text-input" rows={2} value={prep} onChange={event => setPrep(event.target.value)} placeholder="如：带好近两周血压记录表" /></Field>
        <Field label="备注" hint="选填"><textarea className="text-input" rows={2} value={note} onChange={event => setNote(event.target.value)} placeholder="其他想记下的事" /></Field>
      </div>
    </Modal>
  )
}
