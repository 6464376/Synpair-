/**
 * 全量数据同步（Synpair 定制）
 *
 * 歌单同步已经在 playlistSync/index.ts 里跑通了，这里补上「歌单之外」的数据：
 * 收藏、不喜欢规则、最近播放、听歌统计、以及大部分设置项。
 *
 * 为什么单独一个文件：歌单用 playlists.json，这份数据用 synpair-data.json，
 * 两者互不影响 —— 只想同步歌单的人不会被迫上传设置，反之亦然。
 *
 * 设置项做了黑名单过滤：
 *  - sync.*：同步配置本身，跟着同步会互相覆盖形成环
 *  - common.apiSource / apiSourceList：每台设备装的音源脚本不同，强行覆盖会指向不存在的源
 */
import { getListMusics, listMusicOverwrite } from '@/utils/listManage'
import { getPlayHistory, overwritePlayHistory } from '@/core/playHistory'
import { getDislikeListRules } from '@/utils/data'
import { overwirteDislikeInfo } from '@/utils/dislikeManage'
import { action as playStatAction } from '@/store/playStat'
import settingState from '@/store/setting/state'
import { updateSetting } from '@/core/common'
import { LIST_IDS } from '@/config/constant'
import { log } from '@/utils/log'

const API = 'https://api.github.com'
export const DATA_FILE = 'synpair-data.json'
export const DATA_FORMAT = 'synpair-data'

const encodeBase64 = (text: string) => Buffer.from(text, 'utf8').toString('base64')
const decodeBase64 = (base64: string) => Buffer.from(base64.replace(/\s/g, ''), 'base64').toString('utf8')

export interface HistoryEntry {
  musicInfo: LX.Music.MusicInfo
  playAt: number
}

export interface DataBundle {
  format: typeof DATA_FORMAT
  version: number
  updatedAt: string
  love: LX.Music.MusicInfo[]
  dislikeRules: string
  history: HistoryEntry[]
  stat?: LX.PlayStat.PlayStatState
  settings?: Record<string, any>
}

const SETTING_BLACKLIST = new Set([
  'common.isAgreePact',
  'common.apiSource',
  'common.apiSourceList',
])

const isSyncableSetting = (key: string) => !key.startsWith('sync.') && !SETTING_BLACKLIST.has(key)

const musicKey = (music: LX.Music.MusicInfo) => `${music.source}_${music.id}`

/** 轻量 GitHub JSON 文件读写（只用于数据包，不复用歌单的 sync 结构） */
class GitHubJsonFile {
  constructor(
    private readonly token: string,
    private readonly owner: string,
    private readonly repo: string,
    private readonly path: string,
  ) {}

  private get url() {
    return `${API}/repos/${this.owner}/${this.repo}/contents/${this.path}`
  }

