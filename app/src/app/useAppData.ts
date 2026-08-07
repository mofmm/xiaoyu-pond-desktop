import { useRef, useState } from 'react'
import type { AppData, AppPage, FollowUpReminder, HealthMetricId, HealthRecord, HealthThreshold, JournalEntry, Medication, MedicationSchedule, Todo } from '../domain/types'
import { localRepository } from '../data/storage'
import { ensureDailyLogs, localDateKey, newId, removeHealthRecordById, removeJournalById, upsertHealthRecord, upsertJournal } from '../domain/logic'

export interface AppActions {
  toggleMedication: (scheduleId: string) => void
  saveMedication: (medication: Medication) => void
  setMedicationActive: (id: string, active: boolean) => void
  removeMedication: (id: string) => void
  saveSchedule: (schedule: MedicationSchedule) => void
  setScheduleActive: (id: string, active: boolean) => void
  removeSchedule: (id: string) => void
  saveTodo: (todo: Todo) => void
  toggleTodo: (id: string) => void
  removeTodo: (id: string) => void
  saveFollowUp: (followUp: FollowUpReminder) => void
  toggleFollowUp: (id: string) => void
  removeFollowUp: (id: string) => void
  saveJournal: (journal: JournalEntry) => void
  removeJournal: (id: string) => void
  saveHealthRecord: (record: HealthRecord) => void
  removeHealthRecord: (id: string) => void
  saveThreshold: (threshold: HealthThreshold) => void
  resetThreshold: (metricId: HealthMetricId) => void
  toggleModule: (page: AppPage) => void
  toggleHideCompleted: () => void
  replaceAll: (data: AppData) => void
}

