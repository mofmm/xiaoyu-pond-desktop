export type AppPage = 'home' | 'medication' | 'today' | 'journal' | 'health' | 'settings'
export type MedicationPeriod = 'morning' | 'noon' | 'evening' | 'custom'
export type MedicationStatus = 'pending' | 'taken' | 'missed'
export type EventKind = 'todo' | 'followUp' | 'journal'
export type TodoPriority = 'high' | 'medium' | 'low'

export const JOURNAL_MOODS = ['平静', '宁静', '舒畅', '开心', '疲惫', '焦虑', '低落', '身体不适'] as const
export type JournalMood = (typeof JOURNAL_MOODS)[number] | ''

export type HealthMetricId = 'pressure' | 'glucose' | 'sleep' | 'heartRate' | 'oxygen' | 'weight'
export type HealthStatus = 'unrecorded' | 'normal' | 'attention'

export interface Medication {
  id: string
  name: string
  dosage: string
  unit: string
  note?: string
  active: boolean
  createdAt: string
}

export interface MedicationSchedule {
  id: string
  period: MedicationPeriod
  customLabel?: string
  time: string
  instruction: string
  medicationIds: string[]
  active: boolean
  startDate: string
  endDate?: string
  sortOrder: number
}

export interface MedicationLog {
  id: string
  scheduleId: string
  date: string
  status: MedicationStatus
  completedAt?: string
}

export interface Todo {
  id: string
  title: string
  note?: string
  dueDate: string
  priority: TodoPriority
  completed: boolean
  createdAt: string
  completedAt?: string
}

export interface FollowUpReminder {
  id: string
  hospital: string
  department?: string
  doctor?: string
  date: string
  prep?: string
  note?: string
  completed: boolean
  createdAt: string
}

export interface JournalEntry {
  id: string
  /** Local datetime `YYYY-MM-DDTHH:mm`; date part drives calendar linkage. */
  createdAt: string
  updatedAt?: string
  content: string
  mood: JournalMood
  tags: string[]
}

/** Six fixed metric definitions (general reference only, not diagnosis). */
export interface HealthMetric {
  id: HealthMetricId
  label: string
  unit: string
  reference: string
}

export interface HealthRecord {
  id: string
  metricId: HealthMetricId
  /** Local datetime `YYYY-MM-DDTHH:mm`. */
  date: string
  /** Primary value; systolic for blood pressure. */
  value: number
  /** Diastolic, blood pressure only. */
  value2?: number
  note?: string
  createdAt: string
  updatedAt: string
}

/** Personal attention thresholds. Empty record = use defaults. */
export interface HealthThreshold {
  metricId: HealthMetricId
  low?: number
  high?: number
  systolicLow?: number
  systolicHigh?: number
  diastolicLow?: number
  diastolicHigh?: number
}

export interface UserPreferences {
  hiddenModules: AppPage[]
  mascotAsset?: string
  colorMode: 'warm'
  hideCompletedTodos: boolean
}

export interface CalendarEvent {
  id: string
  date: string
  kind: EventKind
  title: string
  refId?: string
}

export interface AppData {
  schemaVersion: number
  medications: Medication[]
  schedules: MedicationSchedule[]
  medicationLogs: MedicationLog[]
  todos: Todo[]
  journals: JournalEntry[]
  healthMetrics: HealthMetric[]
  healthRecords: HealthRecord[]
  healthThresholds: HealthThreshold[]
  followUps: FollowUpReminder[]
  preferences: UserPreferences
}
