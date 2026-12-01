import { getData, removeData, saveData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'

/**
 * Synpair 同步账号（自建注册 / 登录）
 *
 * 不再内置共享账号。用户在设置页输入用户名密码，向自己搭建的同步服务器
 * 注册或登录；服务端只返回随机 authCode，客户端不保存明文密码。
 */
export interface SyncAccount {
  name: string
  authCode: string
  /** 头像：预设头像 id（如 avatar-01）或 base64 data URI / URL */
  avatar?: string
}

const accountKey = storageDataPrefix.syncAccount
let cachedAccount: SyncAccount | null | undefined

export const getSyncAccount = async(): Promise<SyncAccount | null> => {
  if (cachedAccount !== undefined) return cachedAccount
  const account = await getData<SyncAccount>(accountKey)
  cachedAccount = account && typeof account.name == 'string' && typeof account.authCode == 'string'
    ? account
    : null
  return cachedAccount
}

export const setSyncAccount = async(account: SyncAccount): Promise<void> => {
  cachedAccount = account
  await saveData(accountKey, account)
}

export const clearSyncAccount = async(): Promise<void> => {
  cachedAccount = null
  await removeData(accountKey)
}
