import { memo, useCallback } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { type NAV_ID_Type } from '@/config/constant'
import { NAV_TABS } from '@/config/navTabs'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { setNavActiveId } from '@/core/common'
import { useNavActiveId } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

/**
 * 界面二：Apple Music 风格底部 Tab Bar
 *  - 全宽、贴底，顶部一条细分割线
 *  - 浅色白底 / 深色黑底（半透明毛玻璃感）
 *  - 选中 tab 用主题红（apple 主题下即 Apple 红 #FA2D48），未选中灰色
 *  - 保留 5 个功能 tab（与界面一底部 Dock 共用 NAV_TABS，图标/文案一致）
 */

export const AM_TAB_BAR_HEIGHT = 62

export default memo(() => {
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const theme = useTheme()

  const handlePress = useCallback((id: string) => {
    if (id === navActiveId) return
    setNavActiveId(id as NAV_ID_Type)
  }, [navActiveId])

  return (
    <View
      style={[styles.bar, {
        height: AM_TAB_BAR_HEIGHT,
        backgroundColor: theme.isDark ? 'rgba(18, 18, 20, 0.94)' : 'rgba(255, 255, 255, 0.96)',
        borderColor: theme.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)',
      }]}
    >
      {NAV_TABS.map((tab) => {
        const active = tab.id === navActiveId
        const color = active
          ? theme['c-primary']
          : (theme.isDark ? '#8E8E93' : '#AEAEB2')
        return (
          <TouchableOpacity
            key={tab.id}
            style={styles.tab}
            activeOpacity={0.6}
            onPress={() => handlePress(tab.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t(tab.id)}
          >
            <Icon name={tab.icon} size={active ? 25 : 24} color={color} />
            <Text size={10.5} color={color} style={active ? styles.labelActive : styles.label} numberOfLines={1}>
              {t(tab.id)}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const styles = createStyle({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingBottom: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    zIndex: 50,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontWeight: '500',
  },
  labelActive: {
    fontWeight: '700',
  },
})
