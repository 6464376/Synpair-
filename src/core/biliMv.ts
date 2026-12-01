import { httpFetch } from '@/utils/request'
import { toMD5 } from '@/utils/tools'

/**
 * B 站 MV 搜索（wbi 签名版搜索接口）
 * 流程：nav 接口取 wbi 密钥 → 参数排序 + md5 签名 → 带随机 buvid3 请求搜索接口。
 * 搜索失败时上层降级为浏览器打开 B 站搜索页。
 */

const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'
const MIXIN_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40, 57,
  56, 54, 26, 51, 34, 44, 30, 52,
]

let mixinKeyCache: { key: string, time: number } | null = null

const getMixinKey = async(): Promise<string> => {
  if (mixinKeyCache && Date.now() - mixinKeyCache.time < 60 * 60 * 1000) return mixinKeyCache.key
  const resp: { body: any } = await httpFetch('https://api.bilibili.com/x/web-interface/nav', {
    method: 'get',
    timeout: 8000,
    headers: { 'User-Agent': UA, Referer: 'https://www.bilibili.com/' },
  }).promise
  const body = resp.body
  const imgUrl: string = body?.data?.wbi_img?.img_url ?? ''
  const subUrl: string = body?.data?.wbi_img?.sub_url ?? ''
  if (!imgUrl || !subUrl) throw new Error('wbi key fetch failed')
  const raw = imgUrl.split('/').pop()!.split('.')[0] + subUrl.split('/').pop()!.split('.')[0]
  const key = MIXIN_TAB.map(i => raw[i]).join('').slice(0, 32)
  mixinKeyCache = { key, time: Date.now() }
  return key
}

// B 站风控需要 buvid3 cookie，生成一个随机合法格式的即可通过搜索接口
const genBuvid3 = (): string => {
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${hex(3)}-${hex(12)}infoc`
}

export interface MvInfo {
  bvid: string
  title: string
  author: string
  duration: string
  pic: string
}

export const searchMv = async(name: string, singer?: string): Promise<MvInfo[]> => {
  const mixinKey = await getMixinKey()
  const wts = Math.floor(Date.now() / 1000)

  const params: Record<string, string> = {
    keyword: `${name} ${singer ?? ''} MV`.trim(),
    page: '1',
    search_type: 'video',
    wts: String(wts),
  }
  const query = Object.keys(params).sort()
    .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(params[k].replace(/[!'()*]/g, ''))}`)
    .join('&')
  const w_rid = toMD5(query + mixinKey)

  const resp: { body: any } = await httpFetch(`https://api.bilibili.com/x/web-interface/search/type?${query}&w_rid=${w_rid}`, {
    method: 'get',
    timeout: 9000,
    headers: {
      'User-Agent': UA,
      Referer: 'https://search.bilibili.com/',
      Cookie: `buvid3=${genBuvid3()}; b_nut=${wts}`,
    },
  }).promise
  const body = resp.body

  if (body?.code != 0) throw new Error(`bili search code ${body?.code}`)

  const results: any[] = body?.data?.result ?? []
  return results
    .filter(r => r.type == 'video' && r.bvid)
    .slice(0, 12)
    .map(r => ({
      bvid: r.bvid,
      title: String(r.title ?? '').replace(/<[^>]+>/g, ''),
      author: String(r.author ?? ''),
      duration: String(r.duration ?? ''),
      pic: String(r.pic ?? '').replace(/^http:/, 'https:'),
    }))
}

export const getMvPlayerUrl = (bvid: string): string => {
  return `https://player.bilibili.com/player.html?bvid=${bvid}&autoplay=1&danmaku=0&high_quality=1&muted=0`
}

export const getMvSearchPageUrl = (keyword: string): string => {
  return `https://search.bilibili.com/all?keyword=${encodeURIComponent(`${keyword} MV`)}`
}
