import { useHorizontalMode } from '@/utils/hooks'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { useCallback, useRef } from 'react'
// import { AppColors } from '@/theme'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import type { SettingPanelHandle } from './Vertical/Main'

export type { SettingScreenIds } from './Main'

export default () => {
  const isHorizontalMode = useHorizontalMode()
  const verticalRef = useRef<SettingPanelHandle>(null)
  useBackHandler(useCallback(() => {
    // 在设置分类详情页时，返回键先退回到分类首页
    if (verticalRef.current?.goBack()) return true
    if (Object.keys(commonState.componentIds).length == 1 && commonState.navActiveId == 'nav_setting') {
      setNavActiveId(commonState.lastNavActiveId)
      return true
    }
    return false
  }, []))

  return isHorizontalMode
    ? <Horizontal />
    : <Vertical ref={verticalRef} />
}
