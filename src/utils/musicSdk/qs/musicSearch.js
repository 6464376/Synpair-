import { httpFetch } from '../../request'
import { qsApi, qsHeaders, getCookie } from './utils'
import { parseSearchItem } from './musicInfo'

/**
 * 官方搜索端点候选。汽水的搜索接口在不同版本上路径不一样，
 * 而且没登录态时不会报错、只是返回空，所以逐个试、谁先出歌用谁。
 */
const SEARCH_ENDPOINTS = [
  {
    path: '/luna/search/track',
    body: (keyword, offset, limit) => ({ keyword, search_type: 'track', offset, limit, search_id: '' }),
  },
  {
    path: '/luna/search/v2',
    body: (keyword, offset, limit) => ({ keyword, search_type: 'track', offset, limit, search_source: 'search_result' }),
  },
  {
    path: '/luna/search',
    body: (keyword, offset, limit) => ({ keyword, search_type: 'track', offset, limit }),
  },
]

/** 长成一首歌的对象：有 id 和名字，并且带歌手信息 */
const looksLikeTrack = node => {
  if (!node || typeof node != 'object' || Array.isArray(node)) return false
  const id = node.id
  if (typeof id != 'string' && typeof id != 'number') return false
  if (typeof node.name != 'string' || !node.name) return false
  return Array.isArray(node.artists) || typeof node.artist == 'string' || node.artist != null
}

/**
 * 不知道响应外壳长什么样，就整棵树挖一遍：
 * 只要某个节点像歌，就收下，不再往下钻（避免重复和噪音）。
 */
const collectTracks = (node, out, depth = 0) => {
  if (!node || typeof node != 'object' || depth > 8) return
  if (Array.isArray(node)) {
    for (const item of node) collectTracks(item, out, depth + 1)
    return
  }
  if (looksLikeTrack(node)) {
    out.push(node)
    return
  }
  for (const key of Object.keys(node)) collectTracks(node[key], out, depth + 1)
}

export default {
  limit: 20,
  total: 0,
  page: 0,
  allPage: 1,

  requestOnce(endpoint, keyword, offset, limit) {
    const request = httpFetch(qsApi(endpoint.path), {
      method: 'post',
      headers: qsHeaders(),
      body: endpoint.body(keyword, offset, limit),
    })
    return request.promise.then(({ body, statusCode }) => {
      if (statusCode !== 200 || !body) return []
      const out = []
      collectTracks(body, out)
      return out
    })
  },

  async requestSearch(keyword, offset, limit) {
    let lastError
    for (const endpoint of SEARCH_ENDPOINTS) {
      try {
        const tracks = await this.requestOnce(endpoint, keyword, offset, limit)
        if (tracks.length) return tracks
      } catch (err) {
        lastError = err
      }
    }
    if (!getCookie()) {
      throw new Error('汽水搜索需要登录 Cookie，请到 设置 → 音源 → 汽水音乐 填入')
    }
    if (lastError) throw lastError
    throw new Error('汽水搜索没有返回结果，Cookie 可能已失效')
  },

  search(str, page = 1, limit) {
    if (limit == null) limit = this.limit
    const keyword = String(str ?? '').trim()
    if (!keyword) return Promise.reject(new Error('请输入歌名或歌手'))
    // 没 Cookie 时三个端点必然都空转，别拖慢「全部音源」并发搜索
    if (!getCookie()) return Promise.reject(new Error('汽水搜索需要登录 Cookie，请到 设置 → 音源 → 汽水音乐 填入'))

    const offset = (page - 1) * limit
    return this.requestSearch(keyword, offset, limit).then(tracks => {
      const list = []
      const ids = new Set()
      for (const track of tracks) {
        const id = String(track.id)
        if (ids.has(id)) continue
        ids.add(id)
        list.push(parseSearchItem(track))
        if (list.length >= limit) break
      }

      this.page = page
      this.total = list.length
      // 汽水不返回总数，用「这一页有没有满」判断还有没有下一页
      this.allPage = list.length >= limit ? page + 1 : page

      return {
        list,
        allPage: this.allPage,
        limit,
        total: this.total,
        source: 'qs',
      }
    })
  },
}
