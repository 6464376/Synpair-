/**
 * 歌单同步主流程：本地歌单 <-> GitHub 云端文件
 *
 * 设计原则：
 *  - 只同步「用户自建歌单」，试听列表 / 收藏 / 本地歌曲（source = local）不参与，
 *    避免把私有文件和临时状态推到公开仓库
 *  - 同步范围可在设置里勾选（空 = 全部用户歌单）
 *  - 每天最多自动检查一次，且只有真的发现差异才弹窗，不打扰人
 *  - 冲突不自动选边：上传 / 下载 / 合并 三选一，取消则什么都不动
 */

import { getData, saveData, removeData } from '@/plugins/storage'
import { getUserLists, getListMusics } from '@/utils/listManage'
import { createList, overwriteListMusics } from '@/core/list'
import { syncDataBundle } from './dataBundle'
import { showAppDialog } from '@/core/appDialog'
import { toast } from '@/utils/tools'
import { log } from '@/utils/log'
import settingState from '@/store/setting/state'
import {
  GitHubPlaylistSync,
  GitHubError,
  normalizeSyncFile,
  SYNC_FILE_FORMAT,
  type SyncChoice,
  type SyncFile,
  type SyncPlaylist,
  type SyncTrack,
} from './github'

const CONFIG_KEY = 'synpair_github_playlists'
const DAY = 24 * 60 * 60 * 1000

export interface GitHubSyncConfig {
  token: string
  owner: string
  repo: string
  path: string
  /** 上次自动检查时间 */
  lastCheck: number
  /** 上次成功同步时间 */
  lastSyncAt: number
  /** 上次同步后的歌单内容指纹，用来判断哪一端变了 */
  lastHash: string
}

const emptyConfig = (): GitHubSyncConfig => ({
  token: '',
  owner: '',
  repo: '',
  path: 'playlists.json',
  lastCheck: 0,
  lastSyncAt: 0,
  lastHash: '',
})

export const loadGitHubConfig = async(): Promise<GitHubSyncConfig> => {
  try {
    const value = await getData<Partial<GitHubSyncConfig>>(CONFIG_KEY)
    if (!value || typeof value !== 'object') return emptyConfig()
    return {
      ...emptyConfig(),
      ...value,
      token: typeof value.token === 'string' ? value.token : '',
      owner: typeof value.owner === 'string' ? value.owner : '',
      repo: typeof value.repo === 'string' ? value.repo : '',
      path: typeof value.path === 'string' && value.path ? value.path : 'playlists.json',
    }
  } catch {
    return emptyConfig()
  }
}

export const saveGitHubConfig = async(patch: Partial<GitHubSyncConfig>): Promise<GitHubSyncConfig> => {
  const next = { ...await loadGitHubConfig(), ...patch }
  await saveData(CONFIG_KEY, next)
  return next
}

export const clearGitHubConfig = async() => {
  await removeData(CONFIG_KEY)
}

export const isBound = (config: GitHubSyncConfig) => !!(config.token && config.owner && config.repo)

const createClient = (config: GitHubSyncConfig) => new GitHubPlaylistSync({
  token: config.token,
  owner: config.owner,
  repo: config.repo,
  path: config.path,
})

// ---------- 本地歌单 <-> 云端结构 ----------

const trackFromMusic = (music: LX.Music.MusicInfo, addedAt: number): SyncTrack => ({
  id: music.id,
  title: music.name,
  artist: music.singer,
  addedAt: new Date(addedAt).toISOString(),
  source: music.source,
  interval: music.interval ?? null,
  meta: music.meta as unknown as Record<string, unknown>,
  albumName: (music.meta as any)?.albumName,
})

const musicFromTrack = (track: SyncTrack): LX.Music.MusicInfo => {
  const source = (track.source ? track.source : track.id.split('_')[0]) as LX.Source
  const music: LX.Music.MusicInfo = {
    id: track.id,
    name: track.title || track.id,
    singer: track.artist || '',
    source,
    interval: track.interval ?? null,
    meta: (track.meta ?? {}) as any,
  }
  return music
}

/** 当前要同步的歌单 ID；设置为空表示全部用户歌单 */
const selectedIds = (): string[] => {
  const value = settingState.setting['sync.githubPlaylistIds']
  return Array.isArray(value) ? value.filter(id => typeof id === 'string' && id) : []
}

