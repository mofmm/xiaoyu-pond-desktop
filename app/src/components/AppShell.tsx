import { BookOpen, CalendarDays, Flower2, HeartPulse, House, Menu, Pill, Settings, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AppPage } from '../domain/types'

const navItems: { id: AppPage; label: string; icon: typeof House }[] = [
  { id: 'home', label: '首页', icon: House }, { id: 'medication', label: '安心服药', icon: Pill },
  { id: 'today', label: '今日看板', icon: CalendarDays }, { id: 'journal', label: '微光日记', icon: BookOpen },
  { id: 'health', label: '健康档案', icon: HeartPulse }, { id: 'settings', label: '设置', icon: Settings },
]

interface Props { activePage: AppPage; hiddenModules: AppPage[]; onNavigate: (page: AppPage) => void; onWriteJournal: () => void; children: ReactNode }

export function AppShell({ activePage, hiddenModules, onNavigate, onWriteJournal, children }: Props) {
  const visible = navItems.filter(item => !hiddenModules.includes(item.id))
  const tabs = visible.filter(item => item.id !== 'settings')
  const showJournalAction = !hiddenModules.includes('journal')
  return <div className="app-shell">
    <header className="site-header">
      <div className="shell header-inner">
        <button className="brand" onClick={() => onNavigate('home')} aria-label="返回首页">
          <span className="brand-mark"><Flower2 size={20} aria-hidden="true" /></span>
          <span><strong>小鱼荷塘</strong><small>温润私密的生活与健康手账</small></span>
        </button>
        <nav className="desktop-nav" aria-label="主导航">
          {visible.map(({ id, label, icon: Icon }) => <button key={id} className={activePage === id ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate(id)}><Icon size={16} aria-hidden="true" />{label}</button>)}
        </nav>
        {showJournalAction && <button className="header-action" onClick={onWriteJournal}><Sparkles size={16} aria-hidden="true" /> 写一段微光</button>}
      </div>
    </header>
    <main className="shell main-content">{children}</main>
    <footer className="site-footer">小鱼荷塘 · 为长期、安静的日常留一盏小灯</footer>
    <nav className="mobile-nav" aria-label="移动端导航">
      {tabs.map(({ id, label, icon: Icon }) => <button key={id} className={activePage === id ? 'mobile-nav-link active' : 'mobile-nav-link'} onClick={() => onNavigate(id)}><Icon size={19} aria-hidden="true" /><span>{label === '安心服药' ? '服药' : label}</span></button>)}
      <button className="mobile-nav-link" onClick={() => onNavigate('settings')} aria-label="打开设置"><Menu size={19} aria-hidden="true" /><span>更多</span></button>
    </nav>
  </div>
}
