import { useEffect, useCallback } from 'react'
import { useHorizontalMode } from '@/utils/hooks'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import { handleHardwareBack } from '@/core/backHandler'
import PageContent from '@/components/PageContent'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import Vertical from './Vertical'
import Horizontal from './Horizontal'
import SplashSlogan from '@/components/SplashSlogan'
import AppDialog from '@/components/common/AppDialog'
import { MiniSheetHost } from '@/components/common/MiniSheet'
import SyncDialogHost from '@/components/common/SyncDialogHost'
import { navigations } from '@/navigation'
import settingState from '@/store/setting/state'


interface Props {
  componentId: string
}


export default ({ componentId }: Props) => {
  const isHorizontalMode = useHorizontalMode()
  // 全局唯一返回键调度：拦截器 -> 逐级 pop -> 回主页 -> 双击退出
  useBackHandler(useCallback(() => handleHardwareBack(), []))

  useEffect(() => {
    setComponentId(COMPONENT_IDS.home, componentId)
    // eslint-disable-next-line react-hooks/exhaustive-deps

    if (settingState.setting['player.startupPushPlayDetailScreen']) {
      navigations.pushPlayDetailScreen(componentId, true)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <PageContent componentId={componentId}>
      {
        isHorizontalMode
          ? <Horizontal />
          : <Vertical />
      }
      <SplashSlogan componentId={componentId} />
      <AppDialog />
      <MiniSheetHost />
      <SyncDialogHost />
    </PageContent>
  )
}
