import Content from './Content'
import PlayerBar from '@/components/player/PlayerBar'
import MiniRecordPlayer from '@/components/player/MiniRecordPlayer'
import BottomDock from '@/components/common/BottomDock'
import { Animated, PanResponder } from 'react-native'
import { useEffect, useMemo, useState } from 'react'
import { useSettingValue } from '@/store/setting/hook'
import { useCollapseOnScroll } from '@/utils/useCollapseOnScroll'

// Dock 常量与 BottomDock.tsx 保持一致：距底 28、高 84
const DOCK_BOTTOM = 28
const DOCK_HEIGHT = 84
// Dock 顶部到屏幕底部的距离（播放条在 Dock 上方时的基准线）
const DOCK_TOP = DOCK_BOTTOM + DOCK_HEIGHT
// 唱片机 / Dock 按键距底高度（收缩态两者同一水平线）
const COLLAPSE_BOTTOM = 28

export default () => {
  // 播放条与 Dock 之间的间距，可自行调节
  const gap = Number(useSettingValue('common.playBarBottomGap') ?? 6)

  // 播放条（唱片机）与 Dock 各自独立的收缩状态
  const playerCollapse = useCollapseOnScroll()
  const dockCollapse = useCollapseOnScroll()

  // 跟踪播放条收缩状态
  const [playerCollapsed, setPlayerCollapsed] = useState(false)
  useEffect(() => {
    const id = playerCollapse.collapse.addListener(({ value }) => {
      setPlayerCollapsed(value > 0.55)
    })
    return () => playerCollapse.collapse.removeListener(id)
  }, [playerCollapse])

  // ---- 播放条：展开态完整播放条；收缩态隐藏 ----
  const playerScale = playerCollapse.collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  // 收缩初期就淡到 0：避免和随后出现的唱片机/按键在半透明阶段叠在一起
  const playerOpacity = playerCollapse.collapse.interpolate({ inputRange: [0, 0.32, 1], outputRange: [1, 0, 0] })

  // 播放条位置：Dock 展开时在 Dock 上方（位置A），Dock 收缩时下沉到底部取代 Dock（位置B）
  // 注意：bottom 不能用 native driver 驱动的 Animated.Value 做插值（会报
  // 「Attempting to run JS driven animation on animated node that has been moved to native」），
  // 所以这里固定在最低点 COLLAPSE_BOTTOM，再用 translateY 上移/下移（transform 原生驱动支持）。
  const playerTranslateY = dockCollapse.collapse.interpolate({
    inputRange: [0, 1],
    outputRange: [-(DOCK_TOP + gap - COLLAPSE_BOTTOM), 0],
  })

  // ---- 唱片机：仅在收缩态显示（展开态完全淡出）----
  const discScale = playerCollapse.collapse.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })
  // 等控制栏基本收完了再出现，避免两个状态在同一帧里互相压着
  const discOpacity = playerCollapse.collapse.interpolate({ inputRange: [0, 0.62, 1], outputRange: [0, 0, 1] })
  // 关键修复：只收缩控制栏、Dock 还展开时，唱片机会正好落在 Dock 身上。
  // 这里让它跟着 Dock 的状态上移——Dock 展开就升到 Dock 上方，Dock 收起才回到底部原位。
  const discTranslateY = dockCollapse.collapse.interpolate({
    inputRange: [0, 1],
    outputRange: [-(DOCK_TOP + gap - COLLAPSE_BOTTOM), 0],
  })

  // 播放条「向下滑」收缩手势：下滑超过阈值就收缩成唱片机
  const playerPanResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_evt, gesture) => {
      return gesture.dy > 24 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.5
    },
    onPanResponderRelease: (_evt, gesture) => {
      if (gesture.dy > 24 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.5) {
        playerCollapse.collapseNow()
      }
    },
    onPanResponderTerminate: () => {},
  }), [playerCollapse])

  // 展开 Dock（点 Dock 按键）时，联动展开控制栏（Dock 优先级高）
  const handleDockExpand = () => {
    dockCollapse.expandNow()
    playerCollapse.expandNow()
  }

  // 展开控制栏（点唱片机）：只展开控制栏，Dock 保持现状（若 Dock 收缩则控制栏下沉取代其位置）
  const handlePlayerToggle = () => {
    playerCollapse.toggle()
  }

  return (
    <>
      {/* 内容占满全屏，列表可滚到屏幕底部 */}
      <Content />

      {/* 展开态：完整播放条（收缩时缩小淡出，下滑手势收缩） */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: COLLAPSE_BOTTOM,
          zIndex: 40,
          alignItems: 'center',
          opacity: playerOpacity,
          transform: [{ translateY: playerTranslateY }, { scale: playerScale }],
        }}
        pointerEvents={playerCollapsed ? 'none' : 'box-none'}
        {...playerPanResponder.panHandlers}
      >
        <PlayerBar isHome />
      </Animated.View>

      {/* 唱片机：仅收缩态显示，点击展开控制栏 */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 14,
          bottom: COLLAPSE_BOTTOM,
          zIndex: 41,
          opacity: discOpacity,
          transform: [{ translateY: discTranslateY }, { scale: discScale }],
        }}
        pointerEvents={playerCollapsed ? 'auto' : 'none'}
      >
        <MiniRecordPlayer onPress={handlePlayerToggle} />
      </Animated.View>

      {/* Dock：完整导航条（展开） / 单按键（收缩），右侧 */}
      <BottomDock
        collapse={dockCollapse.collapse}
        playerCollapse={playerCollapse.collapse}
        toggle={dockCollapse.toggle}
        onExpand={handleDockExpand}
      />
    </>
  )
}
