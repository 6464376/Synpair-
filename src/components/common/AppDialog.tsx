import { useEffect, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from './Modal'
import { GlassPanel } from './GlassBlur'
import Text from './Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { closeAppDialog, getAppDialogState, subscribeAppDialog, type AppDialogAction } from '@/core/appDialog'

/**
 * 全局对话框宿主（挂载在 Home 根组件里，RN Modal 会覆盖在所有页面之上）
 * 视觉：大圆角玻璃卡 + 品牌色主按钮，彻底摆脱系统原生 Alert 的方角白框。
 */
const ActionBtn = ({ action, onPress, expand }: { action: AppDialogAction, onPress: () => void, expand: boolean }) => {
  const c = useParallaxColors()
  const isConfirm = action.kind === 'confirm'
  const bg = isConfirm ? (action.danger ? c.red : c.accent) : action.kind === 'cancel' ? c.fill : 'transparent'

  return (
    <TouchableOpacity
      style={[
        styles.btn,
        expand ? styles.btnExpand : styles.btnBlock,
        { backgroundColor: bg },
        isConfirm ? null : { borderWidth: StyleSheet.hairlineWidth, borderColor: c.glassBorderSoft },
      ]}
      activeOpacity={0.75}
      onPress={onPress}
    >
      <Text size={14.5} color={isConfirm ? '#fff' : c.label} style={styles.btnText} numberOfLines={1}>{action.text}</Text>
    </TouchableOpacity>
  )
}

export default () => {
  const c = useParallaxColors()
  const theme = useTheme()
  const [state, setState] = useState(getAppDialogState)
  const modalRef = useRef<ModalType>(null)

  useEffect(() => {
    return subscribeAppDialog(() => { setState(getAppDialogState()) })
  }, [])

  useEffect(() => {
    modalRef.current?.setVisible(state.visible)
  }, [state.visible])

  const { title, message, actions } = state.options
  // 两个按钮时横排，三个及以上竖排（更接近系统动作列表的层级）
  const horizontal = actions.length <= 2
  // 半透明磨砂底：面板自带毛玻璃质感，背后内容不被全屏模糊
  const surface = theme.isDark ? 'rgba(42, 34, 48, 0.82)' : 'rgba(255, 250, 253, 0.80)'

  return (
    <Modal
      ref={modalRef}
      bgHide
      keyHide
      bgColor="rgba(38, 20, 34, 0.32)"
      onHide={() => { closeAppDialog('') }}
    >
      <View style={styles.center}>
        <View
          style={[styles.card, { backgroundColor: surface, borderColor: c.glassBorderSoft }]}
          onStartShouldSetResponder={() => true}
        >
          <GlassPanel />
          <View style={styles.textWrap}>
            {title
              ? <Text size={17} color={c.label} style={styles.title} numberOfLines={3}>{title}</Text>
              : null}
            {message
              ? <Text size={13.5} color={c.label2} style={styles.message}>{message}</Text>
              : null}
          </View>
          <View style={horizontal ? styles.btnRow : styles.btnCol}>
            {actions.map(action => (
              <ActionBtn
                key={action.key}
                action={action}
                expand={horizontal}
                onPress={() => { closeAppDialog(action.key) }}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = createStyle({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    // 雾层绝对定位铺满整卡，必须裁到圆角内，否则四角露出直角
    overflow: 'hidden',
    paddingTop: 22,
    paddingBottom: 14,
    paddingHorizontal: 18,
  },
  textWrap: {
    paddingHorizontal: 4,
    paddingBottom: 18,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  message: {
    marginTop: 8,
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnCol: {
    flexDirection: 'column',
    gap: 8,
  },
  btn: {
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  btnExpand: {
    flex: 1,
  },
  btnBlock: {
    alignSelf: 'stretch',
  },
  btnText: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
})
