import { ShieldCheck } from 'lucide-react'
import { SectionHeader } from '../components/SectionHeader'
import { MedicationPanel } from './MedicationPanel'
import { MedicationManager } from './MedicationManager'
import { MedicationHistory } from './MedicationHistory'
import type { AppData } from '../domain/types'
import type { AppActions } from '../app/useAppData'

export function MedicationPage({ data, today, actions }: { data: AppData; today: string; actions: AppActions }) {
  return (
    <>
      <SectionHeader eyebrow="长效规则 · 每日按时服药" title="服药管理与每日打卡" description="药物、服药计划与每日记录都只保存在本地浏览器；停用不会影响历史记录。" action={<span className="quiet-badge"><ShieldCheck size={17} /> 本地数据 · 可导出备份</span>} />
      <MedicationPanel schedules={data.schedules} medications={data.medications} logs={data.medicationLogs} today={today} onToggle={actions.toggleMedication} />
      <MedicationManager medications={data.medications} schedules={data.schedules} logs={data.medicationLogs} today={today} actions={actions} />
      <MedicationHistory schedules={data.schedules} medications={data.medications} logs={data.medicationLogs} today={today} onToggle={actions.toggleMedication} />
    </>
  )
}
