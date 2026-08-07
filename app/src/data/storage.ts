import type { AppData, JournalEntry, MedicationLog, Todo, UserPreferences } from '../domain/types'
import { buildExport, normalizeAppData, SCHEMA_VERSION } from '../domain/logic'
import { sampleData } from './mockData'

/** Single root key holds the whole AppData; versioned inside the payload. */
export const APP_DATA_KEY = 'xiaoyu-pond:app-data'
export const STORAGE_KEYS = [APP_DATA_KEY]

const legacyKeys = {
  medicationLogs: 'xiaoyu-pond:medication-logs',
  todos: 'xiaoyu-pond:todos',
  journals: 'xiaoyu-pond:journals',
  preferences: 'xiaoyu-pond:preferences',
} as const

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** Builds a v1 AppData from the pre-v1 per-collection keys; null when none exist. */
function readLegacy(): Partial<AppData> | null {
  const readCollection = <T>(key: string, fallback: T[]): T[] | undefined => {
    const raw = readStorage(key)
    if (raw === null) return undefined
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as T[]) : fallback
    } catch {
      return fallback
    }
  }
  const medicationLogs = readCollection<MedicationLog>(legacyKeys.medicationLogs, [])
  const todos = readCollection<Todo>(legacyKeys.todos, [])
  const journals = readCollection<JournalEntry>(legacyKeys.journals, [])
  const preferencesRaw = readStorage(legacyKeys.preferences)
  let preferences: UserPreferences | undefined
  if (preferencesRaw !== null) {
    try {
      preferences = JSON.parse(preferencesRaw) as UserPreferences
    } catch {
      preferences = undefined
    }
  }
  const anyPresent = medicationLogs !== undefined || todos !== undefined || journals !== undefined || preferencesRaw !== null
  if (!anyPresent) return null
  return { medicationLogs, todos, journals, preferences: preferences ?? undefined }
}

export const localRepository = {
  load(): AppData {
    const raw = readStorage(APP_DATA_KEY)
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw) as AppData
        const data = normalizeAppData(parsed)
        // Persist migrated data (e.g. v1 → v2) so migration runs once and stays idempotent.
        if (parsed.schemaVersion !== data.schemaVersion) writeStorage(APP_DATA_KEY, JSON.stringify(data))
        return data
      } catch (error) {
        // Corrupt payload: keep it untouched on disk, return a safe working copy for this session.
        console.error('[xiaoyu-pond] AppData 解析失败，已回退到示例数据；磁盘原数据未被覆盖。', error)
        return sampleData
      }
    }
    const legacy = readLegacy()
    if (legacy) {
      const migrated = normalizeAppData({ ...sampleData, ...legacy })
      writeStorage(APP_DATA_KEY, JSON.stringify(migrated))
      return migrated
    }
    // First use: seed demo data once so later edits stay separated from sample content.
    writeStorage(APP_DATA_KEY, JSON.stringify(sampleData))
    return sampleData
  },
  save(data: AppData): void {
    writeStorage(APP_DATA_KEY, JSON.stringify(data))
  },
  exportJson(data: AppData): string {
    return JSON.stringify(buildExport(data), null, 2)
  },
}
