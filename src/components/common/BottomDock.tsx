import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import { type NAV_ID_Type } from '@/config/constant'
import { NAV_TABS } from '@/config/navTabs'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import { startSwitch } from '@/core/perfMonitor'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import GlassBlur from '@/components/common/GlassBlur'

/**
 * 底部 Dock 导航（Synpair）
 *
 * 玻璃质感：
 *  - 不再使用 Android 的 elevation（半透明底 + elevation 会被系统画成不透明白板，
 *    之前的"白色矩形"就是同一个原因），改用叠在下面的柔和投影层；
 *  - 底色压到很低的透明度，让页面的蓝灰渐变直接透上来，只留发丝高光和描边定形；
 *  - 顶部一道高光 + 底部一道内反光，模拟磨砂玻璃的厚度。
 *
 * 滑动选择：
 *  - 选中态是一个会滑动过去的玻璃胶囊（跟手动画），不再给每个 tab 画方块；
 *  - 在导航条上左右滑动即可切换相邻的 tab（阈值 12px，不影响点击）。
 */

// tab 配置与横屏侧栏共用（src/config/navTabs.ts），改一处两套导航同时生效
const DOCK_TABS = NAV_TABS

const DOCK_HEIGHT = 84
const DOCK_PADDING = 6

interface DockTabProps {
  icon: string
  label: string
  active: boolean
  tint: string
  labelOpacity?: Animated.AnimatedInterpolation<number>
}

const DockTab = memo(({ icon, label, active, tint, labelOpacity }: DockTabProps) => {
  const theme = useTheme()
  // 文字/图标改为实心不透明：未选中态用主题中性色，选中态用各 tab 的主题色
  const iconColor = active ? tint : (theme.isDark ? '#8A93A6' : '#6B7280')
  const textColor = active ? tint : (theme.isDark ? '#B9C0CE' : '#5A6373')

  return (
    <View
      style={styles.tab}
      pointerEvents="none"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <Icon name={icon} size={active ? 30 : 28} color={iconColor} />
      <Animated.Text
        style={[styles.tabLabel, active ? styles.tabLabelActive : null, labelOpacity ? { opacity: labelOpacity } : null]}
        numberOfLines={1}
      >
        <Text size={13.5} color={textColor}>{label}</Text>
      </Animated.Text>
    </View>
  )
})

