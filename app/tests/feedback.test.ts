import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Medication, MedicationSchedule } from '../src/domain/types.ts'
import { activeSchedulesOn, ensureDailyLogs, normalizeAppData } from '../src/domain/logic.ts'

const today = '2026-08-05'

function schedule(id: string, overrides: Partial<MedicationSchedule> = {}): MedicationSchedule {
  return { id, period: 'morning', time: '08:00', instruction: '', medicationIds: [], active: true, startDate: '2026-08-01', sortOrder: 0, ...overrides }
}

function medication(id: string, overrides: Partial<Medication> = {}): Medication {
  return { id, name: id, dosage: '1', unit: '片', active: true, createdAt: '2026-07-01', ...overrides }
}

test('偏好 hideCompletedTodos 默认 false 且可归一化保留', () => {
  assert.equal(normalizeAppData({}).preferences.hideCompletedTodos, false)
  assert.equal(normalizeAppData({ preferences: { hideCompletedTodos: true } }).preferences.hideCompletedTodos, true)
  assert.equal(normalizeAppData({ preferences: {} }).preferences.hideCompletedTodos, false)
})

test('药物停用后计划不再生成新记录，恢复后重新生成', () => {
  const m1 = medication('m1')
  const m2 = medication('m2')
  const schedules = [schedule('s', { medicationIds: ['m1'] })]
  const medications = [m1, m2]

  assert.equal(activeSchedulesOn(schedules, today, medications).length, 1)
  const logs = ensureDailyLogs([], schedules, today, medications)
  assert.equal(logs.length, 1)

  const deactivated = medications.map(item => (item.id === 'm1' ? { ...item, active: false } : item))
  assert.equal(activeSchedulesOn(schedules, today, deactivated).length, 0)
  const nextDay = ensureDailyLogs(logs, schedules, '2026-08-06', deactivated)
  assert.equal(nextDay.filter(log => log.date === '2026-08-06').length, 0)

  const reactivated = deactivated.map(item => ({ ...item, active: true }))
  const later = ensureDailyLogs(nextDay, schedules, '2026-08-07', reactivated)
  assert.equal(later.filter(log => log.date === '2026-08-07').length, 1)
})

test('计划引用任一已停用药物时按停用处理，全部启用才生效', () => {
  const schedules = [schedule('s', { medicationIds: ['m1', 'm2'] })]
  const medications = [medication('m1'), medication('m2', { active: false })]
  assert.equal(activeSchedulesOn(schedules, today, medications).length, 0)
  assert.equal(activeSchedulesOn(schedules, today, medications.map(item => ({ ...item, active: true }))).length, 1)
})

test('计划引用未知药物或没有药物时不因药物列表改变生效状态', () => {
  assert.equal(activeSchedulesOn([schedule('a', { medicationIds: ['ghost'] })], today, []).length, 1)
  assert.equal(activeSchedulesOn([schedule('b', { medicationIds: [] })], today, []).length, 1)
  assert.equal(activeSchedulesOn([schedule('c', { medicationIds: [] })], today, undefined).length, 1)
})

test('不传药物列表时保持原有生效逻辑（兼容旧调用）', () => {
  assert.equal(activeSchedulesOn([schedule('a', { medicationIds: ['m1'] })], today).length, 1)
  assert.equal(ensureDailyLogs([], [schedule('a', { medicationIds: ['m1'] })], today).length, 1)
})
