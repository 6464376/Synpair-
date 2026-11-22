import { forwardRef, useImperativeHandle, useRef } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Dialog, { type DialogType } from './Dialog'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang/index'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from './Text'

const styles = createStyle({
  main: {
    flexShrink: 1,
    paddingTop: 4,
    paddingHorizontal: 18,
    paddingBottom: 20,
  },
  content: {
    flexGrow: 0,
  },
  btns: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingBottom: 16,
    gap: 10,
  },
  btnsReversed: {
    flexDirection: 'row-reverse',
  },
  btn: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
  },
})

export interface ConfirmAlertProps {
  onCancel?: () => void
  onHide?: () => void
  onConfirm?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  text?: string
  cancelText?: string
  confirmText?: string
  showConfirm?: boolean
  disabledConfirm?: boolean
  reverseBtn?: boolean
  children?: React.ReactNode | React.ReactNode[]
}

export interface ConfirmAlertType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<ConfirmAlertType, ConfirmAlertProps>(({
  onHide,
  onCancel,
  onConfirm = () => {},
  keyHide,
  bgHide,
  closeBtn,
  title = '',
  text = '',
  cancelText = '',
  confirmText = '',
  showConfirm = true,
  disabledConfirm = false,
  children,
  reverseBtn = false,
}: ConfirmAlertProps, ref) => {
  const c = useParallaxColors()
  const t = useI18n()

  const dialogRef = useRef<DialogType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) {
      dialogRef.current?.setVisible(visible)
    },
  }))

  const handleCancel = () => {
    onCancel?.()
    dialogRef.current?.setVisible(false)
  }

  return (
    <Dialog onHide={onHide} keyHide={keyHide} bgHide={bgHide} closeBtn={closeBtn} title={title} ref={dialogRef}>
      <View style={styles.main}>
        {children ?? <Text size={13.5} color={c.label2} style={{ lineHeight: 20 }}>{text}</Text>}
      </View>
      <View style={[styles.btns, reverseBtn ? styles.btnsReversed : null]}>
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
          activeOpacity={0.72}
          onPress={handleCancel}
        >
          <Text size={14.5} color={c.label} style={{ fontWeight: '700' }}>{cancelText || t('cancel')}</Text>
        </TouchableOpacity>
        {showConfirm
          ? (
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: disabledConfirm ? c.fill2 : c.accent, borderColor: 'transparent' }]}
              activeOpacity={0.82}
              disabled={disabledConfirm}
              onPress={onConfirm}
            >
              <Text size={14.5} color="#fff" style={{ fontWeight: '700' }}>{confirmText || t('confirm')}</Text>
            </TouchableOpacity>
            )
          : null}
      </View>
    </Dialog>
  )
})
