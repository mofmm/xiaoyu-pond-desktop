import { Eye, Palette } from 'lucide-react'
import { SectionHeader } from '../components/SectionHeader'
import { DataTransfer } from './DataTransfer'
import type { AppData, AppPage, UserPreferences } from '../domain/types'

const controllable: { id: AppPage; label: string }[] = [
  { id: 'medication', label: '安心服药' },
  { id: 'today', label: '今日看板' },
  { id: 'journal', label: '微光日记' },
  { id: 'health', label: '健康档案' },
]

export function SettingsPage({ data, preferences, onToggleModule, onExport, onReplace }: {
  data: AppData
  preferences: UserPreferences
  onToggleModule: (page: AppPage) => void
  onExport: () => void
  onReplace: (data: AppData) => void
}) {
  return (
    <>
      <SectionHeader eyebrow="个人工作台" title="设置与数据" description="基础配置、数据备份与迁移入口集中在这里；不展示 API Key，也不连接云端。" />
      <div className="settings-grid">
        <section className="card settings-card">
          <div className="setting-title"><Eye size={19} /><h2>模块显隐</h2></div>
          <p>保留你最常打开的页面；更改会保存在本地。</p>
          {controllable.map(item => (
            <label className="switch-row" key={item.id}>
              <span>{item.label}</span>
              <input type="checkbox" checked={!preferences.hiddenModules.includes(item.id)} onChange={() => onToggleModule(item.id)} />
              <i />
            </label>
          ))}
        </section>
        <DataTransfer data={data} onExport={onExport} onReplace={onReplace} />
        <section className="card settings-card">
          <div className="setting-title"><Palette size={19} /><h2>外观与吉祥物资源</h2></div>
          <p>当前采用温暖私人手账的固定配色。吉祥物仅保留可替换资源接口，不承担导航、成长或对话。</p>
          <button className="secondary-button" disabled>选择资源（后续实现）</button>
        </section>
      </div>
    </>
  )
}
