import { memo, useEffect, useMemo, useRef } from 'react'
import { Animated, Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import GlassBlur from '@/components/common/GlassBlur'
import { confirmDialog, createStyle, exitApp as backHome } from '@/utils/tools'
import { useI18n } from '@/lang'
import { NAV_TABS, tintAlpha, type NavTabInfo } from '@/config/navTabs'
import { type InitState } from '@/store/common/state'
import { exitApp, setNavActiveId } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { useWindowSize } from '@/utils/hooks'

/**
 * 横屏 / 平板左侧玻璃侧栏（替代洛雪原版那条 68px 的扁平图标栏）
 *
 * 设计取向与竖屏底部 Dock 完全一致：
 *  - 悬浮的圆角玻璃板（底色压很低 + 发丝描边 + 顶部高光 + 柔和投影，不用 elevation）；
 *  - 选中态是一块会「滑过去」的淡色玻璃胶囊，颜色取该 tab 的主题色；
 *  - 图标 + 文字两行排布，横屏下比纯图标更好认。
 *
 * 高度自适应：横屏手机的可用高度常常只有 330~380，装不下 5 个带文字的 tab，
 * 所以低于 640 时自动切成「纯图标紧凑模式」（图标栏变窄、行高变小），
 * 平板上才是完整的图标 + 文字。
 */

const RAIL_WIDTH = 96
const RAIL_WIDTH_COMPACT = 72
const ITEM_HEIGHT = 66
const ITEM_HEIGHT_COMPACT = 46
const ITEM_GAP = 6
const ITEM_GAP_COMPACT = 4
const PADDING_H = 8
const COMPACT_HEIGHT = 640

type IdType = InitState['navActiveId'] | 'nav_exit' | 'back_home'

const TabItem = memo(({ tab, active, label, compact, itemHeight, onPress }: {
  tab: NavTabInfo
  active: boolean
  label: string
  compact: boolean
  itemHeight: number
  onPress: () => void
}) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const iconColor = active ? tab.tint : (theme.isDark ? '#98A2B6' : '#6B7280')
  const textColor = active ? tab.tint : c.label3

  return (
    <TouchableOpacity
      style={[styles.item, { height: itemHeight }]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <Icon name={tab.icon} size={compact ? 21 : (active ? 25 : 23)} color={iconColor} />
      {compact
        ? null
        : (
          <Text
            size={11}
            color={textColor}
            style={[styles.itemLabel, active ? styles.itemLabelActive : null]}
            numberOfLines={1}
          >
            {label}
          </Text>
          )}
    </TouchableOpacity>
  )
})

const Brand = memo(({ compact }: { compact: boolean }) => {
  const c = useParallaxColors()
  const size = compact ? 28 : 38
  return (
    <View style={styles.brand}>
      <View style={[styles.brandIcon, { width: size, height: size, borderRadius: compact ? 9 : 12, shadowColor: c.glassShadow }]}>
        <Image
          source={require('@/resources/images/app_icon.png')}
          style={{ width: size, height: size, borderRadius: compact ? 9 : 12 }}
          resizeMode="cover"
        />
      </View>
      {compact ? null : <Text size={10} color={c.label3} style={styles.brandText} numberOfLines={1}>SYNPAIR</Text>}
    </View>
  )
})

/** 底部次级操作：回首页 / 退出 */
const SideAction = memo(({ icon, label, compact, onPress, danger }: {
  icon: string
  label: string
  compact: boolean
  onPress: () => void
  danger?: boolean
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={[styles.sideAction, compact ? styles.sideActionCompact : null]}
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    >
      <Icon name={icon} size={16} color={danger ? c.red : c.label3} />
    </TouchableOpacity>
  )
})

export default memo(() => {
  const theme = useTheme()
  const c = useParallaxColors()
  const t = useI18n()
  const activeId = useNavActiveId()
  const showBackBtn = useSettingValue('common.showBackBtn')
  const showExitBtn = useSettingValue('common.showExitBtn')
  const { height } = useWindowSize()

  const compact = height < COMPACT_HEIGHT
  const itemHeight = compact ? ITEM_HEIGHT_COMPACT : ITEM_HEIGHT
  const itemGap = compact ? ITEM_GAP_COMPACT : ITEM_GAP
  const railWidth = compact ? RAIL_WIDTH_COMPACT : RAIL_WIDTH
  const step = itemHeight + itemGap

  const activeIndex = Math.max(0, NAV_TABS.findIndex(tab => tab.id === activeId))
  const activeTab = NAV_TABS[activeIndex] ?? NAV_TABS[0]
  const pillY = useRef(new Animated.Value(activeIndex * step)).current

  useEffect(() => {
    Animated.spring(pillY, {
      toValue: activeIndex * step,
      useNativeDriver: true,
      friction: 9,
      tension: 80,
    }).start()
  }, [activeIndex, pillY, step])

  const handlePress = (id: IdType) => {
    switch (id) {
      case 'nav_exit':
        void confirmDialog({
          message: global.i18n.t('exit_app_tip'),
          confirmButtonText: global.i18n.t('list_remove_tip_button'),
        }).then(isExit => {
          if (!isExit) return
          exitApp('Exit Btn')
        })
        return
      case 'back_home':
        backHome()
        return
    }
    global.app_event.changeMenuVisible(false)
    setNavActiveId(id)
  }

  const pillStyle = useMemo(() => ({
    backgroundColor: tintAlpha(activeTab.tint, theme.isDark ? 0.22 : 0.16),
    borderColor: tintAlpha(activeTab.tint, theme.isDark ? 0.42 : 0.34),
  }), [activeTab.tint, theme.isDark])

  return (
    <View
      style={[
        styles.container,
        {
          width: railWidth,
          backgroundColor: theme.isDark ? 'rgba(22, 28, 42, 0.26)' : 'rgba(248, 250, 255, 0.16)',
          borderColor: theme.isDark ? 'rgba(255,255,255,0.13)' : 'rgba(255, 255, 255, 0.54)',
          shadowColor: c.glassShadow,
        },
        compact ? styles.containerCompact : null,
      ]}
    >
      <GlassBlur />
      {/* 顶部高光：磨砂玻璃上缘的反光面（压淡，避免生硬白线） */}
      <View
        pointerEvents="none"
        style={[styles.topSheen, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.32)' }]}
      />

      <Brand compact={compact} />

      <View style={[styles.list, { marginTop: compact ? 8 : 16, gap: itemGap }]}>
        <Animated.View
          style={[
            styles.pill,
            pillStyle,
            { height: itemHeight, transform: [{ translateY: pillY }] },
          ]}
          pointerEvents="none"
        />
        {NAV_TABS.map(tab => (
          <TabItem
            key={tab.id}
            tab={tab}
            label={t(tab.id)}
            active={tab.id === activeId}
            compact={compact}
            itemHeight={itemHeight}
            onPress={() => { handlePress(tab.id) }}
          />
        ))}
      </View>

      <View style={styles.footer}>
        <View style={[styles.divider, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(48,62,92,0.10)' }]} />
        {showBackBtn ? <SideAction icon="home" label={t('back_home')} compact={compact} onPress={() => { handlePress('back_home') }} /> : null}
        {showExitBtn ? <SideAction icon="exit2" label={t('nav_exit')} compact={compact} onPress={() => { handlePress('nav_exit') }} danger /> : null}
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    marginTop: 4,
    marginBottom: 4,
    marginLeft: 4,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 10,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
  },
  containerCompact: {
    borderRadius: 24,
    paddingTop: 10,
    paddingBottom: 6,
  },
  topSheen: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 0,
    height: 1.2,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
  },
  brand: {
    alignItems: 'center',
  },
  brandIcon: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
  },
  brandText: {
    marginTop: 6,
    letterSpacing: 1.4,
    fontWeight: '700',
  },
  list: {
    width: '100%',
    paddingHorizontal: PADDING_H,
  },
  pill: {
    position: 'absolute',
    left: PADDING_H,
    right: PADDING_H,
    top: 0,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  itemLabel: {
    marginTop: 4,
  },
  itemLabelActive: {
    fontWeight: '800',
  },
  footer: {
    marginTop: 'auto',
    alignItems: 'center',
  },
  divider: {
    width: 30,
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
  sideAction: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideActionCompact: {
    width: 34,
    height: 30,
  },
})
