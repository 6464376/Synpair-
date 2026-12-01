import { httpFetch } from '@/utils/request'

/**
 * 自定义音源（用户 API）自动更新的解析工具。
 *
 * 音源脚本的约定：文件开头是一段块注释，里面用 `@name` / `@version` / `@description`
 * 之类的标记写元信息（见 utils/data.ts 的 matchInfo）。所以判断一个 URL 拿到的是不是
 * 音源脚本，只需要看「有没有头注释 + 有没有 @name」。
 *
 * 更新地址有两种常见形态，这里都兼容：
 *  1. 直接是 .js 直链（GitHub raw / jsDelivr / 自己的图床）；
 *  2. 是音源作者的更新说明页 / 发布页（HTML），页面里挂着 .js 链接。
 *     这类页面会先把 HTML 里的 href/src 以及正文里的裸链接都抓出来，逐个试，
 *     第一个能被识别为音源脚本的就用它。
 */

/** 头注释块（自定义源规范要求脚本以块注释开头） */
const HEADER_RXP = /^\/\*[\s\S]+?\*\//

export const looksLikeUserApiScript = (text: unknown): text is string => {
  if (typeof text !== 'string' || text.length < 16) return false
  const head = text.slice(0, 6000)
  return HEADER_RXP.test(head) && /@name\b/.test(head)
}

/** 从脚本头部注释里取 @version */
export const getScriptVersion = (script: string): string => {
  const head = script.slice(0, 6000)
  const matched = /@version\s+([^\s*]+)/.exec(head)
  return matched ? matched[1].trim() : ''
}

const versionParts = (version: string): number[] => version
  .replace(/^v/i, '')
  .split(/[.\-_+]/)
  .map(part => {
    const num = parseInt(part, 10)
    return Number.isNaN(num) ? 0 : num
  })

/**
 * next 是否比 current 新。
 * 按数字段逐段比较，1.2.10 > 1.2.9（字符串比较会判反）。
 * current 为空时视为需要更新。
 */
export const isNewerVersion = (next: string, current: string): boolean => {
  if (!next) return false
  if (!current) return true
  const a = versionParts(next)
  const b = versionParts(current)
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    if (x !== y) return x > y
  }
  return false
}

/** 相对链接补成绝对链接（RN 没有完整的 URL 实现，这里手写） */
const toAbsoluteUrl = (link: string, base: string): string => {
  if (/^https?:\/\//i.test(link)) return link
  if (/^\/\//.test(link)) return `https:${link}`
  if (link.startsWith('/')) {
    const matched = /^(https?:\/\/[^/]+)/i.exec(base)
    return matched ? matched[1] + link : link
  }
  const dir = base.replace(/[?#].*$/, '').replace(/\/[^/]*$/, '/')
  return dir + link.replace(/^\.\//, '')
}

/** 从 HTML 里找出可能是脚本的链接 */
const extractScriptLinks = (html: string, base: string): string[] => {
  const links: string[] = []
  const push = (raw: string) => {
    const url = toAbsoluteUrl(raw, base)
    if (!links.includes(url)) links.push(url)
  }

  const attrRxp = /(?:href|src|data-src)\s*=\s*["']([^"']+?\.js(?:\?[^"']*)?)["']/gi
  let matched: RegExpExecArray | null
  while ((matched = attrRxp.exec(html)) !== null) push(matched[1])

  // 不少音源站把直链直接写在正文里
  const bareRxp = /https?:\/\/[^\s"'<>\\]+?\.js(?:\?[^\s"'<>\\]*)?/gi
  while ((matched = bareRxp.exec(html)) !== null) push(matched[0])

  return links
}

export interface FetchedScript {
  script: string
  /** 真正拿到脚本的地址（可能是解析出来的真实 .js 直链） */
  url: string
}

/**
 * 从地址里取音源脚本：先当成脚本试，不是脚本就当 HTML 页面去里面找 .js。
 * @param url 更新地址（直链或页面）
 */
export const fetchUserApiScript = async(url: string): Promise<FetchedScript> => {
  const resp = await httpFetch(url, { method: 'get', timeout: 20000 }).promise as { body?: unknown }
  const text = typeof resp.body === 'string' ? resp.body : ''
  if (looksLikeUserApiScript(text)) return { script: text, url }
  if (!text) throw new Error('下载失败：内容为空')

  const links = extractScriptLinks(text, url)
  for (const link of links.slice(0, 8)) {
    try {
      const sub = await httpFetch(link, { method: 'get', timeout: 20000 }).promise as { body?: unknown }
      const body = typeof sub.body === 'string' ? sub.body : ''
      if (looksLikeUserApiScript(body)) return { script: body, url: link }
    } catch {
      // 单个候选失败不影响其它候选
    }
  }
  throw new Error('这个地址里没有找到音源脚本')
}
