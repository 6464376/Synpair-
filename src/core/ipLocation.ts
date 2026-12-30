import { httpFetch } from '@/utils/request'
import { log } from '@/utils/log'

/**
 * 听歌地点：用 IP 归属地反查所在城市（不申请定位权限，精度到城市级）。
 * 每次启动异步查询一次，结果缓存在内存里；播放统计直接读缓存的城市名。
 *
 * 注意：ip-api.com 免费版只支持 http，请求 https 会返回 403；而 RN 的
 * fetch 会统一按 UTF-8 解码文本，pconline 的 GBK 响应会乱码。这里改用支持
 * HTTPS 且能返回中文的 ipwho.is（lang=zh-CN），再带两个兜底接口。
 */

let cachedCity: string | null = null
let settled = false
let queryPromise: Promise<string | null> | null = null
const listeners = new Set<(city: string | null) => void>()

const emit = () => {
  listeners.forEach(fn => { fn(cachedCity) })
}

/** 订阅城市解析结果（用于报告页在定位完成后刷新展示） */
export const subscribeCity = (fn: (city: string | null) => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

const normalizePlace = (value: unknown): string => {
  return String(value ?? '')
    .replace(/區/g, '区')
    .replace(/縣/g, '县')
    .replace(/臺/g, '台')
    .replace(/\s+/g, ' ')
    .trim()
}

const joinPlace = (country: string, region: string, city: string): string => {
  const c = normalizePlace(country)
  const r = normalizePlace(region)
  const ct = normalizePlace(city)
  if (!r && !ct) return c
  if (r && ct && r !== ct) {
    // 国内直辖市的 region 与 city 常为「重庆市 / 渝中区」，合起来更直观
    return `${r} ${ct}`
  }
  return r || ct || c
}

const parseBody = (body: unknown): any => {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body)
    } catch {
      return null
    }
  }
  return body
}

/**
 * 依次尝试多个 HTTPS 接口，返回第一个成功的城市名。
 * 失败（断网、接口超时、被墙等）静默返回 null，不影响播放统计。
 */
const queryCity = async(): Promise<string | null> => {
  const apis: Array<{ url: string, pick: (body: any) => string | null }> = [
    {
      url: 'https://ipwho.is/?lang=zh-CN',
      pick: (body: any) => {
        if (!body?.success) return null
        const name = joinPlace(body.country, body.region, body.city)
        return name || null
      },
    },
    {
      url: 'https://ipwho.is/',
      pick: (body: any) => {
        if (!body?.success) return null
        return joinPlace(body.country, body.region, body.city) || null
      },
    },
    {
      url: 'https://api.ip.sb/geoip',
      pick: (body: any) => {
        if (!body?.country && !body?.city) return null
        return joinPlace(body.country, body.region, body.city) || null
      },
    },
  ]

  for (const api of apis) {
    try {
      const resp = await httpFetch(api.url, { method: 'get', timeout: 10000 }).promise as { body?: unknown }
      const body = parseBody(resp?.body)
      const city = api.pick(body)
      if (city) return city
    } catch (err: any) {
      log.playerWarn(`IP 归属地查询失败：${err?.message ?? err}`)
    }
  }
  return null
}

/** 启动后调用一次，异步查询并在成功后写入缓存 */
export const initIpLocation = async(): Promise<void> => {
  if (settled) return
  settled = true
  if (queryPromise) {
    await queryPromise
    return
  }
  queryPromise = queryCity().then(city => {
    cachedCity = city
    emit()
    return city
  })
  await queryPromise
}

/** 同步返回当前所在城市（未查询完成时返回 null） */
export const getCurrentCity = (): string | null => cachedCity
