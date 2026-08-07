import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AppData, MedicationLog, MedicationSchedule } from '../src/domain/types.ts'
import {
  activeScheduleCount,
  ensureDailyLogs,
  localDateKey,
  logDisplayStatus,
  logForSchedule,
  normalizeAppData,
  scheduleActiveOn,
  takenCount,
} from '../src/domain/logic.ts'

function schedule(id: string, overrides: Partial<MedicationSchedule> = {}): MedicationSchedule {
  return { id, period: 'morning', time: '08:00', instruction: '', medicationIds: [], active: true, startDate: '2026-08-01', sortOrder: 0, ...overrides }
}

function baseData(overrides: Partial<AppData> = {}): AppData {
  return normalizeAppData({
    medications: [], schedules: [], medicationLogs: [], todos: [], journals: [],
    healthMetrics: [], healthRecords: [], followUps: [], preferences: { hiddenModules: [], colorMode: 'warm' },
    ...overrides,
  })
}

const morning = schedule('morning')
const noon = schedule('noon', { period: 'noon', time: '12:30', sortOrder: 1 })
const evening = schedule('evening', { period: 'evening', time: '20:30', sortOrder: 2 })

test('localDateKey 使用本地日期并补零', () => {
  assert.equal(localDateKey(new Date(2026, 7, 5)), '2026-08-05')
  assert.equal(localDateKey(new Date(2026, 0, 3)), '2026-01-03')
  assert.equal(localDateKey(new Date(2026, 11, 31)), '2026-12-31')
})

test('scheduleActiveOn 按开始/结束日期与启用状态判断', () => {
  assert.equal(scheduleActiveOn(schedule('a'), '2026-08-05'), true)
  assert.equal(scheduleActiveOn(schedule('a', { startDate: '2026-08-10' }), '2026-08-05'), false)
  assert.equal(scheduleActiveOn(schedule('a', { endDate: '2026-08-03' }), '2026-08-05'), false)
  assert.equal(scheduleActiveOn(schedule('a', { active: false }), '2026-08-05'), false)
})

test('ensureDailyLogs 幂等：每个生效计划当天只生成一条记录', () => {
  const schedules = [morning, noon, evening]
  const first = ensureDailyLogs([], schedules, '2026-08-05')
  assert.equal(first.length, 3)
  const second = ensureDailyLogs(first, schedules, '2026-08-05')
  assert.equal(second.length, 3)
  assert.equal(second.filter(log => log.date === '2026-08-05').length, 3)
})

test('跨日后自动进入新一天且不重复、不覆盖历史', () => {
  const schedules = [morning, noon]
  const day1 = ensureDailyLogs([], schedules, '2026-08-05')
  assert.equal(day1.filter(log => log.date === '2026-08-05').length, 2)
  const day2 = ensureDailyLogs(day1, schedules, '2026-08-06')
  assert.equal(day2.filter(log => log.date === '2026-08-06').length, 2)
  assert.equal(day2.filter(log => log.date === '2026-08-05').length, 2)
})

test('计划停用后不再生成新记录，已有记录保留', () => {
  const schedules = [morning, noon]
  const logs = ensureDailyLogs([], schedules, '2026-08-05')
  const deactivated = schedules.map(schedule => (schedule.id === 'noon' ? { ...schedule, active: false } : schedule))
  const next = ensureDailyLogs(logs, deactivated, '2026-08-06')
  assert.equal(next.filter(log => log.date === '2026-08-06').length, 1)
  assert.equal(next.filter(log => log.date === '2026-08-06' && log.scheduleId === 'morning').length, 1)
  assert.equal(next.filter(log => log.date === '2026-08-05').length, 2)
})

