// import { setUserApi as setUserApiAction } from '@renderer/utils/ipc'
import musicSdk from '@/utils/musicSdk'
// import apiSourceInfo from '@renderer/utils/musicSdk/api-source-info'
import { updateSetting } from './common'
import settingState from '@/store/setting/state'
import { destroyUserApi, setUserApi } from './userApi'
import apiSourceInfo from '@/utils/musicSdk/api-source-info'
import { resetMusicPreloadCache } from './musicPreload'
import { sortIdsByHealth } from './sourceHealth'


export const setApiSource = (apiId: string) => {
  // 换了音源，之前预热过的播放地址可能已失效，清掉标记让它们重新解析
  resetMusicPreloadCache()
  if (global.lx.apiInitPromise[1]) {
    global.lx.apiInitPromise[0] = new Promise(resolve => {
      global.lx.apiInitPromise[1] = false
      global.lx.apiInitPromise[2] = (result: boolean) => {
        global.lx.apiInitPromise[1] = true
        resolve(result)
      }
    })
  }
  if (/^user_api/.test(apiId)) {
    setUserApi(apiId).catch(err => {
      if (!global.lx.apiInitPromise[1]) global.lx.apiInitPromise[2](false)
      console.log(err)
      let api = apiSourceInfo.find(api => !api.disabled)
      if (!api) return
      if (api.id != settingState.setting['common.apiSource']) setApiSource(api.id)
    })
  } else {
    // @ts-expect-error
    global.lx.qualityList = musicSdk.supportQuality[apiId] ?? {}
    destroyUserApi()
    if (!global.lx.apiInitPromise[1]) global.lx.apiInitPromise[2](true)
    // apiSource.value = apiId
    // void setUserApiAction(apiId)
  }

  if (apiId != settingState.setting['common.apiSource']) {
    updateSetting({ 'common.apiSource': apiId })
    requestAnimationFrame(() => {
      global.state_event.apiSourceUpdated(apiId)
    })
  }
}

const SWITCH_TIMEOUT = 8_000

/**
 * 切换到指定音源，并等待其初始化完成。
 * 用于主音源取播放地址失败时的自动换源。
 */
export const switchApiSource = async(apiId: string): Promise<boolean> => {
  if (!apiId) return false
  if (apiId === settingState.setting['common.apiSource']) {
    return global.lx.apiInitPromise[1] ? true : global.lx.apiInitPromise[0]
  }

  // 先重置初始化状态，setApiSource 内部检测到未完成就不会再包一层
  global.lx.apiInitPromise[0] = new Promise<boolean>(resolve => {
    global.lx.apiInitPromise[1] = false
    global.lx.apiInitPromise[2] = (result: boolean) => {
      global.lx.apiInitPromise[1] = true
      resolve(result)
    }
  })
  setApiSource(apiId)

  return Promise.race([
    global.lx.apiInitPromise[0],
    new Promise<boolean>(resolve => {
      setTimeout(() => { resolve(false) }, SWITCH_TIMEOUT)
    }),
  ])
}

/** 取启用列表中的下一个音源（tried 为已尝试过的源） */
export const getNextApiSource = (tried: string[]): string => {
  const list = settingState.setting['common.apiSourceList'] ?? []
  // 按历史成功率排序：先把健康的源试一遍，连续失败的排到最后
  return sortIdsByHealth(list).find(id => !tried.includes(id)) ?? ''
}

