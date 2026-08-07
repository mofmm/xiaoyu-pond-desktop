import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AppData, Todo } from '../src/domain/types.ts'
import {
  buildExport,
  computeTodoGroup,
  deriveCalendarEvents,
  exportFileName,
  followUpCountdownDays,
  followUpStatusLabel,
  isFollowUpOverdue,
  isTodoOverdue,
  nextUpcomingFollowUp,
  normalizeAppData,
  SCHEMA_VERSION,
  summarize,
  validateImport,
} from '../src/domain/logic.ts'

function todo(id: string, overrides: Partial<Todo> = {}): Todo {
  return { id, title: `待办 ${id}`, dueDate: '2026-08-05', priority: 'medium', completed: false, createdAt: '2026-08-01', ...overrides }
}

function baseData(overrides: Partial<AppData> = {}): AppData {
  return normalizeAppData({
    medications: [], schedules: [], medicationLogs: [], todos: [], journals: [],
    healthMetrics: [], healthRecords: [], healthThresholds: [], followUps: [], preferences: { hiddenModules: [], colorMode: 'warm' },
    ...overrides,
  })
}

function healthRecord(id: string, date: string, value: number, value2?: number): AppData['healthRecords'][number] {
  return { id, metricId: 'pressure', date, value, value2, createdAt: '2026-08-05T08:00', updatedAt: '2026-08-05T08:00' }
}

const today = '2026-08-05'

test('待办逾期与分组由截止日期派生', () => {
  assert.equal(isTodoOverdue(todo('1', { dueDate: '2026-08-04' }), today), true)
  assert.equal(isTodoOverdue(todo('2', { dueDate: '2026-08-04', completed: true }), today), false)
  assert.equal(isTodoOverdue(todo('3', { dueDate: today }), today), false)
  assert.equal(computeTodoGroup(todo('1', { dueDate: '2026-08-04' }), today), 'overdue')
  assert.equal(computeTodoGroup(todo('2', { dueDate: today }), today), 'today')
  assert.equal(computeTodoGroup(todo('3', { dueDate: '2026-08-12' }), today), 'week')
  assert.equal(computeTodoGroup(todo('4', { dueDate: '2026-08-13' }), today), 'later')
})

test('复诊倒计时与逾期计算', () => {
  const upcoming = { id: 'f1', hospital: '华山医院', date: '2026-08-10T09:30', completed: false, createdAt: '2026-08-01' }
  assert.equal(followUpCountdownDays(upcoming, today), 5)
  assert.equal(isFollowUpOverdue(upcoming, today), false)
  assert.equal(followUpStatusLabel(upcoming, today), '5 天后')
  const overdue = { ...upcoming, date: '2026-08-04T09:30' }
  assert.equal(isFollowUpOverdue(overdue, today), true)
  assert.equal(followUpStatusLabel(overdue, today), '已逾期 1 天')
  assert.equal(followUpStatusLabel({ ...upcoming, date: today + 'T09:00' }, today), '今天复诊')
  assert.equal(followUpStatusLabel({ ...upcoming, completed: true }, today), '已完成')
  const next = nextUpcomingFollowUp([overdue, upcoming], today)
  assert.equal(next?.id, 'f1')
})

test('月历事件只由待办 / 复诊 / 日记派生', () => {
  const data = baseData({
    todos: [
      todo('a', { dueDate: today }),
      todo('b', { dueDate: today, completed: true }),
      todo('c', { dueDate: '2026-08-12' }),
    ],
    followUps: [
      { id: 'f1', hospital: '华山医院', date: '2026-08-10T09:30', completed: false, createdAt: '2026-08-01' },
      { id: 'f2', hospital: '已看', date: '2026-08-01T09:00', completed: true, createdAt: '2026-07-01' },
    ],
    journals: [{ id: 'j1', createdAt: '2026-08-05T16:20', content: '今天的微光日记片段', mood: '平静', tags: [] }],
  })
  const events = deriveCalendarEvents(data)
  const kinds = events.map(event => `${event.kind}:${event.refId}`)
  assert.ok(kinds.includes('todo:a'))
  assert.ok(!kinds.includes('todo:b'))
  assert.ok(kinds.includes('todo:c'))
  assert.ok(kinds.includes('followUp:f1'))
  assert.ok(!kinds.includes('followUp:f2'))
  assert.ok(kinds.some(kind => kind.startsWith('journal:j1')))
  assert.equal(events.every(event => event.date.length === 10), true)
})

test('导出结构包含应用名 / 版本 / 导出时间 / 数据', () => {
  const data = baseData({ todos: [todo('a')] })
  const env = buildExport(data)
  assert.equal(env.app, 'xiaoyu-pond')
  assert.equal(env.schemaVersion, SCHEMA_VERSION)
  assert.ok(env.exportedAt)
  assert.equal(env.data.schemaVersion, SCHEMA_VERSION)
  assert.equal(env.data.todos.length, 1)
  assert.match(exportFileName(), /^xiaoyu-pond-schema-v2-\d{8}-\d{4}\.json$/)
})