test('编辑今天的计划不重写历史记录', () => {
  const schedules = [morning, noon]
  const base = ensureDailyLogs([], schedules, '2026-08-04')
  const withTaken: MedicationLog[] = base.map(log => (log.scheduleId === 'morning' ? { ...log, status: 'taken', completedAt: '08:10' } : log))
  const edited = schedules.map(schedule => (schedule.id === 'noon' ? { ...schedule, time: '13:00' } : schedule))
  const today = ensureDailyLogs(withTaken, edited, '2026-08-05')
  const pastMorning = today.find(log => log.date === '2026-08-04' && log.scheduleId === 'morning')!
  assert.equal(pastMorning.status, 'taken')
  assert.equal(pastMorning.completedAt, '08:10')
  assert.equal(today.filter(log => log.date === '2026-08-04').length, 2)
})

test('打卡统计只计算当天生效计划', () => {
  const schedules = [morning, noon]
  const logs = ensureDailyLogs([], schedules, '2026-08-05')
  const logsWithTaken: MedicationLog[] = logs.map(log => (log.scheduleId === 'morning' ? { ...log, status: 'taken', completedAt: '08:10' } : log))
  assert.equal(takenCount(logsWithTaken, schedules, '2026-08-05'), 1)
  assert.equal(activeScheduleCount(schedules, '2026-08-05'), 2)
  assert.equal(logForSchedule(logsWithTaken, 'morning', '2026-08-05')?.status, 'taken')
})

test('logDisplayStatus 区分已服 / 漏服 / 待服', () => {
  const today = '2026-08-05'
  assert.equal(logDisplayStatus({ id: '1', scheduleId: 'a', date: '2026-08-04', status: 'taken', completedAt: '08:10' }, today), 'taken')
  assert.equal(logDisplayStatus({ id: '2', scheduleId: 'a', date: '2026-08-04', status: 'pending' }, today), 'missed')
  assert.equal(logDisplayStatus({ id: '3', scheduleId: 'a', date: today, status: 'pending' }, today), 'pending')
})

test('normalizeAppData 为缺失字段提供安全默认值', () => {
  const data = normalizeAppData({
    medications: [{ name: '维生素 D' }],
    schedules: [{ id: 's1', period: 'noon', time: '12:00' }],
    todos: [{ title: '一件事', dueDate: '2026-08-05' }],
  })
  assert.equal(data.schemaVersion, 2)
  assert.equal(data.medications.length, 1)
  assert.ok(data.medications[0].id)
  assert.equal(data.medications[0].active, true)
  assert.equal(data.schedules[0].active, true)
  assert.equal(data.todos[0].priority, 'medium')
  assert.equal(data.todos[0].completed, false)
  assert.equal(data.followUps.length, 0)
  assert.equal(data.journals.length, 0)
})

test('normalizeAppData 兼容旧版字段（group 丢弃、title/clinician 映射）', () => {
  const data = normalizeAppData({
    todos: [{ id: 't1', title: '旧待办', group: 'overdue', dueDate: '2026-08-03', completed: false }],
    followUps: [{ id: 'f1', title: '华山医院 · 心血管内科', date: '2026-08-10T09:30:00', clinician: '张教授', note: '备忘' }],
  })
  assert.equal(data.todos[0].priority, 'medium')
  assert.equal(data.followUps[0].hospital, '华山医院 · 心血管内科')
  assert.equal(data.followUps[0].doctor, '张教授')
  assert.equal(data.followUps[0].completed, false)
})

test('normalizeAppData 对破坏性输入返回安全数据而非抛错', () => {
  const data = normalizeAppData(null)
  assert.equal(data.schemaVersion, 2)
  assert.equal(data.medications.length, 0)
  assert.equal(data.todos.length, 0)
  const weird = normalizeAppData({ medications: 'oops', todos: [null, 42], followUps: 'x' })
  assert.equal(weird.medications.length, 0)
  assert.equal(weird.followUps.length, 0)
  // 数组元素为 null / 数字时按默认结构兜底，而不是抛错
  assert.equal(weird.todos.length, 2)
  assert.equal(weird.todos[0].title, '未命名待办')
  assert.equal(weird.todos[1].priority, 'medium')
})

test('baseData fixture 与计数函数配合', () => {
  const data = baseData({ schedules: [morning, noon] })
  const logs = ensureDailyLogs(data.medicationLogs, data.schedules, '2026-08-05')
  assert.equal(logs.length, 2)
})
