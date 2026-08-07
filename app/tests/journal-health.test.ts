import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AppData, HealthRecord, JournalEntry } from '../src/domain/types.ts'
import {
  buildExport,
  DEFAULT_HEALTH_THRESHOLDS,
  deriveCalendarEvents,
  effectiveThreshold,
  filterJournals,
  HEALTH_METRIC_DEFS,
  limitedRecords,
  latestRecord,
  metricRecordStatus,
  migrateV1ToV2,
  normalizeAppData,
  normalizeTags,
  removeJournalById,
  sortedRecords,
  summarize,
  upsertHealthRecord,
  upsertJournal,
  validateHealthRecordInput,
  validateImport,
  validateThreshold,
} from '../src/domain/logic.ts'

const today = '2026-08-05'

function journal(id: string, overrides: Partial<JournalEntry> = {}): JournalEntry {
  return { id, createdAt: `${today}T10:00`, content: '一段微光', mood: '平静', tags: ['日常'], ...overrides }
}

function hr(id: string, overrides: Partial<HealthRecord> = {}): HealthRecord {
  return { id, metricId: 'glucose', date: `${today}T08:00`, value: 5.2, createdAt: '2026-08-05T08:00', updatedAt: '2026-08-05T08:00', ...overrides }
}

type V1Metric = { id: string; label: string; unit: string; reference: string; status: string; values: number[] }
type V1AppData = AppData & { healthMetrics: V1Metric[] }

function v1Fixture(): V1AppData {
  return {
    schemaVersion: 1,
    medications: [{ id: 'm1', name: '维生素 C', dosage: '1', unit: '片', active: true, createdAt: '2026-07-01' }],
    schedules: [{ id: 's1', period: 'morning', time: '08:00', instruction: '', medicationIds: ['m1'], active: true, startDate: '2026-07-01', sortOrder: 0 }],
    medicationLogs: [{ id: 'l1', scheduleId: 's1', date: today, status: 'pending' }],
    todos: [{ id: 't1', title: '一件事', dueDate: today, priority: 'medium', completed: false, createdAt: '2026-08-01' }],
    journals: [{ id: 'j1', createdAt: `${today}T10:00`, content: '旧日记', mood: '宁静', tags: ['旧'] }],
    healthMetrics: [
      { id: 'pressure', label: '晨起血压', unit: 'mmHg', reference: '< 120/80', status: 'attention', values: [132, 138] },
      { id: 'glucose', label: '空腹血糖', unit: 'mmol/L', reference: '3.9 – 6.1', status: 'normal', values: [5.4, 5.2] },
    ],
    healthRecords: [],
    healthThresholds: [],
    followUps: [{ id: 'f1', hospital: '华山医院', date: '2026-08-10T09:30', completed: false, createdAt: '2026-08-01' }],
    preferences: { hiddenModules: [], colorMode: 'warm', hideCompletedTodos: false },
  }
}

const fixtureJournals = () => v1Fixture().journals.map(journal => ({ id: journal.id, createdAt: journal.createdAt, content: journal.content, mood: journal.mood, tags: journal.tags }))

test('v1 → v2 迁移保留 D1 数据并把旧示例值转成健康记录', () => {
  const migrated = migrateV1ToV2(v1Fixture())
  assert.equal(migrated.schemaVersion, 2)
  assert.equal(migrated.medications.length, 1)
  assert.equal(migrated.schedules.length, 1)
  assert.equal(migrated.medicationLogs.length, 1)
  assert.equal(migrated.todos.length, 1)
  assert.equal(migrated.followUps.length, 1)
  assert.equal(migrated.preferences.hideCompletedTodos, false)
  assert.deepEqual(migrated.journals.map(journal => ({ id: journal.id, createdAt: journal.createdAt, content: journal.content, mood: journal.mood, tags: journal.tags })), fixtureJournals())
  // 两条 pressure + 两条 glucose 值被转成 4 条健康记录
  assert.equal(migrated.healthRecords.length, 4)
  assert.equal(migrated.healthRecords.filter(r => r.metricId === 'pressure').length, 2)
  // healthMetrics 变成六项固定定义，不含 values / status
  assert.equal(migrated.healthMetrics.length, 6)
  assert.equal(migrated.healthMetrics[0].id, 'pressure')
  assert.ok(!('values' in migrated.healthMetrics[0]))
  assert.equal(migrated.healthThresholds.length, 0)
})

test('v1 → v2 迁移幂等：再次迁移不重复生成记录', () => {
  const once = migrateV1ToV2(v1Fixture())
  const twice = migrateV1ToV2(once)
  assert.equal(twice.healthRecords.length, once.healthRecords.length)
})

