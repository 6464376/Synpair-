import settingState from '@/store/setting/state'

/**
 * 汽水音乐（Soda Music / com.luna.music, aid=8478）Web 端接口常量
 *
 * 注意：官方 /luna/search/* 在没有登录态时会静默返回空响应，
 * 所以搜索必须在 设置 → 音源 → 汽水音乐 里填入 Cookie 才能用。
 */
export const QS_HOST = 'https://api.qishui.com'
export const QS_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
export const QS_REFERER = 'https://www.qishui.com/'
export const QS_QUERY = [
  'aid=8478',
  'device_platform=web',
  'version_code=100217030',
  'version_name=21.7.0',
  'channel=official',
  'device_id=7000000000000000001',
  'iid=8000000000000000001',
  'cdid=00000000-0000-4000-8000-000000000001',
  'openudid=0000000000000001',
].join('&')

/** 用户在设置页填的登录 Cookie，未填则返回空串 */
export const getCookie = () => {
  const value = settingState.setting['common.qsCookie']
  return typeof value == 'string' ? value.trim() : ''
}

export const qsHeaders = () => {
  const headers = {
    'User-Agent': QS_UA,
    Referer: QS_REFERER,
    Origin: 'https://www.qishui.com',
    'Accept-Language': 'zh-CN,zh;q=0.9',
  }
  const cookie = getCookie()
  if (cookie) headers.Cookie = cookie
  return headers
}

export const qsApi = path => `${QS_HOST}${path}?${QS_QUERY}`

/**
 * 汽水档位 → App 音质
 * 汽水：medium / higher / highest / lossless / spatial / hi_res
 * App：128k / 192k / 320k / flac / flac24bit
 * spatial（空间音频）在 App 里没有对应档位，暂归到 flac24bit
 */
export const QS_TO_LX = {
  medium: '128k',
  higher: '192k',
  highest: '320k',
  lossless: 'flac',
  spatial: 'flac24bit',
  hi_res: 'flac24bit',
}

/** App 音质 → 星海后端 quality 参数（星海只认 128k/320k/flac/spatial/hires） */
export const LX_TO_XINGHAI = {
  '128k': '128k',
  '192k': '320k',
  '320k': '320k',
  flac: 'flac',
  flac24bit: 'hires',
}

/** 星海汽水取流后端：主线路 + 备用线路（2026-11 起需配 X-Token 令牌） */
export const XINGHAI_HOSTS = ['zrcdy.dpdns.org', 'yy.zddyr.top']

export const xinghaiUrl = (host, params) => {
  const query = Object.keys(params)
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&')
  return `https://${host}/lx/api/?${query}`
}

/** 毫秒 → mm:ss */
export const formatInterval = ms => {
  if (!ms || ms <= 0) return null
  const total = Math.round(ms / 1000)
  const minute = Math.floor(total / 60)
  const second = total % 60
  return `${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`
}

/**
 * 汽水图片是 TOS 对象 + 模板后缀。url_cover.template_prefix 这个模板经常失效
 * （服务端返回 fail to get template），这里改用官方通用的 resize 模板。
 */
export const buildCoverUrl = cover => {
  if (!cover || !cover.uri || !Array.isArray(cover.urls) || !cover.urls.length) return null
  return `${cover.urls[0]}${cover.uri}~tplv-resize:720:720.image`
}
