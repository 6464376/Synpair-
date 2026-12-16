import settingState from '@/store/setting/state'

/**
 * 用户在设置页填的登录 Cookie（榜单接口可选携带，未填则返回空串）。
 * 汽水的搜索 / 取流已走官方免登录接口，Cookie 仅榜单接口可选使用。
 */
export const getCookie = () => {
  const value = settingState.setting['common.qsCookie']
  return typeof value == 'string' ? value.trim() : ''
}

/**
 * 汽水档位 → App 音质（榜单曲目的 bit_rates 映射用）
 * 汽水：medium / higher / highest / lossless / spatial / hi_res
 * App：128k / 192k / 320k / flac / flac24bit
 */
export const QS_TO_LX = {
  medium: '128k',
  higher: '192k',
  highest: '320k',
  lossless: 'flac',
  spatial: 'flac24bit',
  hi_res: 'flac24bit',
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
