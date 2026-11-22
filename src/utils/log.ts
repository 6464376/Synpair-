import RNFS from 'react-native-fs'
import {
  temporaryDirectoryPath,
  privateStorageDirectoryPath,
  externalStorageDirectoryPath,
  appendFile,
  existsFile,
  mkdir,
  readFile,
  stat,
  unlink,
  writeFile,
} from '@/utils/fs'

/**
 * Synpair 运行日志
 * - 结构化条目（时间 / 级别 / 分类 / 内容），界面可按分类筛选、单条复制
 * - 多维度分类，方便出错时按「哪一块出问题」直接反馈：
 *   app 应用 · player 播放 · source 音源 · network 网络 · lyric 歌词
 *   ui 界面 · storage 存储 · download 下载 · setting 设置 · bug 异常 · perf 流畅度
 * - 只有记录文件在本机私有目录，导出时才写入系统 Download 文件夹
 * - 每 7 天自动导出一次文本，手动也能随时导出
 */

export type LogLevel = 'info' | 'warn' | 'error'
export type LogCategory =
  | 'app'
  | 'player'
  | 'source'
  | 'network'
  | 'lyric'
  | 'ui'
  | 'storage'
  | 'download'
  | 'setting'
  | 'bug'
  | 'perf'

export const LOG_CATEGORY_LABELS: Record<LogCategory, string> = {
  app: '应用',
  player: '播放',
  source: '音源',
  network: '网络',
  lyric: '歌词',
  ui: '界面',
  storage: '存储',
  download: '下载',
  setting: '设置',
  bug: '异常',
  perf: '流畅度',
}

export const LOG_CATEGORIES = Object.keys(LOG_CATEGORY_LABELS) as LogCategory[]

export interface LogEntry {
  id: string
  time: number
  level: LogLevel
  cat: LogCategory
  msg: string
}

export interface LogMeta {
  /** 是否记录日志 */
  enabled: boolean
  /** 上次导出时间戳 */
  lastExport: number
  /** 上次尝试导出时间戳（失败也记，避免每次启动都重试） */
  lastTry: number
}

const LOG_DIR = `${privateStorageDirectoryPath}/logs`
const LOG_FILE = `${LOG_DIR}/app.log`
const META_FILE = `${LOG_DIR}/meta.json`
const LEGACY_FILE = `${temporaryDirectoryPath}/error.log`

/** 最多保留多少条（超出后按最旧的丢弃） */
const MAX_ENTRIES = 1500
/** 文件超过这个体积就压缩一次 */
const MAX_FILE_SIZE = 512 * 1024
/** 每周导出一次 */
export const EXPORT_INTERVAL = 7 * 24 * 60 * 60 * 1000

const defaultMeta: LogMeta = { enabled: true, lastExport: 0, lastTry: 0 }

let meta: LogMeta = { ...defaultMeta }
let ready = false
let seq = 0
let flushTimer: ReturnType<typeof setTimeout> | null = null
let queue: LogEntry[] = []
let writesSinceCheck = 0

const pad = (n: number) => (n < 10 ? `0${n}` : String(n))

