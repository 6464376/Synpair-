import { httpFetch } from '@/utils/request'
import settingState from '@/store/setting/state'

/**
 * LRCLIB（https://lrclib.net）免费歌词库
 * 无需注册、无需 API Key，返回带时间戳的同步歌词。
 * 作为歌词获取的最后兜底：各音源与跨源匹配都失败时按「歌名 + 歌手」搜索匹配。
 */

const LRCLIB_HOST = 'https://lrclib.net/api'
const CLIENT_HEADER = { 'Lrclib-Client': 'Synpair Mobile (https://github.com/6464376/Synpair-)' }

const intervalToSeconds = (interval?: string): number | undefined => {
  if (!interval) return undefined
  const m = /^(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/.exec(interval.trim())
  if (!m) return undefined
  return parseInt(m[1]) * 60 + parseInt(m[2]) + (m[3] ? Number(`0.${m[3].padEnd(3, '0')}`) : 0)
}

interface LrclibRecord {
  trackName?: string
  artistName?: string
  duration?: number
  instrumental?: boolean
  plainLyrics?: string | null
  syncedLyrics?: string | null
}

export const getLrclibLyricInfo = async({
  name,
  singer,
  album,
  interval,
}: {
  name: string
  singer?: string
  album?: string
  interval?: string
}): Promise<LX.Music.LyricInfo> => {
  if (!settingState.setting['player.lrclibEnable']) throw new Error('lrclib disabled')
  if (!name) throw new Error('lrclib skip: no track name')

  const params = new URLSearchParams({ track_name: name })
  if (singer) params.set('artist_name', singer)
  if (album) params.set('album_name', album)

  const { body } = await httpFetch(`${LRCLIB_HOST}/search?${params.toString()}`, {
    method: 'get',
    timeout: 9000,
    headers: CLIENT_HEADER,
  }).promise

  const list = Array.isArray(body) ? body as LrclibRecord[] : []
  if (!list.length) throw new Error('lrclib not found')

  const duration = intervalToSeconds(interval)
  // 只取带时间轴的同步歌词（纯文本歌词无法跟随进度滚动，且下游校验要求时间轴）
  let target: LrclibRecord | undefined
  if (duration) {
    target = list.find(l => l.syncedLyrics && l.duration != null && Math.abs(l.duration - duration) <= 3)
  }
  target ??= list.find(l => l.syncedLyrics)
  if (!target || target.instrumental) throw new Error('lrclib no synced lyric')

  const lyric = (target.syncedLyrics ?? '').replace(/\r/g, '').trim()
  if (!lyric) throw new Error('lrclib empty lyric')

  return {
    lyric,
    tlyric: '',
    rlyric: '',
    lxlyric: '',
  }
}

/**
 * 从任意 MusicInfo（新格式）提取 LRCLIB 搜索所需信息
 */
export const getLrclibLyricInfoForMusic = async(musicInfo: LX.Music.MusicInfo): Promise<LX.Music.LyricInfo> => {
  return getLrclibLyricInfo({
    name: musicInfo.name,
    singer: musicInfo.singer,
    album: musicInfo.meta.albumName ?? undefined,
    interval: musicInfo.interval ?? undefined,
  })
}