export default memo(({
  collapse,
  playerCollapse,
  toggle,
  onExpand,
}: {
  collapse: Animated.Value,
  /** 控制栏的收缩进度：控制栏展开时 Dock 按键要抬到它上方，避免压住播放条 */
  playerCollapse?: Animated.Value,
  toggle: () => void,
  onExpand?: () => void,
}) => {
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const theme = useTheme()
  const c = useParallaxColors()

  // 跟踪收缩状态，用于切换完整 Dock 的手势响应（scale 0 / opacity 0 仍会挡点击）
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const id = collapse.addListener(({ value }) => {
      setCollapsed(value > 0.55)
    })
    return () => collapse.removeListener(id)
  }, [collapse])

  // 收缩态：整个 Dock 缩小 + 下移 + 淡出，收缩完成后只显示一个圆形按键
  const dockScale = collapse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  const dockTranslateY = collapse.interpolate({ inputRange: [0, 1], outputRange: [0, 40] })
  const dockOpacity = collapse.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0, 0] })
  const labelOpacity = collapse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] })
  // 收缩态按键：仅在收缩态显示（展开态完全淡出，不与完整 Dock 叠加）
  // 控制栏展开时（hideCollapseBtn）也隐藏，避免和控制栏下沉位置重叠
  const btnOpacity = collapse.interpolate({ inputRange: [0, 0.62, 1], outputRange: [0, 0, 1] })
  const btnScale = collapse.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })
  // Dock 收起、控制栏仍展开时，按键上移到播放条上方；两者都收起时回到底部同一水平线
  const btnTranslateY = playerCollapse
    ? playerCollapse.interpolate({ inputRange: [0, 1], outputRange: [-(DOCK_HEIGHT + 14), 0] })
    : null

  const [dockWidth, setDockWidth] = useState(0)
  const tabWidth = dockWidth ? (dockWidth - DOCK_PADDING * 2) / DOCK_TABS.length : 0

  const activeIndex = Math.max(0, DOCK_TABS.findIndex(tab => tab.id === navActiveId))
  const activeIndexRef = useRef(activeIndex)
  activeIndexRef.current = activeIndex

  // 当前选中 tab 的图标（收缩态按键显示）
  const activeTab = DOCK_TABS[activeIndex] ?? DOCK_TABS[0]
  const activeIcon = activeTab.icon
  const activeTint = activeTab.tint
  const swipeStartRef = useRef(activeIndex)
  // 胶囊拖动跟手时的基准位置（手指按下时选中 tab 的胶囊 x 坐标）
  const pillBaseXRef = useRef(0)
  // 标记本次手势是否为「纵向下滑」（下滑收缩 Dock，而非横向切换 tab）
  const verticalSwipeRef = useRef(false)

  const translateX = useRef(new Animated.Value(0)).current
  const pillOpacity = useRef(new Animated.Value(tabWidth ? 1 : 0)).current

  useEffect(() => {
    if (!tabWidth) return
    pillOpacity.setValue(1)
    Animated.spring(translateX, {
      toValue: activeIndex * tabWidth,
      useNativeDriver: true,
      friction: 9,
      tension: 80,
    }).start()
  }, [activeIndex, tabWidth, translateX, pillOpacity])

  const handlePress = useCallback((id: string, active: boolean) => {
    if (active) return
    // 注意：这里绝对不能调用 Vibration —— 项目未声明 android.permission.VIBRATE，
    // 在 Android 上会抛 SecurityException 导致整个 App 闪退。
    try {
      startSwitch()
      setNavActiveId(id as NAV_ID_Type)
    } catch (err) {
      console.warn('dock nav switch failed', err)
    }
  }, [])

  /** 在导航条上按下即选中 + 左右滑动跟手切换
   *  按下瞬间根据手指落点定位 tab 并跳转；滑动时胶囊跟手、实时切换；松手就近吸附。
   *  关键：按下即抢手势（onStartShouldSetPanResponder 返回 true），才能「一碰就跳」。
   */
  const panResponder = useMemo(() => PanResponder.create({
    // 按下即抢手势：手指一碰到导航条，立刻把选中态「跳」到手指按下的那个 tab，
    // 之后左右滑动胶囊全程跟手。点击也在这里用「位移极小」来兜底。
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (evt) => {
      if (!tabWidth) return
      verticalSwipeRef.current = false
      // 用手指落点的 x 坐标，直接定位按到的是哪个 tab（减去左侧 padding）
      const x = (evt.nativeEvent as any).locationX ?? 0
      const idx = Math.min(DOCK_TABS.length - 1, Math.max(0, Math.floor((x - DOCK_PADDING) / tabWidth)))
      swipeStartRef.current = idx
      pillBaseXRef.current = idx * tabWidth
      // 手指一碰：选中态立即跳到手指按下的 tab（若与当前不同）
      if (idx !== activeIndexRef.current) {
        handlePress(DOCK_TABS[idx].id, false)
      }
    },
    onPanResponderMove: (_evt, gesture) => {
      if (!tabWidth) return
      // 纵向下滑（位移足够且纵向远大于横向）→ 标记为下滑，胶囊回正，松手后收缩 Dock
      if (gesture.dy > 24 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.5) {
        verticalSwipeRef.current = true
        Animated.spring(translateX, {
          toValue: activeIndexRef.current * tabWidth,
          useNativeDriver: true,
          friction: 9,
          tension: 80,
        }).start()
        return
      }
      // 胶囊跟手：以「手指按下时的 tab」为基准，叠加手指横向位移（带边界 clamp）
      const raw = pillBaseXRef.current + gesture.dx
      const maxX = (DOCK_TABS.length - 1) * tabWidth
      const clamped = Math.max(0, Math.min(maxX, raw))
      translateX.setValue(clamped)
      // 跟手切换：位移每跨半个 tab 宽切换一格
      const delta = Math.round(gesture.dx / (tabWidth * 0.5))
      const next = Math.min(DOCK_TABS.length - 1, Math.max(0, swipeStartRef.current + delta))
      if (next !== activeIndexRef.current) {
        handlePress(DOCK_TABS[next].id, false)
      }
    },
    onPanResponderRelease: (_evt, gesture) => {
      if (!tabWidth) return
      // 纵向下滑：收缩 Dock
      if (verticalSwipeRef.current) {
        verticalSwipeRef.current = false
        if (gesture.dy > 24) {
          toggle()
        }
        return
      }
      // 几乎没移动 → 当作点击：选中手指按下的那个 tab
      if (Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 8) {
        const idx = swipeStartRef.current
        if (idx !== activeIndexRef.current) {
          handlePress(DOCK_TABS[idx].id, false)
        }
        // 点击当前 tab 无动作；胶囊回正
        Animated.spring(translateX, {
          toValue: idx * tabWidth,
          useNativeDriver: true,
          friction: 9,
          tension: 80,
        }).start()
        return
      }
      // 滑动：松手就就近吸附到最近的 tab
      const delta = Math.round(gesture.dx / (tabWidth * 0.5))
      const next = Math.min(DOCK_TABS.length - 1, Math.max(0, swipeStartRef.current + delta))
      if (next === activeIndexRef.current) {
        Animated.spring(translateX, {
          toValue: next * tabWidth,
          useNativeDriver: true,
          friction: 9,
          tension: 80,
        }).start()
      } else {
        handlePress(DOCK_TABS[next].id, false)
      }
    },
    onPanResponderTerminate: () => {},
  }), [handlePress, tabWidth, translateX, toggle])

  const handleLayout = useCallback((e: { nativeEvent: { layout: { width: number } } }) => {
    const width = e.nativeEvent.layout.width
    setDockWidth(prev => Math.abs(prev - width) < 1 ? prev : width)
  }, [])

  return (
    <>
      {/* 完整 Dock（收缩时缩小 + 下移 + 淡出） */}
      <Animated.View
        style={[
          styles.dockWrap,
          {
            transform: [
              { translateY: dockTranslateY },
              { scale: dockScale },
            ],
            opacity: dockOpacity,
          },
        ]}
        pointerEvents={collapsed ? 'none' : 'auto'}
      >
        <View
          style={[
            styles.dock,
            {
              // 玻璃底再压低一档：让背景的彩色光斑明显透上来，而不是一层白板
              backgroundColor: theme.isDark ? 'rgba(22, 28, 42, 0.24)' : 'rgba(248, 250, 255, 0.14)',
              borderColor: theme.isDark ? 'rgba(255,255,255,0.13)' : 'rgba(255, 255, 255, 0.54)',
              shadowColor: c.glassShadow,
              shadowOpacity: theme.isDark ? 0.30 : 0.14,
            },
          ]}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
        >
          {/* 毛玻璃模糊层（根据设置 glassBlur 叠加真模糊/磨砂/纯透明） */}
          <GlassBlur />

          {/* 选中态：会滑动过去的玻璃胶囊 */}
          {tabWidth
            ? (
                <Animated.View
                  style={[
                    styles.pill,
                    {
                      width: tabWidth,
                      opacity: pillOpacity,
                      backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.38)',
                      borderColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.66)',
                      transform: [{ translateX }],
                    },
                  ]}
                  pointerEvents="none"
                />
              )
            : null}

          {/* 顶部高光：磨砂玻璃的反光面（压到很淡，浅色下不再是一条生硬白线） */}
          <View
            style={[
              styles.topSheen,
              { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.30)' },
            ]}
            pointerEvents="none"
          />
          {/* 底部内反光：让玻璃有厚度，不至于像一块纯色板 */}
          <View
            style={[
              styles.bottomSheen,
              { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)' },
            ]}
            pointerEvents="none"
          />

          {DOCK_TABS.map((tab) => (
            <DockTab
              key={tab.id}
              icon={tab.icon}
              tint={tab.tint}
              label={t(tab.id)}
              active={tab.id === navActiveId}
              labelOpacity={labelOpacity}
            />
          ))}
        </View>
      </Animated.View>

      {/* Dock 按键：仅收缩态显示，点击展开（联动展开控制栏） */}
      <Animated.View
        style={[
          styles.collapseBtnWrap,
          {
            opacity: btnOpacity,
            transform: [
              ...(btnTranslateY ? [{ translateY: btnTranslateY }] : []),
              { scale: btnScale },
            ],
          },
        ]}
        pointerEvents={collapsed ? 'auto' : 'none'}
      >
        <TouchableOpacity
          style={[
            styles.collapseBtn,
            {
              backgroundColor: theme.isDark ? 'rgba(28, 34, 50, 0.62)' : 'rgba(248, 250, 255, 0.72)',
              borderColor: theme.isDark ? 'rgba(255,255,255,0.20)' : 'rgba(255, 255, 255, 0.78)',
              shadowColor: c.glassShadow,
            },
          ]}
          activeOpacity={0.7}
          onPress={onExpand ?? toggle}
          accessibilityLabel="展开导航栏"
        >
          <Icon name={activeIcon} size={24} color={activeTint} />
        </TouchableOpacity>
      </Animated.View>
    </>
  )
})

const styles = createStyle({
  dockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    // 上移，别贴着屏幕底边：留出一截背景给玻璃透光
    bottom: 28,
    paddingHorizontal: 14,
    paddingBottom: 0,
    zIndex: 50,
  },
  dock: {
    height: DOCK_HEIGHT,
    borderRadius: DOCK_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: DOCK_PADDING,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  pill: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: DOCK_PADDING,
    borderRadius: 37,
    borderWidth: StyleSheet.hairlineWidth,
  },
  topSheen: {
    position: 'absolute',
    left: 26,
    right: 26,
    top: 0,
    height: 1.2,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
  },
  bottomSheen: {
    position: 'absolute',
    left: 34,
    right: 34,
    bottom: 1,
    height: 1,
    borderRadius: 1,
  },
  tab: {
    flex: 1,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    marginTop: 4,
  },
  tabLabelActive: {
    fontWeight: '800',
  },
  // 收缩态按键（与迷你唱片机同一水平线，靠右）
  collapseBtnWrap: {
    position: 'absolute',
    right: 14,
    bottom: 28,
    zIndex: 51,
  },
  collapseBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
    shadowOpacity: 0.28,
    elevation: 8,
  },
})
