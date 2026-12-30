import { memo, useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'

import { ActionRow, Block, Note } from '../../components/Controls'
import { toast, resetIgnoringBatteryOptimizationCheck } from '@/utils/tools'
import { isIgnoringBatteryOptimization, requestIgnoreBatteryOptimization } from '@/utils/nativeModules/utils'
import { getData, saveData } from '@/plugins/storage'
import { storageDataPrefix } from '@/config/constant'
import { showAppDialog } from '@/core/appDialog'

/**
 * 后台运行权限（忽略电池优化）设置入口。
 * 首次播放时弹出的「后台运行权限设置提醒」就是引导用户把 Synpair 加入系统
 * 「忽略电池优化 / 电池使用不受限制」白名单，避免锁屏或后台播放时被系统暂停。
 * 之前只有首次弹窗 + 不再提醒，这里补上常驻设置项，可随时查看状态、去系统设置、开关启动提醒。
 */
export default memo(() => {
  const [ignoring, setIgnoring] = useState<boolean | null>(null)
  const [muted, setMuted] = useState<boolean | null>(null)

  const refresh = useCallback(() => {
    void isIgnoringBatteryOptimization().then(setIgnoring).catch(() => { setIgnoring(false) })
    void getData(storageDataPrefix.ignoringBatteryOptimizationTipEnable).then(value => {
      setMuted(value != null)
    }).catch(() => { setMuted(false) })
  }, [])

  useEffect(() => {
    refresh()
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh()
    })
    return () => { subscription.remove() }
  }, [refresh])

  const handleOpenSystemSettings = useCallback(async() => {
    if (ignoring) {
      await showAppDialog({
        title: '后台运行权限',
        message: 'Synpair 已被允许忽略电池优化，锁屏或切到后台时系统不会限制它运行，无需再设置。',
        actions: [{ key: 'confirm', text: '知道了', kind: 'confirm' }],
      })
      return
    }
    const key = await showAppDialog({
      title: '后台运行权限（忽略电池优化）',
      message: '首次播放时弹出的「后台运行权限设置提醒」就是它。\n\n如果 Synpair 不在系统的「忽略电池优化 / 电池使用不受限制」名单里，锁屏或后台播放音乐时可能被系统暂停。点击「去系统设置」后，请在系统页面里选择「允许 / 不受限制」。',
      actions: [
        { key: 'cancel', text: '取消', kind: 'cancel' },
        { key: 'agree', text: '去系统设置', kind: 'confirm' },
      ],
    })
    if (key !== 'agree') return
    const ok = await requestIgnoreBatteryOptimization()
    if (!ok) toast('未能打开系统设置，请到系统设置 → 电池优化 中手动允许 Synpair 后台运行', 'long')
    refresh()
  }, [ignoring, refresh])

  const handleToggleReminder = useCallback(async() => {
    if (muted) {
      await resetIgnoringBatteryOptimizationCheck()
      toast('已重新开启启动时的后台运行权限提醒')
    } else {
      await saveData(storageDataPrefix.ignoringBatteryOptimizationTipEnable, '1')
      toast('已关闭启动时的后台运行权限提醒')
    }
    refresh()
  }, [muted, refresh])

  return (
    <>
      <ActionRow
        label="后台运行权限（忽略电池优化）"
        desc="首次播放时弹出的「后台运行权限设置提醒」；允许后后台/锁屏播放不易被系统暂停"
        value={ignoring == null ? '检测中…' : ignoring ? '已允许' : '未允许'}
        onPress={handleOpenSystemSettings}
      />
      <ActionRow
        label="启动时提醒"
        desc="之前点过「不再提醒」时可在这里重新开启"
        value={muted == null ? '检测中…' : muted ? '已关闭' : '已开启'}
        onPress={handleToggleReminder}
      />
      <Block>
        <Note>
          这个提示只在第一次播放时出现一次，用来引导把应用加入系统的省电白名单；不是广告也不是收费项，不会影响音质或账号。
        </Note>
      </Block>
    </>
  )
})
