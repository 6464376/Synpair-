declare namespace LX.PlayStat {
  type RangeKey = 'day' | 'week' | 'month' | 'year' | 'all'

  interface SongStat {
    id: string
    name: string
    singer: string
    source: string
    pic: string | null
    count: number
    seconds: number
    last: number
  }

  interface ArtistStat {
    id: string
    name: string
    pic: string | null
    count: number
    seconds: number
    last: number
  }

  interface DayStat {
    [date: string]: {
      plays: number
      seconds: number
    }
  }

  interface PlayStatState {
    totalPlays: number
    totalSeconds: number
    songs: SongStat[]
    artists: ArtistStat[]
    days: DayStat
    hours: number[]
    /** 听歌地点（IP 归属地城市 → 播放次数），用于年度报告展示听歌城市 */
    cities: Record<string, number>
    since: number
    version: number
  }

  interface RangeBar {
    date: string
    label: string
    plays: number
  }

  interface RangeSummary {
    plays: number
    seconds: number
  }
}
