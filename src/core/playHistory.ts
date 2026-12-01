/**
 * 最近播放记录（Synpair 定制）
 *
 * 洛雪本身没有「最近播放」列表，只有一份用于随机播放去重的 playedList。
 * 这里单独存一份带完整 musicInfo 的历史（上限 60 条），
 * 首页「现在就听」可以直接展示并一键续播。
 */
import { getData, saveData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'

export interface PlayHistoryItem {
  musicInfo: LX.Music.MusicInfo
  /** 最近一次播放的时间戳 */
  playAt: number
}

const MAX = 60

let items: PlayHistoryItem[] = []
let inited = false
let initing: Promise<void> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

const emit = () => {
  listeners.forEach(fn => { fn() })
}

const keyOf = (musicInfo: LX.Music.MusicInfo) => `${musicInfo.source}_${musicInfo.id}`

const scheduleSave = () => {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    void saveData(storageDataPrefix.playHistory, items).catch(() => {
      // 存储失败不影响播放
    })
  }, 600)
}

export const initPlayHistory = async(): Promise<void> => {
  if (initing) return initing
  initing = getData<PlayHistoryItem[]>(storageDataPrefix.playHistory)
    .then(data => {
      if (Array.isArray(data)) {
        items = data.filter(item => item?.musicInfo?.id)
      }
    })
    .catch(() => {})
    .finally(() => {
      inited = true
      emit()
    })
  return initing
}

export const getPlayHistory = () => items

export const isPlayHistoryInited = () => inited

export const subscribePlayHistory = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** 记录一次播放（歌曲开始播放时调用） */
export const addPlayHistory = (music: LX.Music.MusicInfo | LX.Download.ListItem) => {
  const musicInfo = 'progress' in music ? music.metadata.musicInfo : music
  if (!musicInfo?.id) return
  const key = keyOf(musicInfo)
  items = [
    { musicInfo, playAt: Date.now() },
    ...items.filter(item => keyOf(item.musicInfo) != key),
  ].slice(0, MAX)
  emit()
  scheduleSave()
}

/** 从记录里移除一首 */
export const removePlayHistory = (musicInfo: LX.Music.MusicInfo) => {
  const key = keyOf(musicInfo)
  const next = items.filter(item => keyOf(item.musicInfo) != key)
  if (next.length === items.length) return
  items = next
  emit()
  scheduleSave()
}

export const clearPlayHistory = () => {
  if (!items.length) return
  items = []
  emit()
  scheduleSave()
}

/** 全量覆盖（用于数据同步下载/合并后立刻生效，不用等重启） */
export const overwritePlayHistory = (next: PlayHistoryItem[]) => {
  items = Array.isArray(next)
    ? next.filter(item => item?.musicInfo?.id).slice(0, MAX)
    : []
  emit()
  scheduleSave()
}
