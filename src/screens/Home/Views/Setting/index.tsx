import Vertical from './Vertical'
import { useEffect, useRef } from 'react'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import { registerBackInterceptor } from '@/core/backHandler'
import type { SettingPanelHandle } from './Vertical/Main'

export type { SettingScreenIds } from './Main'

/**
 * 设置页统一走「分类卡片首页 + 二级详情页」这一套，
 * 横竖屏共用同一份分类与内容，不再维护两套代码。
 */
export default () => {
  const verticalRef = useRef<SettingPanelHandle>(null)
  useEffect(() => {
    return registerBackInterceptor({
      priority: 60,
      handle: () => {
        // 在设置分类详情页时，返回键先退回到分类首页
        if (verticalRef.current?.goBack()) return true
        if (Object.keys(commonState.componentIds).length == 1 && commonState.navActiveId == 'nav_setting') {
          setNavActiveId(commonState.lastNavActiveId)
          return true
        }
        return false
      },
    })
  }, [])

  return <Vertical ref={verticalRef} />
}
