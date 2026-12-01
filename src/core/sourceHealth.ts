/**
 * 音源健康档案（Synpair 定制）
 *
 * 你已经有「一次性体检」（platformProbe + 音源可用性检测页），
 * 但那是手动点一次的快照。真正影响听歌的是**长期成功率**：
 * 某个脚本今天能初始化，明天接口挂了也不会有人再去点检测。
 *
 * 这里把每次真实播放的结果累积下来：
 *  - 取播放地址成功 / 失败各记一笔，连续失败会累计 streakFail；
 *  - 自动换源时按成功率排序，先把健康的源试一遍，减少「点了没反应」；
 *  - 设置页展示成功率与最后一次失败原因，可一键清空重新统计。
 *
 * 只存计数，不存歌曲信息。
 */
import { getData, saveData, removeData } from '@/plugins/storage'
import settingState from '@/store/setting/state'

const STORAGE_KEY = 'synpair_source_health'

export interface SourceHealthEntry {
  ok: number
  fail: number
  /** 连续失败次数，成功一次即归零 */
  streakFail: number
  lastOkAt: number
  lastFailAt: number
  lastError?: string
}

export type SourceHealthTable = Record<string, SourceHealthEntry>

let table: SourceHealthTable = {}
let inited = false
let initPromise: Promise<void> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

const emit = () => {
  listeners.forEach(fn => { fn() })
}

const scheduleSave = () => {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void saveData(STORAGE_KEY, table).catch(() => {
      // 统计落盘失败不影响播放
    })
  }, 1200)
}

export const initSourceHealth = async(): Promise<void> => {
  if (initPromise) return initPromise
  initPromise = getData<SourceHealthTable>(STORAGE_KEY)
    .then(data => {
      if (data && typeof data === 'object' && !Array.isArray(data)) table = data
    })
    .catch(() => {})
    .finally(() => {
      inited = true
      emit()
    })
  return initPromise
}

export const isSourceHealthInited = () => inited

export const subscribeSourceHealth = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** 当前生效的音源 id（系统音源是平台名，脚本音源是 user_api_xxx） */
export const getCurrentApiId = (): string => {
  const id = settingState.setting['common.apiSource']
  return typeof id === 'string' ? id : ''
}

const ensureEntry = (id: string): SourceHealthEntry => {
  let entry = table[id]
  if (!entry) {
    entry = { ok: 0, fail: 0, streakFail: 0, lastOkAt: 0, lastFailAt: 0 }
    table[id] = entry
  }
  return entry
}

/** 记录一次结果；成功会清空连续失败计数 */
export const recordSourceResult = (id: string, ok: boolean, error?: unknown) => {
  if (!id) return
  const entry = ensureEntry(id)
  const now = Date.now()
  if (ok) {
    entry.ok += 1
    entry.streakFail = 0
    entry.lastOkAt = now
    if (entry.lastError) delete entry.lastError
  } else {
    entry.fail += 1
    entry.streakFail += 1
    entry.lastFailAt = now
    if (error != null) {
      const text = typeof error === 'string' ? error : (error as any)?.message
      if (text) entry.lastError = String(text).slice(0, 120)
    }
  }
  scheduleSave()
  emit()
}

/** 记录当前音源的一次结果 */
export const recordCurrentSourceResult = (ok: boolean, error?: unknown) => {
  recordSourceResult(getCurrentApiId(), ok, error)
}

export const getHealth = (id: string): SourceHealthEntry | undefined => table[id]

/** 成功率 0~1，没有统计时返回 null */
export const getSuccessRate = (id: string): number | null => {
  const entry = table[id]
  if (!entry) return null
  const total = entry.ok + entry.fail
  if (!total) return null
  return entry.ok / total
}

/**
 * 排序键：有统计的按成功率，连续失败 3 次以上额外惩罚；
 * 没有统计的新音源按 0.5 处理，保持原有相对顺序（不会一加进来就被排到最后）。
 */
const sortScore = (id: string): number => {
  const entry = table[id]
  if (!entry) return 0.5
  const total = entry.ok + entry.fail
  if (!total) return 0.5
  const rate = entry.ok / total
  return entry.streakFail >= 3 ? rate - 0.35 : rate
}

/** 按健康度给音源排序（稳定排序，同分保持原顺序） */
export const sortIdsByHealth = (ids: string[]): string[] => {
  return ids
    .map((id, index) => ({ id, index, score: sortScore(id) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(item => item.id)
}

export interface HealthSummary {
  /** 有统计的音源数 */
  tracked: number
  /** 成功率低于 50% 或连续失败 >= 3 的 */
  unhealthy: number
  /** 平均成功率（无统计时为 null） */
  averageRate: number | null
}

export const getHealthSummary = (ids: string[]): HealthSummary => {
  let tracked = 0
  let unhealthy = 0
  let rateSum = 0
  for (const id of ids) {
    const rate = getSuccessRate(id)
    if (rate == null) continue
    tracked += 1
    rateSum += rate
    if (rate < 0.5 || (table[id]?.streakFail ?? 0) >= 3) unhealthy += 1
  }
  return {
    tracked,
    unhealthy,
    averageRate: tracked ? rateSum / tracked : null,
  }
}

export const getHealthTable = (): SourceHealthTable => table

export const resetSourceHealth = async() => {
  table = {}
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  await removeData(STORAGE_KEY).catch(() => {})
  emit()
}
