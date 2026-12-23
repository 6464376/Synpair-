import { useEffect } from 'react'
// import { View, StyleSheet } from 'react-native'
import { useHorizontalMode } from '@/utils/hooks'

import Vertical from './Vertical'
import { CommentSheetHost } from './components/CommentSheet'
import Horizontal from './Horizontal'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { useIsAppleStyle } from '@/store/uiStyle'
import ApplePlayDetail from '@/screens/Apple/screens/PlayDetail'

export default ({ componentId }: { componentId: string }) => {
  const isHorizontalMode = useHorizontalMode()
  const isApple = useIsAppleStyle()

  useEffect(() => {
    setComponentId(COMPONENT_IDS.playDetail, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 界面二（Apple Music）：走独立的播放页组件树
  if (isApple) return <ApplePlayDetail componentId={componentId} />

  return (
    <PageContent componentId={componentId}>
      <StatusBar />
      {
        isHorizontalMode
          ? <Horizontal componentId={componentId} />
          : <Vertical componentId={componentId} />
      }
      <CommentSheetHost />
    </PageContent>
  )
}
