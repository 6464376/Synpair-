// import { createStyle } from '@/utils/tools'
import { useImperativeHandle, forwardRef, useState, useMemo } from 'react'
import { Modal, Pressable, StyleSheet, View, type ModalProps as _ModalProps } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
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
  const statusBarHeight = useStatusbarHeight()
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
          避免父级 Touchable 抢走 responder 导致弹窗里的列表滚不动。
          注意：这里不再对背景做全屏毛玻璃——毛玻璃只做在面板自身，
          弹窗外的列表/内容保持清晰可读（用户明确要求）。 */}
      <View style={styles.root}>
        <Pressable
          style={[styles.mask, { backgroundColor: bgColor }]}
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