test('已有健康记录的 v1 数据不重复生成迁移记录', () => {
  const fixture = v1Fixture()
  fixture.healthRecords = [hr('existing', { metricId: 'pressure', value: 135 })]
  const migrated = migrateV1ToV2(fixture)
  assert.equal(migrated.healthRecords.length, 1)
  assert.equal(migrated.healthRecords[0].id, 'existing')
})

test('日记新增、编辑、删除', () => {
  const added = upsertJournal([], journal('a', { createdAt: `${today}T09:00` }))
  assert.equal(added.length, 1)
  assert.equal(added[0].content, '一段微光')
  const updated = upsertJournal(added, journal('a', { createdAt: `${today}T09:00`, content: '修改后', mood: '开心', tags: ['新'] }))
  assert.equal(updated.length, 1)
  assert.equal(updated[0].content, '修改后')
  assert.equal(updated[0].mood, '开心')
  const removed = removeJournalById(updated, 'a')
  assert.equal(removed.length, 0)
})

test('标签去重：去除首尾空格、空标签与完全重复', () => {
  assert.deepEqual(normalizeTags([' 睡眠 ', '', '睡眠', '散步', '散步']), ['睡眠', '散步'])
  assert.deepEqual(normalizeTags([]), [])
  assert.deepEqual(normalizeTags(['   ']), [])
})

test('心情归一化：合法值保留，非法与缺失显示为空', () => {
  const ok = normalizeAppData({ journals: [journal('a', { mood: '低落' })] })
  assert.equal(ok.journals[0].mood, '低落')
  const bad = normalizeAppData({ journals: [{ id: 'b', createdAt: `${today}T10:00`, content: 'x', mood: '心情很好' }] })
  assert.equal(bad.journals[0].mood, '')
  const missing = normalizeAppData({ journals: [{ id: 'c', createdAt: `${today}T10:00`, content: 'x' }] })
  assert.equal(missing.journals[0].mood, '')
})

test('关键词 / 心情 / 标签 / 月份筛选', () => {
  const entries = [
    journal('a', { createdAt: '2026-08-05T10:00', mood: '平静', tags: ['散步'], content: '在荷塘边散步' }),
    journal('b', { createdAt: '2026-08-04T10:00', mood: '开心', tags: ['睡眠'], content: '睡得安稳' }),
    journal('c', { createdAt: '2026-07-28T10:00', mood: '平静', tags: ['睡眠'], content: '午休' }),
  ]
  assert.equal(filterJournals(entries, { query: '散步' }).length, 1)
  assert.equal(filterJournals(entries, { query: '睡眠' }).length, 2) // 标签命中
  assert.equal(filterJournals(entries, { mood: '平静' }).length, 2)
  assert.equal(filterJournals(entries, { tag: '睡眠' }).length, 2)
  assert.equal(filterJournals(entries, { month: '2026-08' }).length, 2)
  assert.equal(filterJournals(entries, { month: '2026-07' }).length, 1)
  assert.equal(filterJournals(entries, { query: '散步', mood: '平静', month: '2026-08' }).length, 1)
  assert.equal(filterJournals(entries, { query: '不存在' }).length, 0)
})

test('日记修改日期后月历事件同步变化', () => {
  const data = normalizeAppData({ journals: [journal('j1', { createdAt: '2026-08-05T10:00' })] })
  const before = deriveCalendarEvents(data)
  assert.equal(before.some(event => event.kind === 'journal' && event.date === '2026-08-05'), true)
  const moved = { ...data, journals: [journal('j1', { createdAt: '2026-08-08T10:00' })] }
  const after = deriveCalendarEvents(moved)
  assert.equal(after.some(event => event.kind === 'journal' && event.date === '2026-08-08'), true)
  assert.equal(after.some(event => event.kind === 'journal' && event.date === '2026-08-05'), false)
})

test('六种健康指标记录的合法与非法输入', () => {
  assert.deepEqual(validateHealthRecordInput('pressure', 138, 86), [])
  assert.ok(validateHealthRecordInput('pressure', 138).length > 0) // 缺舒张压
  assert.ok(validateHealthRecordInput('pressure', 0, 86).length > 0)
  assert.deepEqual(validateHealthRecordInput('glucose', 5.2), [])
  assert.ok(validateHealthRecordInput('glucose', -1).length > 0)
  assert.deepEqual(validateHealthRecordInput('oxygen', 98), [])
  assert.ok(validateHealthRecordInput('oxygen', 101).length > 0)
  assert.deepEqual(validateHealthRecordInput('weight', 52.5), [])
  assert.deepEqual(validateHealthRecordInput('sleep', 7.5), [])
})

