import type {
  AppData,
  CalendarEvent,
  FollowUpReminder,
  HealthMetric,
  HealthMetricId,
  HealthRecord,
  HealthStatus,
  HealthThreshold,
  JournalEntry,
  JournalMood,
  MedicationLog,
  MedicationSchedule,
  MedicationStatus,
  Todo,
  UserPreferences,
} from './types'
import { JOURNAL_MOODS } from './types.ts'

export const SCHEMA_VERSION = 2
export const APP_NAME = 'xiaoyu-pond'

// ---------- ids & local dates ----------

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Local-date key (YYYY-MM-DD). Never uses UTC to avoid off-by-one across timezones. */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseLocalDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(dateKey: string, days: number): string {
  const date = parseLocalDate(dateKey)
  date.setDate(date.getDate() + days)
  return localDateKey(date)
}

/** Whole-day distance in days from `from` to `to` (can be negative). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / 86400000)
}

// ---------- medication daily records ----------

export function scheduleActiveOn(schedule: MedicationSchedule, date: string): boolean {
  return schedule.active && schedule.startDate <= date && (!schedule.endDate || schedule.endDate >= date)
}

/** A schedule only counts when every referenced medication is still active (or none referenced). */
function scheduleMedicationsActive(schedule: MedicationSchedule, medications?: AppData['medications']): boolean {
  if (!medications || schedule.medicationIds.length === 0) return true
  return schedule.medicationIds.every(id => {
    const medication = medications.find(item => item.id === id)
    return !medication || medication.active
  })
}

export function activeSchedulesOn(schedules: MedicationSchedule[], date: string, medications?: AppData['medications']): MedicationSchedule[] {
  return schedules
    .filter(schedule => scheduleActiveOn(schedule, date) && scheduleMedicationsActive(schedule, medications))
    .sort((a, b) => a.sortOrder - b.sortOrder)
}

/**
 * Idempotent daily generation: ensures exactly one log per schedule active on `date`.
 * Never rewrites existing logs, so historical records survive plan edits.
 */
export function ensureDailyLogs(logs: MedicationLog[], schedules: MedicationSchedule[], date: string, medications?: AppData['medications']): MedicationLog[] {
  const result = [...logs]
  for (const schedule of activeSchedulesOn(schedules, date, medications)) {
    if (!result.some(log => log.scheduleId === schedule.id && log.date === date)) {
      result.push({ id: `${schedule.id}:${date}`, scheduleId: schedule.id, date, status: 'pending' })
    }
  }
  return result
}

export function logForSchedule(logs: MedicationLog[], scheduleId: string, date: string): MedicationLog | undefined {
  return logs.find(log => log.scheduleId === scheduleId && log.date === date)
}

export function takenCount(logs: MedicationLog[], schedules: MedicationSchedule[], date: string, medications?: AppData['medications']): number {
  return activeSchedulesOn(schedules, date, medications).filter(schedule => logForSchedule(logs, schedule.id, date)?.status === 'taken').length
}

export function activeScheduleCount(schedules: MedicationSchedule[], date: string, medications?: AppData['medications']): number {
  return activeSchedulesOn(schedules, date, medications).length
}

/** A pending log on a past date is shown as missed; today's pending stays pending. */
export function logDisplayStatus(log: MedicationLog, today: string): MedicationStatus {
  if (log.status === 'taken') return 'taken'
  if (log.date < today) return 'missed'
  return 'pending'
}

export function recentLogDates(logs: MedicationLog[], limit = 7): string[] {
  return [...new Set(logs.map(log => log.date))].sort().reverse().slice(0, limit)
}

// ---------- todos ----------

export type TodoGroup = 'overdue' | 'today' | 'week' | 'later'

export function computeTodoGroup(todo: Todo, today: string): TodoGroup {
  if (todo.dueDate < today) return 'overdue'
  if (todo.dueDate === today) return 'today'
  if (todo.dueDate <= addDays(today, 7)) return 'week'
  return 'later'
}

