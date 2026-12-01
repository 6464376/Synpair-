// import { createStyle } from '@/utils/tools'
import { useImperativeHandle, forwardRef, useState, useMemo } from 'react'
import { Modal, Pressable, StyleSheet, View, type ModalProps as _ModalProps } from 'react-native'
import { BlurView } from '@react-native-community/blur'
import { useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { blurRadiusOf, useGlassStrength } from '@/theme/glassFrost'
import { createStyle } from '@/utils/tools'

const styles = createStyle({
  root: { flex: 1 },
  mask: StyleSheet.absoluteFillObject,
  content: { flex: 1 },
})
// import { useWindowSize } from '@/utils/hooks'

// const styles = createStyle({
//   container: {
//     flex: 1,
//   },
//   // mask: {
//   //   position: 'absolute',
//   //   top: 0,
//   //   left: 0,
//   //   bottom: 0,
//   //   right: 0,
//   //   // width: '100%',
//   //   // height: '100%',
//   // },
// })

export interface ModalProps extends Omit<_ModalProps, 'visible'> {
  onHide?: () => void
  /**
   * 按返回键是否隐藏
   */
  keyHide?: boolean
  /**
   * 点击背景是否隐藏
   */
  bgHide?: boolean
  /**
   * 背景颜色
   */
  bgColor?: string
  /**
   * 是否填充状态栏
   */
  statusBarPadding?: boolean
  /**
   * 背景是否做毛玻璃（默认开启，跟随「玻璃外观 → 模糊强度」）
   * 关掉会退回纯半透明遮罩，个别全屏页面（比如播放页）可以按需关闭以省性能。
   */
  blur?: boolean
}


export interface ModalType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<ModalType, ModalProps>(({
  onHide = () => {},
  keyHide = true,
  bgHide = true,
  bgColor = 'rgba(0,0,0,0)',
  statusBarPadding = true,
  blur = true,
  children,
  ...props
}: ModalProps, ref) => {
  const [visible, setVisible] = useState(false)
  // const { window: windowSize } = useWindowSize()
  const statusBarHeight = useStatusbarHeight()
  const glassBlur = useSettingValue('common.glassBlur')
  const strength = useGlassStrength()
  const theme = useTheme()
  // 只有「真毛玻璃」模式才铺原生化模糊层；磨砂 / 关闭模式保持原有半透明表现
  // radius 为 0 时在 Android 12+ 会触发 Dimezis BlurView 的「nativePtr is null」闪退，
  // 因此 0 半径直接退回半透明遮罩（观感一致）
  const blurRadius = blurRadiusOf(strength)
  const showBlur = blur && glassBlur == 'blur' && blurRadius > 0
  const handleRequestClose = () => {
    if (keyHide) {
      setVisible(false)
      onHide()
    }
  }
  const handleBgClose = () => {
    if (bgHide) {
      setVisible(false)
      onHide()
    }
  }

  useImperativeHandle(ref, () => ({
    setVisible(_visible) {
      if (visible == _visible) return
      setVisible(_visible)
      if (!_visible) onHide()
    },
  }))

  const memoChildren = useMemo(() => children, [children])

  return (
    <Modal
      animationType="fade"
      transparent={true}
      hardwareAccelerated={true}
      statusBarTranslucent={true}
      visible={visible}
      onRequestClose={handleRequestClose}
      {...props}
    >
      {/* 遮罩与内容必须是兄弟节点：内容层 pointerEvents="box-none" 让空白处
          的点击穿透到底层遮罩，子控件（ScrollView / 按钮）自己消费手势，
          避免父级 Touchable 抢走 responder 导致弹窗里的列表滚不动。 */}
      <View style={styles.root}>
        {/* 全屏毛玻璃底：所有二三四级弹窗共用这一层，
            设置里调「模糊强度」时弹窗背景会跟着一起变厚变薄。 */}
        {showBlur
          ? (
              <BlurView
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
                blurType={theme.isDark ? 'dark' : 'light'}
                blurRadius={blurRadius}
                reducedTransparencyFallbackColor={theme.isDark ? 'rgba(22, 28, 42, 0.55)' : 'rgba(248, 250, 255, 0.5)'}
              />
            )
          : null}
        <Pressable
          style={[styles.mask, {
            backgroundColor: bgColor === 'rgba(0,0,0,0)' && showBlur
              ? (theme.isDark ? 'rgba(12, 14, 22, 0.20)' : 'rgba(28, 26, 40, 0.06)')
              : bgColor,
          }]}
          onPress={handleBgClose}
        />
        <View
          style={[styles.content, { paddingTop: statusBarPadding ? statusBarHeight : 0 }]}
          pointerEvents="box-none"
        >
          {memoChildren}
        </View>
      </View>
    </Modal>
  )
})
