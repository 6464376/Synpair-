import { memo } from 'react'
import { TouchableOpacity, View, StyleSheet } from 'react-native'

import { pop } from '@/navigation'
import StatusBar from '@/components/common/StatusBar'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT as _HEADER_HEIGHT, NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useStatusbarHeight } from '@/store/common/hook'
import { log } from '@/utils/log'
import { isFullscreenLyricBlockingBack } from '@/utils/fullscreenLyricGuard'

export const HEADER_HEIGHT = scaleSizeH(_HEADER_HEIGHT)

/**
 * 播放页顶栏（对齐参考图）：只保留一个返回箭头，标题信息交给唱片下方的信息区。
 * 定时退出已经挪到下方功能行，右侧不再堆按钮。
 *
 * componentId 由父组件传入（本页面自身的原生 componentId），返回时直接 pop 自己，
 * 不再依赖全局 componentIds.playDetail——全局状态在某些导航时序下会被提前清空，
 * 导致「点返回没反应」。
 */
export default memo(({ componentId }: { componentId: string }) => {
  const c = useParallaxColors()
  const statusBarHeight = useStatusbarHeight()

  const back = () => {
    // 全屏歌词打开/关闭窗口内，忽略本次返回，防止穿透点击把播放页误 pop
    if (isFullscreenLyricBlockingBack()) return
    log.uiTrace(`播放页返回：pop ${componentId}`)
    void pop(componentId).catch((err: unknown) => {
      log.uiError(`播放页返回 pop 失败：${componentId}`, err)
    })
  }

  return (
    <View style={{ height: HEADER_HEIGHT + statusBarHeight, paddingTop: statusBarHeight }} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_header}>
      <StatusBar />
      <View style={styles.container}>
        <TouchableOpacity
          style={[styles.circleBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.6}
          onPress={back}
          accessibilityRole="button"
          accessibilityLabel="返回"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="chevron-left-2" size={15} color={c.accentText} />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
      </View>
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: '100%',
    paddingHorizontal: 14,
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
