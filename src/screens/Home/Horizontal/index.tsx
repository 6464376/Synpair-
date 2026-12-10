import { useState } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'

import Aside from './Aside'
import Main from './Main'
import { PanelWidthContext } from './panel'
import PlayerBar from '@/components/player/PlayerBar'
import StatusBar from '@/components/common/StatusBar'
import { useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { useWindowSize } from '@/utils/hooks'

/**
 * 横屏 / 平板外壳
 *
 * 结构：
 *   [ 悬浮玻璃侧栏 ]  [              内容面板（整块圆角玻璃）             ]
 *                    [  页面内容 ...（自己的头部、列表）                 ]
 *                    [  播放条：面板底部「正常流」停靠，不再悬浮压内容    ]
 *
 * 之前播放条是绝对定位浮在面板底部，玻璃又是半透明的，列表文字、封面
 * 会从播放条里透出来，看起来像两层糊在一起。现在把它放进正常流里，
 * 内容区高度自动让出播放条的位置，任何页面都不会被压住。
 */
export default () => {
  const theme = useTheme()
  const c = useParallaxColors()
  const statusBarHeight = useStatusbarHeight()
  const { height, width } = useWindowSize()
  // 平板 / 横屏宽屏：内容区限制最大宽度，避免列表一行拉得太长、字看起来「过大过散」
  const wide = width >= 900
  // 横屏手机高度吃紧（常在 330~400），边距和圆角收一档，把高度尽量留给内容
  const compact = height < 640
  const edge = compact ? 6 : 10
  const [panelWidth, setPanelWidth] = useState(0)

  const handlePanelLayout = (e: LayoutChangeEvent) => {
    const width = Math.round(e.nativeEvent.layout.width)
    if (width > 0 && Math.abs(width - panelWidth) > 1) setPanelWidth(width)
  }

  return (
    <>
      <StatusBar />
      <View
        style={[
          styles.root,
          wide ? styles.rootWide : null,
          {
            paddingTop: statusBarHeight + (compact ? 4 : 8),
            paddingBottom: edge,
            paddingLeft: edge,
            paddingRight: edge,
          },
        ]}
      >
        <Aside />
        <View
          style={[
            styles.panel,
            compact ? styles.panelCompact : null,
            wide ? styles.panelWide : null,
            {
              // 透明度比之前高一些：壁纸亮的时候列表文字才不会糊在背景里
              backgroundColor: theme.isDark ? 'rgba(14, 20, 32, 0.52)' : 'rgba(250, 251, 255, 0.46)',
              borderColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255, 255, 255, 0.56)',
              shadowColor: c.glassShadow,
            },
          ]}
          onLayout={handlePanelLayout}
        >
          <View style={styles.panelContent}>
            <PanelWidthContext.Provider value={panelWidth}>
              <Main />
            </PanelWidthContext.Provider>
          </View>

          {/* 播放条：正常流停靠在面板底部，内容区自动让出高度，不再叠在列表上 */}
          <View style={[styles.playerDock, compact ? styles.playerDockCompact : null]} pointerEvents="box-none">
            <PlayerBar isHome wide />
          </View>
        </View>
      </View>
    </>
  )
}

const styles = createStyle({
  root: {
    flex: 1,
    flexDirection: 'row',
    paddingLeft: 10,
    paddingRight: 10,
    paddingBottom: 10,
  },
  rootWide: {
    // 平板宽屏：侧栏 + 内容面板整体水平居中，左右留白对称，不再整体贴左
    justifyContent: 'center',
  },
  panel: {
    flex: 1,
    marginLeft: 10,
    marginTop: 4,
    marginBottom: 4,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
  },
  panelCompact: {
    borderRadius: 20,
    marginLeft: 8,
    marginTop: 2,
    marginBottom: 2,
  },
  panelContent: {
    flex: 1,
    // 内容不紧贴面板圆角，顶部留一点呼吸
    paddingTop: 4,
  },
  panelWide: {
    maxWidth: 1040,
    flexGrow: 1,
    flexShrink: 1,
  },
  playerDock: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 2,
    paddingBottom: 2,
  },
  playerDockCompact: {
    paddingHorizontal: 6,
    paddingTop: 0,
    paddingBottom: 0,
  },
})
