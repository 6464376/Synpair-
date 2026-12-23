import musicSdk from '@/utils/musicSdk'
import settingState from '@/store/setting/state'

/**
 * 平台可用性实测（逐平台）
 *
 * 之前的检测只请求「热搜接口」，只能说明接口通不通，用户看不出到底能不能听歌。
 * 现在每个平台走两步真实链路：
 *  1. 搜索：musicSdk[平台].musicSearch.search() —— 记录搜索耗时，并拿到一首样本歌；
 *  2. 取链接：musicSdk[平台].getMusicUrl(样本歌, 音质) —— 走当前生效音源的取流链路，
 *     记录能否拿到播放地址与耗时。
 *
 * 结果分三态：
 *  - ok          可用（搜索 + 取链接都成功）
 *  - search-only 仅可搜索（能搜到歌，但取不到播放地址：音源未覆盖/接口 500/无版权等）
 *  - fail        不可用（搜索就失败：超时、接口异常、无结果）
 *
 * 注意：各平台模块内部复用 _requestObj，并发会互相 cancelHttp，必须串行调用。
 */

export interface PlatformMeta {
  id: string
  name: string
  short: string
  color: string
}

export const PLATFORMS: PlatformMeta[] = [
  { id: 'kw', name: '酷我音乐', short: '酷我', color: '#4C7EF3' },
  { id: 'kg', name: '酷狗音乐', short: '酷狗', color: '#4A86D8' },
  { id: 'tx', name: 'QQ 音乐', short: 'QQ', color: '#5C9EF0' },
  { id: 'wy', name: '网易云音乐', short: '网易', color: '#35B7A8' },
  { id: 'mg', name: '咪咕音乐', short: '咪咕', color: '#6E86D9' },
  // 汽水：搜索依赖登录 Cookie，没有 Cookie 时只能提示，不能算「平台挂了」
]

export type ProbeStatus = 'ok' | 'search-only' | 'fail'

export interface PlatformProbeResult {
  status: ProbeStatus
  /** 搜索耗时（ms） */
  searchMs?: number
  /** 取链接耗时（ms） */
  urlMs?: number
  /** 取样歌曲：歌名 - 歌手 */
  sample?: string
  /** 失败原因（尽量具体：HTTP 状态 / 超时 / 空结果 / 未覆盖） */
  message?: string
  /** 0-100 评分 */
  score: number
}

const SEARCH_TIMEOUT = 9000
const URL_TIMEOUT = 12000

const withTimeout = async <T>(p: Promise<T>, ms: number, message: string): Promise<T> => {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => { reject(new Error(message)) }, ms)
    p.then(
      value => { clearTimeout(timer); resolve(value) },
      err => { clearTimeout(timer); reject(err) },
    )
  })
}

/** 把各种错误整理成一句人能看懂的话（含 HTTP 状态） */
const describeError = (err: any): string => {
  const raw = err instanceof Error ? err.message : String(err ?? '')
  const status = err?.status ?? err?.response?.status ?? err?.code
  if (raw && /timeout|超时/i.test(raw)) return '连接超时'
  if (raw) {
    if (status && !String(raw).includes(String(status))) return `HTTP ${status} · ${raw}`
    return raw.length > 48 ? `${raw.slice(0, 48)}…` : raw
  }
  return status ? `HTTP ${status}` : '未知错误'
}

/** 当前音源在某个平台声明的音质档位（没有声明 = 未覆盖该平台） */
const declaredQualitys = (source: string): string[] | null => {
  const list = (global.lx as any)?.qualityList?.[source]
  return Array.isArray(list) ? list as string[] : null
}

const pickQuality = (source: string, song: any): string => {
  const declared = declaredQualitys(source)
  if (declared?.length) {
    if (declared.includes('128k')) return '128k'
    return declared[0]
  }
  const types: string[] = Array.isArray(song?.types) ? song.types.map((t: any) => String(t?.type)) : []
  if (types.includes('128k')) return '128k'
  return types[0] ?? '128k'
}

const clampScore = (value: number) => Math.max(0, Math.min(100, Math.round(value)))

/**
 * 汽水没有 Cookie 时的检测：搜索确实用不了，但榜单和取流是免登录的，
 * 所以不能直接判「平台挂了」，改测「榜单 → 取流」这条真实链路。
 */