/** 把本地歌单导出成云端文件结构 */
export const collectLocalFile = async(): Promise<SyncFile> => {
  const scope = selectedIds()
  const lists = await getUserLists()
  const targets = scope.length ? lists.filter(l => scope.includes(l.id)) : lists
  const playlists: SyncPlaylist[] = []

  for (const list of targets) {
    const musics = await getListMusics(list.id)
    const now = Date.now()
    playlists.push({
      id: list.id,
      name: list.name,
      updatedAt: new Date(list.locationUpdateTime ?? now).toISOString(),
      // local 歌曲（本地文件路径）不上传，换设备也没意义
      tracks: musics.filter(m => m.source !== 'local').map(m => trackFromMusic(m, list.locationUpdateTime ?? now)),
    })
  }

  return {
    format: SYNC_FILE_FORMAT,
    version: 1,
    updatedAt: new Date().toISOString(),
    playlists,
  }
}

/** 云端数据写回本地；返回写入的歌单数量 */
export const applySyncFile = async(file: SyncFile): Promise<number> => {
  const scope = selectedIds()
  const lists = await getUserLists()
  const exists = new Set(lists.map(l => l.id))
  let count = 0

  for (const playlist of file.playlists) {
    if (scope.length && !scope.includes(playlist.id)) continue
    const musics = playlist.tracks.map(musicFromTrack)
    if (exists.has(playlist.id)) {
      await overwriteListMusics(playlist.id, musics)
    } else {
      await createList({ id: playlist.id, name: playlist.name, list: musics })
      exists.add(playlist.id)
    }
    count += 1
  }

  return count
}

// ---------- 合并 ----------

/** 同一歌单按 track.id 去重合并；歌单名等信息取 updatedAt 较新的一端 */
export const mergeFiles = (local: SyncFile, remote: SyncFile): SyncFile => {
  const playlists = new Map<string, SyncPlaylist>()

  for (const playlist of [...remote.playlists, ...local.playlists]) {
    const existing = playlists.get(playlist.id)
    if (!existing) {
      playlists.set(playlist.id, { ...playlist, tracks: [...playlist.tracks] })
      continue
    }

    const tracks = new Map<string, SyncTrack>()
    for (const track of existing.tracks) tracks.set(track.id, track)
    for (const track of playlist.tracks) {
      if (!tracks.has(track.id)) tracks.set(track.id, track)
    }

    const newer = Date.parse(playlist.updatedAt) >= Date.parse(existing.updatedAt) ? playlist : existing
    playlists.set(playlist.id, { ...newer, tracks: [...tracks.values()] })
  }

  return {
    format: SYNC_FILE_FORMAT,
    version: Math.max(local.version || 0, remote.version || 0) + 1,
    updatedAt: new Date().toISOString(),
    playlists: [...playlists.values()],
  }
}

// ---------- 指纹 ----------

const hashOf = (playlists: SyncPlaylist[]) => {
  const normalized = playlists
    .map(p => ({ id: p.id, name: p.name, tracks: p.tracks.map(t => t.id) }))
    .sort((a, b) => a.id.localeCompare(b.id))
  return JSON.stringify(normalized)
}

// ---------- 同步动作 ----------

export interface SyncSummary {
  playlists: number
  tracks: number
}

const summarize = (file: SyncFile): SyncSummary => ({
  playlists: file.playlists.length,
  tracks: file.playlists.reduce((sum, p) => sum + p.tracks.length, 0),
})

/** 执行一次同步；cancel 时原样返回 */
export const runSync = async(choice: SyncChoice): Promise<{ file: SyncFile, summary: SyncSummary } | null> => {
  if (choice === 'cancel') return null

  const config = await loadGitHubConfig()
  if (!isBound(config)) throw new GitHubError('还没有绑定 GitHub 仓库')

  const client = createClient(config)
  const local = await collectLocalFile()

  // 操作前重新读云端，避免用过期 SHA 提交
  const remote = await client.getRemote()

  let finalFile: SyncFile
  if (choice === 'upload') {
    finalFile = await client.upload(local, remote?.sha)
  } else if (choice === 'download') {
    if (!remote) throw new GitHubError('云端还没有歌单，无法下载')
    await applySyncFile(remote.data)
    finalFile = remote.data
  } else {
    if (!remote) {
      finalFile = await client.upload(local)
    } else {
      const merged = mergeFiles(local, remote.data)
      await applySyncFile(merged)
      finalFile = await client.upload(merged, remote.sha)
    }
  }

  await saveGitHubConfig({
    lastCheck: Date.now(),
    lastSyncAt: Date.now(),
    lastHash: hashOf(finalFile.playlists),
  })

  // 歌单之外的数据（收藏 / 不喜欢 / 历史 / 统计 / 设置）单独一个文件，
  // 失败不影响歌单同步本身，只提示一句
  if (settingState.setting['sync.githubIncludeData']) {
    const result = await syncDataBundle(config, choice)
    if (!result.ok && result.message) toast(`其他数据同步失败：${result.message}`, 'long')
  }

  return { file: finalFile, summary: summarize(finalFile) }
}

