import { FilterX, Plus, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { SectionHeader } from '../components/SectionHeader'
import { Field } from '../components/Field'
import { InlineConfirm } from '../components/InlineConfirm'
import { Modal } from '../components/Modal'
import type { JournalEntry, JournalMood } from '../domain/types'
import { JOURNAL_MOODS } from '../domain/types'
import { filterJournals, monthKey, newId, normalizeTags, sortJournalsDesc } from '../domain/logic'

function pad(n: number) { return String(n).padStart(2, '0') }
function nowLocalDateTime(): string {
  const date = new Date()
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
export function formatJournalTime(dateTime: string): string {
  return `${dateTime.slice(0, 10)} ${dateTime.slice(11, 16)}`
}

export function DiaryPage({ entries, onOpenEditor, editorTarget, onCloseEditor, onSaveJournal, onRemoveJournal, highlightId }: {
  entries: JournalEntry[]
  onOpenEditor: (entry?: JournalEntry) => void
  editorTarget: JournalEntry | 'new' | null
  onCloseEditor: () => void
  onSaveJournal: (entry: JournalEntry) => void
  onRemoveJournal: (id: string) => void
  highlightId?: string | null
}) {
  const [query, setQuery] = useState('')
  const [mood, setMood] = useState<JournalMood>('')
  const [tag, setTag] = useState('')
  const [month, setMonth] = useState('')

  const sorted = sortJournalsDesc(entries)
  const months = useMemo(() => [...new Set(entries.map(entry => entry.createdAt.slice(0, 7)))].sort().reverse(), [entries])
  const allTags = useMemo(() => [...new Set(entries.flatMap(entry => entry.tags))].sort((a, b) => a.localeCompare(b, 'zh-CN')), [entries])
  const filtered = useMemo(() => sortJournalsDesc(filterJournals(entries, { query, mood, tag, month })), [entries, query, mood, tag, month])

  const hasFilters = Boolean(query.trim() || mood || tag || month)
  const clearFilters = () => { setQuery(''); setMood(''); setTag(''); setMonth('') }

  useEffect(() => {
    if (!highlightId) return
    const target = document.querySelector(`[data-journal-id="${highlightId}"]`)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      target.classList.add('journal-flash')
    }
  }, [highlightId])

  return (
    <>
      <SectionHeader eyebrow="温润私密 · 手账留痕" title="微光日记" description={`给生活的片段留一行文字。当前共 ${entries.length} 篇。`} />
      <div className="diary-toolbar">
        <button className="primary-button" onClick={() => onOpenEditor()}><Plus size={16} /> 写日记</button>
        <label className="diary-search"><Search size={14} /><input aria-label="搜索日记" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索正文或标签……" /></label>
        <select className="text-input diary-filter" aria-label="心情筛选" value={mood} onChange={event => setMood(event.target.value as JournalMood)}>
          <option value="">全部心情</option>
          {JOURNAL_MOODS.map(item => <option value={item} key={item}>{item}</option>)}
        </select>
        <select className="text-input diary-filter" aria-label="标签筛选" value={tag} onChange={event => setTag(event.target.value)}>
          <option value="">全部标签</option>
          {allTags.map(item => <option value={item} key={item}>#{item}</option>)}
        </select>
        <select className="text-input diary-filter" aria-label="月份筛选" value={month} onChange={event => setMonth(event.target.value)}>
          <option value="">全部月份</option>
          {months.map(item => <option value={item} key={item}>{item}</option>)}
        </select>
        {hasFilters && <button className="secondary-button" onClick={clearFilters}><FilterX size={14} /> 清除筛选</button>}
      </div>
      <p className="diary-match-count" role="status">匹配 {filtered.length} 篇 {hasFilters ? `（共 ${entries.length} 篇）` : ''}</p>

      {filtered.length === 0
        ? <p className="empty-note">{entries.length === 0 ? '还没有日记，写下今天的第一段微光。' : '没有符合条件的日记，试试调整筛选或关键词。'}</p>
        : <section className="journal-list">
            {filtered.map(entry => (
              <article className="journal-entry" data-journal-id={entry.id} key={entry.id}>
                <div><time>{formatJournalTime(entry.createdAt)}</time><span className="mood">心境：{entry.mood || '未记录'}</span></div>
                <p>{entry.content}</p>
                <footer>
                  {entry.tags.map(item => <span className="tag" key={item}>#{item}</span>)}
                  <span className="item-actions">
                    <button className="link-button" onClick={() => onOpenEditor(entry)}>编辑</button>
                    <InlineConfirm label="删除" message="删除后不可恢复。" onConfirm={() => onRemoveJournal(entry.id)} />
                  </span>
                </footer>
              </article>
            ))}
          </section>}

      {editorTarget && (
        <JournalEditorModal
          initial={editorTarget === 'new' ? null : editorTarget}
          allTags={allTags}
          onClose={onCloseEditor}
          onSave={entry => { onSaveJournal(entry); onCloseEditor() }}
        />
      )}
    </>
  )
}

function JournalEditorModal({ initial, allTags, onClose, onSave }: {
  initial: JournalEntry | null
  allTags: string[]
  onClose: () => void
  onSave: (entry: JournalEntry) => void
}) {
  const editing = initial !== null
  const [date, setDate] = useState(editing ? initial.createdAt : nowLocalDateTime())
  const [content, setContent] = useState(editing ? initial.content : '')
  const [mood, setMood] = useState<JournalMood>(editing ? initial.mood : '')
  const [tags, setTags] = useState<string[]>(editing ? initial.tags : [])
  const [newTag, setNewTag] = useState('')
  const [dirty, setDirty] = useState(false)

  const markDirty = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => { fn(...args); setDirty(true) }

  const addTag = () => {
    const normalized = newTag.trim()
    if (!normalized) return
    setTags(current => normalizeTags([...current, normalized]))
    setNewTag('')
    setDirty(true)
  }

  const requestClose = () => {
    if (dirty && !window.confirm('这篇日记有未保存的更改，确定放弃吗？')) return
    onClose()
  }

  const submit = () => {
    if (!content.trim()) return
    const now = new Date().toISOString()
    onSave({
      id: editing ? initial.id : newId(),
      createdAt: date,
      updatedAt: now,
      content: content.trim(),
      mood,
      tags: normalizeTags(tags),
    })
  }

  return (
    <Modal title={editing ? '编辑日记' : '写一段微光'} onClose={requestClose}
      footer={<><button className="secondary-button" onClick={requestClose}>取消</button><button className="primary-button" onClick={submit} disabled={!content.trim()}>保存</button></>}>
      <div className="form-grid">
        <Field label="日期与时间"><input className="text-input" type="datetime-local" value={date} onChange={event => { setDate(event.target.value); setDirty(true) }} /></Field>
        <Field label="此刻心情"><span className="mood-picker">{JOURNAL_MOODS.map(item => <button type="button" key={item} className={mood === item ? 'mood-option selected' : 'mood-option'} onClick={() => { setMood(item); setDirty(true) }}>{item}</button>)}</span></Field>
      </div>
      <div className="form-block">
        <Field label="正文"><textarea className="text-input journal-editor-textarea" rows={6} value={content} onChange={markDirty(event => setContent(event.target.value))} placeholder="写下今天的一点光……" /></Field>
      </div>
      <div className="form-block">
        <span className="form-label">标签</span>
        <div className="tag-editor">
          {tags.length > 0 && <div className="tag-chips">{tags.map(item => <span className="tag" key={item}>#{item}<button type="button" aria-label={`移除标签 ${item}`} onClick={() => { setTags(current => current.filter(tag => tag !== item)); setDirty(true) }}>×</button></span>)}</div>}
          <div className="tag-add-row">
            <input className="text-input" aria-label="新建标签" value={newTag} onChange={event => setNewTag(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addTag() } }} placeholder="输入标签后回车添加" />
            <button className="secondary-button" type="button" onClick={addTag}>添加</button>
          </div>
          {allTags.length > 0 && <div className="existing-tags"><span className="tag-hint">已有标签：</span>{allTags.map(item => !tags.includes(item) && <button type="button" className="tag tag-addable" key={item} onClick={() => { setTags(current => normalizeTags([...current, item])); setDirty(true) }}>#{item}</button>)}</div>}
        </div>
      </div>
    </Modal>
  )
}