export const formatTime = (ts: number, withDate = true) => {
  const d = new Date(ts)
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  if (!withDate) return time
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${time}`
}

const safeStringify = (value: any): string => {
  if (typeof value === 'string') return value
  if (value instanceof Error) return value.stack ?? `${value.name}: ${value.message}`
  try {
    const text = JSON.stringify(value)
    return text === undefined ? String(value) : text
  } catch {
    return String(value)
  }
}

const joinMsg = (msgs: any[]) => msgs.map(safeStringify).join(' ')

const makeEntry = (level: LogLevel, cat: LogCategory, msg: string): LogEntry => {
  seq += 1
  return {
    id: `${Date.now().toString(36)}${seq.toString(36)}`,
    time: Date.now(),
    level,
    cat,
    msg: msg.length > 6000 ? `${msg.slice(0, 6000)}\n…(已截断)` : msg,
  }
}

const flush = () => {
  flushTimer = null
  if (!ready || !queue.length) return
  const items = queue
  queue = []
  try {
    void appendFile(LOG_FILE, items.map(item => JSON.stringify(item)).join('\n') + '\n')
      .then(() => {
        writesSinceCheck += items.length
        if (writesSinceCheck < 60) return
        writesSinceCheck = 0
        void compactIfNeeded()
      })
      .catch(() => {})
  } catch {}
}

const scheduleFlush = () => {
  if (flushTimer) return
  flushTimer = setTimeout(flush, 800)
}

const compactIfNeeded = async() => {
  try {
    const info = await stat(LOG_FILE)
    const size = typeof info.size === 'number' ? info.size : 0
    if (size < MAX_FILE_SIZE) return
    const all = await readEntriesFromFile()
    const keep = all.slice(-Math.floor(MAX_ENTRIES * 0.7))
    await writeFile(LOG_FILE, keep.map(item => JSON.stringify(item)).join('\n') + '\n')
  } catch {}
}

const readEntriesFromFile = async(): Promise<LogEntry[]> => {
  try {
    if (!await existsFile(LOG_FILE)) return []
    const text = await readFile(LOG_FILE, 'utf8')
    if (!text) return []
    const list: LogEntry[] = []
    for (const line of text.split('\n')) {
      if (!line) continue
      try {
        const item = JSON.parse(line) as LogEntry
        if (!item || typeof item.msg !== 'string' || typeof item.time !== 'number') continue
        list.push(item)
      } catch {}
    }
    return list
  } catch {
    return []
  }
}

const writeMeta = async() => {
  try {
    await writeFile(META_FILE, JSON.stringify(meta))
  } catch {}
}

/** 把老版本的纯文本日志（cache/error.log）导入成结构化条目 */
const importLegacy = async() => {
  try {
    if (!await existsFile(LEGACY_FILE)) return
    const text = await readFile(LEGACY_FILE, 'utf8')
    await unlink(LEGACY_FILE).catch(() => {})
    if (!text) return
    const blocks = text.split(/\n?-{4}lx log-{4}\n?/).filter(Boolean)
    if (!blocks.length) return
    const entries: LogEntry[] = []
    for (const block of blocks) {
      const match = /^(\d{4})\/(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d{2}):(\d{2}) (LOG|WARN|ERROR) ([\s\S]*)$/.exec(block.trim())
      if (!match) continue
      const [, y, mo, d, h, mi, s, level, msg] = match
      const time = new Date(
        Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s),
      ).getTime()
      entries.push({
        id: `legacy-${entries.length}`,
        time,
        level: level === 'ERROR' ? 'error' : level === 'WARN' ? 'warn' : 'info',
        cat: level === 'ERROR' ? 'bug' : 'app',
        msg: msg.slice(0, 6000),
      })
    }
    if (entries.length) {
      await appendFile(LOG_FILE, entries.map(item => JSON.stringify(item)).join('\n') + '\n')
    }
  } catch {}
}

export const init = async() => {
  try {
    if (!await existsFile(LOG_DIR)) await mkdir(LOG_DIR)
    if (await existsFile(META_FILE)) {
      const raw = await readFile(META_FILE, 'utf8')
      if (raw) {
        const saved = JSON.parse(raw) as Partial<LogMeta>
        meta = {
          enabled: typeof saved.enabled === 'boolean' ? saved.enabled : true,
          lastExport: typeof saved.lastExport === 'number' ? saved.lastExport : 0,
          lastTry: typeof saved.lastTry === 'number' ? saved.lastTry : 0,
        }
      }
    } else {
      await writeMeta()
    }
    if (!await existsFile(LOG_FILE)) await writeFile(LOG_FILE, '')
  } catch {}
  ready = true
  flush()
  void importLegacy()
}

const push = (level: LogLevel, cat: LogCategory, msg: string) => {
  if (!meta.enabled || !msg) return
  const entry = makeEntry(level, cat, msg)
  queue.push(entry)
  if (queue.length > 200) flush()
  else scheduleFlush()
}

const pushWithLevel = (level: LogLevel, cat: LogCategory, msgs: any[]) => {
  const msg = joinMsg(msgs)
  if (!msg || msg.startsWith('%c')) return
  push(level, cat, msg)
}

export const log = {
  info(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },
  warn(...msgs: any[]) { pushWithLevel('warn', 'app', msgs) },
  error(...msgs: any[]) { pushWithLevel('error', 'bug', msgs) },
  /** 应用生命周期、启动、切页 */
  event(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },
  /** 播放、切歌、取流状态、通知栏操作 */
  player(...msgs: any[]) { pushWithLevel('info', 'player', msgs) },
  playerWarn(...msgs: any[]) { pushWithLevel('warn', 'player', msgs) },
  playerError(...msgs: any[]) { pushWithLevel('error', 'player', msgs) },
  /** 音源脚本 / 取流 / 换源相关 */
  source(...msgs: any[]) { pushWithLevel('info', 'source', msgs) },
  sourceWarn(...msgs: any[]) { pushWithLevel('warn', 'source', msgs) },
  sourceError(...msgs: any[]) { pushWithLevel('error', 'source', msgs) },
  /** 网络请求、超时、DNS、HTTP 状态 */
  network(...msgs: any[]) { pushWithLevel('info', 'network', msgs) },
  networkWarn(...msgs: any[]) { pushWithLevel('warn', 'network', msgs) },
  networkError(...msgs: any[]) { pushWithLevel('error', 'network', msgs) },
  /** 歌词解析、桌面歌词、歌词预加载 */
  lyric(...msgs: any[]) { pushWithLevel('info', 'lyric', msgs) },
  lyricWarn(...msgs: any[]) { pushWithLevel('warn', 'lyric', msgs) },
  lyricError(...msgs: any[]) { pushWithLevel('error', 'lyric', msgs) },
  /** 界面渲染、导航、弹层、异常边界 */
  ui(...msgs: any[]) { pushWithLevel('info', 'ui', msgs) },
  uiWarn(...msgs: any[]) { pushWithLevel('warn', 'ui', msgs) },
  uiError(...msgs: any[]) { pushWithLevel('error', 'ui', msgs) },
  /** 文件读写、权限、导入导出、缓存 */
  storage(...msgs: any[]) { pushWithLevel('info', 'storage', msgs) },
  storageWarn(...msgs: any[]) { pushWithLevel('warn', 'storage', msgs) },
  storageError(...msgs: any[]) { pushWithLevel('error', 'storage', msgs) },
  /** 歌曲下载 */
  download(...msgs: any[]) { pushWithLevel('info', 'download', msgs) },
  downloadWarn(...msgs: any[]) { pushWithLevel('warn', 'download', msgs) },
  downloadError(...msgs: any[]) { pushWithLevel('error', 'download', msgs) },
  /** 设置项变更 */
  setting(...msgs: any[]) { pushWithLevel('info', 'setting', msgs) },
  /** 流畅度、耗时 */
  perf(...msgs: any[]) { pushWithLevel('info', 'perf', msgs) },
}

export const getLogEntries = async(): Promise<LogEntry[]> => {
  const list = await readEntriesFromFile()
  if (queue.length) list.push(...queue)
  list.sort((a, b) => b.time - a.time)
  return list.length > MAX_ENTRIES ? list.slice(0, MAX_ENTRIES) : list
}

/** 兼容旧接口：纯文本形式 */
export const getLogs = async() => {
  const list = await getLogEntries()
  return list.slice().reverse().map(item => `${formatTime(item.time)} ${item.level.toUpperCase()} [${item.cat}] ${item.msg}`).join('\n')
}

export const clearLogs = async() => {
  queue = []
  try {
    await writeFile(LOG_FILE, '')
  } catch {}
}

export const isLogEnabled = () => meta.enabled

export const setLogEnabled = async(enabled: boolean) => {
  meta.enabled = enabled
  if (!enabled) queue = []
  await writeMeta()
}

export const getLogMeta = () => ({ ...meta })

/** 上次导出时间的中文描述 */
export const getLastExportLabel = () => {
  if (!meta.lastExport) return '还没导出过'
  return `上次导出 ${formatTime(meta.lastExport)}`
}

/** 私有目录（内部记录文件） */
export const getLogDir = () => LOG_DIR

/** 导出目录：系统 Download 下，文件管理器可直接看到 */
export const getExportDir = () => `${externalStorageDirectoryPath}/Download/Synpair/logs`

const countByCategory = (list: LogEntry[]) => {
  const result = {} as Record<LogCategory, number>
  LOG_CATEGORIES.forEach(cat => { result[cat] = 0 })
  list.forEach(item => {
    if (result[item.cat] == null) result[item.cat] = 0
    result[item.cat] += 1
  })
  return result
}

const buildReport = async(list: LogEntry[], scope: LogCategory | 'all' = 'all') => {
  const { getDeviceName } = await import('@/utils/nativeModules/utils').catch(() => ({ getDeviceName: async() => '未知' }))
  let device = '未知'
  try { device = await getDeviceName() } catch {}
  const version = process.versions.app ?? ''
  const buildNumber = process.versions.buildNumber ?? ''
  const counts = countByCategory(list)
  const countsText = LOG_CATEGORIES
    .filter(cat => counts[cat] > 0)
    .map(cat => `${LOG_CATEGORY_LABELS[cat]} ${counts[cat]}`)
    .join(' · ') || '无'
  const lines: string[] = []
  lines.push('Synpair 运行日志')
  lines.push('='.repeat(46))
  lines.push(`导出时间：${formatTime(Date.now())}`)
  lines.push(`版本：v${version} (${buildNumber})`)
  lines.push(`设备：${device}`)
  lines.push(`条目：${list.length} 条（${countsText}）`)
  lines.push(`导出范围：${scope === 'all' ? '全部类别' : (LOG_CATEGORY_LABELS[scope] ?? scope) + ' 类别'}`)
  lines.push(`周期：${formatTime(list[list.length - 1]?.time ?? Date.now())} ~ ${formatTime(list[0]?.time ?? Date.now())}`)
  lines.push('')
  lines.push('-'.repeat(46))
  lines.push('')
  const ordered = list.slice().reverse()
  ordered.forEach(item => {
    lines.push(`[${formatTime(item.time)}] ${item.level.toUpperCase()} ${LOG_CATEGORY_LABELS[item.cat] ?? item.cat}`)
    item.msg.split('\n').forEach(line => { lines.push(`    ${line}`) })
    lines.push('')
  })
  return lines.join('\n')
}

export interface LogExportResult {
  path: string
  dir: string
  count: number
  /** 是否写到了系统 Download（false 表示退回到应用私有目录） */
  inPublic: boolean
}

/**
 * 导出日志为 txt。
 * 之前用 react-native-file-system 的 writeFile 写公共目录，目录建出来了但文件是空的，
 * 还会静默退回到私有目录却提示「已导出到 Download」。现在改为：
 * 1) 直接用 react-native-fs 的标准文件流写；
 * 2) 写完读回 size 校验，空文件视为失败；
 * 3) 返回真实落盘目录，界面按实际结果提示。
 */
export const exportLogs = async(scope: LogCategory | 'all' = 'all'): Promise<LogExportResult | null> => {
  const all = await getLogEntries()
  const list = scope === 'all' ? all : all.filter(item => item.cat === scope)
  if (!list.length) return null
  const text = await buildReport(list, scope)
  const scopeTag = scope === 'all' ? 'all' : scope
  const name = `Synpair-log-${scopeTag}-${formatTime(Date.now()).replace(/[-: ]/g, '')}.txt`
  const targets = [
    { dir: getExportDir(), inPublic: true },
    { dir: `${privateStorageDirectoryPath}/logs/export`, inPublic: false },
    { dir: LOG_DIR, inPublic: false },
  ]
  for (const target of targets) {
    try {
      if (!await existsFile(target.dir)) await mkdir(target.dir)
      const path = `${target.dir}/${name}`
      await RNFS.writeFile(path, text, 'utf8')
      // 必须确认文件真的有内容，不能只看「没抛异常」
      const info = await RNFS.stat(path).catch(() => null)
      const size = info ? Number(info.size) : 0
      if (!size) {
        log.storageWarn(`日志导出写入后校验为空：${path}`)
        continue
      }
      if (target.inPublic) {
        meta.lastExport = Date.now()
        meta.lastTry = Date.now()
        await writeMeta()
      }
      log.storage(`日志导出成功：${path}（${list.length} 条，${size} 字节）`)
      return { path, dir: target.dir, count: list.length, inPublic: target.inPublic }
    } catch (err: any) {
      log.storageWarn(`日志导出写入失败：${target.dir} ${err?.message ?? err}`)
    }
  }
  return null
}

/**
 * 每周自动导出：距上次导出满 7 天、且距上次尝试超过 1 天才执行
 * 失败不会写 lastExport，下次启动再试
 */
export const maybeAutoExport = async(): Promise<{ path: string, count: number } | null> => {
  const now = Date.now()
  if (now - meta.lastExport < EXPORT_INTERVAL) return null
  if (now - meta.lastTry < 24 * 60 * 60 * 1000) return null
  meta.lastTry = now
  await writeMeta()
  return exportLogs()
}