const probeQsWithoutCookie = async(mod: any): Promise<PlatformProbeResult> => {
  const start = Date.now()
  let sample = ''
  let searchMs = 0
  try {
    const boards: any = await withTimeout(
      Promise.resolve(mod.leaderboard.getBoards()),
      SEARCH_TIMEOUT,
      '榜单加载超时',
    )
    const board = boards?.list?.[0]
    if (!board) throw new Error('没有拿到汽水榜单')
    const detail: any = await withTimeout(
      Promise.resolve(mod.leaderboard.getList(board.bangid, 1)),
      SEARCH_TIMEOUT,
      '榜单加载超时',
    )
    const song = detail?.list?.[0]
    if (!song) throw new Error('汽水榜单没有歌曲')
    searchMs = Date.now() - start
    sample = [song.name, song.singer].filter(Boolean).join(' - ')

    const urlStart = Date.now()
    const ret = mod.getMusicUrl?.(song, '128k')
    if (!ret) throw new Error('音源未提供取链接能力')
    const urlInfo: any = await withTimeout(
      Promise.resolve(ret.promise ?? ret),
      URL_TIMEOUT,
      '取链接超时',
    )
    const url = typeof urlInfo === 'string' ? urlInfo : urlInfo?.url
    if (!url) throw new Error('未返回播放地址')

    return {
      status: 'search-only',
      searchMs,
      urlMs: Date.now() - urlStart,
      sample,
      message: '未填 Cookie：榜单和播放可用，搜索不可用',
      score: 55,
    }
  } catch (err) {
    return {
      status: 'fail',
      searchMs: Date.now() - start,
      sample: sample || undefined,
      message: `未填 Cookie，榜单链路也失败：${describeError(err)}`,
      score: 0,
    }
  }
}

export const probePlatform = async(
  id: string,
  keyword = '晴天 周杰伦',
): Promise<PlatformProbeResult> => {
  const mod = (musicSdk as any)[id]
  if (!mod?.musicSearch?.search) {
    return { status: 'fail', message: '该平台没有搜索接口', score: 0 }
  }
  // 汽水的搜索必须带登录 Cookie；缺失时改走免登录的榜单链路，别误报成「平台不可用」
  if (id === 'qs' && !String(settingState.setting['common.qsCookie'] ?? '').trim()) {
    return probeQsWithoutCookie(mod)
  }
  // 当前音源没有声明这个平台 → 搜索也许能过，但一定取不到播放地址
  // 汽水例外：即使没导入音源脚本，也有内置取流线路兜底，所以按内置线路的档位算作「已覆盖」
  const declared = declaredQualitys(id) ??
    (id === 'qs' ? ['128k', '320k', 'flac'] : null)

  // ── 1. 搜索 ────────────────────────────────────────────────
  const searchStart = Date.now()
  let song: any
  let searchMs = 0
  try {
    const result: any = await withTimeout(
      Promise.resolve(mod.musicSearch.search(keyword, 1, 3)),
      SEARCH_TIMEOUT,
      '搜索超时',
    )
    searchMs = Date.now() - searchStart
    const list = result?.list
    if (!Array.isArray(list) || !list.length) throw new Error('搜索无结果')
    song = list[0]
  } catch (err) {
    return {
      status: 'fail',
      searchMs: Date.now() - searchStart,
      message: describeError(err),
      score: 0,
    }
  }

  const sample = [song?.name, song?.singer].filter(Boolean).join(' - ')

  if (!declared?.length) {
    return {
      status: 'search-only',
      searchMs,
      sample,
      message: '当前音源未覆盖该平台',
      score: 40,
    }
  }

  // ── 2. 取链接 ──────────────────────────────────────────────
  const urlStart = Date.now()
  try {
    const quality = pickQuality(id, song)
    const ret = mod.getMusicUrl?.(song, quality)
    if (!ret) throw new Error('音源未提供取链接能力')
    const urlInfo: any = await withTimeout(
      Promise.resolve(ret.promise ?? ret),
      URL_TIMEOUT,
      '取链接超时',
    )
    const url = typeof urlInfo === 'string' ? urlInfo : urlInfo?.url
    if (!url) throw new Error('未返回播放地址')
    const urlMs = Date.now() - urlStart
    const total = searchMs + urlMs
    return {
      status: 'ok',
      searchMs,
      urlMs,
      sample,
      score: clampScore(100 - total / 120),
    }
  } catch (err) {
    const urlMs = Date.now() - urlStart
    return {
      status: 'search-only',
      searchMs,
      urlMs,
      sample,
      message: describeError(err),
      score: 45,
    }
  }
}

