import { forwardRef, useCallback, useImperativeHandle, useState } from 'react'

import Home from './Home'
import PanelPage from './PanelPage'
import LogPage from '../settings/Other/LogPage'
import type { PanelId } from './panels'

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

  const handleBack = useCallback(() => {
    if (showLog) {
      setShowLog(false)
      return true
    }
    if (!panel) return false
    setPanel(null)
    return true
  }, [panel, showLog])

  const handleOpen = useCallback((id: PanelId) => { setPanel(id) }, [])
  const handleClose = useCallback(() => { setPanel(null) }, [])
  const handleCloseLog = useCallback(() => { setShowLog(false) }, [])
  const handleOpenLog = useCallback(() => { setShowLog(true) }, [])

  useImperativeHandle(ref, () => ({ goBack: handleBack }), [handleBack])

  if (showLog) return <LogPage onBack={handleCloseLog} />
  return panel
    ? <PanelPage id={panel} onBack={handleClose} onOpenLog={handleOpenLog} />
    : <Home onOpen={handleOpen} />
})

export default Main