test('合法导入：接受完整导出信封，摘要正确', () => {
  const data = baseData({
    medications: [{ id: 'm1', name: '维生素 C', dosage: '1', unit: '片', active: true, createdAt: '2026-07-01' }],
    schedules: [{ id: 's1', period: 'morning', time: '08:00', instruction: '', medicationIds: ['m1'], active: true, startDate: '2026-07-01', sortOrder: 0 }],
    medicationLogs: [{ id: 'l1', scheduleId: 's1', date: today, status: 'pending' }],
    todos: [todo('a', { completed: false })],
    followUps: [{ id: 'f1', hospital: 'H', date: '2026-08-10T09:00', completed: false, createdAt: '2026-08-01' }],
    journals: [{ id: 'j1', createdAt: '2026-08-05T10:00', content: '一段', mood: '平静', tags: [] }],
    healthRecords: [healthRecord('r1', today, 135)],
  })
  const env = JSON.parse(JSON.stringify(buildExport(data)))
  const result = validateImport(env)
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.summary.medications, 1)
    assert.equal(result.summary.schedules, 1)
    assert.equal(result.summary.todos, 1)
    assert.equal(result.summary.followUps, 1)
    assert.equal(result.summary.journals, 1)
    assert.equal(result.summary.healthRecords, 1)
  }
})

test('非法导入被拒绝且不产生可写数据（返回 ok:false）', () => {
  assert.equal(validateImport('not-json').ok, false)
  assert.equal(validateImport(null).ok, false)
  assert.equal(validateImport([]).ok, false)
  assert.equal(validateImport({}).ok, false) // 缺版本
  assert.equal(validateImport({ schemaVersion: 99, medications: [], schedules: [], todos: [], followUps: [], journals: [], healthRecords: [] }).ok, false) // 版本过高
  assert.equal(validateImport({ schemaVersion: 0, data: {} }).ok, false)
  const missingFields = validateImport({ schemaVersion: 1, medications: [] })
  assert.equal(missingFields.ok, false)
})

test('导出 → 导入回环数据一致', () => {
  const original = baseData({
    medications: [{ id: 'm1', name: '辅酶 Q10', dosage: '1', unit: '粒', note: '餐后', active: true, createdAt: '2026-07-01' }],
    schedules: [
      { id: 's1', period: 'morning', time: '08:00', instruction: '早餐后', medicationIds: ['m1'], active: true, startDate: '2026-07-01', sortOrder: 0 },
      { id: 's2', period: 'custom', customLabel: '睡前', time: '21:00', instruction: '', medicationIds: [], active: false, startDate: '2026-07-01', sortOrder: 1 },
    ],
    medicationLogs: [
      { id: 'l1', scheduleId: 's1', date: '2026-08-04', status: 'taken', completedAt: '08:10' },
      { id: 'l2', scheduleId: 's1', date: today, status: 'pending' },
    ],
    todos: [todo('a', { dueDate: '2026-08-04', priority: 'high', note: '备注', completed: true, completedAt: '08:15' }), todo('b', { dueDate: '2026-08-12' })],
    followUps: [{ id: 'f1', hospital: '华山医院', department: '心内科', doctor: '张教授', date: '2026-08-10T09:30', prep: '带记录', note: 'n', completed: false, createdAt: '2026-08-01' }],
    journals: [{ id: 'j1', createdAt: '2026-08-05T10:00', content: '内容', mood: '宁静', tags: ['tag'] }],
    healthRecords: [healthRecord('r1', today, 135)],
  })
  const env = buildExport(original)
  const result = validateImport(JSON.parse(JSON.stringify(env)))
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.deepEqual(result.data.medications, original.medications)
    assert.deepEqual(result.data.schedules, original.schedules)
    assert.deepEqual(result.data.medicationLogs, original.medicationLogs)
    assert.deepEqual(result.data.todos, original.todos)
    assert.deepEqual(result.data.followUps, original.followUps)
    assert.deepEqual(result.data.journals, original.journals)
    assert.deepEqual(result.data.healthRecords, original.healthRecords)
  }
})

test('summarize 只统计当前有效条目', () => {
  const data = baseData({
    medications: [
      { id: 'm1', name: 'A', dosage: '1', unit: '粒', active: true, createdAt: '2026-07-01' },
      { id: 'm2', name: 'B', dosage: '1', unit: '粒', active: false, createdAt: '2026-07-01' },
    ],
    schedules: [
      { id: 's1', period: 'morning', time: '08:00', instruction: '', medicationIds: [], active: true, startDate: '2026-07-01', sortOrder: 0 },
      { id: 's2', period: 'noon', time: '12:00', instruction: '', medicationIds: [], active: false, startDate: '2026-07-01', sortOrder: 1 },
    ],
    todos: [todo('a', { completed: false }), todo('b', { completed: true })],
    followUps: [
      { id: 'f1', hospital: 'H', date: '2026-08-10T09:00', completed: false, createdAt: '2026-08-01' },
      { id: 'f2', hospital: 'H', date: '2026-08-11T09:00', completed: true, createdAt: '2026-08-01' },
    ],
    journals: [{ id: 'j1', createdAt: '2026-08-05T10:00', content: 'x', mood: '平静', tags: [] }],
    healthRecords: [healthRecord('r1', today, 135)],
  })
  const summary = summarize(data)
  assert.equal(summary.medications, 1)
  assert.equal(summary.schedules, 1)
  assert.equal(summary.todos, 1)
  assert.equal(summary.followUps, 1)
  assert.equal(summary.journals, 1)
  assert.equal(summary.healthRecords, 1)
})
