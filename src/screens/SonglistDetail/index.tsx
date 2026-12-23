import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'

import MusicList, { type MusicListType } from './MusicList'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { type ListInfoItem } from '@/store/songlist/state'
import PlayerBar from '@/components/player/PlayerBar'
import { ListInfoContext } from './state'
import { useCollapseOnScroll } from '@/utils/useCollapseOnScroll'
import { useHorizontalMode } from '@/utils/hooks'
import { useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useIsAppleStyle } from '@/store/uiStyle'
import AppleSonglistDetail from '@/screens/Apple/screens/SonglistDetail'
import { createStyle } from '@/utils/tools'


export default ({ componentId, info }: { componentId: string, info: ListInfoItem }) => {
  const musicListRef = useRef<MusicListType>(null)
  const isUnmountedRef = useRef(false)
  const isHorizontalMode = useHorizontalMode()
  const statusBarHeight = useStatusbarHeight()
  const theme = useTheme()
  const c = useParallaxColors()
  const isApple = useIsAppleStyle()

  // 二级页面同样响应滚动收缩，避免「一级窗口有效、二级窗口失效」
  const { collapse } = useCollapseOnScroll()
  const translateY = collapse.interpolate({ inputRange: [0, 1], outputRange: [0, 120] })
  const scale = collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] })
  const opacity = collapse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1, 0.4] })

  useEffect(() => {
    setComponentId(COMPONENT_IDS.songlistDetail, componentId)

    isUnmountedRef.current = false

    musicListRef.current?.loadList(info.source, info.id)


    return () => {
      isUnmountedRef.current = true
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 界面二（Apple Music）：走独立的歌单详情组件树
  if (isApple) return <AppleSonglistDetail componentId={componentId} info={info} />


  // 横屏 / 平板：内容收进一块圆角玻璃面板，播放条用宽版停在面板底部，
  // 避免电话版布局在宽屏上被横向拉满（封面巨大、列表稀疏、胶囊飘在中间）
  const body = (
    <>
      <ListInfoContext.Provider value={info}>
        <MusicList ref={musicListRef} componentId={componentId} />
      </ListInfoContext.Provider>
      <Animated.View
        style={[
          isHorizontalMode ? styles.hPlayerDock : styles.vPlayerDock,
          { transform: [{ translateY }, { scale }], opacity },
        ]}
        pointerEvents="box-none"
      >
        <PlayerBar wide={isHorizontalMode} />
      </Animated.View>
    </>
  )

  if (!isHorizontalMode) {
    return (
      <PageContent componentId={componentId}>
        <StatusBar />
        {body}
      </PageContent>
    )
  }

  return (
    <PageContent componentId={componentId}>
      <StatusBar />
      <View style={[styles.hRoot, { paddingTop: statusBarHeight + 8 }]}>
        <View
          style={[
            styles.hPanel,
            {
              backgroundColor: theme.isDark ? 'rgba(14, 20, 32, 0.52)' : 'rgba(250, 251, 255, 0.46)',
              borderColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255, 255, 255, 0.56)',
              shadowColor: c.glassShadow,
            },
          ]}
        >
          {body}
        </View>
      </View>
    </PageContent>
  )
}

const styles = createStyle({
  hRoot: {
    flex: 1,
    paddingLeft: 10,
    paddingRight: 10,
    paddingBottom: 10,
  },
  hPlayerDock: {
    // 横屏：播放条也放在正常流里，列表不会被它压住
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingBottom: 2,
  },
  vPlayerDock: {
    // 竖屏：播放条 78% 宽，必须居中，否则会左对齐贴边
    alignItems: 'center',
  },
  hPanel: {
    flex: 1,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
  },
})