export function useAppData() {
  const today = localDateKey()
  const [data, setData] = useState<AppData>(() => {
    const loaded = localRepository.load()
    const medicationLogs = ensureDailyLogs(loaded.medicationLogs, loaded.schedules, today, loaded.medications)
    if (medicationLogs.length !== loaded.medicationLogs.length) {
      const next = { ...loaded, medicationLogs }
      localRepository.save(next)
      return next
    }
    return loaded
  })
  const dataRef = useRef(data)

  // Keep one current data snapshot for event handlers. This prevents two rapid
  // actions in the same render frame from persisting competing stale closures.
  const update = (produce: (current: AppData) => AppData) => {
    const next = produce(dataRef.current)
    dataRef.current = next
    localRepository.save(next)
    setData(next)
  }

  const actions: AppActions = {
    toggleMedication: scheduleId => update(current => {
      const medicationLogs = ensureDailyLogs(current.medicationLogs, current.schedules, today, current.medications)
      const index = medicationLogs.findIndex(log => log.scheduleId === scheduleId && log.date === today)
      let nextLogs = medicationLogs
      if (index >= 0) {
        const log = medicationLogs[index]
        nextLogs = log.status === 'taken'
          ? medicationLogs.map((item, i) => (i === index ? { ...item, status: 'pending' as const, completedAt: undefined } : item))
          : medicationLogs.map((item, i) => (i === index ? { ...item, status: 'taken' as const, completedAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) } : item))
      }
      return { ...current, medicationLogs: nextLogs }
    }),

    saveMedication: medication => update(current => {
      const exists = current.medications.some(item => item.id === medication.id)
      const medications = exists
        ? current.medications.map(item => (item.id === medication.id ? medication : item))
        : [...current.medications, medication]
      return { ...current, medications }
    }),

    setMedicationActive: (id, active) => update(current => {
      const medications = current.medications.map(item => (item.id === id ? { ...item, active } : item))
      const medicationLogs = active
        ? ensureDailyLogs(current.medicationLogs, current.schedules, today, medications)
        : current.medicationLogs.filter(log => {
            if (log.date !== today || log.status !== 'pending') return true
            const schedule = current.schedules.find(item => item.id === log.scheduleId)
            return !(schedule && schedule.medicationIds.includes(id))
          })
      return { ...current, medications, medicationLogs }
    }),

    removeMedication: id => update(current => ({
      ...current,
      medications: current.medications.filter(item => item.id !== id),
      schedules: current.schedules.map(schedule => ({ ...schedule, medicationIds: schedule.medicationIds.filter(medId => medId !== id) })),
    })),

    saveSchedule: schedule => update(current => {
      const exists = current.schedules.some(item => item.id === schedule.id)
      const schedules = exists
        ? current.schedules.map(item => (item.id === schedule.id ? schedule : item))
        : [...current.schedules, schedule]
      const withLogs = { ...current, schedules }
      const medicationLogs = ensureDailyLogs(withLogs.medicationLogs, schedules, today, withLogs.medications)
      return { ...withLogs, medicationLogs }
    }),

    setScheduleActive: (id, active) => update(current => {
      const schedules = current.schedules.map(item => (item.id === id ? { ...item, active } : item))
      const medicationLogs = active
        ? ensureDailyLogs(current.medicationLogs, schedules, today, current.medications)
        : current.medicationLogs.filter(log => !(log.scheduleId === id && log.date === today && log.status === 'pending'))
      return { ...current, schedules, medicationLogs }
    }),

    removeSchedule: id => update(current => ({
      ...current,
      schedules: current.schedules.filter(item => item.id !== id),
    })),

    saveTodo: todo => update(current => {
      const exists = current.todos.some(item => item.id === todo.id)
      const todos = exists
        ? current.todos.map(item => (item.id === todo.id ? todo : item))
        : [...current.todos, todo]
      return { ...current, todos }
    }),

    toggleTodo: id => update(current => ({
      ...current,
      todos: current.todos.map(todo => (todo.id === id ? { ...todo, completed: !todo.completed, completedAt: !todo.completed ? new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) : undefined } : todo)),
    })),

    removeTodo: id => update(current => ({ ...current, todos: current.todos.filter(todo => todo.id !== id) })),

    saveFollowUp: followUp => update(current => {
      const exists = current.followUps.some(item => item.id === followUp.id)
      const followUps = exists
        ? current.followUps.map(item => (item.id === followUp.id ? followUp : item))
        : [...current.followUps, followUp]
      return { ...current, followUps }
    }),

    toggleFollowUp: id => update(current => ({
      ...current,
      followUps: current.followUps.map(item => (item.id === id ? { ...item, completed: !item.completed } : item)),
    })),

    removeFollowUp: id => update(current => ({ ...current, followUps: current.followUps.filter(item => item.id !== id) })),

    saveJournal: journal => update(current => ({
      ...current,
      journals: upsertJournal(current.journals, journal),
    })),

    removeJournal: id => update(current => ({
      ...current,
      journals: removeJournalById(current.journals, id),
    })),

    saveHealthRecord: record => update(current => ({
      ...current,
      healthRecords: upsertHealthRecord(current.healthRecords, record),
    })),

    removeHealthRecord: id => update(current => ({
      ...current,
      healthRecords: removeHealthRecordById(current.healthRecords, id),
    })),

    saveThreshold: threshold => update(current => {
      const exists = current.healthThresholds.some(item => item.metricId === threshold.metricId)
      const healthThresholds = exists
        ? current.healthThresholds.map(item => (item.metricId === threshold.metricId ? threshold : item))
        : [...current.healthThresholds, threshold]
      return { ...current, healthThresholds }
    }),

    resetThreshold: metricId => update(current => {
      const healthThresholds = current.healthThresholds.filter(item => item.metricId !== metricId)
      if (healthThresholds.length === current.healthThresholds.length) return current
      return { ...current, healthThresholds }
    }),

    toggleModule: page => update(current => {
      const hiddenModules = current.preferences.hiddenModules.includes(page)
        ? current.preferences.hiddenModules.filter(item => item !== page)
        : [...current.preferences.hiddenModules, page]
      return { ...current, preferences: { ...current.preferences, hiddenModules } }
    }),

    toggleHideCompleted: () => update(current => ({
      ...current,
      preferences: { ...current.preferences, hideCompletedTodos: !current.preferences.hideCompletedTodos },
    })),

    replaceAll: next => update(() => next),
  }

  return { data, today, actions }
}
