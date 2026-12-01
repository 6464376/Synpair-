import { sizeFormate } from '../../index'
import { httpFetch } from '../../request'
import { qsApi, qsHeaders, QS_TO_LX, formatInterval, buildCoverUrl } from './utils'

/** 曲目详情缓存：搜索结果是精简结构，取歌词/封面/音质档位都要再查一次详情 */
const detailCache = new Map()
const CACHE_TTL = 10 * 60 * 1000

/** 空间音频在 App 里没有独立档位，跳过，避免和 hi_res 抢 flac24bit */
const SKIP_QUALITYS = ['spatial']

export const getTrackDetail = trackId => {
  const id = String(trackId)
  const cached = detailCache.get(id)
  if (cached && Date.now() - cached.time < CACHE_TTL) return Promise.resolve(cached.data)

  const request = httpFetch(qsApi('/luna/track'), {
    method: 'post',
    headers: qsHeaders(),
    body: { media_type: 'track', track_id: id, queue_type: '' },
  })
  return request.promise.then(({ body, statusCode }) => {
    if (statusCode !== 200 || !body || !body.track) throw new Error('汽水曲目信息获取失败')
    detailCache.set(id, { time: Date.now(), data: body })
    return body
  })
}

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

/** 汽水 track 对象 → App 的歌曲结构 */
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

/** 搜索结果归一到 App 结构（没有 bit_rates 的浅结构也能用） */
export const parseSearchItem = track => {
  const parsed = parseTrack(track)
  parsed.songmid = String(track.id)
  return parsed
}
