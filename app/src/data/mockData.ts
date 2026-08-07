import { HEALTH_METRIC_DEFS, SCHEMA_VERSION } from '../domain/logic'
import type { AppData, HealthMetricId } from '../domain/types'

export const todayKey = '2026-08-05'

const stamp = '2026-08-05T08:00'

function recordRows(metricId: HealthMetricId, values: Array<{ date: string; value: number; value2?: number }>): AppData['healthRecords'] {
  return values.map((row, index) => ({
    id: `${metricId}-${index}`,
    metricId,
    date: `${row.date}T08:00`,
    value: row.value,
    value2: row.value2,
    createdAt: stamp,
    updatedAt: stamp,
  }))
}

const healthRecords: AppData['healthRecords'] = [
  ...recordRows('pressure', [
    { date: '2026-07-30', value: 132, value2: 84 },
    { date: '2026-07-31', value: 136, value2: 86 },
    { date: '2026-08-01', value: 131, value2: 82 },
    { date: '2026-08-02', value: 140, value2: 90 },
    { date: '2026-08-03', value: 138, value2: 88 },
    { date: '2026-08-04', value: 135, value2: 85 },
    { date: '2026-08-05', value: 138, value2: 86 },
  ]),
  ...recordRows('glucose', [
    { date: '2026-07-30', value: 5.4 }, { date: '2026-07-31', value: 5.2 },
    { date: '2026-08-01', value: 5.3 }, { date: '2026-08-02', value: 5.1 },
    { date: '2026-08-03', value: 5.2 }, { date: '2026-08-04', value: 5.4 },
    { date: '2026-08-05', value: 5.2 },
  ]),
  ...recordRows('sleep', [
    { date: '2026-07-30', value: 7.1 }, { date: '2026-07-31', value: 7.4 },
    { date: '2026-08-01', value: 7.3 }, { date: '2026-08-02', value: 7.8 },
    { date: '2026-08-03', value: 7.6 }, { date: '2026-08-04', value: 7.4 },
    { date: '2026-08-05', value: 7.5 },
  ]),
  ...recordRows('heartRate', [
    { date: '2026-07-30', value: 71 }, { date: '2026-07-31', value: 69 },
    { date: '2026-08-01', value: 72 }, { date: '2026-08-02', value: 70 },
    { date: '2026-08-03', value: 68 }, { date: '2026-08-04', value: 70 },
    { date: '2026-08-05', value: 69 },
  ]),
  ...recordRows('oxygen', [
    { date: '2026-07-30', value: 98 }, { date: '2026-07-31', value: 98 },
    { date: '2026-08-01', value: 97 }, { date: '2026-08-02', value: 98 },
    { date: '2026-08-03', value: 98 }, { date: '2026-08-04', value: 98 },
    { date: '2026-08-05', value: 98 },
  ]),
  ...recordRows('weight', [
    { date: '2026-07-30', value: 52.8 }, { date: '2026-07-31', value: 52.7 },
    { date: '2026-08-01', value: 52.7 }, { date: '2026-08-02', value: 52.6 },
    { date: '2026-08-03', value: 52.5 }, { date: '2026-08-04', value: 52.5 },
    { date: '2026-08-05', value: 52.4 },
  ]),
]

export const sampleData: AppData = {
  schemaVersion: SCHEMA_VERSION,
  medications: [
    { id: 'q10', name: '辅酶 Q10', dosage: '1', unit: '粒', note: '餐后温水送服', active: true, createdAt: '2026-07-01' },
    { id: 'c', name: '维生素 C', dosage: '1', unit: '片', note: '餐后温水送服', active: true, createdAt: '2026-07-01' },
    { id: 'b', name: '复合维生素 B', dosage: '1', unit: '粒', note: '午饭后 30 分钟', active: true, createdAt: '2026-07-01' },
    { id: 'd3', name: '碳酸钙 D3', dosage: '1', unit: '片', note: '睡前半小时服用', active: true, createdAt: '2026-07-01' },
    { id: 'melatonin', name: '褪黑素', dosage: '0.5', unit: '片', note: '睡前半小时服用', active: true, createdAt: '2026-07-01' },
  ],
  schedules: [
    { id: 'morning', period: 'morning', time: '08:00', instruction: '早餐后温水送服', medicationIds: ['q10', 'c'], active: true, startDate: '2026-07-01', sortOrder: 0 },
    { id: 'noon', period: 'noon', time: '12:30', instruction: '午饭后 30 分钟服用', medicationIds: ['b'], active: true, startDate: '2026-07-01', sortOrder: 1 },
    { id: 'evening', period: 'evening', time: '20:30', instruction: '睡前半小时服用', medicationIds: ['d3', 'melatonin'], active: true, startDate: '2026-07-01', sortOrder: 2 },
  ],
  medicationLogs: [
    { id: 'log-morning-0804', scheduleId: 'morning', date: '2026-08-04', status: 'taken', completedAt: '08:20' },
    { id: 'log-noon-0804', scheduleId: 'noon', date: '2026-08-04', status: 'pending' },
    { id: 'log-morning-0805', scheduleId: 'morning', date: todayKey, status: 'taken', completedAt: '08:15' },
  ],
  todos: [
    { id: 'appointment', title: '预约下周三华山医院心内科专家号', note: '提前在公众号挂专家号，带好既往记录。', dueDate: '2026-08-04', priority: 'high', completed: false, createdAt: '2026-08-01' },
    { id: 'pressure', title: '整理本周晨起血压测定记录表', note: '复诊前填好近两周数据。', dueDate: todayKey, priority: 'high', completed: false, createdAt: '2026-08-03' },
    { id: 'walk', title: '傍晚沿荷花池步道散步 30 分钟', dueDate: todayKey, priority: 'medium', completed: false, createdAt: '2026-08-04' },
    { id: 'organize', title: '补充医药箱透气纱布与无菌棉签', dueDate: '2026-08-08', priority: 'low', completed: false, createdAt: '2026-08-04' },
    { id: 'review', title: '周日回看本周的身体节奏', dueDate: '2026-08-10', priority: 'medium', completed: false, createdAt: '2026-08-04' },
  ],
  journals: [
    { id: 'j1', createdAt: '2026-08-05T16:20', mood: '宁静', tags: ['小院日常', '喝茶', '养心'], content: '今天微凉，院子里几株新荷抽出了小芽叶。午后煮了一壶老白茶，坐在檐下听风吹荷叶的沙沙声，心绪慢慢沉静下来。' },
    { id: 'j2', createdAt: '2026-08-04T21:10', mood: '舒畅', tags: ['身体观察', '散步', '睡眠'], content: '昨夜睡眠质量不错。早晨头昏的胀感基本消退，晚饭后在荷塘边散步，月色皎洁，日子充实而安心。' },
  ],
  healthMetrics: HEALTH_METRIC_DEFS.map(metric => ({ ...metric })),
  healthRecords,
  healthThresholds: [],
  followUps: [
    { id: 'f1', hospital: '华山医院', department: '心血管内科', doctor: '张教授（专家门诊）', date: '2026-08-10T09:30', prep: '请带好近两周晨起血压记录表与体检报告原件。', note: '重点关注血压与心率变化。', completed: false, createdAt: '2026-07-20' },
  ],
  preferences: { hiddenModules: [], colorMode: 'warm', hideCompletedTodos: false },
}