const askChoice = async(local: SyncFile, remote: SyncFile | null): Promise<SyncChoice> => {
  if (!remote) {
    const key = await showAppDialog({
      title: '云端还没有歌单',
      message: '这个仓库里还没有同步文件。可以把当前本机歌单上传上去，之后在别的设备上就能拉取。',
      actions: [
        { key: 'cancel', text: '稍后再说', kind: 'cancel' },
        { key: 'upload', text: '上传本机歌单', kind: 'confirm' },
      ],
    })
    return key === 'upload' ? 'upload' : 'cancel'
  }

  const localInfo = summarize(local)
  const remoteInfo = summarize(remote)
  const key = await showAppDialog({
    title: '歌单同步',
    message: `云端和本机都有内容：\n云端 ${remoteInfo.playlists} 个歌单 · ${remoteInfo.tracks} 首\n本机 ${localInfo.playlists} 个歌单 · ${localInfo.tracks} 首\n\n合并会保留两边的歌单，按歌曲 ID 去重。`,
    actions: [
      { key: 'cancel', text: '以后再说', kind: 'cancel' },
      { key: 'download', text: '用云端覆盖本机', kind: 'neutral' },
      { key: 'upload', text: '用本机覆盖云端', kind: 'neutral' },
      { key: 'merge', text: '智能合并', kind: 'confirm' },
    ],
  })
  return (key || 'cancel') as SyncChoice
}

/**
 * 检查一次并（按需）询问同步方式。
 * @param manual 手动触发时忽略「今天已检查过」的限制
 */
export const checkPlaylists = async({ manual = false }: { manual?: boolean } = {}): Promise<void> => {
  const config = await loadGitHubConfig()
  if (!isBound(config)) {
    if (manual) toast('请先绑定 GitHub 仓库', 'long')
    return
  }

  try {
    const client = createClient(config)
    const local = await collectLocalFile()
    const remote = await client.getRemote()

    if (!remote) {
      if (!manual) {
        await saveGitHubConfig({ lastCheck: Date.now() })
        return
      }
      const choice = await askChoice(local, null)
      if (choice === 'cancel') return
      const result = await runSync(choice)
      if (result) toast(`已上传 ${result.summary.playlists} 个歌单`)
      return
    }

    const localHash = hashOf(local.playlists)
    const remoteHash = hashOf(remote.data.playlists)
    if (localHash === remoteHash) {
      await saveGitHubConfig({ lastCheck: Date.now() })
      if (manual) toast('云端与本机一致，无需同步')
      return
    }

    // 自动检查时，只处理「另一端有变化」的情况；本机无改动就不打扰
    if (!manual) {
      const localChanged = !config.lastHash || localHash !== config.lastHash
      const remoteChanged = !config.lastHash || remoteHash !== config.lastHash
      await saveGitHubConfig({ lastCheck: Date.now() })
      if (!localChanged && remoteChanged) {
        const key = await showAppDialog({
          title: '云端歌单有更新',
          message: `云端有 ${summarize(remote.data).playlists} 个歌单，本机歌单没有改动。要现在拉取到本机吗？`,
          actions: [
            { key: 'cancel', text: '暂不拉取', kind: 'cancel' },
            { key: 'download', text: '拉取到本机', kind: 'confirm' },
          ],
        })
        if (key === 'download') {
          const result = await runSync('download')
          if (result) toast(`已更新 ${result.summary.playlists} 个歌单`)
        }
        return
      }
      if (!remoteChanged) return
    }

    const choice = await askChoice(local, remote.data)
    if (choice === 'cancel') return
    const result = await runSync(choice)
    if (result) toast(`同步完成：${result.summary.playlists} 个歌单 · ${result.summary.tracks} 首`)
  } catch (err: any) {
    const message = err instanceof GitHubError ? err.message : (err?.message ?? '未知错误')
    log.featureError('歌单同步失败：', message)
    if (manual) toast(`同步失败：${message}`, 'long')
  }
}

/** 启动后调用：绑定过仓库且开启自动检查时，每天最多检查一次 */
export const autoCheckPlaylists = async(): Promise<void> => {
  const config = await loadGitHubConfig()
  if (!isBound(config)) return
  if (!settingState.setting['sync.githubAutoCheck']) return
  if (Date.now() - config.lastCheck < DAY) return
  await checkPlaylists({ manual: false })
}

export { normalizeSyncFile }
export type { SyncFile, SyncPlaylist, SyncTrack, SyncChoice }
