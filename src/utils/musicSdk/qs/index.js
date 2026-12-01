import { httpFetch } from '../../request'
import { apis } from '../api-source'
import mg from '../mg'
import musicSearch from './musicSearch'
import leaderboard from './leaderboard'
import lyric from './lyric'
import pic from './pic'
import { QS_TO_LX, LX_TO_XINGHAI, XINGHAI_HOSTS, xinghaiUrl } from './utils'

/**
 * 汽水暂时没有歌单/排行榜/评论接口。
 * 这里从 mg 借一份结构、再把入口方法替换成 reject，
 * 这样 musicSdk 各源的结构保持一致，界面不会因为缺方法而崩。
 */
const unsupported = name => (..._args) => Promise.reject(new Error(`汽水暂不支持${name}`))

// ==================== 星海后端令牌 ====================

/**
 * 星海从 2026-11 起要求带服务器签发的 X-Token（本地自签会被判 403），
 * 令牌由 /lx/api/token.php?device_id=xxx 下发，有效期约 5 分钟。
 */
const TOKEN_TTL = 4 * 60 * 1000
const TOKEN_PATH = '/lx/api/token.php'
const CLIENT_NAME = 'Synpair-QS'

let deviceId = ''
let tokenCache = { token: '', host: '', time: 0 }

const getDeviceId = () => {
  if (!deviceId) {
    deviceId = `lx-online-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`
  }
  return deviceId
}

const requestToken = host => {
  const request = httpFetch(`https://${host}${TOKEN_PATH}?device_id=${encodeURIComponent(getDeviceId())}`, {
    method: 'get',
    headers: {
      'User-Agent': 'lx-music',
      'X-Client': CLIENT_NAME,
    },
  })
  return request.promise.then(({ body }) => {
    const token = body && body.data && body.data.token
    if (typeof token != 'string' || !token) throw new Error('星海令牌获取失败')
    return token
  })
}

const ensureToken = (host, force = false) => {
  if (!force && tokenCache.token && tokenCache.host === host && Date.now() - tokenCache.time < TOKEN_TTL) {
    return Promise.resolve(tokenCache.token)
  }
  return requestToken(host).then(token => {
    tokenCache = { token, host, time: Date.now() }
    return token
  })
}

/** 服务端判定令牌失效（过期 / 换网导致 IP 不符 / 非服务器签发）时刷新一次重试 */
const needRefreshToken = body => {
  const auth = body && body.auth
  if (!auth) return false
  return auth.tk_mismatch === true || auth.device_id === 'untrusted-token' || !!auth.tk_error
}

const requestUrl = (host, params, type, retried = false) => {
  return ensureToken(host, retried).then(token => {
    const request = httpFetch(xinghaiUrl(host, params), {
      method: 'get',
      headers: {
        'User-Agent': 'lx-music',
        'X-Client': CLIENT_NAME,
        'X-Token': token,
      },
    })
    return request.promise
  }).then(({ body }) => {
    if (!retried && needRefreshToken(body)) return requestUrl(host, params, type, true)

    const code = Number(body && body.code)
    if (code !== 200) throw new Error((body && body.msg) || '汽水取流失败')

    const data = body.data || {}
    let url = data.url || data.source_url || ''
    if (!url) throw new Error('汽水线路没有返回流媒体地址')
    if (data.key && !/[?&]key=/.test(url)) {
      url += `${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(data.key)}`
    }

    // 后端可能降级（例如非 VIP 只有 highest），回填真实档位，避免界面显示错音质
    return { url, type: QS_TO_LX[data.quality] || type }
  })
}

const tryHosts = (params, type, index = 0) => {
  if (index >= XINGHAI_HOSTS.length) return Promise.reject(new Error('汽水取流失败：线路都不可用'))
  return requestUrl(XINGHAI_HOSTS[index], params, type).catch(() => tryHosts(params, type, index + 1))
}

/**
 * 和 QQ / 网易 等平台一样，取流优先交给用户在「设置 → 音源」里选中的音源脚本：
 * 只要脚本在 sources 里声明了 qs + musicUrl（例如聆澜音源的赞助版），就走脚本的接口。
 * 没有脚本或脚本失败时，回落到内置的星海线路。
 */
const getScriptApi = () => {
  try {
    const api = apis('qs')
    return api && typeof api.getMusicUrl == 'function' ? api : null
  } catch (_) {
    return null
  }
}

const qs = {
  musicSearch,

  /**
   * 能力声明：哪些功能汽水真的没有。
   * 排行榜 / 歌单 / 热搜 / 评论 的 store 会读这张表，
   * 没能力就不把汽水放进对应的音源页签，避免出现「点进去空白」。
   */
  caps: {
    search: true,
    leaderboard: true,
    songlist: false,
    hotSearch: false,
    comment: false,
  },

  leaderboard,

  songList: {
    ...mg.songList,
    search: unsupported('歌单'),
    getTags: unsupported('歌单'),
    getList: unsupported('歌单'),
    getListDetail: unsupported('歌单'),
    getListDetailInfo: unsupported('歌单'),
  },

  hotSearch: {
    ...mg.hotSearch,
    getList: () => Promise.resolve({ source: 'qs', list: [] }),
  },

  comment: {
    ...mg.comment,
    getComment: unsupported('评论'),
    getHotComment: unsupported('评论'),
  },

  getMusicUrl(songInfo, type) {
    const id = String(songInfo.songmid || songInfo.id || '')
    if (!id) return { promise: Promise.reject(new Error('缺少汽水歌曲 ID')) }

    const params = {
      source: 'qs',
      songmid: id,
      name: songInfo.name || '',
      singer: songInfo.singer || '',
      albumName: songInfo.albumName || '',
      interval: songInfo.interval || '',
      quality: LX_TO_XINGHAI[type] || '320k',
    }
    const fallback = () => tryHosts(params, type)

    const scriptApi = getScriptApi()
    if (scriptApi) {
      try {
        const ret = scriptApi.getMusicUrl(songInfo, type)
        if (ret && ret.promise) {
          return {
            promise: ret.promise.catch(err => {
              console.log('汽水音源脚本取流失败，回落内置线路:', err && err.message ? err.message : err)
              return fallback()
            }),
            cancelHttp: () => { ret.canceleFn?.() },
          }
        }
      } catch (err) {
        console.log('汽水音源脚本不可用，使用内置线路:', err && err.message ? err.message : err)
      }
    }

    return {
      promise: fallback(),
      cancelHttp() {},
    }
  },

  getLyric(songInfo) {
    return lyric.getLyric(songInfo)
  },

  getPic(songInfo) {
    return pic.getPic(songInfo)
  },

  getMusicDetailPageUrl(songInfo) {
    return `https://www.qishui.com/track/${songInfo.songmid}`
  },
}

export default qs
