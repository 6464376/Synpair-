import { memo, useCallback, useEffect, useRef } from 'react'
import { Modal, StyleSheet, TouchableOpacity, View, Animated } from 'react-native'

import Lyric from '../Vertical/Lyric'
import CoverBackground from './CoverBackground'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'

/**
 * 全屏歌词覆盖层：
 * 播放器界面本身保持不变，切到歌词页后点「全屏」进入——歌词铺满整屏，
 * 不显示唱片、控制键、进度条。顶部只留一个半透明退出按钮（几秒后自动淡出，
 * 点歌词区域可重新唤出），与「现状」自由来回切换。
 */
export default memo(({ visible, onClose }: { visible: boolean, onClose: () => void }) => {
  const c = useParallaxColors()
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  const bgMode = useSettingValue('playDetail.lyricBackgroundMode')
  const baseColor = useSettingValue('playDetail.lyricBackgroundColor')

  // 全屏歌词在「无背景」状态下，底色用「主题色 / 白色」二选一（默认主题色），
  // 避免浅色主题下透出 Modal 白底变成纯白、也和顶部状态栏颜色不一致。
  const mainBg = theme['c-main-background'] ?? (theme.isDark ? '#131313' : '#FFFFFF')
  const appBg = theme['c-app-background']
  // 暗色主题的 c-app-background 是透明色，退回主体背景，保证始终不透明
  const themeBg = theme.isDark || !appBg || appBg === 'rgba(0, 0, 0, 0)' ? mainBg : appBg
  const baseBg = baseColor === 'white' ? mainBg : themeBg

  const barOpacity = useRef(new Animated.Value(1)).current
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 3 秒无操作自动淡出顶部按钮
  const showBar = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    Animated.timing(barOpacity, { toValue: 1, duration: 160, useNativeDriver: true }).start()
    hideTimer.current = setTimeout(() => {
      Animated.timing(barOpacity, { toValue: 0, duration: 260, useNativeDriver: true }).start()
    }, 3000)
  }, [barOpacity])

  useEffect(() => {
    if (visible) showBar()
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [visible, showBar])

  const onShow = useCallback(() => { screenkeepAwake() }, [])
  const onDismiss = useCallback(() => {
    screenUnkeepAwake()
    onClose()
  }, [onClose])

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onShow={onShow}
      onRequestClose={onDismiss}
    >
      <View style={[styles.container, { backgroundColor: baseBg }]}>
        <CoverBackground mode={bgMode === 'none' ? 'none' : bgMode} />
        {/* 歌词铺满整屏（可正常滚动）；点歌词区域唤出顶部按钮 */}
        <View
          style={[styles.lyric, { paddingTop: statusBarHeight + 6 }]}
          onTouchStart={showBar}
        >
          <Lyric />
        </View>
        {/* 顶部半透明退出条 */}
        <Animated.View
          pointerEvents="box-none"
          style={[styles.topBar, { paddingTop: statusBarHeight + 6, opacity: barOpacity }]}
        >
          <TouchableOpacity
            style={[styles.circleBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
            activeOpacity={0.6}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="退出全屏"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="back-2" size={15} color={c.accentText} />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  )
})

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  lyric: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
