import { httpFetch } from '../../request'
import { getCookie } from './utils'
import { parseTrack } from './musicInfo'

/**
 * 汽水排行榜
 *
 * 官方的榜单接口不在 api.qishui.com 上（那里只有 track / search），
 * 而是搜索页的「发现」聚合块：POST beta-luna.douyin.com/luna/search-block。
 * 这个接口不需要登录态，返回体里 search_chart_block.charts 就是当天的榜单：
 *   热歌榜 / 新歌榜 / 音乐人歌曲榜（每期各 20 首，带完整 bit_rates）
 *
 * 注意：必须用 Android 端参数（device_platform=android + 客户端 UA），
 * 换成 Web 参数只会返回「热搜词」那一个榜，拿不到歌曲榜。
 */

/** 客户端 UA：和汽水 Android 客户端一致，接口按它决定返回哪些块 */
const ANDROID_UA = 'com.luna.music/100217030 (Linux; U; Android 13; zh_CN; ANY-AN00)'

const BLOCK_HOSTS = [
  'https://beta-luna.douyin.com',
  // 备用：同源的正式域名，参数一致（返回的块可能少一些）
  'https://api.qishui.com',
]

const BLOCK_QUERY = [
  'aid=8478',
  'app_name=luna',
  'device_id=7000000000000000001',
  'iid=8000000000000000001',
  'cdid=00000000-0000-4000-8000-000000000001',
  'openudid=0000000000000001',
  'device_platform=android',
  'os=android',
  'os_version=13',
  'version_code=100217030',
  'version_name=21.7.0',
  'channel=appstore',
  'package=com.luna.music',
].join('&')

/** 整个响应约 400~500 KB，榜单按天更新，缓存 10 分钟足够 */
const CACHE_TTL = 10 * 60 * 1000

let cache = { time: 0, charts: [] }
let inflight = null

const blockHeaders = () => {
  const headers = {
    'User-Agent': ANDROID_UA,
    'Content-Type': 'application/json; charset=utf-8',
  }
  const cookie = getCookie()
  if (cookie) headers.Cookie = cookie
  return headers
}

const requestBlock = host => {
  const request = httpFetch(`${host}/luna/search-block?${BLOCK_QUERY}`, {
    method: 'post',
    headers: blockHeaders(),
    body: {},
  })
  return request.promise.then(({ body, statusCode }) => {
    if (statusCode !== 200 || !body) throw new Error('汽水榜单接口不可用')
    const charts = body.search_chart_block && body.search_chart_block.charts
    if (!Array.isArray(charts) || !charts.length) throw new Error('汽水榜单没有返回数据')
    return charts
  })
}

const tryHosts = (index = 0) => {
  if (index >= BLOCK_HOSTS.length) return Promise.reject(new Error('汽水榜单加载失败，请稍后再试'))
  return requestBlock(BLOCK_HOSTS[index]).catch(() => tryHosts(index + 1))
}

const loadCharts = (force = false) => {
  if (!force && cache.charts.length && Date.now() - cache.time < CACHE_TTL) {
    return Promise.resolve(cache.charts)
  }
  if (inflight) return inflight
  inflight = tryHosts().then(charts => {
    cache = { time: Date.now(), charts }
    inflight = null
    return charts
  }).catch(err => {
    inflight = null
    throw err
  })
  return inflight
}

/** 榜单曲目藏在 play_media 里，层级不止一种，按顺序试 */
const TRACK_PATHS = [
  ['play_media', 'entity', 'track_wrapper', 'track'],
  ['play_media', 'track_wrapper', 'track'],
  ['play_media', 'track'],
  ['entity', 'track_wrapper', 'track'],
  ['media', 'entity', 'track_wrapper', 'track'],
  ['track_wrapper', 'track'],
  ['track'],
]

const pickTrack = node => {
  for (const path of TRACK_PATHS) {
    let cur = node
    let ok = true
    for (const step of path) {
      if (cur && typeof cur === 'object' && step in cur) {
        cur = cur[step]
      } else {
        ok = false
        break
      }
    }
    if (ok && cur && typeof cur === 'object' && cur.id) return cur
  }
  return null
}

/** 20261126 → 11/26 */
const formatIssue = issueDate => {
  const value = String(issueDate || '')
  if (!/^\d{8}$/.test(value)) return ''
  return `${value.slice(4, 6)}/${value.slice(6, 8)}`
}

const chartsToBoards = charts => charts
  // 只取歌曲榜；热搜词榜（type=query）没有歌曲，不要放进来
  .filter(chart => chart && chart.type === 'track' && Array.isArray(chart.content) && chart.content.length)
  .map(chart => ({
    id: `qs__${chart.id}`,
    bangid: String(chart.id),
    name: chart.title || chart.name || '汽水榜单',
    source: 'qs',
    updateTime: formatIssue(chart.issue_date),
    count: chart.content.length,
  }))

export default {
  limit: 20,

  async getBoards() {
    const charts = await loadCharts()
    const list = chartsToBoards(charts)
    if (!list.length) throw new Error('汽水暂时没有榜单')
    return {
      list,
      source: 'qs',
    }
  },

  async getList(bangid, page = 1) {
    const charts = await loadCharts()
    const chart = charts.find(item => String(item.id) === String(bangid))
    if (!chart) throw new Error('汽水榜单不存在或已过期')

    const list = []
    const ids = new Set()
    for (const item of chart.content || []) {
      const track = pickTrack(item)
      if (!track) continue
      const id = String(track.id)
      if (ids.has(id)) continue
      ids.add(id)
      list.push(parseTrack(track))
    }

    return {
      total: list.length,
      list,
      limit: this.limit,
      page,
      source: 'qs',
      allPage: 1,
    }
  },

  getDetailPageUrl(id) {
    const chartId = typeof id === 'string' ? id.replace('qs__', '') : id
    return `https://www.qishui.com/chart/${chartId}`
  },
}
