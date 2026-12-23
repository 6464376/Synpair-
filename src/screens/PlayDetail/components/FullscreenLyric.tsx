import { memo, useCallback, useEffect, useRef } from 'react'
import { Modal, StyleSheet, TouchableOpacity, View, Animated } from 'react-native'

import Lyric from '../Vertical/Lyric'
import CoverBackground from './CoverBackground'
import VideoBackground from '@/components/common/VideoBackground'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { updateSetting } from '@/core/common'
import { toImageUri } from '@/utils/fs'
import { log } from '@/utils/log'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { setFullscreenLyricActive, markFullscreenLyricClosing } from '@/utils/fullscreenLyricGuard'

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
  const windowSize = useWindowSize()
  const bgMode = useSettingValue('playDetail.lyricBackgroundMode')
  const baseColor = useSettingValue('playDetail.lyricBackgroundColor')
  const landscape = !!useSettingValue('playDetail.lyricLandscape')
  const portraitImage = String(useSettingValue('playDetail.lyricBackgroundImage') ?? '')
  const landscapeImage = String(useSettingValue('playDetail.lyricBackgroundImageLandscape') ?? '')
  const portraitVideo = String(useSettingValue('playDetail.lyricBackgroundVideo') ?? '')
  const landscapeVideo = String(useSettingValue('playDetail.lyricBackgroundVideoLandscape') ?? '')
  // 横屏时优先用横屏专用背景，没设置则回退到竖屏背景
  const customBgImage = landscape ? (landscapeImage || portraitImage) : portraitImage
  const customBgVideo = landscape ? (landscapeVideo || portraitVideo) : portraitVideo

  // 全屏歌词在「无背景」状态下，底色用「主题色 / 白色」二选一（默认主题色），
  // 避免浅色主题下透出 Modal 白底变成纯白、也和顶部状态栏颜色不一致。
  const mainBg = theme['c-main-background'] ?? (theme.isDark ? '#131313' : '#FFFFFF')
  const appBg = theme['c-app-background']
  // 暗色主题的 c-app-background 是透明色，退回主体背景，保证始终不透明
  const themeBg = theme.isDark || !appBg || appBg === 'rgba(0, 0, 0, 0)' ? mainBg : appBg
  const baseBg = baseColor === 'white' ? mainBg : themeBg

  const barOpacity = useRef(new Animated.Value(1)).current
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closingRef = useRef(false)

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
    log.uiTrace('全屏歌词：点击退出按钮')
    screenUnkeepAwake()
    // 关键修复：关闭 Modal 的瞬间，本次点击的 UP 事件会穿透到底层播放页，
    // 恰好命中同坐标的 Header「返回」按钮，把播放详情页 pop 掉（componentIds.playDetail
    // 被清空，后续返回全部失败、界面卡死）。这里用「关闭锁 + 等手指抬起」延迟到下一帧再
    // 真正关闭，让 UP 事件先被 Modal 吸收，避免穿透。
    //
    // 仅靠 80ms 延迟在真机上时序不稳（日志显示仍会偶发穿透把播放页 pop 掉），
    // 因此额外加一层模块级保护锁：关闭后 400ms 内屏蔽底层播放页的返回动作。
    markFullscreenLyricClosing()
    if (closingRef.current) return
    closingRef.current = true
    requestAnimationFrame(() => {
      setTimeout(() => {
        closingRef.current = false
        onClose()
      }, 80)
    })
  }, [onClose])

  // 全屏歌词打开期间 + 关闭后的短暂窗口内，屏蔽底层播放页的返回动作
  useEffect(() => {
    setFullscreenLyricActive(visible)
    return () => { setFullscreenLyricActive(false) }
  }, [visible])

  // 关闭时同步停掉顶部按钮的淡出动画并清掉定时器，避免原生动画节点
  // 在 Modal dismiss 过程中仍持有引用，导致 Android 上窗口关闭卡住。
  useEffect(() => {
    if (visible) return
    if (hideTimer.current) clearTimeout(hideTimer.current)
    barOpacity.stopAnimation()
    barOpacity.setValue(1)
  }, [visible, barOpacity])

  const toggleLandscape = useCallback(() => {
    log.uiTrace(`全屏歌词：切换${landscape ? '竖屏' : '横屏'}`)
    updateSetting({ 'playDetail.lyricLandscape': !landscape })
  }, [landscape])

  const body = (
    <>
      {/* 背景优先级：背景视频 > 自定义背景图 > 封面/主题背景。
          视频静音循环铺满（原生 ExoPlayer 渲染），图片带暗色蒙版保证歌词可读 */}
      {customBgVideo ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <VideoBackground src={customBgVideo} dim={0.35} style={StyleSheet.absoluteFill} />
        </View>
      ) : customBgImage ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Image url={toImageUri(customBgImage)} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.customDim]} />
        </View>
      ) : (
        <CoverBackground mode={bgMode === 'none' ? 'none' : bgMode} />
      )}
      {/* 歌词铺满整屏（可正常滚动）；点歌词区域唤出顶部按钮 */}
      <View
        style={[styles.lyric, { paddingTop: statusBarHeight + 6 }]}
        onTouchStart={showBar}
      >
        <Lyric />
      </View>
      {/* 顶部半透明条：退出 + 横屏开关（去掉 box-none，避免 Android 下 opacity 动画 + box-none 导致子按钮收不到触摸） */}
      <Animated.View
        style={[styles.topBar, { paddingTop: statusBarHeight + 6, opacity: barOpacity, zIndex: 999, elevation: 999 }]}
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
        <TouchableOpacity
          style={[styles.landscapeBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.6}
          onPress={toggleLandscape}
          accessibilityRole="button"
          accessibilityLabel={landscape ? '切换竖屏' : '切换横屏'}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="lyric-on" size={13} color={c.accentText} />
          <Text size={11.5} color={c.accentText}>{landscape ? '竖屏' : '横屏'}</Text>
        </TouchableOpacity>
      </Animated.View>
    </>
  )

  // 横屏开关：把竖屏内容整体旋转 90° 铺满，不增删任何元素。
  const { width, height } = windowSize
  const landscapeRotateStyle = {
    position: 'absolute' as const,
    width: height,
    height: width,
    left: (width - height) / 2,
    top: (height - width) / 2,
    transform: [{ rotate: '90deg' as const }],
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      hardwareAccelerated
      statusBarTranslucent
      onShow={onShow}
      onRequestClose={onDismiss}
    >
      <View style={[styles.container, { backgroundColor: baseBg }]}>
        {landscape
          ? <View style={landscapeRotateStyle}>{body}</View>
          : body}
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
  customDim: {
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  landscapeBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
})