export interface ProbeOverview {
  results: Partial<Record<string, PlatformProbeResult>>
  /** 综合评分（各平台平均，未检测的平台按 0 计） */
  score: number
}

/** 串行逐个平台实测，边测边回传进度 */
export const probeAllPlatforms = async(
  onProgress?: (id: string, result: PlatformProbeResult) => void,
  keyword?: string,
): Promise<ProbeOverview> => {
  const results: Partial<Record<string, PlatformProbeResult>> = {}
  for (const p of PLATFORMS) {
    const result = await probePlatform(p.id, keyword)
    results[p.id] = result
    onProgress?.(p.id, result)
  }
  return { results, score: gradeScore(results) }
}

/** 综合评分：只用已检测的平台求平均，避免"还没测"把分数拉到很低 */
export const gradeScore = (results: Partial<Record<string, PlatformProbeResult>>): number => {
  const list = Object.values(results).filter(Boolean) as PlatformProbeResult[]
  if (!list.length) return 0
  const sum = list.reduce((acc, item) => acc + item.score, 0)
  return clampScore(sum / list.length)
}

export const scoreGrade = (score: number): { label: string, color: string } => {
  if (score >= 85) return { label: '优秀', color: '#2E9E6B' }
  if (score >= 65) return { label: '良好', color: '#5A84E7' }
  if (score >= 40) return { label: '一般', color: '#D98B2B' }
  return { label: '较差', color: '#D9483F' }
}

/** 单个音源脚本的整体检测结果：各平台明细 + 汇总 */
export interface SourceProbeResult {
  /** 脚本 id（user_api_xxx 或 builtin） */
  id: string
  /** 各平台实测结果 */
  platforms: Partial<Record<string, PlatformProbeResult>>
  /** 综合评分 */
  score: number
  /** 可用平台数 */
  okCount: number
  /** 可搜索平台数（含可用） */
  searchableCount: number
}

/**
 * 按音源脚本分别实测（逐个脚本切换后测各平台）。
 *
 * 原生层音源脚本是单实例，一次只能加载一个；检测时必须逐个切换到目标脚本，
 * 再走「搜索 + 取流」真实链路测该脚本在各平台的表现，最后把默认音源切回去。
 *
 * @param scriptIds   待检测的脚本 id 列表（按期望顺序）
 * @param switchSource 切换到指定脚本并等待初始化完成的函数（返回是否成功）
 * @param restore     检测结束后恢复默认音源的函数
 * @param onProgress  每个脚本检测完成的进度回调
 */
export const probeBySource = async(
  scriptIds: string[],
  switchSource: (id: string) => Promise<boolean>,
  restore: () => void,
  onProgress?: (result: SourceProbeResult) => void,
): Promise<SourceProbeResult[]> => {
  const results: SourceProbeResult[] = []
  for (const id of scriptIds) {
    let platforms: Partial<Record<string, PlatformProbeResult>> = {}
    try {
      const ok = await switchSource(id)
      if (!ok) {
        // 脚本加载失败：所有平台直接判不可用
        for (const p of PLATFORMS) {
          platforms[p.id] = { status: 'fail', message: '脚本加载失败', score: 0 }
        }
      } else {
        platforms = (await probeAllPlatforms()).results
      }
    } catch (err) {
      for (const p of PLATFORMS) {
        platforms[p.id] = { status: 'fail', message: describeError(err), score: 0 }
      }
    }
    const list = Object.values(platforms).filter(Boolean) as PlatformProbeResult[]
    const okCount = list.filter(r => r.status === 'ok').length
    const searchableCount = list.filter(r => r.status === 'ok' || r.status === 'search-only').length
    const result: SourceProbeResult = {
      id,
      platforms,
      score: gradeScore(platforms),
      okCount,
      searchableCount,
    }
    results.push(result)
    onProgress?.(result)
  }
  restore()
  return results
}
