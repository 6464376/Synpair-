import { state, createEmptyState } from './state'
import { event } from './event'
import { storageDataPrefix } from '@/config/constant'
import { saveData } from '@/plugins/storage'
import { getCurrentCity, initIpLocation } from '@/core/ipLocation'

const DAY_MS = 86400000
const MAX_SONGS = 300
const MAX_ARTISTS = 300

const RANGE_DAYS: Record<LX.PlayStat.RangeKey, number> = {
  day: 1,
  week: 7,
  month: 30,
  year: 365,
  all: 365 * 100,
}

const RANGE_LABEL: Record<LX.PlayStat.RangeKey, string> = {
  day: '今天',
  week: '本周',
  month: '本月',
  year: '今年',
  all: '全部',
}

export const RANGES: LX.PlayStat.RangeKey[] = ['day', 'week', 'month', 'year']

const rangeCutoff = (range: LX.PlayStat.RangeKey): number => {
  return Date.now() - RANGE_DAYS[range] * DAY_MS
}

const formatDay = (ts: number): string => {
  const d = new Date(ts)
  const m = d.getMonth() + 1
  const day = d.getDate()
  return `${d.getFullYear()}-${m < 10 ? '0' + m : m}-${day < 10 ? '0' + day : day}`
}

const getSongKey = (musicInfo: { source?: string, id?: string, path?: string }): string => {
  if (musicInfo.source !== 'local') return `${musicInfo.source}_${musicInfo.id}`
  return `local_${musicInfo.path ?? musicInfo.id}`
}

const touch = () => {
  state.version += 1
  event.stat_changed()
}

type PlayMusicLike = LX.Music.MusicInfo | LX.Download.ListItem

/**
 * 记录一次播放（歌曲开始播放时调用）。
 */
export const addPlay = (musicInfo: PlayMusicLike) => {
  const now = Date.now()
  const info = 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
  const songKey = getSongKey(info as { source: string, id: string })
  const dateKey = formatDay(now)
  const hour = new Date(now).getHours()

  // 总量
  state.totalPlays += 1

  // 每日统计
  if (!state.days[dateKey]) state.days[dateKey] = { plays: 0, seconds: 0 }
  state.days[dateKey].plays += 1

  // 24 小时分布
  state.hours[hour] = (state.hours[hour] ?? 0) + 1

  // 听歌地点（IP 归属地，静默失败不阻塞统计）
  const city = getCurrentCity()
  if (city) {
    if (!state.cities) state.cities = {}
    state.cities[city] = (state.cities[city] ?? 0) + 1
  } else {
    // 启动后 IP 归属地还没查完就点了播放：等定位结果回来后再补记这一笔
    void initIpLocation().then(() => {
      const resolved = getCurrentCity()
      if (!resolved) return
      if (!state.cities) state.cities = {}
      state.cities[resolved] = (state.cities[resolved] ?? 0) + 1
      touch()
      void savePlayStat()
    })
  }

  // 歌曲统计
  const pic = info.meta?.picUrl ?? null
  let song = state.songs.find(s => s.id === songKey)
  if (!song) {
    song = {
      id: songKey,
      name: info.name ?? '',
      singer: info.singer ?? '',
      source: info.source ?? '',
      pic,
      count: 0,
      seconds: 0,
      last: now,
    }
    state.songs.push(song)
    // 淘汰超出上限的歌曲（按 count、last 排序移除最少播放的）
    if (state.songs.length > MAX_SONGS) {
      state.songs.sort((a, b) => b.count - a.count || b.last - a.last)
      state.songs.length = MAX_SONGS
    }
  }
  song.count += 1
  song.last = now

  touch()
  void savePlayStat()
}

/**
 * 记录播放时长（歌曲结束或切换时调用）。
 * @param seconds 播放秒数（会四舍五入，0 < seconds <= 21600 才记录）
 */
export const addSeconds = (seconds: number, musicInfo?: PlayMusicLike) => {
  const s = Math.round(seconds)
  if (s <= 0 || s > 21600) return

  state.totalSeconds += s
  const dateKey = formatDay(Date.now())
  if (!state.days[dateKey]) state.days[dateKey] = { plays: 0, seconds: 0 }
  state.days[dateKey].seconds += s

  if (musicInfo) {
    const info = 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
    const songKey = getSongKey(info as { source: string, id: string })
    const song = state.songs.find(s => s.id === songKey)
    if (song) song.seconds += s
  }

  touch()
  void savePlayStat()
}

export const getSnapshot = (): LX.PlayStat.PlayStatState => state

const daysSinceKeys = (days: number): string[] => {
  const keys: string[] = []
  const now = new Date()
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    keys.push(formatDay(d.getTime()))
  }
  return keys
}

export const getRangeSummary = (range: LX.PlayStat.RangeKey): LX.PlayStat.RangeSummary => {
  let plays = 0
  let seconds = 0
  for (const key of daysSinceKeys(RANGE_DAYS[range])) {
    const day = state.days[key]
    if (day) {
      plays += day.plays
      seconds += day.seconds
    }
  }
  return { plays, seconds }
}

export const getSortedSongs = (): LX.PlayStat.SongStat[] => {
  return [...state.songs].sort((a, b) => b.count - a.count || b.last - a.last)
}

export const getSortedArtists = (): LX.PlayStat.ArtistStat[] => {
  return [...state.artists].sort((a, b) => b.count - a.count || b.last - a.last)
}

export const getSongsInRange = (range: LX.PlayStat.RangeKey, limit = 50): LX.PlayStat.SongStat[] => {
  const cutoff = rangeCutoff(range)
  return state.songs
    .filter(s => s.last >= cutoff)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

export const getArtistsInRange = (range: LX.PlayStat.RangeKey, limit = 50): LX.PlayStat.ArtistStat[] => {
  const cutoff = rangeCutoff(range)
  return state.artists
    .filter(a => a.last >= cutoff)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

export const getRangeBars = (range: LX.PlayStat.RangeKey): LX.PlayStat.RangeBar[] => {
  const days = RANGE_DAYS[range]
  const now = new Date()

  // day：按小时分桶（24h 热力）
  if (range == 'day') {
    const bars: LX.PlayStat.RangeBar[] = []
    for (let h = 0; h < 24; h++) {
      bars.push({ date: String(h), label: `${h}`, plays: state.hours[h] ?? 0 })
    }
    return bars
  }

  // week/month/year：按天分桶（month 按 5 天、year 按 30 天聚合）
  const step = range == 'month' ? 5 : range == 'year' ? 30 : 1
  const bars: LX.PlayStat.RangeBar[] = []
  for (let i = 0; i < days; i += step) {
    const d = new Date(now.getTime() - (days - 1 - i) * DAY_MS)
    const label = `${d.getMonth() + 1}/${d.getDate()}`
    // 聚合 [i, i+step) 天的 plays
    let plays = 0
    for (let j = 0; j < step; j++) {
      const dd = new Date(now.getTime() - (days - 1 - (i + j)) * DAY_MS)
      const key = formatDay(dd.getTime())
      plays += state.days[key]?.plays ?? 0
    }
    bars.push({ date: label, label, plays })
  }
  return bars
}

export const reset = () => {
  Object.assign(state, createEmptyState())
  state.version += 1
  void savePlayStat()
  event.stat_changed()
}

export const restore = (data: LX.PlayStat.PlayStatState) => {
  Object.assign(state, createEmptyState(), data)
  if (!state.cities || typeof state.cities !== 'object') state.cities = {}
  touch()
}

export const savePlayStat = async() => {
  await saveData(storageDataPrefix.playStat, { ...state })
}
