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
 *
 * 只记「出问题」的内容，正常流程（启动完成、播放成功、下载完成…）一律不记，
 * 避免日志被没用的流水账刷满。
 * 分类只有三块，和用户反馈问题时说的话对齐：
 *   app     软件：崩溃、闪退、界面 bug、卡顿
 *   source  音源：播放失败、切换音源失败、音源脚本/网络请求失败
 *   feature 功能：其它功能失败（下载、收藏、歌词、导入导出、同步…）
 *
 * 日志文件只写在本机私有目录，导出时才落到系统 Download/Synpair/logs。
 */

export type LogLevel = 'info' | 'warn' | 'error'

/**
 * 日志分类（只有三块，都是「出问题」的方向）：
 * - app     软件：崩溃 / 闪退 / 界面 bug / 卡顿
 * - source  音源：播放失败、切换失败、音源脚本与取流失败
 * - feature 功能：下载、收藏、歌词、导入导出、同步等失败
 *
 * info 级（启动完成、播放成功…）不再记录。
 */
export type LogCategory = 'app' | 'source' | 'feature'

export const LOG_CATEGORY_LABELS: Record<LogCategory, string> = {
  app: '软件',
  source: '音源',
  feature: '功能',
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
  /** 是否记录日志（保留字段，问题始终记录） */
  enabled: boolean
  /** 上次导出时间戳 */
  lastExport: number
  /** 上次尝试导出时间戳（失败也记，避免每次启动都重试） */
  lastTry: number
}

const LOG_DIR = `${privateStorageDirectoryPath}/logs`
const LOG_FILE = `${LOG_DIR}/app.log`
/** 崩溃专档：闪退时不做防抖，直接写这里 */
const CRASH_FILE = `${LOG_DIR}/crash.log`
/** 崩溃标记：存在就说明上次是异常退出，下次启动据此自动导出 */
const CRASH_FLAG = `${LOG_DIR}/crash.pending`
/** 双重保险：主崩溃记录失败时的独立备份（标记时间 + 错误内容合在一个文件，一次写更可靠） */
const CRASH_BACKUP_FILE = `${LOG_DIR}/crash.backup`
const META_FILE = `${LOG_DIR}/meta.json`
const LEGACY_FILE = `${temporaryDirectoryPath}/error.log`
/** 原生媒体服务独立写日志，覆盖 JS 已退出或尚未恢复的后台场景 */
const NATIVE_MEDIA_FILE = `${LOG_DIR}/media-control.log`
const NATIVE_MEDIA_OLD_FILE = `${LOG_DIR}/media-control.old.log`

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
/** 所有写入串行执行，避免防抖 flush、清空和压缩互相覆盖 */
let writeChain: Promise<void> = Promise.resolve()
let lastWriteError = ''
let lastSuccessfulWrite = 0
let failedWriteBatches = 0

export interface LogHealth {
  ready: boolean
  lastWriteError: string
  lastSuccessfulWrite: number
  failedWriteBatches: number
  queued: number
}

export const getLogHealth = (): LogHealth => ({
  ready,
  lastWriteError,
  lastSuccessfulWrite,
  failedWriteBatches,
  queued: queue.length,
})

const recordWriteError = (err: unknown) => {
  failedWriteBatches += 1
  lastWriteError = safeStringify(err)
}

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
    return text ?? String(value)
  } catch {
    return String(value)
  }
}

const joinMsg = (msgs: any[]) => msgs.map(safeStringify).join(' ')

/**
 * 把一个错误对象整理成「一句话 + 可读调用栈」。
 *
 * Hermes 对某些原生/脚本错误（如 `Cannot convert undefined value to object`）
 * 只给一行 message、没有 stack；这时退回从 Error 现场补一个堆栈，
 * 至少能知道是哪一层抛的，而不是只有一句敷衍的话。
 * 调用方（播放失败、取流失败等）都应优先用它来拼错误描述。
 */
