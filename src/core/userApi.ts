import { action, state } from '@/store/userApi'
import { addUserApi, getUserApiList, getUserApiScript, removeUserApi as removeUserApiFromStore, setUserApiAllowShowUpdateAlert as setUserApiAllowShowUpdateAlertFromStore, setUserApiUpdateStatus as setUserApiUpdateStatusFromStore, setUserApiUpdateUrl as setUserApiUpdateUrlFromStore } from '@/utils/data'
import { destroy, loadScript } from '@/utils/nativeModules/userApi'
import { log as writeLog } from '@/utils/log'
import { fetchUserApiScript, getScriptVersion, isNewerVersion } from '@/utils/userApiUpdate'
import { toast } from '@/utils/tools'
import settingState from '@/store/setting/state'


export const setUserApi = async(apiId: string) => {
  global.lx.qualityList = {}
  setUserApiStatus(false, 'initing')

  const target = state.list.find(api => api.id === apiId)
  if (!target) throw new Error('api not found')
  const script = await getUserApiScript(target.id)
  loadScript({ ...target, script })
}

export const destroyUserApi = () => {
  destroy()
}


export const setUserApiStatus: typeof action['setStatus'] = (status, message) => {
  action.setStatus(status, message)
}

export const setUserApiList: typeof action['setUserApiList'] = (list) => {
  action.setUserApiList(list)
}

export const importUserApi = async(script: string, updateUrl?: string) => {
  const info = await addUserApi(script, { updateUrl })
  action.addUserApi(info)
}

export const removeUserApi = async(ids: string[]) => {
  const list = await removeUserApiFromStore(ids)
  action.setUserApiList(list)
}

export const setUserApiAllowShowUpdateAlert = async(id: string, enable: boolean) => {
  await setUserApiAllowShowUpdateAlertFromStore(id, enable)
  action.setUserApiAllowShowUpdateAlert(id, enable)
}

export const log = {
  r_info(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    writeLog.source(...params)
  },
  r_warn(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    writeLog.sourceWarn(...params)
  },
  r_error(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    writeLog.sourceError(...params)
  },
  log(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.source(...params)
  },
  info(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.source(...params)
  },
  warn(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.sourceWarn(...params)
  },
  error(...params: any[]) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    if (global.lx.isEnableUserApiLog) writeLog.sourceError(...params)
  },
}

/** 设置 / 修改某个音源的更新地址（直链 .js 或发布页都可以） */
export const setUserApiUpdateAddress = async(id: string, updateUrl: string) => {
  await setUserApiUpdateUrlFromStore(id, updateUrl)
  action.setUserApiList(await getUserApiList())
}

export type UserApiUpdateStatus = 'updated' | 'latest' | 'no-url' | 'failed'

export interface UserApiUpdateResult {
  status: UserApiUpdateStatus
  /** 更新后（或远端）的版本号 */
  version?: string
  message?: string
}

/**
 * 检查并自动更新一个音源。
 *
 * 流程：拉取更新地址 → 识别出脚本 → 比对 @version → 用「原地覆盖」的方式写回同一个 id
 * （不会留下同名重复条目）→ 如果这个音源正在生效则热重载。
 */
export const checkUserApiUpdate = async(
  api: LX.UserApi.UserApiInfo,
  options: { notify?: boolean, force?: boolean } = {},
): Promise<UserApiUpdateResult> => {
  if (!api.updateUrl) return { status: 'no-url' }

  let fetched
  try {
    fetched = await fetchUserApiScript(api.updateUrl)
  } catch (err: any) {
    const message = err?.message ?? String(err)
    // 同一个音源连续失败同一原因时只记一次日志，避免每次启动都刷一条
    const shouldLog = api.lastUpdateStatus !== 'failed' || api.lastUpdateMessage !== message
    if (shouldLog) writeLog.sourceWarn(`音源更新检查失败：${api.name} ${message}`)
    await setUserApiUpdateStatusFromStore(api.id, 'failed', message).catch(() => {})
    action.setUserApiList(await getUserApiList())
    return { status: 'failed', message }
  }

  const nextVersion = getScriptVersion(fetched.script)
  // force：脚本自己弹了「有新版本」并给了地址，就算版本号没解析出更大也照装
  if (!options.force && !isNewerVersion(nextVersion, api.version)) {
    const version = nextVersion || api.version
    await setUserApiUpdateStatusFromStore(api.id, 'latest', version).catch(() => {})
    action.setUserApiList(await getUserApiList())
    return { status: 'latest', version }
  }

  try {
    const info = await addUserApi(fetched.script, { replaceId: api.id, updateUrl: api.updateUrl })
    await setUserApiUpdateStatusFromStore(info.id, 'updated', info.version ?? '').catch(() => {})
    action.setUserApiList(await getUserApiList())
    writeLog.source(`音源已更新：${info.name} ${api.version || '?'} → ${info.version || '?'}`)

    // 正在使用的音源：热重载，不用重启 App
    if (settingState.setting['common.apiSource'] === api.id) {
      try {
        await setUserApi(api.id)
      } catch (err: any) {
        writeLog.sourceError(`音源更新后重载失败：${info.name} ${err?.message ?? err}`)
      }
    }
    if (options.notify !== false) {
      toast(`音源「${info.name}」已更新到 ${info.version || '新版本'}`)
    }
    return { status: 'updated', version: info.version }
  } catch (err: any) {
    writeLog.sourceError(`音源更新写入失败：${api.name} ${err?.message ?? err}`)
    await setUserApiUpdateStatusFromStore(api.id, 'failed', err?.message ?? String(err)).catch(() => {})
    action.setUserApiList(await getUserApiList())
    return { status: 'failed', message: err?.message ?? String(err) }
  }
}

/** 检查全部音源（有更新地址的那些），返回有更新的名字 */
export const checkAllUserApiUpdates = async(options: { notify?: boolean } = {}): Promise<Array<{ name: string, version?: string }>> => {
  const targets = state.list.filter(api => !!api.updateUrl)
  const updated: Array<{ name: string, version?: string }> = []
  for (const api of targets) {
    const result = await checkUserApiUpdate(api, options)
    if (result.status === 'updated') updated.push({ name: api.name, version: result.version })
  }
  return updated
}

let autoChecked = false
/**
 * 启动后静默检查一次（只处理设过更新地址的音源）。
 * 有更新会 toast 告知，没更新/失败都不打扰。
 */
export const autoCheckUserApiUpdates = async() => {
  if (autoChecked) return
  autoChecked = true
  if (!state.list.some(api => !!api.updateUrl)) return
  await checkAllUserApiUpdates({ notify: true })
}
