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
 * 目标：用户反馈问题时，把日志直接贴出来，就能定位到具体代码。
 * 为此每条日志都会：
 *   1. 自动记录「调用位置」（文件名:行号 + 函数名），不用每次手动写在哪。
 *   2. 带「来源」细分（APP / PLAYER / LYRIC / DOWNLOAD …），一眼看出是哪块。
 *   3. 对 cookie / token / 手机号等敏感信息自动脱敏，贴日志也不泄露。
 *   4. error 级带完整调用栈（保留项目内的栈帧，过滤 RN/React 噪音）。
 *
 * 正常流程（启动完成、播放成功、下载完成…）一律不记，只记「出问题」的内容。
 */

export type LogLevel = 'info' | 'warn' | 'error'

/**
 * 大类（兼容旧日志分类），三块，和用户反馈时说的话对齐：
 * - app     软件：崩溃 / 闪退 / 界面 bug / 卡顿
 * - source  音源：播放失败、切换失败、音源脚本与取流失败
 * - feature 功能：下载、歌词、导入导出、同步等失败
 */
export type LogCategory = 'app' | 'source' | 'feature'

/**
 * 细分来源（在大类之上再细分，定位更准）。
 * 取值和 lx-x 的 LOG_SOURCE 思路一致，按 synpair 实际模块裁剪。
 */
export const LOG_SOURCE = {
  APP: 'APP',
  CRASH: 'CRASH',
  UI: 'UI',
  PERF: 'PERF',
  MEDIA: 'MEDIA',
  PLAYER: 'PLAYER',
  SOURCE: 'SOURCE',
  NETWORK: 'NETWORK',
  LYRIC: 'LYRIC',
  DOWNLOAD: 'DOWNLOAD',
  STORAGE: 'STORAGE',
  FEATURE: 'FEATURE',
  SYNC: 'SYNC',
  SELFCHECK: 'SELFCHECK',
} as const

export type LogSource = keyof typeof LOG_SOURCE

export const LOG_SOURCE_LABELS: Record<LogSource, string> = {
  APP: '软件',
  CRASH: '崩溃',
  UI: '界面',
  PERF: '性能',
  MEDIA: '媒体控制',
  PLAYER: '播放',
  SOURCE: '音源',
  NETWORK: '网络',
  LYRIC: '歌词',
  DOWNLOAD: '下载',
  STORAGE: '存储',
  FEATURE: '功能',
  SYNC: '同步',
  SELFCHECK: '自检',
}

const SOURCE_CATEGORY: Record<LogSource, LogCategory> = {
  APP: 'app',
  CRASH: 'app',
  UI: 'app',
  PERF: 'app',
  MEDIA: 'feature',
  PLAYER: 'source',
  SOURCE: 'source',
  NETWORK: 'source',
  LYRIC: 'feature',
  DOWNLOAD: 'feature',
  STORAGE: 'feature',
  FEATURE: 'feature',
  SYNC: 'feature',
  SELFCHECK: 'feature',
}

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
  /** 细分来源 */
  source?: LogSource
  /** 来源下的子标签（进一步细分） */
  tag?: string
  /** 调用位置：文件名:行号（+函数名），用于定位到具体代码 */
  location?: string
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

/**
 * 敏感信息脱敏：cookie / token / 密码 / 手机号 / 各类 key 一律打成 [REDACTED]，
 * 保证用户把日志贴出来也不会泄露账号凭证。
 */