export const formatError = (err: unknown, hint?: string): string => {
  const e = err as any
  const name = e?.name ? `${e.name}: ` : ''
  const message = String(e?.message ?? safeStringify(err))
  const stack = typeof e?.stack === 'string' ? e.stack : ''

  // 去掉堆栈第一行（就是 name+message，避免和前面重复）
  const frames = stack
    .split('\n')
    .map((line: string) => line.trim())
    .filter((line: string) => line && !/^Error:/.test(line) && !/^TypeError:/.test(line) && !/^RangeError:/.test(line) && !line.startsWith(`${name}${message}`))
    .filter((line: string) => !/node_modules\/(react-native|react)\//.test(line))
    .slice(0, 6)

  const head = hint ? `${hint}：` : ''
  if (!frames.length) {
    // Hermes 对音源脚本里 Object.entries(undefined) 这类内置方法抛出的错误，
    // err.stack 常常只有 message 一行、没有 JS 调用栈帧。这里明确标出来，
    // 并尽量带上错误对象的类型，避免日志看起来像「敷衍地只记了一句话」。
    const origin = !stack ? '（无调用栈：错误来自音源脚本内部的原生方法，Hermes 未附带 JS 栈帧）' : ''
    return `${head}${name}${message}${origin}`
  }
  return `${head}${name}${message}\n  ${frames.join('\n  ')}`
}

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
  writeChain = writeChain.then(async() => {
    try {
      await appendFile(LOG_FILE, items.map(item => JSON.stringify(item)).join('\n') + '\n')
      lastWriteError = ''
      lastSuccessfulWrite = Date.now()
      writesSinceCheck += items.length
      if (writesSinceCheck >= 60) {
        writesSinceCheck = 0
        await compactIfNeeded()
      }
    } catch (err) {
      // 写不回原队列会造成无限重复；保留失败状态，由自检和日志页明确暴露。
      recordWriteError(err)
    }
  })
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
  } catch (err) {
    recordWriteError(err)
  }
}

const LEGACY_CAT_MAP: Record<string, LogCategory> = {
  app: 'app',
  source: 'source',
  feature: 'feature',
  // 旧分类兼容
  crash: 'app',
  ui: 'app',
  perf: 'app',
  player: 'source',
  network: 'source',
  storage: 'feature',
  system: 'feature',
  download: 'feature',
  lyric: 'feature',
}
const normalizeCat = (cat: unknown): LogCategory => LEGACY_CAT_MAP[String(cat)] ?? 'app'

