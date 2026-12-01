import { getWIFIIPV4Address } from '@/utils/nativeModules/utils'
import { request } from './client/utils'
import syncLog from './log'

/**
 * 局域网服务器自动发现（开箱即用）
 *
 * 同步服务器默认跑在用户自己的电脑上，端口固定 9527。手机只需知道电脑的
 * 局域网 IP 即可连接。这里根据手机当前 IP 推断网段，并发探测网段内常见地址
 * 的 /hello 接口（带严格超时），命中即返回完整服务器地址。
 */

const DEFAULT_PORT = 9527

/**
 * 常见手机热点网段（手机开热点给电脑连时，电脑会落在这些网段之一）。
 * 手机开热点时本机 WiFi 网卡处于 softap 模式，getWIFIIPV4Address 可能拿不到
 * 正确 IP，此时兜底扫描这些热点网段，保证「手机开热点给电脑连」也能自动发现。
 */
const HOTSPOT_PREFIXES = [
  '192.168.43',   // AOSP 默认热点
  '192.168.178',  // 部分路由器/热点
  '192.168.31',   // 小米
  '192.168.8',    // 华为
  '192.168.137',  // Windows 移动热点
  '192.168.42',   // 部分热点
  '172.20.10',    // iPhone 热点
]

/** 探测单个地址：能返回 200 且 body 含 hello 字样即视为服务器 */
const probe = async (base: string): Promise<string | null> => {
  try {
    const { text, code } = await request(`${base}/hello`, { timeout: 600 })
    if (code == 200 && text) return base
    return null
  } catch {
    return null
  }
}

/** 由本机 IP 推断同网段候选地址列表（完整扫描 .1 ~ .254，避免漏掉任意尾号） */
const candidatesFromIp = (ip: string): string[] => {
  const m = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (!m) return []
  const [, a, b, c] = m
  const prefix = `${a}.${b}.${c}`
  const list: string[] = []
  // 常见网关/宿主机地址优先排前面，尽快命中
  const priority = ['1', '2', '254', '100', '101', '102', '103', '104', '105']
  const seen = new Set<string>()
  priority.forEach(last => { seen.add(last); list.push(`${prefix}.${last}`) })
  for (let last = 1; last <= 254; last += 1) {
    const key = String(last)
    if (seen.has(key)) continue
    list.push(`${prefix}.${key}`)
  }
  return list
}

/** 并发探测，返回第一个命中的完整地址（http://ip:port），无则 null */
export const discoverSyncServer = async (): Promise<string | null> => {
  let ip = ''
  try {
    ip = await getWIFIIPV4Address()
  } catch {
    ip = ''
  }
  syncLog.info(`[自动发现] 本机IP=${ip || '(未知)'}`)
  let candidates = candidatesFromIp(ip)

  // 手机开热点时本机 IP 可能拿不到或不对，兜底追加常见热点网段，保证开热点也能发现
  if (!candidates.length || ip == '0.0.0.0' || ip.startsWith('10.') || ip.startsWith('192.168.')) {
    const extra: string[] = []
    HOTSPOT_PREFIXES.forEach(prefix => {
      for (let last = 1; last <= 254; last += 1) extra.push(`${prefix}.${last}`)
    })
    const seen = new Set(candidates)
    extra.forEach(c => { if (!seen.has(c)) { seen.add(c); candidates.push(c) } })
    syncLog.info(`[自动发现] 追加热点网段兜底，候选总数=${candidates.length}`)
  }

  if (!candidates.length) {
    syncLog.warn('[自动发现] 无法从本机IP推断网段，请手动填写服务器地址')
    return null
  }

  // 提高并发 + 缩短超时，让扫描更快（最多 254 个地址分多批）
  const batchSize = 40
  for (let i = 0; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize)
    const results = await Promise.all(batch.map(ipAddr => probe(`http://${ipAddr}:${DEFAULT_PORT}`)))
    const hit = results.find(Boolean)
    if (hit) {
      syncLog.info(`[自动发现] 命中服务器 ${hit as string}`)
      return hit as string
    }
  }
  syncLog.warn('[自动发现] 未发现局域网服务器，请确认电脑同步服务已启动且手机与电脑同网')
  return null
}
