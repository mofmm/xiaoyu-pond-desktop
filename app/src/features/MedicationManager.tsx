import { Plus, Stethoscope, Tablet } from 'lucide-react'
import { useState } from 'react'
import type { Medication, MedicationLog, MedicationPeriod, MedicationSchedule } from '../domain/types'
import { newId } from '../domain/logic'
import { Field } from '../components/Field'
import { InlineConfirm } from '../components/InlineConfirm'
import { Modal } from '../components/Modal'
import type { AppActions } from '../app/useAppData'

const periodNames: Record<MedicationPeriod, string> = { morning: '早晨', noon: '中午', evening: '晚间', custom: '自定义' }

function hasMedicationHistory(medication: Medication, schedules: MedicationSchedule[], logs: MedicationLog[]): boolean {
  const linkedScheduleIds = schedules.filter(schedule => schedule.medicationIds.includes(medication.id)).map(schedule => schedule.id)
  return logs.some(log => linkedScheduleIds.includes(log.scheduleId))
}

export function MedicationManager({ medications, schedules, logs, today, actions }: {
  medications: Medication[]
  schedules: MedicationSchedule[]
  logs: MedicationLog[]
  today: string
  actions: AppActions
}) {
  const [medDraft, setMedDraft] = useState<Medication | 'new' | null>(null)
  const [scheduleDraft, setScheduleDraft] = useState<MedicationSchedule | 'new' | null>(null)

  const scheduleLabel = (schedule: MedicationSchedule) => {
    const period = schedule.period === 'custom' ? (schedule.customLabel || '自定义') : periodNames[schedule.period]
    return `${period} ${schedule.time}`
  }

  return (
    <div className="manager-grid">
      <section className="card manager-card">
        <div className="card-heading">
          <div><p className="eyebrow">药物目录</p><h2><Tablet size={18} /> 常用药物</h2></div>
          <button className="primary-button" onClick={() => setMedDraft('new')}><Plus size={16} /> 新增药物</button>
        </div>
        <p className="manager-hint">没有历史记录的药物可以永久删除；已有历史记录的药物不会丢失数据，改为「停用并保留历史」。</p>
        {medications.length === 0
          ? <p className="empty-note">还没有药物，先新增一种。</p>
          : <ul className="manager-list">
              {medications.map(medication => {
                const hasHistory = hasMedicationHistory(medication, schedules, logs)
                return (
                  <li className={`manager-item ${!medication.active ? 'inactive' : ''}`} key={medication.id}>
                    <div className="item-main">
                      <strong>{medication.name} <b>{medication.dosage}{medication.unit}</b></strong>
                      <span>{medication.note || '无备注'}</span>
                    </div>
                    <span className={`status-chip ${medication.active ? 'on' : 'off'}`}>{medication.active ? '启用' : '已停用'}</span>
                    <div className="item-actions">
                      <button className="link-button" onClick={() => setMedDraft(medication)}>编辑</button>
                      {hasHistory
                        ? medication.active
                          ? <InlineConfirm label="停用并保留历史" message="历史服药记录会保留；停用后不再生成新的每日记录。" confirmLabel="确认停用" onConfirm={() => actions.setMedicationActive(medication.id, false)} />
                          : <button className="link-button" onClick={() => actions.setMedicationActive(medication.id, true)}>恢复</button>
                        : <>
                            <button className="link-button" onClick={() => actions.setMedicationActive(medication.id, !medication.active)}>{medication.active ? '停用' : '恢复'}</button>
                            <InlineConfirm label="删除" message="该药物没有历史服药记录，删除后不可恢复。" onConfirm={() => actions.removeMedication(medication.id)} />
                          </>}
                    </div>
                  </li>
                )
              })}
            </ul>}
      </section>

      <section className="card manager-card">
        <div className="card-heading">
          <div><p className="eyebrow">服药计划</p><h2><Stethoscope size={18} /> 每日时段安排</h2></div>
          <button className="primary-button" onClick={() => setScheduleDraft('new')}><Plus size={16} /> 新增计划</button>
        </div>
        <p className="manager-hint">计划按开始/结束日期生效；到期或停用后自动停止生成新记录，历史打卡保留。</p>
        {schedules.length === 0
          ? <p className="empty-note">还没有服药计划，先新增一条。</p>
          : <ul className="manager-list">
              {schedules.map(schedule => {
                const hasHistory = logs.some(log => log.scheduleId === schedule.id)
                return (
                  <li className={`manager-item ${!schedule.active ? 'inactive' : ''}`} key={schedule.id}>
                    <div className="item-main">
                      <strong>{scheduleLabel(schedule)}</strong>
                      <span>{schedule.instruction || '无说明'} · {schedule.medicationIds.map(id => medications.find(m => m.id === id)?.name).filter(Boolean).join('、') || '未选择药物'}</span>
                    </div>
                    <span className={`status-chip ${schedule.active ? 'on' : 'off'}`}>{schedule.active ? '启用' : '已停用'}</span>
                    <div className="item-actions">
                      <button className="link-button" onClick={() => setScheduleDraft(schedule)}>编辑</button>
                      {hasHistory
                        ? schedule.active
                          ? <InlineConfirm label="停用并保留历史" message="历史打卡记录会保留；停用后不再生成新的每日记录。" confirmLabel="确认停用" onConfirm={() => actions.setScheduleActive(schedule.id, false)} />
                          : <button className="link-button" onClick={() => actions.setScheduleActive(schedule.id, true)}>恢复</button>
                        : <>
                            <button className="link-button" onClick={() => actions.setScheduleActive(schedule.id, !schedule.active)}>{schedule.active ? '停用' : '恢复'}</button>
                            <InlineConfirm label="删除" message="该计划没有历史打卡记录，删除后不可恢复。" onConfirm={() => actions.removeSchedule(schedule.id)} />
                          </>}
                    </div>
                  </li>
                )
              })}
            </ul>}
      </section>

      {medDraft && <MedicationForm draft={medDraft} onClose={() => setMedDraft(null)} onSave={medication => { actions.saveMedication(medication); setMedDraft(null) }} />}
      {scheduleDraft && <ScheduleForm draft={scheduleDraft} medications={medications.filter(m => m.active)} today={today} sortOrder={schedules.length} onClose={() => setScheduleDraft(null)} onSave={schedule => { actions.saveSchedule(schedule); setScheduleDraft(null) }} />}
    </div>
  )
}