const readEntriesFromFile = async(path = LOG_FILE): Promise<LogEntry[]> => {
  try {
    if (!await existsFile(path)) return []
    const text = await readFile(path, 'utf8')
    if (!text) return []
    const list: LogEntry[] = []
    for (const line of text.split('\n')) {
      if (!line) continue
      try {
        const item = JSON.parse(line) as LogEntry
        if (!item || typeof item.msg !== 'string' || typeof item.time !== 'number') continue
        item.cat = normalizeCat(item.cat)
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
  } catch (err) {
    recordWriteError(err)
  }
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
        cat: level === 'ERROR' ? 'app' : 'app',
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
  } catch (err) {
    recordWriteError(err)
  }
  ready = true
  flush()
  void importLegacy()
}

const push = (level: LogLevel, cat: LogCategory, msg: string, diagnostic = false) => {
  if (!msg) return
  // 普通 info 仍是低频兼容接口；只有明确标记的诊断事件（媒体控制等）允许落盘。
  if (level === 'info' && !diagnostic) return
  if (!meta.enabled) return
  const entry = makeEntry(level, cat, msg)
  queue.push(entry)
  if (queue.length > 200) flush()
  else scheduleFlush()
}

/** 立即落盘，不等 800ms 防抖（闪退场景专用） */
const flushNow = () => {
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  flush()
}

/**
 * 崩溃：立即写崩溃专档。
 * fatal = true 时才留 crash.pending 标记——只有真闪退（进程被杀）才需要
 * 下次启动自动导出；普通的非致命 JS 报错只记录，不触发崩溃报告。
 */
const pushCrash = (msgs: any[], fatal: boolean) => {
  const msg = joinMsg(msgs)
  if (!msg) return
  const entry = makeEntry('error', 'app', msg)
  const line = JSON.stringify(entry) + '\n'
  try {
    void appendFile(CRASH_FILE, line).catch(recordWriteError)
    if (fatal) {
      void writeFile(CRASH_FLAG, String(entry.time)).catch(recordWriteError)
      // 双重保险：主路径（crash.pending + crash.log）万一没写成，这里单独留一份备份；
      // 下次启动检测到主标记缺失时会回退读取这份备份，确保闪退一定被记录
      void writeFile(CRASH_BACKUP_FILE, `${entry.time}\n${line}`).catch(recordWriteError)
    }
  } catch (err) {
    recordWriteError(err)
  }
  // 崩溃不走 800ms 防抖：先进队列，再立刻冲一次
  queue.push(entry)
  flushNow()
}

const pushWithLevel = (level: LogLevel, cat: LogCategory, msgs: any[]) => {
  const msg = joinMsg(msgs)
  if (!msg || msg.startsWith('%c')) return
  push(level, cat, msg)
}

const pushDiagnostic = (level: LogLevel, cat: LogCategory, msgs: any[]) => {
  const msg = joinMsg(msgs)
  if (!msg || msg.startsWith('%c')) return
  push(level, cat, msg, true)
}

export const log = {
  /** 软件异常 / 未归类的错误 */
  error(...msgs: any[]) { pushWithLevel('error', 'app', msgs) },
  warn(...msgs: any[]) { pushWithLevel('warn', 'app', msgs) },
  /** @deprecated info 不再落盘，保留只为兼容旧调用 */
  info(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },
  /** 崩溃类错误：立即落盘（不留闪退标记） */
  crash(...msgs: any[]) { pushCrash(msgs, false) },
  /** 致命异常（即将闪退）：落盘 + 留标记，下次启动自动导出崩溃报告 */
  fatal(...msgs: any[]) { pushCrash(msgs, true) },
  /** 界面渲染、导航、弹层、异常边界 → 软件 */
  ui(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },
  uiWarn(...msgs: any[]) { pushWithLevel('warn', 'app', msgs) },
  uiError(...msgs: any[]) { pushWithLevel('error', 'app', msgs) },
  /** 流畅度：掉帧、切换耗时过长 → 软件（卡顿） */
  perf(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },
  perfWarn(...msgs: any[]) { pushWithLevel('warn', 'app', msgs) },
  perfError(...msgs: any[]) { pushWithLevel('error', 'app', msgs) },

  /** 媒体控制诊断：允许 info 落盘，用于还原后台按键和播放器的完整链路 */
  media(...msgs: any[]) { pushDiagnostic('info', 'feature', msgs) },
  mediaWarn(...msgs: any[]) { pushDiagnostic('warn', 'feature', msgs) },
  mediaError(...msgs: any[]) { pushDiagnostic('error', 'feature', msgs) },

  /** 启动、切页等生命周期（流水账，不落盘） */
  event(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },
  /** 设置项变更（流水账，不落盘） */
  setting(...msgs: any[]) { pushWithLevel('info', 'app', msgs) },

  /** 播放失败、取流失败、切源失败 → 音源 */
  player(...msgs: any[]) { pushWithLevel('info', 'source', msgs) },
  playerWarn(...msgs: any[]) { pushWithLevel('warn', 'source', msgs) },
  playerError(...msgs: any[]) { pushWithLevel('error', 'source', msgs) },
  /** 音源脚本、换源、取流 → 音源 */
  source(...msgs: any[]) { pushWithLevel('info', 'source', msgs) },
  sourceWarn(...msgs: any[]) { pushWithLevel('warn', 'source', msgs) },
  sourceError(...msgs: any[]) { pushWithLevel('error', 'source', msgs) },
  /** 网络请求、超时、DNS、HTTP 状态 → 音源（基本都发生在取流/拉脚本时） */
  network(...msgs: any[]) { pushWithLevel('info', 'source', msgs) },
  networkWarn(...msgs: any[]) { pushWithLevel('warn', 'source', msgs) },
  networkError(...msgs: any[]) { pushWithLevel('error', 'source', msgs) },

  /** 歌词加载 / 解析 / 预加载失败 → 功能 */
  lyric(...msgs: any[]) { pushWithLevel('info', 'feature', msgs) },
  lyricWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', msgs) },
  lyricError(...msgs: any[]) { pushWithLevel('error', 'feature', msgs) },
  /** 文件读写、权限、导入导出 → 功能 */
  storage(...msgs: any[]) { pushWithLevel('info', 'feature', msgs) },
  storageWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', msgs) },
  storageError(...msgs: any[]) { pushWithLevel('error', 'feature', msgs) },
  /** 歌曲下载 → 功能 */
  download(...msgs: any[]) { pushWithLevel('info', 'feature', msgs) },
  downloadWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', msgs) },
  downloadError(...msgs: any[]) { pushWithLevel('error', 'feature', msgs) },
  /** 其它功能失败：收藏、评论、同步、统计… */
  feature(...msgs: any[]) { pushWithLevel('info', 'feature', msgs) },
  featureWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', msgs) },
  featureError(...msgs: any[]) { pushWithLevel('error', 'feature', msgs) },
}

export const getLogEntries = async(): Promise<LogEntry[]> => {
  flush()
  // 等已经开始的追加写完，避免日志页刚好漏掉最近一批；随后入队的仍合并显示。
  const pending = writeChain
  await pending
  const [appEntries, nativeEntries, nativeOldEntries] = await Promise.all([
    readEntriesFromFile(),
    readEntriesFromFile(NATIVE_MEDIA_FILE),
    readEntriesFromFile(NATIVE_MEDIA_OLD_FILE),
  ])
  const list = [...appEntries, ...nativeOldEntries, ...nativeEntries]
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
  if (flushTimer) {
    clearTimeout(flushTimer)
    flushTimer = null
  }
  let failure: unknown = null
  writeChain = writeChain.then(async() => {
    try {
      await writeFile(LOG_FILE, '')
      await Promise.all([
        unlink(NATIVE_MEDIA_FILE).catch(() => {}),
        unlink(NATIVE_MEDIA_OLD_FILE).catch(() => {}),
      ])
      lastWriteError = ''
      lastSuccessfulWrite = Date.now()
    } catch (err) {
      failure = err
      recordWriteError(err)
    }
  })
  await writeChain
  if (failure instanceof Error) throw failure
  if (failure) throw new Error(safeStringify(failure))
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
  const result: Record<LogCategory, number> = { app: 0, source: 0, feature: 0 }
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

  const rule = '─'.repeat(46)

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

  // 按类别分组，每一类一个段落，条与条之间用分隔线隔开，一眼能分清是哪类问题
  const ordered = list.slice().reverse()
  let lastCat: string | null = null
  let lastTime = 0
  ordered.forEach(item => {
    const catLabel = LOG_CATEGORY_LABELS[item.cat] ?? item.cat
    // 类别变了，插一个小节标题
    if (catLabel !== lastCat) {
      if (lastCat !== null) lines.push('')
      lines.push(`${rule}`)
      lines.push(`【${catLabel}】`)
      lines.push(`${rule}`)
      lastCat = catLabel
    }
    // 相邻两条时间差超过 5 分钟，插一条时间分隔，方便定位问题发生的时间段
    if (lastTime && item.time - lastTime > 5 * 60 * 1000) {
      lines.push('  · · · （间隔 5 分钟以上）· · ·')
    }
    lastTime = item.time

    const levelTag = item.level === 'error' ? '✗ ERROR' : item.level === 'warn' ? '△ WARN' : 'i INFO'
    lines.push(`[${formatTime(item.time)}] ${levelTag}`)
    item.msg.split('\n').forEach(line => { lines.push(`    ${line}`) })
    lines.push('')
  })
  lines.push(`${rule}`)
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

  // 首选：用 MediaStore 可靠写入公共「下载」目录（Android 10+ 无需存储权限）
  try {
    const { saveTextToDownloads } = await import('@/utils/nativeModules/utils')
    const saved = await saveTextToDownloads(name, text)
    if (saved) {
      meta.lastExport = Date.now()
      meta.lastTry = Date.now()
      await writeMeta()
      return { path: saved, dir: getExportDir(), count: list.length, inPublic: true }
    }
    log.storageWarn('MediaStore 写 Download 失败，回退到私有目录')
  } catch (err: any) {
    log.storageWarn(`MediaStore 导出失败：${err?.message ?? err}`)
  }

  // 回退：写应用私有目录（绝对可靠），并提示用户
  const targets = [
    { dir: `${privateStorageDirectoryPath}/logs/export`, inPublic: false },
    { dir: LOG_DIR, inPublic: false },
  ]
  for (const target of targets) {
    try {
      if (!await existsFile(target.dir)) await mkdir(target.dir)
      const path = `${target.dir}/${name}`
      await RNFS.writeFile(path, text, 'utf8')
      const info = await RNFS.stat(path).catch(() => null)
      const size = info ? Number(info.size) : 0
      if (!size) {
        log.storageWarn(`日志导出写入后校验为空：${path}`)
        continue
      }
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

export interface CrashReportResult {
  path: string
  count: number
}

/**
 * 启动时调用：上次如果是闪退（存在 crash.pending 标记），
 * 就把崩溃前后的错误记录整理成一份 txt 自动存到 Download/Synpair/logs。
 * 保存成功后清掉标记，保证同一个崩溃只导一次。
 */
export const handleCrashReportOnBoot = async(): Promise<CrashReportResult | null> => {
  try {
    let flagTime: number | null = null
    let crashText = ''

    // 主路径：crash.pending 标记 + crash.log 专档
    if (await existsFile(CRASH_FLAG)) {
      flagTime = Number(await readFile(CRASH_FLAG, 'utf8').catch(() => '')) || Date.now()
      crashText = await readFile(CRASH_FILE, 'utf8').catch(() => '')
    } else if (await existsFile(CRASH_BACKUP_FILE)) {
      // 双重保险：主标记没写成（主路径失败），回退读独立备份
      const backup = await readFile(CRASH_BACKUP_FILE, 'utf8').catch(() => '')
      const nl = backup.indexOf('\n')
      flagTime = nl > 0 ? Number(backup.slice(0, nl)) || Date.now() : Date.now()
      crashText = nl > 0 ? backup.slice(nl + 1) : backup
    }
    if (flagTime === null) return null

    const entries = (await getLogEntries()).filter(item => item.level === 'error').slice(0, 120)

    const rule = '─'.repeat(46)
    const head = [
      'Synpair 崩溃日志（自动保存）',
      '='.repeat(46),
      `保存时间：${formatTime(Date.now())}`,
      `崩溃时间：${formatTime(flagTime)}`,
      `版本：v${process.versions.app ?? ''} (${process.versions.buildNumber ?? ''})`,
      '',
      '上次运行没有正常退出（闪退 / 被系统杀掉），以下为崩溃前后的错误记录：',
    ].join('\n')

    // 错误按时间正序排列，类别变了插小节标题，条与条之间用分隔线隔开，
    // 方便一眼看出崩溃前最后发生了什么。
    const ordered = entries.slice().reverse()
    const bodyLines: string[] = []
    let lastCat: string | null = null
    ordered.forEach(item => {
      const catLabel = LOG_CATEGORY_LABELS[item.cat] ?? item.cat
      if (catLabel !== lastCat) {
        if (lastCat !== null) bodyLines.push('')
        bodyLines.push(`${rule}`)
        bodyLines.push(`【${catLabel}】`)
        bodyLines.push(`${rule}`)
        lastCat = catLabel
      }
      const levelTag = item.level === 'error' ? '✗ ERROR' : item.level === 'warn' ? '△ WARN' : 'i INFO'
      bodyLines.push(`[${formatTime(item.time)}] ${levelTag}`)
      item.msg.split('\n').forEach(line => { bodyLines.push(`    ${line}`) })
      bodyLines.push('')
    })
    bodyLines.push(rule)
    const body = bodyLines.join('\n')

    const text = `${head}\n\n${body || '（没有可用的错误记录）'}\n\n${crashText ? `—— 崩溃专档 ——\n${crashText}` : ''}`

    const name = `Synpair-crash-${formatTime(Date.now()).replace(/[-: ]/g, '')}.txt`
    let saved = ''
    try {
      const { saveTextToDownloads } = await import('@/utils/nativeModules/utils')
      saved = await saveTextToDownloads(name, text) ?? ''
    } catch {}
    if (!saved) {
      try {
        const dir = `${LOG_DIR}/export`
        if (!await existsFile(dir)) await mkdir(dir)
        saved = `${dir}/${name}`
        await writeFile(saved, text)
      } catch {}
    }

    await unlink(CRASH_FLAG).catch(() => {})
    await writeFile(CRASH_FILE, '').catch(() => {})
    await unlink(CRASH_BACKUP_FILE).catch(() => {})
    return saved ? { path: saved, count: entries.length } : null
  } catch {
    return null
  }
}