const redactString = (value: string): string =>
  value
    .replace(
      /(["']?(?:cookie|token|secret|password|passwd|authorization|securityurl|captcha|qimei|clientsign|phone|mobile|cellphone)["']?\s*[=:]\s*["']?)([^,"';}\s]+)(["']?)/gi,
      '$1[REDACTED]$3',
    )
    .replace(
      /((?:MUSIC_U|MUSIC_A|serviceToken|musickey|qqmusic_key|qm_keyst|p_skey|skey)=)[^;\s]+/gi,
      '$1[REDACTED]',
    )
    .replace(
      /([?&](?:token|secret|password|authorization|captcha|signature|clientSign|phone|mobile|cellphone)=)[^&\s]+/gi,
      '$1[REDACTED]',
    )
    .replace(/KGCodeTX\|[^\s]+/gi, 'KGCodeTX|[REDACTED]')
    .replace(/(手机号\s*[=:]?\s*)\d{5,20}/g, '$1[REDACTED]')

const safeStringify = (value: any): string => {
  if (typeof value === 'string') return redactString(value)
  if (value instanceof Error) return redactString(value.stack ?? `${value.name}: ${value.message}`)
  try {
    const text = JSON.stringify(value)
    return redactString(text ?? String(value))
  } catch {
    return redactString(String(value))
  }
}

const joinMsg = (msgs: any[]) => msgs.map(safeStringify).join(' ')

/**
 * 把调用栈里的一行解析成 {file, line, col, func}。
 * 兼容 Hermes / V8 的几种常见写法：
 *   at func (file:line:col)
 *   at file:line:col
 *   func (native)
 */
interface CallerLocation {
  file: string
  line?: number
  col?: number
  func?: string
}

const parseFrame = (raw: string): CallerLocation | null => {
  let line = raw.trim()
  if (!line || line === 'Error') return null
  line = line.replace(/^at\s+/, '')

  // Hermes release 栈帧：`anonymous (address at index.android.bundle:1:246196)`
  // 文件名可能是 `address at index.android.bundle`（含空格），也可能是 `src/xxx.ts`。
  // 这里先整体捕获括号内「地址」，再从中提取真正的文件路径（bundle 路径无法映射到源码，
  // 直接弃用，避免把 getCallerLocation 这种函数名误当成位置）。
  let m = /^(.*?)\s*\(([^)]*)\)$/.exec(line)
  if (m) {
    const func = m[1].trim()
    const inner = m[2].trim()
    const addr = /^(.*?)(?::(\d+):(\d+))?$/.exec(inner)
    const file = addr?.[1]?.trim() || ''
    // bundle 字节码地址没有源码意义，不当作 file
    if (file && !/index\.(?:android|ios)?\.bundle/.test(file)) {
      return { file, line: addr?.[2] ? Number(addr[2]) : undefined, col: addr?.[3] ? Number(addr[3]) : undefined, func: func || undefined }
    }
    // 无有效文件，仅保留函数名作为最低限度的线索
    if (func && !/^(?:anonymous|getCallerLocation|formatLocation|logFromConsole|pushAuto|push|pushWithLevel)$/.test(func)) {
      return { file: '', func }
    }
    return null
  }

  m = /^([^()\s]+):(\d+):(\d+)$/.exec(line)
  if (m) return { file: m[1], line: Number(m[2]), col: Number(m[3]) }
  m = /^(.*?)\s*\(native\)$/.exec(line)
  if (m?.[1].trim()) return { file: '', func: m[1].trim() }
  if (line && !/[\s()]/.test(line)) return { file: '', func: line }
  return null
}

/** 日志模块自身 / node_modules 内的栈帧跳过，避免把「记录日志」这行当成问题位置 */
const LOG_MODULE_RE = /(?:^|[\\/])utils[\\/]log\.(?:ts|tsx|js|mjs)$/
const isInternalFrame = (file: string) =>
  LOG_MODULE_RE.test(file) || /node_modules[\\/]/.test(file)

/** 把绝对路径缩成 src 相对路径，如 core/player/player.ts */
const shortenPath = (file: string): string => {
  const s = file.replace(/\\/g, '/')
  const idx = s.lastIndexOf('/src/')
  if (idx >= 0) return s.slice(idx + 5)
  return s.split('/').pop() ?? s
}

/**
 * 自动定位调用者：new Error().stack 里找第一个「项目内、非日志模块」的栈帧。
 * 这样不管调用方写没写位置，都能知道是哪个文件哪一行打的日志。
 */
const getCallerLocation = (): CallerLocation | null => {
  try {
    const stack = new Error().stack
    if (!stack) return null
    const frames = stack.split('\n').slice(1)
    let funcOnly: CallerLocation | null = null
    for (const frame of frames) {
      const loc = parseFrame(frame)
      if (!loc) continue
      if (loc.file) {
        if (isInternalFrame(loc.file)) continue
        return { ...loc, file: shortenPath(loc.file) }
      }
      if (!funcOnly && loc.func) funcOnly = loc
    }
    return funcOnly
  } catch {
    return null
  }
}

const formatLocation = (loc: CallerLocation | null): string => {
  if (!loc) return ''
  if (loc.file && loc.line) {
    return loc.func ? `${loc.func} @ ${loc.file}:${loc.line}` : `${loc.file}:${loc.line}`
  }
  if (loc.func) return loc.func
  return ''
}

/**
 * 根据调用方文件路径自动推断「细分来源」。
 * 用于 console 桥接和裸 log.error/warn 这类没显式传 source 的场景，
 * 让 338 处散落的 console 调用也能归到正确的细分类，而不是全堆在「软件」。
 */
const SOURCE_PATH_HINTS: Array<{ re: RegExp, source: LogSource }> = [
  { re: /musicSdk[\\/](wy|kg|tx|bd|kw|mg)\b/, source: LOG_SOURCE.SOURCE },
  { re: /musicSdk[\\/]/, source: LOG_SOURCE.SOURCE },
  { re: /[\\/]player[\\/]/, source: LOG_SOURCE.PLAYER },
  { re: /[\\/]lyric|Lyric[\\/]/, source: LOG_SOURCE.LYRIC },
  { re: /[\\/]download|Download[\\/]/, source: LOG_SOURCE.DOWNLOAD },
  { re: /[\\/]sync[\\/]/, source: LOG_SOURCE.SYNC },
  { re: /[\\/]network|request[\\/]/, source: LOG_SOURCE.NETWORK },
  { re: /[\\/]storage|Storage[\\/]|fs[\\/]/, source: LOG_SOURCE.STORAGE },
  { re: /[\\/]qmc[\\/]|Qmc/, source: LOG_SOURCE.PLAYER },
  { re: /[\\/]media|Media[\\/]/, source: LOG_SOURCE.MEDIA },
  { re: /selfCheck|SelfCheck/, source: LOG_SOURCE.SELFCHECK },
]

export const inferSourceFromPath = (file: string): LogSource => {
  for (const hint of SOURCE_PATH_HINTS) {
    if (hint.re.test(file)) return hint.source
  }
  return LOG_SOURCE.APP
}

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
    .slice(0, 12)

  const head = hint ? `${hint}：` : ''
  if (!frames.length) {
    // Hermes 对音源脚本里 Object.entries(undefined) 这类内置方法抛出的错误，
    // err.stack 常常只有 message 一行、没有 JS 调用栈帧。这里明确标出来，
    // 并尽量带上错误对象的类型，避免日志看起来像「敷衍地只记了一句话」。
    const origin = !stack ? '（无调用栈：错误来自音源脚本内部的原生方法，Hermes 未附带 JS 栈帧）' : ''
    return redactString(`${head}${name}${message}${origin}`)
  }
  return redactString(`${head}${name}${message}\n  ${frames.join('\n  ')}`)
}