function MedicationForm({ draft, onClose, onSave }: { draft: Medication | 'new'; onClose: () => void; onSave: (medication: Medication) => void }) {
  const [name, setName] = useState(draft === 'new' ? '' : draft.name)
  const [dosage, setDosage] = useState(draft === 'new' ? '' : draft.dosage)
  const [unit, setUnit] = useState(draft === 'new' ? '' : draft.unit)
  const [note, setNote] = useState(draft === 'new' ? '' : (draft.note ?? ''))
  const editing = draft !== 'new'
  const submit = () => {
    if (!name.trim()) return
    onSave({
      id: editing ? draft.id : newId(),
      name: name.trim(),
      dosage: dosage.trim(),
      unit: unit.trim(),
      note: note.trim() || undefined,
      active: editing ? draft.active : true,
      createdAt: editing ? draft.createdAt : new Date().toISOString(),
    })
  }
  return (
    <Modal title={editing ? '编辑药物' : '新增药物'} onClose={onClose}
      footer={<><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" onClick={submit} disabled={!name.trim()}>保存药物</button></>}>
      <div className="form-grid">
        <Field label="药物名称"><input className="text-input" value={name} onChange={event => setName(event.target.value)} placeholder="如：维生素 D3" /></Field>
        <Field label="单次剂量" hint="仅记录，不做计算"><input className="text-input" value={dosage} onChange={event => setDosage(event.target.value)} placeholder="如：1" /></Field>
        <Field label="单位"><input className="text-input" value={unit} onChange={event => setUnit(event.target.value)} placeholder="粒 / 片 / ml" /></Field>
        <Field label="备注"><textarea className="text-input" rows={2} value={note} onChange={event => setNote(event.target.value)} placeholder="如：餐后温水送服" /></Field>
      </div>
    </Modal>
  )
}

function ScheduleForm({ draft, medications, today, sortOrder, onClose, onSave }: {
  draft: MedicationSchedule | 'new'
  medications: Medication[]
  today: string
  sortOrder: number
  onClose: () => void
  onSave: (schedule: MedicationSchedule) => void
}) {
  const editing = draft !== 'new'
  const [period, setPeriod] = useState<MedicationPeriod>(editing ? draft.period : 'morning')
  const [customLabel, setCustomLabel] = useState(editing ? (draft.customLabel ?? '') : '')
  const [time, setTime] = useState(editing ? draft.time : '08:00')
  const [instruction, setInstruction] = useState(editing ? draft.instruction : '')
  const [startDate, setStartDate] = useState(editing ? draft.startDate : today)
  const [endDate, setEndDate] = useState(editing ? (draft.endDate ?? '') : '')
  const [active, setActive] = useState(editing ? draft.active : true)
  const [medicationIds, setMedicationIds] = useState<string[]>(editing ? draft.medicationIds : [])

  const toggleMedication = (id: string) => setMedicationIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  const submit = () => {
    if (!time) return
    onSave({
      id: editing ? draft.id : newId(),
      period,
      customLabel: period === 'custom' ? (customLabel.trim() || undefined) : undefined,
      time,
      instruction: instruction.trim(),
      medicationIds,
      active,
      startDate: startDate || today,
      endDate: endDate || undefined,
      sortOrder: editing ? draft.sortOrder : sortOrder,
    })
  }
  return (
    <Modal title={editing ? '编辑服药计划' : '新增服药计划'} onClose={onClose}
      footer={<><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" onClick={submit} disabled={!time}>保存计划</button></>}>
      <div className="form-grid">
        <Field label="时段"><select className="text-input" value={period} onChange={event => setPeriod(event.target.value as MedicationPeriod)}>{Object.entries(periodNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></Field>
        {period === 'custom' && <Field label="时段名称"><input className="text-input" value={customLabel} onChange={event => setCustomLabel(event.target.value)} placeholder="如：睡前" /></Field>}
        <Field label="计划时间"><input className="text-input" type="time" value={time} onChange={event => setTime(event.target.value)} /></Field>
        <Field label="服用说明"><input className="text-input" value={instruction} onChange={event => setInstruction(event.target.value)} placeholder="如：早餐后温水送服" /></Field>
        <Field label="开始日期"><input className="text-input" type="date" value={startDate} onChange={event => setStartDate(event.target.value)} /></Field>
        <Field label="结束日期" hint="选填"><input className="text-input" type="date" value={endDate} onChange={event => setEndDate(event.target.value)} /></Field>
        <label className="switch-row form-switch"><span>启用该计划</span><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} /><i /></label>
      </div>
      <div className="form-block">
        <span className="form-label">关联药物（可多选）</span>
        {medications.length === 0
          ? <p className="empty-note">没有可用药物，请先在「常用药物」中新增。</p>
          : <div className="med-pick-list">{medications.map(medication => <label className="med-pick" key={medication.id}><input type="checkbox" checked={medicationIds.includes(medication.id)} onChange={() => toggleMedication(medication.id)} />{medication.name} <b>{medication.dosage}{medication.unit}</b></label>)}</div>}
      </div>
    </Modal>
  )
}
