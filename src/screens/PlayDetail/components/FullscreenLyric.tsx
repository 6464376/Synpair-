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
import { screenkeepAwake, screenUnkeepAwake, openImageGallery, openVideoGallery } from '@/utils/nativeModules/utils'
import { setFullscreenLyricActive, markFullscreenLyricClosing } from '@/utils/fullscreenLyricGuard'
import { toast } from '@/utils/tools'
import { addBgHistory, makeBgHistoryName } from '@/utils/bgHistory'
import { showMiniSheet } from '@/core/miniSheet'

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

  const bgHistory = useSettingValue('theme.bgHistory') ?? []

  /** 当前横竖屏对应的背景存储键 */
  const imageKey = landscape ? 'playDetail.lyricBackgroundImageLandscape' : 'playDetail.lyricBackgroundImage'
  const videoKey = landscape ? 'playDetail.lyricBackgroundVideoLandscape' : 'playDetail.lyricBackgroundVideo'

  /** 背景快捷键：一键从相册选图 / 选视频 / 移除，直接在当前全屏歌词里完成，不用去设置页 */
  const handleBackgroundShortcut = useCallback(() => {
    const orientation = landscape ? '横屏' : '竖屏'
    const hasBg = !!(customBgImage || customBgVideo)
    void showMiniSheet({
      title: `全屏歌词背景（${orientation}）`,
      items: [
        { key: 'image', label: '从相册选择图片', icon: 'album' },
        { key: 'video', label: '从系统选择视频', icon: 'play' },
        ...(hasBg ? [{ key: 'clear', label: '移除背景', icon: 'close', danger: true }] : []),
      ],
    }).then(key => {
      if (key === 'image') void pickBgImage()
      else if (key === 'video') void pickBgVideo()
      else if (key === 'clear') clearBg()
    })
  }, [landscape, customBgImage, customBgVideo])

  const pickBgImage = useCallback(async() => {
    const destName = landscape ? 'fullscreen_lyric_bg_landscape.jpg' : 'fullscreen_lyric_bg.jpg'
    const path = await openImageGallery(destName)
    if (!path) {
      toast('选择图片失败，请重试')
      return
    }
    updateSetting({ [imageKey]: path, [videoKey]: '' })
    updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'image'), path, kind: 'image' }) })
  }, [landscape, imageKey, videoKey, bgHistory])

  const pickBgVideo = useCallback(async() => {
    const destName = landscape ? 'fullscreen_lyric_bg_video_landscape' : 'fullscreen_lyric_bg_video_portrait'
    const path = await openVideoGallery(destName)
    if (!path) {
      toast('选择视频失败，请重试')
      return
    }
    updateSetting({ [videoKey]: path, [imageKey]: '' })
    updateSetting({ 'theme.bgHistory': addBgHistory(bgHistory, { name: makeBgHistoryName(bgHistory, 'video'), path, kind: 'video' }) })
  }, [landscape, imageKey, videoKey, bgHistory])

  const clearBg = useCallback(() => {
    updateSetting({ [imageKey]: '', [videoKey]: '' })
    toast('已移除全屏歌词背景')
  }, [imageKey, videoKey])

  const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize') ?? 210
  const lyricDisplayArea = useSettingValue('playDetail.lyricDisplayArea') ?? 'full'
  // 横屏时旋转后的可用高度不适合再做区域限制，统一铺满
  const effectiveArea = landscape ? 'full' : lyricDisplayArea
  const halfHeight = Math.round(windowSize.height / 2)
  const lyricAreaStyle = effectiveArea === 'top'
    ? {
        position: 'absolute' as const,
        left: 0,
        right: 0,
        top: statusBarHeight + 6,
        height: Math.max(160, halfHeight - statusBarHeight - 6),
      }
    : effectiveArea === 'bottom'
      ? { position: 'absolute' as const, left: 0, right: 0, bottom: 0, height: halfHeight }
      : effectiveArea === 'center'
        ? {
            position: 'absolute' as const,
            left: 0,
            right: 0,
            top: Math.round((windowSize.height - halfHeight) / 2),
            height: halfHeight,
          }
        : { flex: 1, paddingTop: statusBarHeight + 6 }

  /** 歌词设置快捷键：字号（影响一屏展示歌词数量）与歌词展示区域（全屏/上半屏/中间/下半屏） */
  const handleLyricShortcut = useCallback(() => {
    void showMiniSheet({
      title: '全屏歌词设置',
      items: [
        { key: 'size-s', label: '字号 小', icon: 'minus-box', active: lrcFontSize < 190 },
        { key: 'size-m', label: '字号 标准', icon: 'lyric-on', active: lrcFontSize >= 190 && lrcFontSize < 230 },
        { key: 'size-l', label: '字号 大', icon: 'add-music', active: lrcFontSize >= 230 },
        { key: 'area-full', label: '显示区域 全屏', active: lyricDisplayArea === 'full' },
        { key: 'area-top', label: '显示区域 上半屏', active: lyricDisplayArea === 'top' },
        { key: 'area-center', label: '显示区域 中间半屏', active: lyricDisplayArea === 'center' },
        { key: 'area-bottom', label: '显示区域 下半屏', active: lyricDisplayArea === 'bottom' },
      ],
    }).then(key => {
      if (key === 'size-s') updateSetting({ 'playDetail.vertical.style.lrcFontSize': 175 })
      else if (key === 'size-m') updateSetting({ 'playDetail.vertical.style.lrcFontSize': 210 })
      else if (key === 'size-l') updateSetting({ 'playDetail.vertical.style.lrcFontSize': 250 })
      else if (key === 'area-full') updateSetting({ 'playDetail.lyricDisplayArea': 'full' })
      else if (key === 'area-top') updateSetting({ 'playDetail.lyricDisplayArea': 'top' })
      else if (key === 'area-center') updateSetting({ 'playDetail.lyricDisplayArea': 'center' })
      else if (key === 'area-bottom') updateSetting({ 'playDetail.lyricDisplayArea': 'bottom' })
    })
  }, [lrcFontSize, lyricDisplayArea])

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
      {/* 歌词展示区域（全屏 / 上半屏 / 中间半屏 / 下半屏）；点歌词区域唤出顶部按钮 */}
      <View
        style={lyricAreaStyle}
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
        <View style={styles.topBarRight}>
          <TouchableOpacity
            style={[styles.landscapeBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
            activeOpacity={0.6}
            onPress={handleLyricShortcut}
            accessibilityRole="button"
            accessibilityLabel="歌词设置"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="lyric-on" size={13} color={c.accentText} />
            <Text size={11.5} color={c.accentText}>歌词</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.landscapeBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
            activeOpacity={0.6}
            onPress={handleBackgroundShortcut}
            accessibilityRole="button"
            accessibilityLabel="背景快捷键"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="album" size={13} color={c.accentText} />
            <Text size={11.5} color={c.accentText}>背景</Text>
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
        </View>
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
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
