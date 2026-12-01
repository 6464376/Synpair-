import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react'

import Home from './Home'
import PanelPage from './PanelPage'
import LogPage from '../settings/Other/LogPage'
import SourceCheckPage from '../settings/Player/SourceCheckPage'
import type { PanelId } from './panels'
import { subscribeSettingPanel } from '@/core/settingPanel'
import { setHomePagerLock } from '@/core/homePager'

/**
 * 设置页（手机竖屏）
 * - 首页：应用信息卡 + 分类卡片（点进去看详情）
 * - 详情：单个分类的设置内容，带返回
 * - 日志：从「其他」进入的独立页面，返回键逐级退回
 */
export interface SettingPanelHandle {
  /** 若当前在二级/三级页面，则退回上一级并返回 true */
  goBack: () => boolean
}

const Main = forwardRef<SettingPanelHandle, {}>((_props, ref) => {
  const [panel, setPanel] = useState<PanelId | null>(null)
  const [showLog, setShowLog] = useState(false)
  const [showSourceCheck, setShowSourceCheck] = useState(false)

  // 二级详情页打开时锁住首页左右滑动；回到分类首页时解锁，让设置页也能右滑切走
  const inSubPage = panel != null || showLog || showSourceCheck
  useEffect(() => {
    setHomePagerLock(inSubPage)
    return () => { setHomePagerLock(false) }
  }, [inSubPage])

  const handleBack = useCallback(() => {
    if (showSourceCheck) {
      setShowSourceCheck(false)
      return true
    }
    if (showLog) {
      setShowLog(false)
      return true
    }
    if (!panel) return false
    setPanel(null)
    return true
  }, [panel, showLog, showSourceCheck])

  const handleOpen = useCallback((id: PanelId) => { setPanel(id) }, [])

  // 其他页面（资料库的「歌单同步」）可以直接跳到某个二级页
  useEffect(() => subscribeSettingPanel(handleOpen), [handleOpen])
  const handleClose = useCallback(() => { setPanel(null) }, [])
  const handleCloseLog = useCallback(() => { setShowLog(false) }, [])
  const handleOpenLog = useCallback(() => { setShowLog(true) }, [])
  const handleOpenSourceCheck = useCallback(() => { setShowSourceCheck(true) }, [])
  const handleCloseSourceCheck = useCallback(() => { setShowSourceCheck(false) }, [])

  useImperativeHandle(ref, () => ({ goBack: handleBack }), [handleBack])

  if (showSourceCheck) return <SourceCheckPage onBack={handleCloseSourceCheck} />
  if (showLog) return <LogPage onBack={handleCloseLog} />
  return panel
    ? <PanelPage id={panel} onBack={handleClose} onOpenLog={handleOpenLog} onOpenSourceCheck={handleOpenSourceCheck} />
    : <Home onOpen={handleOpen} />
})

export default Main
