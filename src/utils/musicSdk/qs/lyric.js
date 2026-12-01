import { getTrackDetail } from './musicInfo'

/**
 * 汽水返回的是 krc 逐字歌词：
 *   [22740,1780]<0,180,0>Not <180,210,0>a <390,190,0>single ...
 * 结构是 [行起始ms,行时长ms]<字偏移ms,字时长ms,?>, 这里换成 App 用的 LRC + lxlyric。
 */
const formatTime = ms => {
  const minute = Math.floor(ms / 60000)
  const second = Math.floor((ms % 60000) / 1000)
  const msec = ms % 1000
  return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}.${String(msec).padStart(3, '0')}`
}

const parseKrc = content => {
  const lrcLines = []
  const lxLines = []
  for (const raw of content.split(/\r?\n/)) {
    const match = /^\[(\d+),(\d+)\](.*)$/.exec(raw)
    if (!match) continue

    const start = Number(match[1])
    const body = match[3]

    const plain = body.replace(/<\d+,\d+(?:,\d+)?>/g, '').trim()
    if (plain) lrcLines.push(`[${formatTime(start)}]${plain}`)

    // 去掉第三个参数（保留 <起点,时长> 即可被 App 识别成逐字歌词）
    const lxBody = body.replace(/<(\d+),(\d+)(?:,\d+)?>/g, (_, offset, duration) => `<${offset},${duration}>`)
    if (lxBody.trim()) lxLines.push(`[${formatTime(start)}]${lxBody}`)
  }
  return {
    lyric: lrcLines.join('\n'),
    lxlyric: lxLines.join('\n'),
  }
}

export default {
  getLyric(songInfo) {
    return {
      promise: getTrackDetail(songInfo.songmid).then(detail => {
        const lyric = detail.lyric || {}
        const content = lyric.content || ''
        if (!content) return Promise.reject(new Error('该歌曲没有歌词'))

        const parsed = parseKrc(content)
        if (!parsed.lyric) return Promise.reject(new Error('该歌曲没有歌词'))

        const translations = lyric.translations || {}
        return {
          lyric: parsed.lyric,
          lxlyric: parsed.lxlyric || null,
          tlyric: translations.cn || translations.en || null,
          rlyric: null,
        }
      }),
      cancelHttp() {},
    }
  },
}
