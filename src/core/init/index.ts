import { initSetting, showPactModal } from '@/core/common'
import registerPlaybackService from '@/plugins/player/service'
import initTheme from './theme'
import initI18n from './i18n'
import initUserApi from './userApi'
import initPlayer from './player'
import { checkUpdate } from '@/core/version'
import dataInit from './dataInit'
import initSync from './sync'
import initCommonState from './common'
import { initDeeplink } from './deeplink'
import { setApiSource } from '@/core/apiSource'
import { autoCheckUserApiUpdates } from '@/core/userApi'
import { installBuiltinSources } from '@/core/builtinSource'
import { autoCheckPlaylists } from '@/core/playlistSync'
import commonActions from '@/store/common/action'
import settingState from '@/store/setting/state'
import { bootLog } from '@/utils/bootLog'
import { clipboardWriteText, toast } from '@/utils/tools'
import { showAppDialog } from '@/core/appDialog'
import { handleCrashReportOnBoot, maybeAutoExport } from '@/utils/log'
import { initPerfMonitor } from '@/core/perfMonitor'
import { initDeviceQualityAutoSwitch, autoApplyQualityForDevice } from '@/core/deviceQuality'
import { initSourceHealth } from '@/core/sourceHealth'
import { cleanupLegacyDailyMix } from '@/core/legacyCleanup'

let isFirstPush = true
const handlePushedHomeScreen = async() => {
  // Synpair：不再显示「谨防被骗/洛雪官方」提示，也不再检查官方更新
  if (settingState.setting['common.isAgreePact']) {
    if (isFirstPush) {
      isFirstPush = false
      void initDeeplink()
    }
  } else {
    if (isFirstPush) isFirstPush = false
    showPactModal()
  }
}

let isInited = false
export default async() => {
  if (isInited) return handlePushedHomeScreen
  bootLog('Initing...')
  commonActions.setFontSize(global.lx.fontSize)
  bootLog('Font size changed.')
  const setting = await initSetting()
  bootLog('Setting inited.')
  // console.log(setting)

  await initTheme(setting)
  bootLog('Theme inited.')
  await initI18n(setting)
  bootLog('I18n inited.')

  await initUserApi(setting)
  bootLog('User Api inited.')

  setApiSource(setting['common.apiSource'])
  bootLog('Api inited.')

  // 音源自动更新：等界面起来、网络空闲后再拉，避免拖慢启动
  setTimeout(() => {
    void autoCheckUserApiUpdates()
  }, 6000)

  // 内置音源：首次启动自动导入，同样等网络空闲再跑
  setTimeout(() => {
    void installBuiltinSources()
  }, 3000)

  registerPlaybackService()
  bootLog('Playback Service Registered.')
  await initPlayer(setting)
  bootLog('Player inited.')
  await dataInit(setting)
  bootLog('Data inited.')
  await initCommonState(setting)
  bootLog('Common State inited.')

  void initSync(setting)
  bootLog('Sync inited.')

  // syncSetting()

  initPerfMonitor()
  void maybeAutoExport()

  // 上次如果是闪退，把错误记录自动整理成文件存到 Download/Synpair/logs，
  // 起来后弹个窗说清楚「存哪了、有多少条」，别只闪一句 toast 让人错过
  void handleCrashReportOnBoot().then(result => {
    if (!result) return
    setTimeout(() => {
      void showAppDialog({
        title: '崩溃日志已自动保存',
        message: `上次运行没有正常退出（闪退或被系统关掉），已把崩溃前后的错误记录整理成文件：\n${result.path}\n\n共 ${result.count} 条，反馈问题时可以直接把这个文件发过来。`,
        actions: [
          { key: 'copy', text: '复制路径', kind: 'neutral' },
          { key: 'ok', text: '知道了', kind: 'confirm' },
        ],
      }).then(key => {
        if (key !== 'copy') return
        clipboardWriteText(result.path)
        toast('路径已复制')
      })
    }, 2500)
  })

  // 设备音质自动适配：启动时按当前设备能力切到最高档，并监听耳机/蓝牙插拔自动重切
  initDeviceQualityAutoSwitch()
  void autoApplyQualityForDevice()

  // 版本更新：启动 6 秒后静默查一次 GitHub Release，只记录最新版本与更新日志，
  // 用于「版本状态」面板展示；不弹窗、不 toast（避免每次启动都提示「已是最新版本」）。
  setTimeout(() => {
    void checkUpdate({ silent: true })
  }, 6000)

  // GitHub 歌单同步：绑定过仓库的话每天最多检查一次，等界面稳定、网络就绪后再动
  setTimeout(() => {
    void autoCheckPlaylists()
  }, 9000)

  // 音源健康档案：读上次的成功/失败计数，自动换源时据此排序
  void initSourceHealth()

  // 每日精选已下线：清理旧版本残留的歌单与存储键，只跑一次
  setTimeout(() => {
    void cleanupLegacyDailyMix()
  }, 9000)

  isInited ||= true

  return handlePushedHomeScreen
}
