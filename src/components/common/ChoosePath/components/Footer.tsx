import { memo } from 'react'
import { View, StyleSheet, TouchableOpacity } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useI18n } from '@/lang'

export default memo(({ onConfirm, onHide, dirOnly }: {
  onConfirm: () => void
  onHide: () => void
  dirOnly: boolean
}) => {
  const t = useI18n()
  const theme = useTheme()
  const c = useParallaxColors()

  return (
    <View style={[styles.footer, { backgroundColor: theme.isDark ? 'rgba(30, 25, 34, 0.98)' : 'rgba(255, 250, 253, 0.98)' }]}>
      <TouchableOpacity
        style={[styles.footerBtn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
        activeOpacity={0.72}
        onPress={onHide}
      >
        <Text size={14.5} color={c.label} style={{ fontWeight: '700' }}>{t('cancel')}</Text>
      </TouchableOpacity>
      {dirOnly
        ? (
          <TouchableOpacity
            style={[styles.footerBtn, { backgroundColor: c.accent, borderColor: 'transparent' }]}
            activeOpacity={0.82}
            onPress={onConfirm}
          >
            <Text size={14.5} color="#fff" style={{ fontWeight: '700' }}>{t('confirm')}</Text>
          </TouchableOpacity>
          )
        : null
      }
    </View>
  )
})

const styles = StyleSheet.create({
  footer: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 15,
    paddingTop: 10,
    paddingBottom: 16,
  },
  footerBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
