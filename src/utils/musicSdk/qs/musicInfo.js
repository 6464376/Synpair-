import { sizeFormate } from '../../index'
import { QS_TO_LX, formatInterval, buildCoverUrl } from './utils'

/** 空间音频在 App 里没有独立档位，跳过，避免和 hi_res 抢 flac24bit */
const SKIP_QUALITYS = ['spatial']

const parseQualitys = track => {
  const types = []
  const _types = {}
  const bitRates = Array.isArray(track.bit_rates) ? track.bit_rates : []
  for (const item of bitRates) {
    if (!item || SKIP_QUALITYS.includes(item.quality)) continue
    const type = QS_TO_LX[item.quality]
    if (!type || _types[type]) continue
    const size = item.size ? sizeFormate(item.size) : null
    types.push({ type, size })
    _types[type] = { size }
  }
  return { types, _types }
}

/** 汽水榜单 track 对象 → App 的歌曲结构 */
export const parseTrack = track => {
  const { types, _types } = parseQualitys(track)
  const artists = Array.isArray(track.artists) ? track.artists : []
  const album = track.album || {}
  const labelInfo = track.label_info || {}

  return {
    songmid: String(track.id),
    name: track.name || '',
    singer: artists.map(artist => artist.name).filter(Boolean).join(' / '),
    albumName: album.name || '',
    albumId: album.id ? String(album.id) : '',
    source: 'qs',
    interval: formatInterval(track.duration),
    img: buildCoverUrl(album.url_cover),
    lrc: null,
    types,
    _types,
    typeUrl: {},
    // 非标准字段，取流时用来说明失败原因
    qsDuration: track.duration || 0,
    qsOnlyVipPlayable: !!labelInfo.only_vip_playable,
  }
}
