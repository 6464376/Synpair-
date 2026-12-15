import { compareVer } from '@/utils'
import { downloadNewVersion, getVersionInfo } from '@/utils/version'
import versionActions from '@/store/version/action'
import versionState, { type InitState } from '@/store/version/state'
import { getIgnoreVersion, getIgnoreVersionFailTipTime, saveIgnoreVersion, saveIgnoreVersionFailTipTime } from '@/utils/data'
import { showVersionModal } from '@/navigation'
import { Navigation } from 'react-native-navigation'
import { toast } from '@/utils/tools'

export const showModal = () => {
  if (versionState.showModal) return
  versionActions.setVisibleModal(true)
  showVersionModal()
}

export const hideModal = (componentId: string) => {
  if (!versionState.showModal) return
  versionActions.setVisibleModal(false)
  void Navigation.dismissOverlay(componentId)
}

/**
 * 检查更新
 *
 * 数据来自本仓库的 GitHub Release（见 utils/version.js）。
 * 旧版把这段完全删掉了，装了就永远收不到新版本；现在恢复成「自己的更新源」。
 *
 * @param silent 静默检查（启动自动跑的那次不弹窗，只记录结果）
 */
export const checkUpdate = async({ silent = false }: { silent?: boolean } = {}) => {
  versionActions.setVersionInfo({ status: 'checking' })
  try {
    const info = await getVersionInfo()
    const hasNew = compareVer(versionState.versionInfo.version, info.version) < 0
    // 无论是否有新版本，都保留最新版本信息（版本号 + 更新日志），
    // 这样「已是最新版本」时也能看到最新版本号和本次更新内容。
    versionActions.setVersionInfo({
      status: 'idle',
      isLatest: !hasNew,
      isUnknown: false,
      newVersion: info,
    })
    if (hasNew) {
      if (!silent) showModal()
    } else if (!silent) {
      toast('已是最新版本')
    }
  } catch (err) {
    console.log('check update failed', err)
    versionActions.setVersionInfo({ status: 'error', isLatest: false, isUnknown: true })
    if (!silent) toast('检查更新失败，请检查网络后重试', 'long')
  }
}

export const downloadUpdate = () => {
  versionActions.setVersionInfo({ status: 'downloading' })
  versionActions.setProgress({ total: 0, current: 0 })

  downloadNewVersion(versionState.versionInfo.newVersion!.version, (total: number, current: number) => {
    // console.log(total, current)
    versionActions.setProgress({ total, current })
  }).then(() => {
    versionActions.setVersionInfo({ status: 'downloaded' })
  }).catch(() => {
    versionActions.setVersionInfo({ status: 'error' })
    // console.log(err)
  })
}


export const setIgnoreVersion = (version: InitState['ignoreVersion']) => {
  versionActions.setIgnoreVersion(version)
  saveIgnoreVersion(version)
}
