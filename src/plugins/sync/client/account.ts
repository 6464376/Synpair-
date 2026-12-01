import { request } from './utils'
import type { SyncAccount } from '../account'
import syncLog from '../log'

interface AccountResponse {
  ok: boolean
  message?: string
  name?: string
  authCode?: string
  avatar?: string
}

const call = async(urlInfo: LX.Sync.UrlInfo, path: '/register' | '/login', name: string, password: string, avatar?: string): Promise<SyncAccount> => {
  const url = `${urlInfo.httpProtocol}//${urlInfo.hostPath}${path}`
  syncLog.info(`[账号] ${path} 请求 ${url}，用户=${name}，头像=${avatar ? (avatar.startsWith('data:') ? 'base64图片' : avatar) : '无'}`)
  const { text, code } = await request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, password, avatar }),
  }).catch((err: any) => {
    syncLog.error(`[账号] ${path} 连接失败：${err?.message ?? err}`)
    throw new Error('无法连接同步服务器，请检查服务地址与局域网连接')
  })

  let result: AccountResponse
  try {
    result = JSON.parse(text) as AccountResponse
  } catch {
    syncLog.error(`[账号] ${path} 响应不是合法 JSON：${text?.slice(0, 200)}`)
    throw new Error('服务端响应格式异常，请确认已升级同步服务端')
  }
  syncLog.info(`[账号] ${path} 响应 code=${code} ok=${result.ok} msg=${result.message ?? ''}`)
  if (code != 200 || !result.ok || !result.authCode) {
    syncLog.warn(`[账号] ${path} 失败：${result.message ?? '操作失败'}`)
    throw new Error(result.message ?? '操作失败')
  }
  syncLog.info(`[账号] ${path} 成功，用户=${result.name ?? name}`)
  return { name: result.name ?? name, authCode: result.authCode, avatar: result.avatar }
}

/** 在自建同步服务器上注册账号并拿到 authCode */
export const registerAccount = (urlInfo: LX.Sync.UrlInfo, name: string, password: string, avatar?: string) => call(urlInfo, '/register', name, password, avatar)

/** 登录已有账号并拿到 authCode */
export const loginAccount = (urlInfo: LX.Sync.UrlInfo, name: string, password: string) => call(urlInfo, '/login', name, password)

/** 更新头像：需要已登录的 name + authCode */
export const updateAccountAvatar = async(urlInfo: LX.Sync.UrlInfo, name: string, authCode: string, avatar: string): Promise<SyncAccount> => {
  const url = `${urlInfo.httpProtocol}//${urlInfo.hostPath}/account`
  syncLog.info(`[账号] 更新头像 ${url}，用户=${name}`)
  const { text, code } = await request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, authCode, avatar }),
  }).catch((err: any) => {
    syncLog.error(`[账号] 更新头像连接失败：${err?.message ?? err}`)
    throw new Error('无法连接同步服务器，请检查服务地址与局域网连接')
  })
  let result: AccountResponse
  try {
    result = JSON.parse(text) as AccountResponse
  } catch {
    syncLog.error(`[账号] 更新头像响应异常：${text?.slice(0, 200)}`)
    throw new Error('服务端响应格式异常，请确认已升级同步服务端')
  }
  if (code != 200 || !result.ok) {
    syncLog.warn(`[账号] 更新头像失败：${result.message ?? '操作失败'}`)
    throw new Error(result.message ?? '操作失败')
  }
  syncLog.info('[账号] 更新头像成功')
  return { name: result.name ?? name, authCode, avatar: result.avatar }
}
