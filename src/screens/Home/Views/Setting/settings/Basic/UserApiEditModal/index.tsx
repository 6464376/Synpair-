import { useRef, useImperativeHandle, forwardRef, useState } from 'react'
import Text from '@/components/common/Text'
import { StyleSheet, View, TouchableOpacity } from 'react-native'
import { createStyle, openUrl } from '@/utils/tools'
import { useI18n } from '@/lang'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import List from './List'
import ImportBtn from './ImportBtn'
import { useParallaxColors } from '@/theme/parallaxColors'

export interface UserApiEditModalType {
  show: () => void
}

export default forwardRef<UserApiEditModalType, {}>((props, ref) => {
  const dialogRef = useRef<DialogType>(null)
  const [visible, setVisible] = useState(false)
  const c = useParallaxColors()
  const t = useI18n()

  const handleShow = () => {
    dialogRef.current?.setVisible(true)
  }
  useImperativeHandle(ref, () => ({
    show() {
      if (visible) handleShow()
      else {
        setVisible(true)
        requestAnimationFrame(() => {
          handleShow()
        })
      }
    },
  }))

  const handleCancel = () => {
    dialogRef.current?.setVisible(false)
  }

  const openFAQPage = () => {
    void openUrl('https://lyswhut.github.io/lx-music-doc/mobile/custom-source')
  }

  return (
    visible
      ? (
        <Dialog ref={dialogRef} bgHide={false} title={t('user_api_title')}>
          <View style={styles.content}>
            <List />
            <View style={styles.tips}>
              <Text style={styles.tipsText} size={11.5} color={c.label3}>
                {t('user_api_readme')}
              </Text>
              <TouchableOpacity onPress={openFAQPage} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Text style={{ ...styles.tipsText, textDecorationLine: 'underline' }} size={11.5} color={c.accentText}>FAQ</Text>
              </TouchableOpacity>
              <Text style={styles.tipsText} size={11.5} color={c.label3}>{t('user_api_note')}</Text>
            </View>
          </View>
          <View style={styles.btns}>
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
              activeOpacity={0.72}
              onPress={handleCancel}
            >
              <Text size={14.5} color={c.label} style={{ fontWeight: '700' }}>{t('close')}</Text>
            </TouchableOpacity>
            <ImportBtn textColor="#fff" btnStyle={{ ...styles.btn, backgroundColor: c.accent, borderColor: 'transparent' }} />
          </View>
        </Dialog>
        ) : null
  )
})


const styles = createStyle({
  content: {
    flexShrink: 1,
    paddingTop: 6,
  },
  tips: {
    paddingHorizontal: 18,
    paddingBottom: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tipsText: {
    marginTop: 7,
    lineHeight: 16,
  },
  btns: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 16,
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