const makeEntry = (
  level: LogLevel,
  cat: LogCategory,
  msg: string,
  source?: LogSource,
  tag?: string,
  location?: string,
): LogEntry => {
  seq += 1
  return {
    id: `${Date.now().toString(36)}${seq.toString(36)}`,
    time: Date.now(),
    level,
    cat,
    source,
    tag,
    location: location ?? undefined,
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

const push = (
  level: LogLevel,
  cat: LogCategory,
  msg: string,
  source: LogSource = LOG_SOURCE.APP,
  tag?: string,
  diagnostic = false,
) => {
  if (!msg) return
  // 普通 info 仍是低频兼容接口；只有明确标记的诊断事件（媒体控制等）允许落盘。
  if (level === 'info' && !diagnostic) return
  if (!meta.enabled) return
  const location = formatLocation(getCallerLocation())
  const entry = makeEntry(level, cat, msg, source, tag, location)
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
  const location = formatLocation(getCallerLocation())
  const entry = makeEntry('error', 'app', msg, LOG_SOURCE.CRASH, undefined, location)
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

const pushWithLevel = (level: LogLevel, cat: LogCategory, source: LogSource, msgs: any[]) => {
  const msg = joinMsg(msgs)
  if (!msg || msg.startsWith('%c')) return
  push(level, cat, msg, source)
}

/** 自动推断 source 的通用入口：裸 log.error/warn 走这里，按调用方文件路径归类 */
const pushAuto = (level: LogLevel, msgs: any[]) => {
  const msg = joinMsg(msgs)
  if (!msg || msg.startsWith('%c')) return
  const loc = getCallerLocation()
  const source = loc?.file ? inferSourceFromPath(loc.file) : LOG_SOURCE.APP
  push(level, SOURCE_CATEGORY[source] ?? 'app', msg, source)
}

const pushDiagnostic = (level: LogLevel, cat: LogCategory, source: LogSource, msgs: any[]) => {
  const msg = joinMsg(msgs)
  if (!msg || msg.startsWith('%c')) return
  push(level, cat, msg, source, undefined, true)
}

/**
 * console 桥接专用入口：把 console.error/warn/log 转成结构化日志。
 * 与普通 log 不同，这里要「跳过 errorHandle.ts 这一层」拿到真实调用方，
 * 因为 console 被重定向后，调用链是 真实代码 -> console.xxx -> errorHandle 重定向 -> 这里。
 * 直接复用 getCallerLocation 会自动往上找第一个项目内、非日志模块的栈帧，
 * 天然跳过 errorHandle.ts（它内部会再包一层，见下方 pushFromConsole 的调用方）。
 */
export const logFromConsole = (level: LogLevel, args: unknown[]): void => {
  // console.log 是业务代码里的调试输出（网络请求 ---start---、心跳 connect、导航 Running 等），
  // 属于流水账，一旦落盘就会在启动时刷几十上百条，淹没真正的错误。
  // 只有 console.error / console.warn 才代表「出问题」，才值得记录。
  if (level === 'info') return

  const msg = args
    .map(a => {
      if (a instanceof Error) return `${a.name}: ${a.message}\n${a.stack ?? ''}`
      if (typeof a === 'object' && a !== null) return safeStringify(a)
      return String(a)
    })
    .join(' ')
  if (!msg || msg.startsWith('%c')) return

  // 直接拿完整调用栈，取第一个项目内、非日志/错误处理模块的帧
  const rawLoc = getCallerLocation()
  // getCallerLocation 已跳过 log.ts 自身；但 console 桥接在 errorHandle.ts 里调用，
  // 需要再跳过 errorHandle.ts 这一层，拿到真实业务代码位置
  const loc = skipRedirectFrame(rawLoc)
  const source = loc?.file ? inferSourceFromPath(loc.file) : LOG_SOURCE.APP
  const entry = makeEntry(level, SOURCE_CATEGORY[source] ?? 'app', msg, source, undefined, formatLocation(loc))
  queue.push(entry)
  if (queue.length > 200) flush()
  else scheduleFlush()
}

/** 跳过 errorHandle 等桥接层，返回真实调用方位置 */
const REDIRECT_RE = /(?:^|[\\/])utils[\\/]errorHandle\.(?:ts|tsx|js|mjs)$/
const skipRedirectFrame = (loc: CallerLocation | null): CallerLocation | null => {
  if (!loc) return null
  if (!REDIRECT_RE.test(loc.file)) return loc
  // 罕见情况：栈帧直接落在桥接层，退回拿下一层（重新解析）
  try {
    const stack = new Error().stack
    if (!stack) return loc
    const frames = stack.split('\n').slice(1)
    for (const frame of frames) {
      const f = parseFrame(frame)
      if (!f?.file) continue
      if (isInternalFrame(f.file) || REDIRECT_RE.test(f.file)) continue
      return { ...f, file: shortenPath(f.file) }
    }
  } catch {}
  return loc
}

/** 日志写入器接口（createLog 返回） */
export interface LogWriter {
  info: (...msgs: unknown[]) => void
  warn: (...msgs: unknown[]) => void
  error: (...msgs: unknown[]) => void
}

/**
 * 创建一个带来源的日志写入器（lx-x 风格）。
 * 例：const playerLog = createLog(LOG_SOURCE.PLAYER, 'player')
 */
export const createLog = (source: LogSource, tag?: string): LogWriter => {
  const cat = SOURCE_CATEGORY[source] ?? 'app'
  return {
    info(...msgs: unknown[]) { pushWithLevel('info', cat, source, msgs) },
    warn(...msgs: unknown[]) { pushWithLevel('warn', cat, source, msgs) },
    error(...msgs: unknown[]) { pushWithLevel('error', cat, source, msgs) },
  }
}

export const log = {
  /**
   * 软件异常 / 未归类的错误。
   * 这里不再硬编码 APP，而是按调用方文件路径自动推断细分来源，
   * 让裸调用的 log.error/warn 也能归到正确的细分类（播放/音源/下载…）。
   */
  error(...msgs: any[]) { pushAuto('error', msgs) },
  warn(...msgs: any[]) { pushAuto('warn', msgs) },
  /** @deprecated info 不再落盘，保留只为兼容旧调用 */
  info(...msgs: any[]) { pushAuto('info', msgs) },
  /** 崩溃类错误：立即落盘（不留闪退标记） */
  crash(...msgs: any[]) { pushCrash(msgs, false) },
  /** 致命异常（即将闪退）：落盘 + 留标记，下次启动自动导出崩溃报告 */
  fatal(...msgs: any[]) { pushCrash(msgs, true) },
  /** 界面渲染、导航、弹层、异常边界 → 软件 */
  ui(...msgs: any[]) { pushWithLevel('info', 'app', LOG_SOURCE.UI, msgs) },
  uiWarn(...msgs: any[]) { pushWithLevel('warn', 'app', LOG_SOURCE.UI, msgs) },
  uiError(...msgs: any[]) { pushWithLevel('error', 'app', LOG_SOURCE.UI, msgs) },
  /**
   * 界面交互追踪（诊断级，允许 info 落盘）：
   * 用于「点按钮没反应」「页面回不去」这类触摸/导航问题——这些场景平时不报错，
   * 只有埋点追踪才能还原用户点了什么、触发了什么。落盘级别 info。
   */
  uiTrace(...msgs: any[]) { pushDiagnostic('info', 'app', LOG_SOURCE.UI, msgs) },
  uiTraceWarn(...msgs: any[]) { pushDiagnostic('warn', 'app', LOG_SOURCE.UI, msgs) },
  /** 流畅度：掉帧、切换耗时过长 → 软件（卡顿） */
  perf(...msgs: any[]) { pushWithLevel('info', 'app', LOG_SOURCE.PERF, msgs) },
  perfWarn(...msgs: any[]) { pushWithLevel('warn', 'app', LOG_SOURCE.PERF, msgs) },
  perfError(...msgs: any[]) { pushWithLevel('error', 'app', LOG_SOURCE.PERF, msgs) },

  /** 媒体控制诊断：允许 info 落盘，用于还原后台按键和播放器的完整链路 */
  media(...msgs: any[]) { pushDiagnostic('info', 'feature', LOG_SOURCE.MEDIA, msgs) },
  mediaWarn(...msgs: any[]) { pushDiagnostic('warn', 'feature', LOG_SOURCE.MEDIA, msgs) },
  mediaError(...msgs: any[]) { pushDiagnostic('error', 'feature', LOG_SOURCE.MEDIA, msgs) },

  /** 启动、切页等生命周期（流水账，不落盘） */
  event(...msgs: any[]) { pushWithLevel('info', 'app', LOG_SOURCE.APP, msgs) },
  /** 设置项变更（流水账，不落盘） */
  setting(...msgs: any[]) { pushWithLevel('info', 'app', LOG_SOURCE.APP, msgs) },

  /** 播放失败、取流失败、切源失败 → 音源 */
  player(...msgs: any[]) { pushWithLevel('info', 'source', LOG_SOURCE.PLAYER, msgs) },
  playerWarn(...msgs: any[]) { pushWithLevel('warn', 'source', LOG_SOURCE.PLAYER, msgs) },
  playerError(...msgs: any[]) { pushWithLevel('error', 'source', LOG_SOURCE.PLAYER, msgs) },
  /** 音源脚本、换源、取流 → 音源 */
  source(...msgs: any[]) { pushWithLevel('info', 'source', LOG_SOURCE.SOURCE, msgs) },
  sourceWarn(...msgs: any[]) { pushWithLevel('warn', 'source', LOG_SOURCE.SOURCE, msgs) },
  sourceError(...msgs: any[]) { pushWithLevel('error', 'source', LOG_SOURCE.SOURCE, msgs) },
  /** 网络请求、超时、DNS、HTTP 状态 → 音源（基本都发生在取流/拉脚本时） */
  network(...msgs: any[]) { pushWithLevel('info', 'source', LOG_SOURCE.NETWORK, msgs) },
  networkWarn(...msgs: any[]) { pushWithLevel('warn', 'source', LOG_SOURCE.NETWORK, msgs) },
  networkError(...msgs: any[]) { pushWithLevel('error', 'source', LOG_SOURCE.NETWORK, msgs) },

  /** 歌词加载 / 解析 / 预加载失败 → 功能 */
  lyric(...msgs: any[]) { pushWithLevel('info', 'feature', LOG_SOURCE.LYRIC, msgs) },
  lyricWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', LOG_SOURCE.LYRIC, msgs) },
  lyricError(...msgs: any[]) { pushWithLevel('error', 'feature', LOG_SOURCE.LYRIC, msgs) },
  /** 文件读写、权限、导入导出 → 功能 */
  storage(...msgs: any[]) { pushWithLevel('info', 'feature', LOG_SOURCE.STORAGE, msgs) },
  storageWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', LOG_SOURCE.STORAGE, msgs) },
  storageError(...msgs: any[]) { pushWithLevel('error', 'feature', LOG_SOURCE.STORAGE, msgs) },
  /** 歌曲下载 → 功能 */
  download(...msgs: any[]) { pushWithLevel('info', 'feature', LOG_SOURCE.DOWNLOAD, msgs) },
  downloadWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', LOG_SOURCE.DOWNLOAD, msgs) },
  downloadError(...msgs: any[]) { pushWithLevel('error', 'feature', LOG_SOURCE.DOWNLOAD, msgs) },
  /** 其它功能失败：收藏、评论、同步、统计… */
  feature(...msgs: any[]) { pushWithLevel('info', 'feature', LOG_SOURCE.FEATURE, msgs) },
  featureWarn(...msgs: any[]) { pushWithLevel('warn', 'feature', LOG_SOURCE.FEATURE, msgs) },
  featureError(...msgs: any[]) { pushWithLevel('error', 'feature', LOG_SOURCE.FEATURE, msgs) },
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
  return list.slice().reverse().map(item =>
    `${formatTime(item.time)} ${item.level.toUpperCase()} [${item.cat}${item.source ? '/' + item.source : ''}]${item.location ? ' @ ' + item.location : ''} ${item.msg}`,
  ).join('\n')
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
    const metaParts = [
      item.source ? LOG_SOURCE_LABELS[item.source] ?? item.source : '',
      item.tag ? `.${item.tag}` : '',
      item.location ? `@ ${item.location}` : '',
    ].filter(Boolean)
    lines.push(`[${formatTime(item.time)}] ${levelTag}${metaParts.length ? '  ' + metaParts.join(' ') : ''}`)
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
      const metaParts = [
        item.source ? LOG_SOURCE_LABELS[item.source] ?? item.source : '',
        item.location ? `@ ${item.location}` : '',
      ].filter(Boolean)
      bodyLines.push(`[${formatTime(item.time)}] ${levelTag}${metaParts.length ? '  ' + metaParts.join(' ') : ''}`)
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
