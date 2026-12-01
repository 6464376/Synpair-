import { useImperativeHandle, forwardRef, useMemo, useRef } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from './Modal'
import { GlassFrost } from './GlassBlur'
import { Icon } from '@/components/common/Icon'
import { useKeyboard } from '@/utils/hooks'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from './Text'

const HEADER_HEIGHT = 48
const styles = createStyle({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalView: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '82%',
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#232848',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 36,
    // 半透明底上不能用 elevation：Android 会把它渲染成不透明白块
  },
  header: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    height: HEADER_HEIGHT,
    paddingLeft: 20,
    paddingRight: 52,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  closeBtn: {
    position: 'absolute',
    right: 12,
    top: 11,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
})

export interface DialogProps {
  onHide?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  children: React.ReactNode | React.ReactNode[]
  height?: number | `${number}%`
}

export interface DialogType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<DialogType, DialogProps>(({
  onHide,
  keyHide = true,
  bgHide = true,
  closeBtn = true,
  title = '',
  children,
  height,
}: DialogProps, ref) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const { keyboardShown, keyboardHeight } = useKeyboard()
  const modalRef = useRef<ModalType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) {
      modalRef.current?.setVisible(visible)
    },
  }))

  const closeBtnComponent = useMemo(() => {
    return closeBtn
      ? (
        <TouchableOpacity
          style={[styles.closeBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={() => modalRef.current?.setVisible(false)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Icon name="close" color={c.label2} size={10} />
        </TouchableOpacity>
        )
      : null
  }, [c, closeBtn])

  // 弹窗也用磨砂玻璃底，别再出现一整块纯白面板
  const surface = theme.isDark ? 'rgba(38, 44, 62, 0.82)' : 'rgba(248, 250, 255, 0.78)'

  return (
    <Modal onHide={onHide} keyHide={keyHide} bgHide={bgHide} blur={false} bgColor="rgba(38, 20, 34, 0.40)" ref={modalRef}>
      <View style={{ ...styles.centeredView, paddingBottom: keyboardShown ? keyboardHeight : 0 }}>
        <View
          style={{ ...styles.modalView, height, backgroundColor: surface, borderColor: c.glassBorderSoft }}
        >
          <GlassFrost />
          {title
            ? <View style={styles.header}>
              <Text style={styles.title} size={16} color={c.label} numberOfLines={1}>{title}</Text>
            </View>
            : null}
          {closeBtnComponent}
          {children}
        </View>
      </View>
    </Modal>
  )
})
