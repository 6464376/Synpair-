import { addUserApi, getUserApiList, removeUserApi } from '@/utils/data'
import { fetchUserApiScript } from '@/utils/userApiUpdate'
import { setUserApiList } from '@/core/userApi'
import { setApiSource } from '@/core/apiSource'
import { updateSetting } from '@/core/common'
import settingState from '@/store/setting/state'
import { log } from '@/utils/log'

/**
 * 内置音源：首次启动（或列表里还没有）时自动导入这两个自定义音源脚本，
 * 并且默认启用、设为默认音源，新用户开箱即用。
 *
 * 幂等：导入成功后 updateUrl 会随脚本信息一起存下来，下次启动匹配到相同的
 * updateUrl 就跳过；导入失败（断网等）会静默跳过，下次启动或打开音源面板再试。
 */
export const BUILTIN_SOURCE_URLS = [
  'https://source.shiqianjiang.cn/api/script/lx?key=CERU_KEY-D07FE391-5329-41FF-9DB3-102F26EB83FC',
  'https://c.wwwweb.top/script/lxmusic?key=IKM-P82000001-4jE7QanM0gEY8a8k-T2',
]

/** 旧版内置音源地址：升级后自动清掉，避免列表里留着一堆过期的旧内置源 */
const LEGACY_BUILTIN_SOURCE_URLS = [
  'https://c.wwwweb.top/script/lxmusic?key=IKM-P55600001-5SYfdLrsYCARxdOz-wj',
  'https://source.shiqianjiang.cn/api/script/lx?key=CERU_KEY-07C4DDAE-D7E6-428C-B1B1-BA28AB82734A',
]

/** 是否内置音源（按 updateUrl 匹配） */
export const isBuiltinSource = (api: { updateUrl?: string }): boolean => {
  return !!api.updateUrl && BUILTIN_SOURCE_URLS.includes(api.updateUrl)
}

let installing: Promise<boolean> | null = null

/** 返回是否有新安装/清理的内置音源 */
export const installBuiltinSources = async(): Promise<boolean> => {
  if (installing) return installing
  installing = (async() => {
    let changed = false
    let removedIds: string[] = []
    try {
      let list = await getUserApiList()

      // 清掉旧版内置音源（只删匹配旧 URL 的条目）
      const legacyIds = list
        .filter(api => !!api.updateUrl && LEGACY_BUILTIN_SOURCE_URLS.includes(api.updateUrl) && !BUILTIN_SOURCE_URLS.includes(api.updateUrl))
        .map(api => api.id)
      if (legacyIds.length) {
        list = await removeUserApi([...legacyIds])
        removedIds = legacyIds
        changed = true
        log.source(`已清理旧版内置音源 ${legacyIds.length} 个`)
      }

      const existingUrls = new Set(list.map(api => api.updateUrl).filter(Boolean))
      for (const url of BUILTIN_SOURCE_URLS) {
        if (existingUrls.has(url)) continue
        try {
          const { script } = await fetchUserApiScript(url)
          const info = await addUserApi(script, { updateUrl: url })
          changed = true
          log.source(`内置音源已安装：${info.name} ${info.version ?? ''}`.trim())
        } catch (err: any) {
          log.sourceWarn(`内置音源安装失败：${url} ${err?.message ?? err}`)
        }
      }

      if (changed) setUserApiList(await getUserApiList())

      // ── 默认打开：新用户首次安装、或旧内置源被替换后，自动启用并设为默认源 ──
      const finalList = await getUserApiList()
      const builtinIds = BUILTIN_SOURCE_URLS
        .map(url => finalList.find(api => api.updateUrl === url)?.id)
        .filter((id): id is string => !!id)
      if (!builtinIds.length) return changed

      const setting = settingState.setting
      const prevEnabled = Array.isArray(setting['common.apiSourceList']) ? setting['common.apiSourceList'] : []
      const prevPrimary = setting['common.apiSource'] || ''
      const hadRemovedSelection = prevEnabled.some(id => removedIds.includes(id)) || removedIds.includes(prevPrimary)
      const noConfiguredSource = !prevEnabled.length && !prevPrimary

      if (changed || noConfiguredSource) {
        let nextEnabled = prevEnabled.filter(id => !removedIds.includes(id))
        // 新装/替换内置音源时默认启用全部内置源（用户后续手动关掉不会被强行打开）
        for (const id of builtinIds) {
          if (!nextEnabled.includes(id)) nextEnabled.push(id)
        }
        const enabledChanged = nextEnabled.length !== prevEnabled.length ||
          nextEnabled.some((id, index) => id !== prevEnabled[index])
        if (enabledChanged) updateSetting({ 'common.apiSourceList': nextEnabled })

        if (!prevPrimary || hadRemovedSelection || !nextEnabled.includes(prevPrimary)) {
          const nextPrimary = builtinIds.find(id => nextEnabled.includes(id)) ?? ''
          if (nextPrimary) setApiSource(nextPrimary)
        }
      }
    } catch (err: any) {
      log.sourceWarn(`内置音源安装流程异常：${err?.message ?? err}`)
    }
    return changed
  })()
  try {
    return await installing
  } finally {
    installing = null
  }
}