test('健康记录增删与最新值选择', () => {
  const records = [hr('a', { date: '2026-08-03T08:00', value: 5.4 }), hr('b', { date: '2026-08-04T08:00', value: 5.2 })]
  const latest = latestRecord(records, 'glucose')
  assert.equal(latest?.id, 'b')
  const upserted = upsertHealthRecord(records, hr('c', { date: '2026-08-05T08:00', value: 5.1 }))
  assert.equal(upserted.length, 3)
  assert.equal(latestRecord(upserted, 'glucose')?.value, 5.1)
  const edited = upsertHealthRecord(records, hr('b', { date: '2026-08-04T08:00', value: 5.0 }))
  assert.equal(edited.filter(r => r.id === 'b').length, 1)
  assert.equal(edited.find(r => r.id === 'b')?.value, 5.0)
})

test('历史排序与条数限制', () => {
  const records = Array.from({ length: 40 }, (_, i) => hr(`r${i}`, { date: `2026-08-${String((i % 28) + 1).padStart(2, '0')}T08:00`, value: i }))
  const sorted = sortedRecords(records, 'glucose')
  assert.equal(sorted.length, 40)
  assert.equal(limitedRecords(sorted).length, 30)
  assert.ok(sorted[0].date >= sorted[1].date) // 时间倒序
})

test('阈值判断与恢复默认', () => {
  const pressureRecords = [hr('p', { metricId: 'pressure', date: `${today}T08:00`, value: 145, value2: 92 })]
  const defaultThreshold = DEFAULT_HEALTH_THRESHOLDS.pressure
  assert.equal(metricRecordStatus([], 'pressure', defaultThreshold), 'unrecorded')
  assert.equal(metricRecordStatus(pressureRecords, 'pressure', defaultThreshold), 'attention')
  const normalRecords = [hr('p2', { metricId: 'pressure', date: `${today}T08:00`, value: 130, value2: 82 })]
  assert.equal(metricRecordStatus(normalRecords, 'pressure', defaultThreshold), 'normal')
  // 自定义阈值覆盖默认
  const overrides = [{ metricId: 'pressure' as const, systolicHigh: 150, diastolicHigh: 95 }]
  assert.equal(effectiveThreshold(overrides, 'pressure').systolicHigh, 150)
  assert.equal(metricRecordStatus(pressureRecords, 'pressure', effectiveThreshold(overrides, 'pressure')), 'normal')
  // 恢复默认 = 移除覆盖项
  assert.equal(effectiveThreshold([], 'pressure').systolicHigh, DEFAULT_HEALTH_THRESHOLDS.pressure.systolicHigh)
  // 下限大于上限应报错
  assert.ok(validateThreshold('pressure', { metricId: 'pressure', systolicLow: 150, systolicHigh: 140 }).length > 0)
  assert.ok(validateThreshold('glucose', { metricId: 'glucose', low: 3.9, high: 6.1 }).length === 0)
})

test('v1 文件可安全导入并迁移为 v2', () => {
  const result = validateImport({ ...v1Fixture() })
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.data.schemaVersion, 2)
    assert.equal(result.data.healthRecords.length, 4)
  }
})

test('v2 导出 → 导入回环含日记、健康记录与阈值', () => {
  const original = normalizeAppData({
    journals: [journal('j1', { mood: '开心', tags: ['散步', '睡眠'] })],
    healthRecords: [hr('p', { metricId: 'pressure', date: `${today}T08:00`, value: 138, value2: 86, note: '晨起' })],
    healthThresholds: [{ metricId: 'glucose', low: 3.9, high: 6.5 }],
  })
  const env = buildExport(original)
  assert.equal(env.schemaVersion, 2)
  const result = validateImport(JSON.parse(JSON.stringify(env)))
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.deepEqual(result.data.journals, original.journals)
    assert.deepEqual(result.data.healthRecords, original.healthRecords)
    assert.deepEqual(result.data.healthThresholds, original.healthThresholds)
    assert.equal(result.summary.journals, 1)
    assert.equal(result.summary.healthRecords, 1)
    assert.equal(result.summary.healthByMetric.pressure, 1)
  }
})

test('summarize 健康记录按六类指标分别统计', () => {
  const data = normalizeAppData({
    healthRecords: [
      hr('a', { metricId: 'pressure', value: 138, value2: 86 }),
      hr('b', { metricId: 'glucose', value: 5.2 }),
      hr('c', { metricId: 'glucose', value: 5.3 }),
    ],
  })
  const summary = summarize(data)
  assert.equal(summary.healthByMetric.pressure, 1)
  assert.equal(summary.healthByMetric.glucose, 2)
  assert.equal(summary.healthByMetric.sleep, 0)
})

test('六项固定指标定义完整', () => {
  assert.deepEqual(HEALTH_METRIC_DEFS.map(metric => metric.id), ['pressure', 'glucose', 'sleep', 'heartRate', 'oxygen', 'weight'])
})