export function isTodoOverdue(todo: Todo, today: string): boolean {
  return !todo.completed && todo.dueDate < today
}

// ---------- follow-ups ----------

export function followUpCountdownDays(followUp: FollowUpReminder, today: string): number {
  return daysBetween(today, followUp.date.slice(0, 10))
}

export function isFollowUpOverdue(followUp: FollowUpReminder, today: string): boolean {
  return !followUp.completed && followUp.date.slice(0, 10) < today
}

export function followUpStatusLabel(followUp: FollowUpReminder, today: string): string {
  if (followUp.completed) return '已完成'
  const days = followUpCountdownDays(followUp, today)
  if (days < 0) return `已逾期 ${-days} 天`
  if (days === 0) return '今天复诊'
  return `${days} 天后`
}

export function nextUpcomingFollowUp(followUps: FollowUpReminder[], today: string): FollowUpReminder | undefined {
  return followUps.filter(followUp => !followUp.completed).sort((a, b) => a.date.localeCompare(b.date))[0]
}

// ---------- calendar linkage (derived, never stored twice) ----------

export function deriveCalendarEvents(data: AppData): CalendarEvent[] {
  const events: CalendarEvent[] = []
  for (const todo of data.todos) {
    if (!todo.completed) events.push({ id: `todo:${todo.id}`, date: todo.dueDate, kind: 'todo', title: todo.title, refId: todo.id })
  }
  for (const followUp of data.followUps) {
    if (!followUp.completed) events.push({ id: `fu:${followUp.id}`, date: followUp.date.slice(0, 10), kind: 'followUp', title: followUp.hospital, refId: followUp.id })
  }
  for (const journal of data.journals) {
    events.push({ id: `journal:${journal.id}`, date: journal.createdAt.slice(0, 10), kind: 'journal', title: journal.content.slice(0, 10), refId: journal.id })
  }
  return events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

// ---------- journals ----------

export interface JournalFilter {
  query?: string
  mood?: JournalMood
  tag?: string
  month?: string
}

export function sortJournalsDesc(entries: JournalEntry[]): JournalEntry[] {
  return [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function upsertJournal(entries: JournalEntry[], entry: JournalEntry): JournalEntry[] {
  const exists = entries.some(item => item.id === entry.id)
  return exists ? entries.map(item => (item.id === entry.id ? entry : item)) : [entry, ...entries]
}

export function removeJournalById(entries: JournalEntry[], id: string): JournalEntry[] {
  return entries.filter(item => item.id !== id)
}

/** Trims tags, drops empties and exact duplicates. */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of tags) {
    const tag = raw.trim()
    if (!tag) continue
    const key = tag.toLocaleLowerCase('zh-CN')
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
  }
  return result
}

export function monthKey(dateTime: string): string {
  return dateTime.slice(0, 7)
}

/** View-level filtering only; never mutates entries. */
export function filterJournals(entries: JournalEntry[], filter: JournalFilter): JournalEntry[] {
  const query = filter.query?.trim().toLocaleLowerCase('zh-CN') || undefined
  const mood = filter.mood || undefined
  const tag = filter.tag || undefined
  const month = filter.month || undefined
  return entries.filter(entry => {
    if (query) {
      const haystack = `${entry.content} ${entry.tags.join(' ')}`.toLocaleLowerCase('zh-CN')
      if (!haystack.includes(query)) return false
    }
    if (mood && entry.mood !== mood) return false
    if (tag && !entry.tags.includes(tag)) return false
    if (month && entry.createdAt.slice(0, 7) !== month) return false
    return true
  })
}

// ---------- health: metric definitions, records, thresholds ----------

export const HEALTH_METRIC_DEFS: HealthMetric[] = [
  { id: 'pressure', label: '晨起血压', unit: 'mmHg', reference: '一般参考：收缩压 < 140，舒张压 < 90' },
  { id: 'glucose', label: '空腹血糖', unit: 'mmol/L', reference: '一般参考：3.9 – 6.1' },
  { id: 'sleep', label: '睡眠时长', unit: '小时', reference: '一般参考：7 – 8 小时' },
  { id: 'heartRate', label: '静息心率', unit: 'bpm', reference: '一般参考：60 – 100' },
  { id: 'oxygen', label: '血氧饱和度', unit: '%', reference: '一般参考：≥ 95' },
  { id: 'weight', label: '体重', unit: 'kg', reference: '一般参考：随记录观察趋势' },
]

export const DEFAULT_HEALTH_THRESHOLDS: Record<HealthMetricId, HealthThreshold> = {
  pressure: { metricId: 'pressure', systolicHigh: 140, diastolicHigh: 90 },
  glucose: { metricId: 'glucose', low: 3.9, high: 6.1 },
  sleep: { metricId: 'sleep', low: 6.5 },
  heartRate: { metricId: 'heartRate', low: 50, high: 100 },
  oxygen: { metricId: 'oxygen', low: 95 },
  weight: { metricId: 'weight' },
}

export function effectiveThreshold(overrides: HealthThreshold[], metricId: HealthMetricId): HealthThreshold {
  return overrides.find(threshold => threshold.metricId === metricId) ?? DEFAULT_HEALTH_THRESHOLDS[metricId]
}

/** Validates user threshold bounds; empty array means valid. */
export function validateThreshold(metricId: HealthMetricId, threshold: HealthThreshold): string[] {
  const errors: string[] = []
  const pairs: Array<[string, number | undefined, number | undefined]> = metricId === 'pressure'
    ? [['收缩压', threshold.systolicLow, threshold.systolicHigh], ['舒张压', threshold.diastolicLow, threshold.diastolicHigh]]
    : [['数值', threshold.low, threshold.high]]
  for (const [label, low, high] of pairs) {
    if (low !== undefined && high !== undefined && low >= high) errors.push(`${label}的下限应小于上限。`)
  }
  return errors
}

export function upsertHealthRecord(records: HealthRecord[], record: HealthRecord): HealthRecord[] {
  const exists = records.some(item => item.id === record.id)
  return exists ? records.map(item => (item.id === record.id ? record : item)) : [...records, record]
}

export function removeHealthRecordById(records: HealthRecord[], id: string): HealthRecord[] {
  return records.filter(item => item.id !== id)
}

export function latestRecord(records: HealthRecord[], metricId: HealthMetricId): HealthRecord | undefined {
  return sortedRecords(records, metricId)[0]
}

export function sortedRecords(records: HealthRecord[], metricId: HealthMetricId): HealthRecord[] {
  return records.filter(record => record.metricId === metricId).sort((a, b) => b.date.localeCompare(a.date))
}

export const HISTORY_LIMIT = 30

/** Keeps the newest `limit` records so long histories stay manageable. */
export function limitedRecords(sorted: HealthRecord[], limit = HISTORY_LIMIT): HealthRecord[] {
  return sorted.slice(0, limit)
}

export function recordInAttention(record: HealthRecord, threshold: HealthThreshold): boolean {
  const outside = (value: number | undefined, low: number | undefined, high: number | undefined) =>
    (low !== undefined && value !== undefined && value <= low) || (high !== undefined && value !== undefined && value >= high)
  if (record.metricId === 'pressure') {
    return outside(record.value, threshold.systolicLow, threshold.systolicHigh)
      || outside(record.value2, threshold.diastolicLow, threshold.diastolicHigh)
  }
  return outside(record.value, threshold.low, threshold.high)
}

export function metricRecordStatus(records: HealthRecord[], metricId: HealthMetricId, threshold: HealthThreshold): HealthStatus {
  const latest = latestRecord(records, metricId)
  if (!latest) return 'unrecorded'
  return recordInAttention(latest, threshold) ? 'attention' : 'normal'
}

export function formatRecordValue(record: HealthRecord): string {
  if (record.metricId === 'pressure' && record.value2 !== undefined) return `${record.value} / ${record.value2}`
  return String(record.value)
}

export function validateHealthRecordInput(metricId: HealthMetricId, value: number, value2?: number): string[] {
  const errors: string[] = []
  const positive = (n: number) => Number.isFinite(n) && n > 0
  if (!positive(value)) errors.push('数值必须为大于 0 的数字。')
  if (metricId === 'pressure' && (!positive(value2 ?? NaN))) errors.push('血压需同时填写收缩压与舒张压。')
  if (metricId === 'oxygen' && Number.isFinite(value) && value > 100) errors.push('血氧饱和度不应超过 100%。')
  return errors
}

// ---------- export / import ----------

export interface ExportEnvelope {
  app: string
  schemaVersion: number
  exportedAt: string
  data: AppData
}

export interface ImportSummary {
  medications: number
  schedules: number
  todos: number
  followUps: number
  journals: number
  healthRecords: number
  healthByMetric: Record<HealthMetricId, number>
}

export function buildExport(data: AppData): ExportEnvelope {
  return { app: APP_NAME, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: JSON.parse(JSON.stringify(data)) as AppData }
}

export function exportFileName(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
  return `${APP_NAME}-schema-v${SCHEMA_VERSION}-${stamp}.json`
}

export function summarize(data: AppData): ImportSummary {
  const counts: Record<HealthMetricId, number> = { pressure: 0, glucose: 0, sleep: 0, heartRate: 0, oxygen: 0, weight: 0 }
  for (const record of data.healthRecords) {
    if (record.metricId in counts) counts[record.metricId]++
  }
  return {
    medications: data.medications.filter(item => item.active).length,
    schedules: data.schedules.filter(item => item.active).length,
    todos: data.todos.filter(item => !item.completed).length,
    followUps: data.followUps.filter(item => !item.completed).length,
    journals: data.journals.length,
    healthRecords: data.healthRecords.length,
    healthByMetric: counts,
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const asString = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback)
const asBool = (value: unknown, fallback = false): boolean => (typeof value === 'boolean' ? value : fallback)
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const asNumber = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined)
const isPeriod = (value: unknown): value is MedicationSchedule['period'] => value === 'morning' || value === 'noon' || value === 'evening' || value === 'custom'
const isPriority = (value: unknown): value is Todo['priority'] => value === 'high' || value === 'medium' || value === 'low'
const isHealthMetricId = (value: unknown): value is HealthMetricId => value === 'pressure' || value === 'glucose' || value === 'sleep' || value === 'heartRate' || value === 'oxygen' || value === 'weight'
const isJournalMood = (value: unknown): value is JournalMood => typeof value === 'string' && (JOURNAL_MOODS as readonly string[]).includes(value)

function normalizeHealthRecord(raw: unknown, index: number, today: string): HealthRecord {
  const r = isRecord(raw) ? raw : {}
  const value = typeof r.value === 'number' ? r.value : Number(r.value)
  const value2 = typeof r.value2 === 'number' ? r.value2 : r.value2 !== undefined ? Number(r.value2) : undefined
  const fallbackStamp = new Date().toISOString()
  return {
    id: asString(r.id) || `hr-${index}`,
    metricId: isHealthMetricId(r.metricId) ? r.metricId : 'weight',
    date: asString(r.date, `${today}T08:00`),
    value: Number.isFinite(value) ? value : 0,
    value2: Number.isFinite(value2) ? value2 : undefined,
    note: asString(r.note) || undefined,
    createdAt: asString(r.createdAt, fallbackStamp),
    updatedAt: asString(r.updatedAt, asString(r.createdAt, fallbackStamp)),
  }
}

/** v1 stored demo values per metric; converts them to dated records when no records exist yet. */
function buildRecordsFromMetricValues(rawMetrics: unknown[], today: string): HealthRecord[] {
  const records: HealthRecord[] = []
  const now = new Date().toISOString()
  for (const item of rawMetrics) {
    const r = isRecord(item) ? item : {}
    const metricId = isHealthMetricId(r.id) ? r.id : undefined
    if (!metricId) continue
    const values = asArray(r.values).map(Number).filter(Number.isFinite)
    values.forEach((value, i) => {
      const date = `${addDays(today, -(values.length - 1 - i))}T08:00`
      records.push({ id: `mig-${metricId}-${i}`, metricId, date, value, createdAt: now, updatedAt: now })
    })
  }
  return records
}

function normalizeHealthThreshold(raw: unknown): HealthThreshold | undefined {
  const r = isRecord(raw) ? raw : {}
  const metricId = isHealthMetricId(r.metricId) ? r.metricId : undefined
  if (!metricId) return undefined
  return {
    metricId,
    low: asNumber(r.low),
    high: asNumber(r.high),
    systolicLow: asNumber(r.systolicLow),
    systolicHigh: asNumber(r.systolicHigh),
    diastolicLow: asNumber(r.diastolicLow),
    diastolicHigh: asNumber(r.diastolicHigh),
  }
}

/**
 * Safe normalization with defaults. Produces schema v2 and migrates v1 data
 * (demo metric values become dated records). Never throws.
 */
export function normalizeAppData(raw: unknown): AppData {
  const record = isRecord(raw) ? raw : {}
  const incomingVersion = typeof record.schemaVersion === 'number' ? record.schemaVersion : 0
  const today = localDateKey()
  const medications = asArray(record.medications).map((item, index) => {
    const r = isRecord(item) ? item : {}
    return {
      id: asString(r.id) || `med-${index}`,
      name: asString(r.name) || `药物 ${index + 1}`,
      dosage: asString(r.dosage),
      unit: asString(r.unit),
      note: asString(r.note) || undefined,
      active: asBool(r.active, true),
      createdAt: asString(r.createdAt, today),
    }
  })
  const schedules = asArray(record.schedules).map((item, index) => {
    const r = isRecord(item) ? item : {}
    return {
      id: asString(r.id) || `sched-${index}`,
      period: isPeriod(r.period) ? r.period : 'morning',
      customLabel: asString(r.customLabel) || undefined,
      time: asString(r.time, '08:00'),
      instruction: asString(r.instruction),
      medicationIds: asArray(r.medicationIds).filter(id => typeof id === 'string'),
      active: asBool(r.active, true),
      startDate: asString(r.startDate, today),
      endDate: asString(r.endDate) || undefined,
      sortOrder: typeof r.sortOrder === 'number' ? r.sortOrder : index,
    }
  })
  const medicationLogs = asArray(record.medicationLogs).map((item, index) => {
    const r = isRecord(item) ? item : {}
    const completedAt = asString(r.completedAt) || undefined
    return {
      id: asString(r.id) || `log-${index}`,
      scheduleId: asString(r.scheduleId, ''),
      date: asString(r.date, today),
      status: (asString(r.status) as MedicationStatus) === 'taken' || asString(r.status) === 'missed' ? (asString(r.status) as MedicationStatus) : completedAt ? 'taken' : 'pending',
      completedAt,
    }
  })
  const todos = asArray(record.todos).map((item, index) => {
    const r = isRecord(item) ? item : {}
    return {
      id: asString(r.id) || `todo-${index}`,
      title: asString(r.title) || '未命名待办',
      note: asString(r.note) || undefined,
      dueDate: asString(r.dueDate, today),
      priority: isPriority(r.priority) ? r.priority : 'medium',
      completed: asBool(r.completed, false),
      createdAt: asString(r.createdAt, today),
      completedAt: asString(r.completedAt) || undefined,
    }
  })
  const journals = asArray(record.journals).map((item, index) => {
    const r = isRecord(item) ? item : {}
    return {
      id: asString(r.id) || `journal-${index}`,
      createdAt: asString(r.createdAt, new Date().toISOString()),
      updatedAt: asString(r.updatedAt) || undefined,
      content: asString(r.content),
      mood: isJournalMood(r.mood) ? r.mood : '',
      tags: asArray(r.tags).filter((tag): tag is string => typeof tag === 'string'),
    }
  })
  const healthMetrics = HEALTH_METRIC_DEFS.map(metric => ({ ...metric }))
  let healthRecords = asArray(record.healthRecords).map((item, index) => normalizeHealthRecord(item, index, today))
  if (incomingVersion < 2 && healthRecords.length === 0) {
    healthRecords = buildRecordsFromMetricValues(asArray(record.healthMetrics), today)
  }
  const healthThresholds = asArray(record.healthThresholds).map(normalizeHealthThreshold).filter((threshold): threshold is HealthThreshold => threshold !== undefined)
  const followUps = asArray(record.followUps).map((item, index) => {
    const r = isRecord(item) ? item : {}
    return {
      id: asString(r.id) || `fu-${index}`,
      hospital: asString(r.hospital) || asString(r.title),
      department: asString(r.department) || undefined,
      doctor: asString(r.doctor) || asString(r.clinician) || undefined,
      date: asString(r.date, `${today}T09:00`),
      prep: asString(r.prep) || undefined,
      note: asString(r.note) || undefined,
      completed: asBool(r.completed, false),
      createdAt: asString(r.createdAt, today),
    }
  })
  const preferencesRaw = isRecord(record.preferences) ? record.preferences : {}
  const preferences: UserPreferences = {
    hiddenModules: asArray(preferencesRaw.hiddenModules).filter((page): page is AppData['preferences']['hiddenModules'][number] => typeof page === 'string'),
    mascotAsset: asString(preferencesRaw.mascotAsset) || undefined,
    colorMode: 'warm',
    hideCompletedTodos: asBool(preferencesRaw.hideCompletedTodos, false),
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    medications,
    schedules,
    medicationLogs,
    todos,
    journals,
    healthMetrics,
    healthRecords,
    healthThresholds,
    followUps,
    preferences,
  }
}

/** Explicit v1 → v2 migration. Idempotent; preserves all D1 collections. */
export function migrateV1ToV2(data: AppData): AppData {
  return normalizeAppData({ ...data, schemaVersion: 1 })
}

export type ImportResult = { ok: true; data: AppData; summary: ImportSummary } | { ok: false; errors: string[] }

/**
 * Validates an export file (either full envelope or bare AppData).
 * Accepts current v2 and migrates valid v1 files. Never mutates storage.
 */
export function validateImport(raw: unknown): ImportResult {
  if (!isRecord(raw)) return { ok: false, errors: ['导入文件不是有效的 JSON 对象。'] }
  const payload = isRecord(raw.data) ? raw.data : raw
  if (!isRecord(payload)) return { ok: false, errors: ['文件中缺少 data 数据块。'] }
  const version = typeof payload.schemaVersion === 'number' ? payload.schemaVersion : 0
  if (version === 0) return { ok: false, errors: ['文件缺少 schema 版本号，无法安全导入。请使用本应用“导出 JSON 备份”生成的备份文件。'] }
  if (version > SCHEMA_VERSION) return { ok: false, errors: [`文件 schema 版本 ${version} 高于当前支持的 ${SCHEMA_VERSION}，请使用更新版本的应用重新导出。`] }
  const required: Array<[keyof AppData, string]> = [
    ['medications', '药物'],
    ['schedules', '服药计划'],
    ['todos', '待办'],
    ['followUps', '复诊提醒'],
    ['journals', '日记'],
    ['healthRecords', '健康记录'],
  ]
  const missing = required.filter(([key]) => payload[key] === undefined || payload[key] === null).map(([, label]) => label)
  if (missing.length) return { ok: false, errors: [`缺少必要数据字段：${missing.join('、')}。`] }
  const data = normalizeAppData(payload)
  return { ok: true, data, summary: summarize(data) }
}
