import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import { GlassFrost } from '@/components/common/GlassBlur'

interface Props {
  children: React.ReactNode
}


export default ({ children }: Props) => {
  const theme = useTheme()
  const c = useParallaxColors()

  return (
    <View style={[styles.centeredView, { backgroundColor: 'rgba(38, 20, 34, 0.40)' }]}>
      <View
        style={[
          styles.modalView,
          {
            backgroundColor: theme.isDark ? 'rgba(42, 34, 48, 0.82)' : 'rgba(255, 250, 253, 0.80)',
            borderColor: c.glassBorderSoft,
          },
        ]}
      >
        <GlassFrost />
        {children}
      </View>
    </View>
  )
}


const styles = createStyle({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  modalView: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '78%',
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 20,
    overflow: 'hidden',
    shadowColor: '#232848',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 36,
    elevation: 18,
  },
})
