import { memo, useCallback } from 'react'
import {
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import { type NAV_ID_Type } from '@/config/constant'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import { startSwitch } from '@/core/perfMonitor'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

/**
 * 底部 Dock 导航（Synpair）
 * - 悬浮胶囊式磨砂白玻璃条：高白度半透明 + 顶部高光 + 柔和投影
 * - 每个 tab 有自己的彩色图标（参考图那种彩色导航，不再一律灰/蓝）
 * - 选中项：图标恢复饱和彩色 + 文字同色加粗 + 图标微微放大，
 *   不再画一个圆角方块背景（原来的方块很突兀）
 */

const DOCK_TABS = [
  { id: 'nav_songlist', icon: 'album', tint: '#EF6D61' }, // 珊瑚
  { id: 'nav_top', icon: 'leaderboard', tint: '#E7A13A' }, // 琥珀
  { id: 'nav_love', icon: 'love', tint: '#E878A6' }, // 粉
  { id: 'nav_search', icon: 'search-2', tint: '#3EAEBD' }, // 青
  { id: 'nav_setting', icon: 'setting', tint: '#8A96C6' }, // 淡紫蓝
] as const

/** #RRGGBB → rgba()，字体图标只认颜色字符串，没法直接给透明度 */
const withAlpha = (hex: string, alpha: number) => {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map(c => c + c).join('') : value
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

interface DockTabProps {
  icon: string
  label: string
  active: boolean
  tint: string
  onPress: () => void
}

const DockTab = memo(({ icon, label, active, tint, onPress }: DockTabProps) => {
  const theme = useTheme()
  const idleColor = withAlpha(tint, theme.isDark ? 0.56 : 0.64)
  const iconColor = active ? tint : idleColor
  const textColor = active ? tint : (theme.isDark ? 'rgba(235,235,245,0.50)' : 'rgba(62, 72, 92, 0.52)')

  return (
    <TouchableOpacity
      style={styles.tab}
      activeOpacity={0.6}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <Icon name={icon} size={active ? 22.5 : 21} color={iconColor} />
      <Text
        style={[styles.tabLabel, active ? styles.tabLabelActive : null]}
        size={10}
        color={textColor}
      >{label}</Text>
    </TouchableOpacity>
  )
})

export default memo(() => {
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const theme = useTheme()
  const c = useParallaxColors()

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

  return (
    <View style={styles.dockWrap} pointerEvents="box-none">
      <View
        style={[
          styles.dock,
          {
            backgroundColor: theme.isDark ? 'rgba(26, 32, 48, 0.86)' : 'rgba(255, 255, 255, 0.80)',
            borderColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255, 255, 255, 0.92)',
            shadowColor: c.glassShadow,
          },
        ]}
      >
        {/* 顶部一道高光：磨砂玻璃条的反光面 */}
        <View
          style={[
            styles.topSheen,
            { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.95)' },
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
            onPress={() => { handlePress(tab.id, tab.id === navActiveId) }}
          />
        ))}
      </View>
    </View>
  )
})

const styles = createStyle({
  dockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingBottom: 9,
    zIndex: 50,
  },
  dock: {
    height: 66,
    borderRadius: 33,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 14,
  },
  topSheen: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 0,
    height: 1.5,
    borderTopLeftRadius: 33,
    borderTopRightRadius: 33,
  },
  tab: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    marginTop: 3,
  },
  tabLabelActive: {
    fontWeight: '800',
  },
})
