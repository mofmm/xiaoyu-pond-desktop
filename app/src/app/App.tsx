import { useState } from 'react'
import { AppShell } from '../components/AppShell'
import { localRepository } from '../data/storage'
import { exportFileName } from '../domain/logic'
import type { AppPage, JournalEntry } from '../domain/types'
import { useAppData } from './useAppData'
import { DiaryPage } from '../features/DiaryPage'
import { HealthPage } from '../features/HealthPage'
import { HomePage } from '../features/HomePage'
import { MedicationPage } from '../features/MedicationPage'
import { SettingsPage } from '../features/SettingsPage'
import { TodayPage } from '../features/TodayPage'

export function App() {
  const { data, today, actions } = useAppData()
  const [activePage, setActivePage] = useState<AppPage>('home')
  const [calendarMonth, setCalendarMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [selectedDate, setSelectedDate] = useState(today)
  const [journalEditor, setJournalEditor] = useState<JournalEntry | 'new' | null>(null)
  const [journalHighlight, setJournalHighlight] = useState<string | null>(null)

  const { hiddenModules, hideCompletedTodos } = data.preferences
  // 当前页面被关闭时安全回首页（首页与设置不可隐藏，始终可恢复）
  const effectivePage = hiddenModules.includes(activePage) ? 'home' : activePage

  const changeMonth = (offset: number) => setCalendarMonth(current => (offset === 0 ? new Date() : new Date(current.getFullYear(), current.getMonth() + offset, 1)))
  const exportData = () => {
    const blob = new Blob([localRepository.exportJson(data)], { type: 'application/json' })
    const href = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = href
    link.download = exportFileName()
    link.click()
    URL.revokeObjectURL(href)
  }
  const handleNavigate = (page: AppPage, refId?: string) => {
    setActivePage(page)
    setJournalHighlight(page === 'journal' && refId ? refId : null)
    if (page !== 'journal') setJournalEditor(null)
  }
  const openJournalEditor = (target: JournalEntry | 'new' = 'new') => {
    setActivePage('journal')
    setJournalEditor(target)
  }

  let page = null
  if (effectivePage === 'home') page = <HomePage data={data} today={today} calendarMonth={calendarMonth} selectedDate={selectedDate} onMonthChange={changeMonth} onSelectDate={setSelectedDate} onNavigate={handleNavigate} actions={actions} hiddenModules={hiddenModules} hideCompleted={hideCompletedTodos} />
  if (effectivePage === 'medication') page = <MedicationPage data={data} today={today} actions={actions} />
  if (effectivePage === 'today') page = <TodayPage data={data} today={today} actions={actions} hideCompleted={hideCompletedTodos} />
  if (effectivePage === 'journal') page = <DiaryPage entries={data.journals} onOpenEditor={openJournalEditor} editorTarget={journalEditor} onCloseEditor={() => setJournalEditor(null)} onSaveJournal={actions.saveJournal} onRemoveJournal={actions.removeJournal} highlightId={journalHighlight} />
  if (effectivePage === 'health') page = <HealthPage data={data} today={today} actions={actions} />
  if (effectivePage === 'settings') page = <SettingsPage data={data} preferences={data.preferences} onToggleModule={actions.toggleModule} onExport={exportData} onReplace={actions.replaceAll} />
  return <AppShell activePage={effectivePage} hiddenModules={hiddenModules} onNavigate={handleNavigate} onWriteJournal={() => openJournalEditor('new')}>{page}</AppShell>
}