  private headers(): Record<string, string> {
    return {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${this.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    }
  }

  async read(): Promise<{ data: DataBundle, sha: string } | null> {
    let response: Response
    try {
      response = await fetch(this.url, { headers: this.headers() })
    } catch (err: any) {
      throw new Error(`网络请求失败：${err?.message ?? '请检查网络'}`)
    }
    if (response.status === 404) return null
    if (!response.ok) {
      throw new Error(response.status === 401
        ? '令牌无效或已过期'
        : `读取数据失败（HTTP ${response.status}）`)
    }

    const result = await response.json() as { content?: string, sha?: string }
    if (!result?.content || !result.sha) throw new Error('云端数据文件不完整')

    let parsed: DataBundle
    try {
      parsed = JSON.parse(decodeBase64(result.content))
    } catch {
      throw new Error('云端数据文件不是合法 JSON')
    }
    if (parsed?.format !== DATA_FORMAT) throw new Error('云端文件格式不匹配')
    return { data: normalizeBundle(parsed), sha: result.sha }
  }

  async write(data: DataBundle, sha?: string): Promise<DataBundle> {
    const next: DataBundle = { ...data, updatedAt: new Date().toISOString() }
    const body: Record<string, unknown> = {
      message: 'Update Synpair data',
      content: encodeBase64(JSON.stringify(next)),
    }
    if (sha) body.sha = sha

    const response = await fetch(this.url, {
      method: 'PUT',
      headers: this.headers(),
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      throw new Error(response.status === 409
        ? '云端文件刚被其他设备改过，请重新同步'
        : `上传数据失败（HTTP ${response.status}）`)
    }
    return next
  }
}

const normalizeBundle = (value: Partial<DataBundle>): DataBundle => ({
  format: DATA_FORMAT,
  version: Number(value.version) || 1,
  updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString(),
  love: Array.isArray(value.love) ? value.love.filter(m => m?.id) : [],
  dislikeRules: typeof value.dislikeRules === 'string' ? value.dislikeRules : '',
  history: Array.isArray(value.history) ? value.history.filter(h => h?.musicInfo?.id) : [],
  stat: value.stat,
  settings: value.settings && typeof value.settings === 'object' ? value.settings : {},
})

export const createDataClient = (config: { token: string, owner: string, repo: string, path: string }) => {
  // 数据包和歌单文件同目录，文件名固定
  const dir = config.path.includes('/') ? config.path.slice(0, config.path.lastIndexOf('/') + 1) : ''
  return new GitHubJsonFile(config.token, config.owner, config.repo, dir + DATA_FILE)
}

/** 导出本机数据 */
export const collectLocalBundle = async(): Promise<DataBundle> => {
  const love = await getListMusics(LIST_IDS.LOVE)
  let dislikeRules = ''
  try {
    dislikeRules = await getDislikeListRules() ?? ''
  } catch {
    dislikeRules = ''
  }

  const settings: Record<string, any> = {}
  for (const [key, value] of Object.entries(settingState.setting)) {
    if (!isSyncableSetting(key)) continue
    if (typeof value === 'function') continue
    settings[key] = value
  }

  return {
    format: DATA_FORMAT,
    version: 1,
    updatedAt: new Date().toISOString(),
    love: love.filter(m => m.source !== 'local'),
    dislikeRules,
    history: getPlayHistory().slice(0, 60),
    stat: { ...playStatAction.getSnapshot() },
    settings,
  }
}

/** 写回本机 */
export const applyBundle = async(bundle: DataBundle): Promise<void> => {
  if (bundle.love.length) {
    await listMusicOverwrite(LIST_IDS.LOVE, bundle.love)
  }
  if (bundle.dislikeRules) {
    await overwirteDislikeInfo(bundle.dislikeRules)
  }
  if (bundle.stat) {
    playStatAction.restore(bundle.stat)
    await playStatAction.savePlayStat()
  }
  if (bundle.settings && Object.keys(bundle.settings).length) {
    updateSetting(bundle.settings)
  }
  // 播放历史走 core 的覆盖接口，写完立刻反映到界面
  if (bundle.history.length) {
    overwritePlayHistory(bundle.history)
  }
}

/** 合并：收藏与历史按 id 并集，统计取累计播放次数更多的一份，设置以云端为准 */
export const mergeBundle = (local: DataBundle, remote: DataBundle): DataBundle => {
  const loveMap = new Map<string, LX.Music.MusicInfo>()
  for (const music of [...remote.love, ...local.love]) {
    if (!loveMap.has(musicKey(music))) loveMap.set(musicKey(music), music)
  }

  const historyMap = new Map<string, HistoryEntry>()
  for (const entry of [...remote.history, ...local.history]) {
    const key = musicKey(entry.musicInfo)
    const existing = historyMap.get(key)
    if (!existing || entry.playAt > existing.playAt) historyMap.set(key, entry)
  }

  const rules = new Set<string>()
  for (const line of `${remote.dislikeRules}\n${local.dislikeRules}`.split('\n')) {
    const text = line.trim()
    if (text) rules.add(text)
  }

  const localPlays = local.stat?.totalPlays ?? 0
  const remotePlays = remote.stat?.totalPlays ?? 0

  return {
    format: DATA_FORMAT,
    version: Math.max(local.version || 1, remote.version || 1) + 1,
    updatedAt: new Date().toISOString(),
    love: [...loveMap.values()],
    dislikeRules: [...rules].join('\n'),
    history: [...historyMap.values()]
      .sort((a, b) => b.playAt - a.playAt)
      .slice(0, 60),
    stat: remotePlays >= localPlays ? remote.stat : local.stat,
    settings: { ...(local.settings ?? {}), ...(remote.settings ?? {}) },
  }
}

/** 一段文字摘要，给弹窗用 */
export const describeBundle = (bundle: DataBundle | null) => {
  if (!bundle) return '无数据'
  return `收藏 ${bundle.love.length} 首 · 历史 ${bundle.history.length} 条 · 设置 ${Object.keys(bundle.settings ?? {}).length} 项`
}

/** 供 index.ts 调用：按选择上传 / 下载 / 合并数据包 */
export const syncDataBundle = async(
  config: { token: string, owner: string, repo: string, path: string },
  choice: 'upload' | 'download' | 'merge',
): Promise<{ ok: boolean, message?: string }> => {
  try {
    const client = createDataClient(config)
    const local = await collectLocalBundle()

    if (choice === 'upload') {
      const remote = await client.read().catch(() => null)
      await client.write(local, remote?.sha)
      return { ok: true }
    }

    const remote = await client.read()
    if (!remote) {
      // 云端还没有数据包：合并/下载都退化成首次上传
      await client.write(local)
      return { ok: true, message: '云端暂无数据，已上传本机数据' }
    }

    if (choice === 'download') {
      await applyBundle(remote.data)
      return { ok: true }
    }

    const merged = mergeBundle(local, remote.data)
    await applyBundle(merged)
    await client.write(merged, remote.sha)
    return { ok: true }
  } catch (err: any) {
    log.featureError('数据同步失败：', err?.message ?? err)
    return { ok: false, message: err?.message ?? '未知错误' }
  }
}
